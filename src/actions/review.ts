"use server";

import { auth } from "@/lib/auth";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { can, getUserWithRoles } from "@/lib/authorization";
import { createAuditLog } from "@/lib/services/audit";
import { createNotification } from "@/lib/services/notification";
import {
  createReviewSchema,
  assignReviewersSchema,
  updateReviewConfigSchema,
  reportReviewSchema,
  resolveReviewReportSchema,
} from "@/lib/validations/submission";

// ─── Types & shared helpers ────────────────────────────

export type RubricAnswer = number | "pass" | "fail" | string;

export interface ReviewConfigView {
  minReviews: number;
  anonymous: boolean;
  deadlineDays: number | null;
  minFeedbackLength: number;
  eligibility: "ANY_ENROLLED" | "CAPSTONE_SUBMITTED";
}

export interface CriterionView {
  id: string;
  title: string;
  maxScore: number;
  type: "NUMERIC" | "PASS_FAIL" | "TEXT";
  required: boolean;
}

const DEFAULT_REVIEW_CONFIG: ReviewConfigView = {
  minReviews: 3,
  anonymous: false,
  deadlineDays: null,
  minFeedbackLength: 1,
  eligibility: "ANY_ENROLLED",
};

async function requireSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  return { userId: session.user.id };
}

async function requireReviewerSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "review.create")) throw new Error("FORBIDDEN: Review access required");
  return { userId: session.user.id, user };
}

async function requireConfigManagerSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "review.config.manage")) throw new Error("FORBIDDEN: Instructor/admin role required");
  return { userId: session.user.id, user };
}

async function assertCourseControl(userId: string, courseId: string) {
  const course = await db.course.findUnique({
    where: { id: courseId },
    select: { id: true, instructorId: true },
  });
  if (!course) throw new Error("NOT_FOUND: Course not found");
  if (course.instructorId === userId) return;
  const user = await getUserWithRoles(userId);
  if (!user || !can(user, "admin.settings.edit")) {
    throw new Error("FORBIDDEN: Must be course instructor or admin");
  }
}

export async function getPeerReviewConfig(courseId: string): Promise<ReviewConfigView> {
  const row = await db.peerReviewConfig.findUnique({ where: { courseId } });
  if (!row) return DEFAULT_REVIEW_CONFIG;
  return {
    minReviews: row.minReviews,
    anonymous: row.anonymous,
    deadlineDays: row.deadlineDays,
    minFeedbackLength: row.minFeedbackLength,
    eligibility: row.eligibility,
  };
}

async function getCriteria(courseId: string, lessonId?: string): Promise<CriterionView[]> {
  let rows = await db.rubricCriterion.findMany({
    where: lessonId ? { lessonId } : { courseId },
    orderBy: { sortOrder: "asc" },
  });
  if (rows.length === 0 && lessonId) {
    rows = await db.rubricCriterion.findMany({
      where: { courseId },
      orderBy: { sortOrder: "asc" },
    });
  }
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    maxScore: r.maxScore,
    type: r.type,
    required: r.required,
  }));
}

interface ScoreResult {
  totalScore: number;
  maxPossible: number;
  normalized: number;
}

function validateAnswers(criteria: CriterionView[], rubricScores: Record<string, RubricAnswer>): ScoreResult {
  let totalScore = 0;
  let maxPossible = 0;

  for (const criterion of criteria) {
    const answer = rubricScores[criterion.id];
    switch (criterion.type) {
      case "NUMERIC": {
        if (typeof answer !== "number") {
          throw new Error(`MISSING_SCORE: Criterion ${criterion.id} requires a numeric score`);
        }
        if (answer < 1 || answer > criterion.maxScore) {
          throw new Error(
            `INVALID_SCORE: Score for criterion ${criterion.id} must be between 1 and ${criterion.maxScore}`
          );
        }
        totalScore += answer;
        maxPossible += criterion.maxScore;
        break;
      }
      case "PASS_FAIL": {
        if (answer !== "pass" && answer !== "fail") {
          throw new Error(`MISSING_SCORE: Criterion ${criterion.id} must be pass or fail`);
        }
        totalScore += answer === "pass" ? 1 : 0;
        maxPossible += 1;
        break;
      }
      case "TEXT": {
        if (typeof answer !== "string" || answer.trim().length === 0) {
          if (criterion.required) {
            throw new Error(`MISSING_SCORE: Criterion ${criterion.id} requires a written answer`);
          }
          break;
        }
        break;
      }
    }
  }

  const validIds = new Set(criteria.map((c) => c.id));
  for (const key of Object.keys(rubricScores)) {
    if (!validIds.has(key)) {
      throw new Error(`INVALID_SCORE: Unknown criterion ${key}`);
    }
  }

  const normalized = maxPossible > 0 ? (totalScore / maxPossible) * 5 : 0;
  return { totalScore, maxPossible, normalized };
}

