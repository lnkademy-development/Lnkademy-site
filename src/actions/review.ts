"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { can, getUserWithRoles } from "@/lib/authorization";
import { createAuditLog } from "@/lib/services/audit";
import { createNotification } from "@/lib/services/notification";
import { createReviewSchema, assignReviewersSchema } from "@/lib/validations/submission";

// ─── Helpers ───────────────────────────────────────────

async function requireReviewerSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "review.create")) throw new Error("FORBIDDEN: Review access required");
  return { userId: session.user.id, user };
}

// ─── Assign Reviewers ─────────────────────────────────

export async function assignReviewers(input: { submissionId: string; reviewerIds: string[] }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "rubric.manage")) throw new Error("FORBIDDEN: Instructor/admin role required");

  const parsed = assignReviewersSchema.parse(input);

  const submission = await db.projectSubmission.findUnique({
    where: { id: parsed.submissionId },
    select: { id: true, courseId: true, userId: true, title: true },
  });
  if (!submission) throw new Error("NOT_FOUND: Submission not found");

  const course = await db.course.findUnique({
    where: { id: submission.courseId },
    select: { instructorId: true, title: true, slug: true },
  });
  if (course?.instructorId !== session.user.id) {
    const isAdmin = can(user, "admin.settings.edit");
    if (!isAdmin) throw new Error("FORBIDDEN: Must be course instructor or admin");
  }

  for (const reviewerId of parsed.reviewerIds) {
    if (reviewerId === submission.userId) {
      throw new Error("FORBIDDEN: Cannot assign submission author as reviewer");
    }

    const reviewerEnrollment = await db.enrollment.findUnique({
      where: { userId_courseId: { userId: reviewerId, courseId: submission.courseId } },
      select: { id: true, status: true },
    });
    if (!reviewerEnrollment || (reviewerEnrollment.status !== "ACTIVE" && reviewerEnrollment.status !== "COMPLETED")) {
      throw new Error(`FORBIDDEN: Reviewer ${reviewerId} is not enrolled in the course`);
    }
  }

  const existingReviewers = await db.peerReview.findMany({
    where: { submissionId: parsed.submissionId },
    select: { reviewerId: true },
  });
  const existingIds = new Set(existingReviewers.map((r) => r.reviewerId));

  const newReviewerIds = parsed.reviewerIds.filter((id) => !existingIds.has(id));

  await db.projectSubmission.update({
    where: { id: parsed.submissionId },
    data: { status: "UNDER_REVIEW" },
  });

  for (const reviewerId of newReviewerIds) {
    await createNotification({
      userId: reviewerId,
      type: "peer_review_assigned",
      title: "Peer Review Assigned",
      body: `You've been assigned to review a project submission for "${course?.title}".`,
      link: `/courses/${course?.slug}`,
    });
  }

  await createAuditLog({
    actorUserId: session.user.id,
    action: "review.assign",
    targetType: "ProjectSubmission",
    targetId: submission.id,
    details: { reviewerIds: newReviewerIds, courseId: submission.courseId },
  });

  return { assigned: newReviewerIds.length };
}

// ─── Create Review ─────────────────────────────────────

export async function createReview(input: {
  submissionId: string;
  rubricScores: Record<string, number>;
  feedback: string;
}) {
  const { userId } = await requireReviewerSession();
  const parsed = createReviewSchema.parse(input);

  const submission = await db.projectSubmission.findUnique({
    where: { id: parsed.submissionId },
    select: { id: true, courseId: true, userId: true, title: true },
  });
  if (!submission) throw new Error("NOT_FOUND: Submission not found");

  if (submission.userId === userId) {
    throw new Error("FORBIDDEN: Cannot review your own submission");
  }

  const enrollment = await db.enrollment.findUnique({
    where: { userId_courseId: { userId, courseId: submission.courseId } },
    select: { id: true, status: true },
  });
  if (!enrollment || (enrollment.status !== "ACTIVE" && enrollment.status !== "COMPLETED")) {
    throw new Error("FORBIDDEN: Must be enrolled in the course");
  }

  const existingReview = await db.peerReview.findUnique({
    where: { submissionId_reviewerId: { submissionId: parsed.submissionId, reviewerId: userId } },
    select: { id: true },
  });
  if (existingReview) {
    throw new Error("CONFLICT: You have already reviewed this submission");
  }

  const rubric = await db.rubricCriterion.findMany({
    where: { courseId: submission.courseId },
    select: { id: true, maxScore: true },
  });

  let totalScore = 0;
  let maxPossible = 0;

  for (const criterion of rubric) {
    const score = parsed.rubricScores[criterion.id];
    if (score === undefined) {
      throw new Error(`MISSING_SCORE: Rubric criterion ${criterion.id} not scored`);
    }
    if (score < 1 || score > criterion.maxScore) {
      throw new Error(`INVALID_SCORE: Score for criterion ${criterion.id} must be between 1 and ${criterion.maxScore}`);
    }
    totalScore += score;
    maxPossible += criterion.maxScore;
  }

  const normalizedScore = maxPossible > 0 ? (totalScore / maxPossible) * 5 : 0;

  const review = await db.peerReview.create({
    data: {
      submissionId: parsed.submissionId,
      reviewerId: userId,
      rubricScores: parsed.rubricScores,
      feedback: parsed.feedback,
      score: normalizedScore,
    },
    include: {
      reviewer: { select: { id: true, name: true, username: true } },
    },
  });

  const allReviews = await db.peerReview.count({
    where: { submissionId: parsed.submissionId },
  });

  const course = await db.course.findUnique({
    where: { id: submission.courseId },
    select: { slug: true },
  });

  await createNotification({
    userId: submission.userId,
    type: "peer_review_submitted",
    title: "Peer Review Received",
    body: `A peer has reviewed your project submission "${submission.title}".`,
    link: `/courses/${course?.slug}`,
  });

  await createAuditLog({
    actorUserId: userId,
    action: "review.create",
    targetType: "PeerReview",
    targetId: review.id,
    details: { submissionId: parsed.submissionId, courseId: submission.courseId, score: normalizedScore },
  });

  if (allReviews >= 3) {
    await db.projectSubmission.update({
      where: { id: parsed.submissionId },
      data: { status: "REVIEWED" },
    });
  }

  return review;
}

// ─── Get Reviews for Submission ────────────────────────

export async function getReviews(submissionId: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");

  return db.peerReview.findMany({
    where: { submissionId },
    orderBy: { createdAt: "desc" },
    include: {
      reviewer: { select: { id: true, name: true, username: true } },
    },
  });
}