// ─── Course Review Config ──────────────────────────────

export async function getCourseReviewConfig(courseId: string) {
  const { userId } = await requireConfigManagerSession();
  await assertCourseControl(userId, courseId);
  const config = await getPeerReviewConfig(courseId);
  return { courseId, ...config };
}

export async function updateCourseReviewConfig(input: {
  courseId: string;
  minReviews: number;
  anonymous: boolean;
  deadlineDays: number | null;
  minFeedbackLength: number;
  eligibility: "ANY_ENROLLED" | "CAPSTONE_SUBMITTED";
}) {
  const { userId } = await requireConfigManagerSession();
  const parsed = updateReviewConfigSchema.parse(input);
  await assertCourseControl(userId, parsed.courseId);

  const config = await db.peerReviewConfig.upsert({
    where: { courseId: parsed.courseId },
    update: {
      minReviews: parsed.minReviews,
      anonymous: parsed.anonymous,
      deadlineDays: parsed.deadlineDays,
      minFeedbackLength: parsed.minFeedbackLength,
      eligibility: parsed.eligibility,
    },
    create: {
      courseId: parsed.courseId,
      minReviews: parsed.minReviews,
      anonymous: parsed.anonymous,
      deadlineDays: parsed.deadlineDays,
      minFeedbackLength: parsed.minFeedbackLength,
      eligibility: parsed.eligibility,
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "review.config.update",
    targetType: "PeerReviewConfig",
    targetId: config.id,
    details: {
      courseId: parsed.courseId,
      minReviews: parsed.minReviews,
      anonymous: parsed.anonymous,
      deadlineDays: parsed.deadlineDays,
      minFeedbackLength: parsed.minFeedbackLength,
      eligibility: parsed.eligibility,
    },
  });

  return { ...parsed };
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

  const config = await getPeerReviewConfig(submission.courseId);
  const deadline = config.deadlineDays
    ? new Date(Date.now() + config.deadlineDays * 24 * 60 * 60 * 1000)
    : null;

  const reviewerOwnSubmissions = await db.projectSubmission.findMany({
    where: { courseId: submission.courseId },
    select: { userId: true },
  });
  const capstoneSubmittedIds = new Set(reviewerOwnSubmissions.map((s) => s.userId));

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

    if (config.eligibility === "CAPSTONE_SUBMITTED" && !capstoneSubmittedIds.has(reviewerId)) {
      throw new Error(`FORBIDDEN: Reviewer ${reviewerId} must have submitted their own capstone`);
    }
  }

  const [existingReviews, existingAssignments] = await Promise.all([
    db.peerReview.findMany({
      where: { submissionId: parsed.submissionId },
      select: { reviewerId: true },
    }),
    db.peerReviewAssignment.findMany({
      where: { submissionId: parsed.submissionId },
      select: { reviewerId: true },
    }),
  ]);
  const excluded = new Set([
    ...existingReviews.map((r) => r.reviewerId),
    ...existingAssignments.map((a) => a.reviewerId),
  ]);

  const newReviewerIds = parsed.reviewerIds.filter((id) => !excluded.has(id));

  if (newReviewerIds.length > 0) {
    await db.projectSubmission.update({
      where: { id: parsed.submissionId },
      data: { status: "UNDER_REVIEW" },
    });

    await db.peerReviewAssignment.createMany({
      data: newReviewerIds.map((reviewerId) => ({
        submissionId: parsed.submissionId,
        reviewerId,
        dueAt: deadline,
      })),
      skipDuplicates: true,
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
  }

  await createAuditLog({
    actorUserId: session.user.id,
    action: "review.assign",
    targetType: "ProjectSubmission",
    targetId: submission.id,
    details: { reviewerIds: newReviewerIds, courseId: submission.courseId, deadline: deadline?.toISOString() ?? null },
  });

  return { assigned: newReviewerIds.length };
}

// ─── Create Review ─────────────────────────────────────

export async function createReview(input: {
  submissionId: string;
  rubricScores: Record<string, RubricAnswer>;
  feedback: string;
}) {
  const { userId } = await requireReviewerSession();

  // Peer reviews are a write a reviewer can repeat at machine speed; ten a
  // minute is well above what reading a submission and scoring it allows.
  const { allowed } = await checkRateLimit(`peer-review:${userId}`, RATE_LIMITS.FORM_SUBMIT);
  if (!allowed) throw new Error("RATE_LIMITED: You are submitting reviews too quickly. Please wait a moment.");

  const parsed = createReviewSchema.parse(input);

  const submission = await db.projectSubmission.findUnique({
    where: { id: parsed.submissionId },
    select: { id: true, courseId: true, userId: true, title: true, lessonId: true },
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

  const config = await getPeerReviewConfig(submission.courseId);

  if (config.eligibility === "CAPSTONE_SUBMITTED") {
    const ownSubmission = await db.projectSubmission.findFirst({
      where: { userId, courseId: submission.courseId },
      select: { id: true },
    });
    if (!ownSubmission) {
      throw new Error("FORBIDDEN: You must submit your own capstone before reviewing others");
    }
  }

  if (config.deadlineDays) {
    const assignment = await db.peerReviewAssignment.findUnique({
      where: { submissionId_reviewerId: { submissionId: parsed.submissionId, reviewerId: userId } },
      select: { dueAt: true },
    });
    if (assignment?.dueAt && assignment.dueAt < new Date()) {
      throw new Error("DEADLINE_PASSED: This review assignment is past its deadline");
    }
  }

  const existingReview = await db.peerReview.findUnique({
    where: { submissionId_reviewerId: { submissionId: parsed.submissionId, reviewerId: userId } },
    select: { id: true },
  });
  if (existingReview) {
    throw new Error("CONFLICT: You have already reviewed this submission");
  }

  if (parsed.feedback.trim().length < config.minFeedbackLength) {
    throw new Error(
      `INVALID_FEEDBACK: Feedback must be at least ${config.minFeedbackLength} characters`
    );
  }

  const criteria = await getCriteria(submission.courseId, submission.lessonId ?? undefined);

  let normalized: number;
  if (criteria.length === 0 && parsed.rubricScores._starRating) {
    const starVal = Number(parsed.rubricScores._starRating);
    if (starVal < 1 || starVal > 5 || !Number.isInteger(starVal)) {
      throw new Error("INVALID_SCORE: Star rating must be an integer between 1 and 5");
    }
    normalized = starVal;
  } else {
    ({ normalized } = validateAnswers(criteria, parsed.rubricScores));
  }

  const review = await db.peerReview.create({
    data: {
      submissionId: parsed.submissionId,
      reviewerId: userId,
      rubricScores: parsed.rubricScores as object,
      feedback: parsed.feedback,
      score: normalized,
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
    details: { submissionId: parsed.submissionId, courseId: submission.courseId, score: normalized },
  });

  if (allReviews >= config.minReviews) {
    await db.projectSubmission.update({
      where: { id: parsed.submissionId },
      data: { status: "REVIEWED" },
    });

    // Auto-complete the PEER_REVIEW lesson for the submitter when enough reviews received
    if (submission.lessonId) {
      const lesson = await db.lesson.findUnique({
        where: { id: submission.lessonId },
        select: { id: true, type: true },
      });
      if (lesson?.type === "PEER_REVIEW") {
        await db.lessonProgress.upsert({
          where: { userId_lessonId: { userId: submission.userId, lessonId: submission.lessonId } },
          update: { completed: true, completedAt: new Date(), lastPingAt: new Date() },
          create: {
            userId: submission.userId,
            lessonId: submission.lessonId,
            completed: true,
            completedAt: new Date(),
          },
        });
        // Check if course is now complete
        const mod = await db.lesson.findUnique({
          where: { id: submission.lessonId },
          select: { module: { select: { courseId: true } } },
        });
        if (mod) {
          try {
            const { issueCertificate } = await import("@/lib/services/certificate-issuance");
            await issueCertificate({ userId: submission.userId, courseId: mod.module.courseId });
          } catch {
            // Best-effort: don't fail the review if certificate issuance has an issue
          }
        }
      }
    }
  }

  return review;
}

// ─── Get Reviews for Submission ────────────────────────

export async function getReviews(submissionId: string) {
  const { userId } = await requireSession();

  const submission = await db.projectSubmission.findUnique({
    where: { id: submissionId },
    select: { courseId: true, userId: true },
  });
  if (!submission) throw new Error("NOT_FOUND: Submission not found");

  const config = await getPeerReviewConfig(submission.courseId);
  const isAuthor = submission.userId === userId;
  const user = await getUserWithRoles(userId);
  const canSeeNames = user
    ? can(user, "review.config.manage") && can(user, "rubric.manage")
    : false;
  const hideNames = config.anonymous && !canSeeNames;

  const reviews = await db.peerReview.findMany({
    where: { submissionId },
    orderBy: { createdAt: "desc" },
    include: {
      reviewer: { select: { id: true, name: true, username: true } },
    },
  });

  if (hideNames) {
    return reviews.map((r) => ({ ...r, reviewer: { id: r.reviewerId, name: null, username: null } }));
  }
  void isAuthor;
  return reviews;
}

// ─── Review Reporting ──────────────────────────────────

export async function reportReview(input: { reviewId: string; reason: string }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "review.report")) throw new Error("FORBIDDEN: Review access required");

  const { allowed } = await checkRateLimit(`review-report:${user.id}`, RATE_LIMITS.FORM_SUBMIT);
  if (!allowed) throw new Error("RATE_LIMITED: You are reporting too quickly. Please wait a moment.");

  const parsed = reportReviewSchema.parse(input);

  const review = await db.peerReview.findUnique({
    where: { id: parsed.reviewId },
    select: {
      id: true,
      submissionId: true,
      reviewerId: true,
      reported: true,
      reportResolved: true,
      submission: { select: { userId: true, courseId: true, title: true } },
    },
  });
  if (!review) throw new Error("NOT_FOUND: Review not found");

  if (review.submission.userId !== session.user.id) {
    throw new Error("FORBIDDEN: Only the submission author can report a review");
  }
  if (review.reported && !review.reportResolved) {
    throw new Error("CONFLICT: This review has already been reported");
  }

  const updated = await db.peerReview.update({
    where: { id: parsed.reviewId },
    data: {
      reported: true,
      reportReason: parsed.reason,
      reportedAt: new Date(),
      reportResolved: false,
    },
  });

  const course = await db.course.findUnique({
    where: { id: review.submission.courseId },
    select: { instructorId: true, title: true },
  });

  if (course?.instructorId) {
    await createNotification({
      userId: course.instructorId,
      type: "peer_review_reported",
      title: "Peer Review Reported",
      body: `A student reported a review on "${review.submission.title}" in "${course.title}".`,
      link: `/dashboard/instructor/courses/${review.submission.courseId}/reviews`,
    });
  }

  await createAuditLog({
    actorUserId: session.user.id,
    action: "review.report",
    targetType: "PeerReview",
    targetId: parsed.reviewId,
    details: {
      submissionId: review.submissionId,
      courseId: review.submission.courseId,
      reviewerId: review.reviewerId,
    },
  });

  return { reported: updated.reported, reportResolved: updated.reportResolved };
}

export async function getReportedReviews(courseId?: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "review.report.resolve")) throw new Error("FORBIDDEN: Instructor/admin role required");

  if (courseId) {
    await assertCourseControl(session.user.id, courseId);
  } else {
    const isAdmin = can(user, "admin.settings.edit");
    if (!isAdmin) throw new Error("FORBIDDEN: Admin role required");
  }

  const where = {
    reported: true,
    reportResolved: false,
    ...(courseId ? { submission: { courseId } } : {}),
  };

  return db.peerReview.findMany({
    where,
    orderBy: { reportedAt: "desc" },
    include: {
      reviewer: { select: { id: true, name: true, username: true } },
      submission: {
        select: {
          id: true,
          title: true,
          courseId: true,
          userId: true,
          course: { select: { id: true, title: true, slug: true } },
        },
      },
    },
  });
}

export async function resolveReviewReport(input: { reviewId: string }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "review.report.resolve")) throw new Error("FORBIDDEN: Instructor/admin role required");

  const parsed = resolveReviewReportSchema.parse(input);

  const review = await db.peerReview.findUnique({
    where: { id: parsed.reviewId },
    select: {
      id: true,
      reported: true,
      reportResolved: true,
      submission: { select: { courseId: true } },
    },
  });
  if (!review) throw new Error("NOT_FOUND: Review not found");

  await assertCourseControl(session.user.id, review.submission.courseId);
  if (!review.reported || review.reportResolved) {
    throw new Error("CONFLICT: Review has no open report");
  }

  await db.peerReview.update({
    where: { id: parsed.reviewId },
    data: { reportResolved: true },
  });

  await createAuditLog({
    actorUserId: session.user.id,
    action: "review.report.resolve",
    targetType: "PeerReview",
    targetId: parsed.reviewId,
    details: { courseId: review.submission.courseId },
  });

  return { resolved: true };
}

// ─── Student Review Hub ────────────────────────────────

export interface ReviewHubPendingItem {
  id: string;
  title: string;
  submittedAt: Date;
  courseId: string;
  courseTitle: string;
  courseSlug: string;
  authorName: string;
  reviewCount: number;
  minReviews: number;
  deadlineDays: number | null;
  rubricCount: number;
  submissionStatus: string;
}

export interface ReviewHubMySubmission {
  id: string;
  title: string;
  submittedAt: Date;
  status: string;
  courseId: string;
  courseTitle: string;
  courseSlug: string;
  reviewCount: number;
  minReviews: number;
  averageScore: number | null;
}

export interface ReviewHubCourse {
  id: string;
  title: string;
  slug: string;
  hasSubmission: boolean;
}

export async function getMyReviewHub(lessonId?: string) {
  const { userId } = await requireReviewerSession();

  // If lessonId provided, scope to that lesson's course
  let courseIds: string[];
  let lessonConfig: { minReviews: number; anonymous: boolean; deadlineDays: number | null; eligibility: string } | null = null;
  let lessonRubricCount = 0;
  let linkedAssignmentLessonId: string | null = null;

  if (lessonId) {
    const lesson = await db.lesson.findUnique({
      where: { id: lessonId },
      select: { id: true, type: true, moduleId: true, peerReview: true, module: { select: { courseId: true } } },
    });
    if (!lesson || lesson.type !== "PEER_REVIEW") {
      return { pending: [], mySubmissions: [], courses: [] };
    }
    courseIds = [lesson.module.courseId];
    const pr = lesson.peerReview as Record<string, unknown> | null;
    if (pr) {
      lessonConfig = {
        minReviews: (pr.minReviews as number) ?? 3,
        anonymous: (pr.anonymous as boolean) ?? false,
        deadlineDays: (pr.deadlineDays as number) ?? null,
        eligibility: (pr.eligibility as string) ?? "ANY_ENROLLED",
      };
      linkedAssignmentLessonId = (pr.linkedAssignmentLessonId as string) ?? null;
    }
    lessonRubricCount = await db.rubricCriterion.count({ where: { lessonId } });
  } else {
    courseIds = (
      await db.enrollment.findMany({
        where: { userId, status: "ACTIVE" },
        select: { courseId: true },
      })
    ).map((e) => e.courseId);
  }

  if (courseIds.length === 0) {
    return { pending: [], mySubmissions: [], courses: [] };
  }

  // If linked to an assignment, find users who submitted it
  let linkedAssignmentSubmitterIds: Set<string> | null = null;
  if (linkedAssignmentLessonId) {
    const submitters = await db.projectSubmission.findMany({
      where: { lessonId: linkedAssignmentLessonId, courseId: { in: courseIds } },
      select: { userId: true },
    });
    linkedAssignmentSubmitterIds = new Set(submitters.map((s) => s.userId));
  }

  const [pendingSubmissions, mySubmissions, rubricCounts, configs, myOwnSubmissions, myAssignments] =
    await Promise.all([
      db.projectSubmission.findMany({
        where: lessonId
          ? { lessonId: linkedAssignmentLessonId ?? lessonId, courseId: { in: courseIds }, status: { in: ["SUBMITTED", "UNDER_REVIEW"] as const } }
          : { courseId: { in: courseIds }, status: { in: ["SUBMITTED", "UNDER_REVIEW"] as const } },
        select: {
          id: true,
          title: true,
          submittedAt: true,
          courseId: true,
          userId: true,
          lessonId: true,
          course: { select: { title: true, slug: true } },
          user: { select: { name: true } },
          reviews: { select: { reviewerId: true } },
        },
        orderBy: { submittedAt: "desc" },
      }),
      db.projectSubmission.findMany({
        where: lessonId
          ? { userId, lessonId: linkedAssignmentLessonId ?? lessonId, courseId: { in: courseIds } }
          : { userId, courseId: { in: courseIds } },
        select: {
          id: true,
          title: true,
          submittedAt: true,
          status: true,
          courseId: true,
          lessonId: true,
          course: { select: { id: true, title: true, slug: true } },
          reviews: { select: { score: true } },
        },
        orderBy: { submittedAt: "desc" },
      }),
      lessonId
        ? Promise.resolve([])
        : db.rubricCriterion.groupBy({
            by: ["courseId"],
            _count: { _all: true },
          }),
      lessonId
        ? Promise.resolve([])
        : db.peerReviewConfig.findMany({
            where: { courseId: { in: courseIds } },
            select: { courseId: true, minReviews: true, anonymous: true, deadlineDays: true, eligibility: true },
          }),
      db.projectSubmission.findMany({
        where: lessonId
          ? { userId, lessonId: linkedAssignmentLessonId ?? lessonId, courseId: { in: courseIds } }
          : { userId, courseId: { in: courseIds } },
        select: { courseId: true },
      }),
      db.peerReviewAssignment.findMany({
        where: {
          reviewerId: userId,
          submission: { courseId: { in: courseIds }, ...(lessonId ? { lessonId: linkedAssignmentLessonId ?? lessonId } : {}) },
        },
        select: { submissionId: true, dueAt: true },
      }),
    ]);

  const configByCourse = new Map(
    configs.map((c) => [
      c.courseId,
      { minReviews: c.minReviews, anonymous: c.anonymous, deadlineDays: c.deadlineDays, eligibility: c.eligibility },
    ])
  );

  const rubricCountByCourse = new Map(rubricCounts.map((r) => [r.courseId, r._count._all]));
  const capstoneSubmittedCourseIds = new Set(myOwnSubmissions.map((s) => s.courseId));
  const assignmentDueBy = new Map(myAssignments.map((a) => [a.submissionId, a.dueAt]));

  function getConfig(courseId: string) {
    if (lessonConfig) return lessonConfig;
    return configByCourse.get(courseId) ?? {
      minReviews: 3,
      anonymous: false,
      deadlineDays: null,
      eligibility: "ANY_ENROLLED",
    };
  }

  function getRubricCount(courseId: string) {
    if (lessonId) return lessonRubricCount;
    return rubricCountByCourse.get(courseId) ?? 0;
  }

  const now = new Date();

  const pending = pendingSubmissions
    .filter((s) => {
      const config = getConfig(s.courseId);
      if (s.user.name === undefined || s.userId === userId) return false;
      if (s.reviews.length >= config.minReviews) return false;
      if (s.reviews.some((r) => r.reviewerId === userId)) return false;
      if (config.eligibility === "CAPSTONE_SUBMITTED" && !capstoneSubmittedCourseIds.has(s.courseId)) return false;
      if (linkedAssignmentSubmitterIds && !linkedAssignmentSubmitterIds.has(s.userId)) return false;
      const dueAt = assignmentDueBy.get(s.id);
      if (config.deadlineDays && dueAt && dueAt < now) return false;
      return true;
    })
    .map((s) => {
      const config = getConfig(s.courseId);
      const reviewCount = s.reviews.length;
      const submissionStatus = reviewCount >= config.minReviews ? "REVIEWED" : reviewCount > 0 ? "UNDER_REVIEW" : "SUBMITTED";
      return {
        id: s.id,
        title: s.title,
        submittedAt: s.submittedAt,
        courseId: s.courseId,
        courseTitle: s.course.title,
        courseSlug: s.course.slug,
        authorName: s.user.name as string,
        reviewCount,
        minReviews: config.minReviews,
        deadlineDays: config.deadlineDays,
        rubricCount: getRubricCount(s.courseId),
        submissionStatus,
      };
    });

  const mySubmissionsView = mySubmissions.map((s) => {
    const scores = s.reviews.map((r) => r.score);
    const config = getConfig(s.courseId);
    return {
      id: s.id,
      title: s.title,
      submittedAt: s.submittedAt,
      status: s.status,
      courseId: s.course.id,
      courseTitle: s.course.title,
      courseSlug: s.course.slug,
      reviewCount: s.reviews.length,
      minReviews: config.minReviews,
      averageScore:
        scores.length > 0
          ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 100) / 100
          : null,
    };
  });

  const courses = await db.course.findMany({
    where: { id: { in: courseIds }, status: "PUBLISHED" },
    select: { id: true, title: true, slug: true },
    orderBy: { title: "asc" },
  });

  const submittedCourseIds = new Set(mySubmissions.map((s) => s.courseId));
  const enrollableCourses = courses.map((c) => ({
    id: c.id,
    title: c.title,
    slug: c.slug,
    hasSubmission: submittedCourseIds.has(c.id),
  }));

  return { pending, mySubmissions: mySubmissionsView, courses: enrollableCourses };
}

// ─── Reviewer Candidates ───────────────────────────────

export interface ReviewerCandidate {
  id: string;
  name: string;
  email: string;
}

export async function getReviewerCandidates(submissionId: string): Promise<ReviewerCandidate[]> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "rubric.manage")) throw new Error("FORBIDDEN: Instructor/admin role required");

  const submission = await db.projectSubmission.findUnique({
    where: { id: submissionId },
    select: { id: true, courseId: true, userId: true },
  });
  if (!submission) throw new Error("NOT_FOUND: Submission not found");

  const course = await db.course.findUnique({
    where: { id: submission.courseId },
    select: { instructorId: true },
  });
  if (course?.instructorId !== session.user.id && !can(user, "admin.settings.edit")) {
    throw new Error("FORBIDDEN: Must be course instructor or admin");
  }

  const [already, assignments, config] = await Promise.all([
    db.peerReview.findMany({ where: { submissionId }, select: { reviewerId: true } }),
    db.peerReviewAssignment.findMany({ where: { submissionId }, select: { reviewerId: true } }),
    getPeerReviewConfig(submission.courseId),
  ]);
  const excludedIds = new Set([
    submission.userId,
    ...already.map((r) => r.reviewerId),
    ...assignments.map((a) => a.reviewerId),
  ]);

  const enrolled = await db.enrollment.findMany({
    where: {
      courseId: submission.courseId,
      status: { in: ["ACTIVE", "COMPLETED"] },
    },
    select: {
      user: { select: { id: true, name: true, email: true } },
    },
  });

  let candidates = enrolled.filter((e) => !excludedIds.has(e.user.id));

  if (config.eligibility === "CAPSTONE_SUBMITTED") {
    const withSubmissions = await db.projectSubmission.findMany({
      where: { courseId: submission.courseId },
      select: { userId: true },
    });
    const submittedIds = new Set(withSubmissions.map((s) => s.userId));
    candidates = candidates.filter((e) => submittedIds.has(e.user.id));
  }

  return candidates
    .map((e) => ({
      id: e.user.id,
      name: e.user.name,
      email: e.user.email,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

// ─── Review Page Data (student writes a review) ────────

export interface ReviewPageSubmissionView {
  submissionId: string;
  title: string;
  description: string;
  submissionUrl: string;
  status: string;
  course: { title: string; slug: string };
  author: { name: string };
}

export async function getReviewPageData(submissionId: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "review.create")) throw new Error("FORBIDDEN: Review access required");

  const submission = await db.projectSubmission.findUnique({
    where: { id: submissionId },
    select: {
      id: true,
      title: true,
      description: true,
      submissionUrl: true,
      status: true,
      userId: true,
      courseId: true,
      lessonId: true,
      course: { select: { title: true, slug: true } },
      user: { select: { name: true } },
    },
  });
  if (!submission) throw new Error("NOT_FOUND: Submission not found");

  const isAuthor = submission.userId === session.user.id;
  const isInstructor = submission.course.slug !== "" && user
    ? can(user, "rubric.manage") &&
      (await db.course.findUnique({ where: { id: submission.courseId }, select: { instructorId: true } }))
        ?.instructorId === session.user.id
    : false;

  const enrollment = await db.enrollment.findUnique({
    where: { userId_courseId: { userId: session.user.id, courseId: submission.courseId } },
    select: { id: true, status: true },
  });

  const [criteria, config, assignment, ownSubmission] = await Promise.all([
    getCriteria(submission.courseId, submission.lessonId ?? undefined),
    getPeerReviewConfig(submission.courseId),
    db.peerReviewAssignment.findUnique({
      where: {
        submissionId_reviewerId: { submissionId, reviewerId: session.user.id },
      },
      select: { dueAt: true },
    }),
    db.projectSubmission.findFirst({
      where: { userId: session.user.id, courseId: submission.courseId },
      select: { id: true },
    }),
  ]);

  const existingReview = await db.peerReview.findUnique({
    where: { submissionId_reviewerId: { submissionId, reviewerId: session.user.id } },
    select: { feedback: true, score: true, rubricScores: true, createdAt: true },
  });

  const deadlinePassed = Boolean(
    config.deadlineDays && assignment?.dueAt && assignment.dueAt < new Date()
  );
  const eligibleForReview =
    config.eligibility !== "CAPSTONE_SUBMITTED" || Boolean(ownSubmission);

  const canReview =
    !isAuthor &&
    (enrollment?.status === "ACTIVE" || enrollment?.status === "COMPLETED") &&
    !existingReview &&
    !deadlinePassed &&
    eligibleForReview &&
    (submission.status === "SUBMITTED" || submission.status === "UNDER_REVIEW");

  const hideReviewerNames = config.anonymous && !isInstructor;

  return {
    submission: {
      submissionId: submission.id,
      title: submission.title,
      description: submission.description,
      submissionUrl: submission.submissionUrl,
      status: submission.status,
      course: submission.course,
      author: submission.user,
    } satisfies ReviewPageSubmissionView,
    isAuthor,
    rubricCriteria: criteria.map((c) => ({
      id: c.id,
      title: c.title,
      maxScore: c.maxScore,
      type: c.type,
      required: c.required,
    })),
    config,
    canReview,
    deadlinePassed,
    existingReview: existingReview
      ? {
          feedback: existingReview.feedback,
          score: existingReview.score,
          rubricScores: existingReview.rubricScores as Record<string, RubricAnswer>,
          createdAt: existingReview.createdAt,
        }
      : null,
    reviews: (
      await db.peerReview.findMany({
        where: { submissionId },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          reviewerId: true,
          feedback: true,
          score: true,
          reported: true,
          reportResolved: true,
          createdAt: true,
          reviewer: { select: { name: true } },
        },
      })
    ).map((r) => ({
      id: r.id,
      reviewerId: r.reviewerId,
      feedback: r.feedback,
      score: r.score,
      reported: r.reported,
      reportResolved: r.reportResolved,
      createdAt: r.createdAt,
      reviewer: { name: hideReviewerNames ? null : r.reviewer.name },
    })),
  };
}
