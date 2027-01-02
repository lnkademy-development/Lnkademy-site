"use server";

import { auth } from "@/lib/auth";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { can, getUserWithRoles } from "@/lib/authorization";
import { createAuditLog } from "@/lib/services/audit";
import { createNotification } from "@/lib/services/notification";
import { submitProjectSchema, updateSubmissionSchema } from "@/lib/validations/submission";

// ─── Helpers ───────────────────────────────────────────

async function requireStudentSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "submission.create")) throw new Error("FORBIDDEN: Student role required");
  return { userId: session.user.id, user };
}

// ─── Submit Project ────────────────────────────────────

export async function submitProject(input: {
  courseId: string;
  lessonId?: string;
  title: string;
  description: string;
  submissionUrl: string;
}) {
  const { userId } = await requireStudentSession();

  // A submission is a write a student can repeat at machine speed; ten a
  // minute is far above what filling the form allows.
  const { allowed } = await checkRateLimit(`project-submit:${userId}`, RATE_LIMITS.FORM_SUBMIT);
  if (!allowed) throw new Error("RATE_LIMITED: You are submitting too quickly. Please wait a moment.");

  const parsed = submitProjectSchema.parse(input);

  const course = await db.course.findUnique({ where: { id: parsed.courseId } });
  if (!course) throw new Error("NOT_FOUND: Course not found");
  if (course.status !== "PUBLISHED") throw new Error("CONFLICT: Course is not published");

  const enrollment = await db.enrollment.findUnique({
    where: { userId_courseId: { userId, courseId: parsed.courseId } },
    select: { id: true, status: true },
  });
  if (!enrollment || (enrollment.status !== "ACTIVE" && enrollment.status !== "COMPLETED")) {
    throw new Error("FORBIDDEN: Must be enrolled in the course");
  }

  // For lesson-scoped submissions, check duplicate per user+lesson
  // For course-level submissions, check duplicate per user+course (existing behavior)
  if (parsed.lessonId) {
    const lesson = await db.lesson.findUnique({ where: { id: parsed.lessonId }, select: { type: true, moduleId: true } });
    if (!lesson || (lesson.type !== "PEER_REVIEW" && lesson.type !== "ASSIGNMENT")) {
      throw new Error("NOT_FOUND: Lesson not found or does not accept submissions");
    }
    const existingSubmission = await db.projectSubmission.findFirst({
      where: { userId, lessonId: parsed.lessonId },
      select: { id: true, status: true },
    });
    if (existingSubmission) {
      throw new Error("CONFLICT: You already have a submission for this lesson");
    }
  } else {
    const existingSubmission = await db.projectSubmission.findFirst({
      where: { userId, courseId: parsed.courseId },
      select: { id: true, status: true },
    });
    if (existingSubmission) {
      throw new Error("CONFLICT: You already have a submission for this course");
    }
  }

  const submission = await db.projectSubmission.create({
    data: {
      courseId: parsed.courseId,
      userId,
      lessonId: parsed.lessonId ?? null,
      title: parsed.title,
      description: parsed.description,
      submissionUrl: parsed.submissionUrl,
      status: "SUBMITTED",
    },
  });

  await createNotification({
    userId: course.instructorId,
    type: "project_submission_received",
    title: "New Project Submission",
    body: `A student has submitted a project for "${course.title}".`,
    link: `/courses/${course.slug}`,
  });

  await createAuditLog({
    actorUserId: userId,
    action: "submission.create",
    targetType: "ProjectSubmission",
    targetId: submission.id,
    details: { courseId: parsed.courseId, title: parsed.title },
  });

  return submission;
}

// ─── Check Assignment Submission Status ─────────────────

export async function hasSubmittedForLesson(input: { courseId: string; lessonId: string }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) return false;

  const submission = await db.projectSubmission.findFirst({
    where: { userId: session.user.id, courseId: input.courseId, lessonId: input.lessonId },
    select: { id: true },
  });
  return !!submission;
}

// ─── Get Submissions for Course ────────────────────────

export async function getSubmissions(courseId: string, lessonId?: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "submission.view")) throw new Error("FORBIDDEN: Access denied");

  const course = await db.course.findUnique({ where: { id: courseId } });
  if (!course) throw new Error("NOT_FOUND: Course not found");

  const isInstructor = course.instructorId === session.user.id;
  const isAdmin = can(user, "admin.settings.edit");

  const where = lessonId ? { courseId, lessonId } : { courseId };

  if (isInstructor || isAdmin) {
    return db.projectSubmission.findMany({
      where,
      orderBy: { submittedAt: "desc" },
      include: {
        user: { select: { id: true, name: true, username: true } },
        reviews: {
          include: {
            reviewer: { select: { id: true, name: true, username: true } },
          },
        },
      },
    });
  }

  return db.projectSubmission.findMany({
    where: { userId: session.user.id, ...where },
    orderBy: { submittedAt: "desc" },
    include: {
      reviews: {
        include: {
          reviewer: { select: { id: true, name: true, username: true } },
        },
      },
    },
  });
}

// ─── Get Single Submission ─────────────────────────────

export async function getSubmission(submissionId: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");

  const submission = await db.projectSubmission.findUnique({
    where: { id: submissionId },
    include: {
      user: { select: { id: true, name: true, username: true } },
      course: { select: { id: true, instructorId: true, slug: true } },
      reviews: {
        include: {
          reviewer: { select: { id: true, name: true, username: true } },
        },
      },
    },
  });
  if (!submission) throw new Error("NOT_FOUND: Submission not found");

  const isOwner = submission.userId === session.user.id;
  const isInstructor = submission.course.instructorId === session.user.id;
  const user = await getUserWithRoles(session.user.id);
  const isAdmin = user ? can(user, "admin.settings.edit") : false;

  if (!isOwner && !isInstructor && !isAdmin) {
    throw new Error("FORBIDDEN: Access denied");
  }

  return submission;
}

// ─── Update Submission ─────────────────────────────────

export async function updateSubmission(input: {
  submissionId: string;
  title: string;
  description: string;
  submissionUrl: string;
}) {
  const { userId } = await requireStudentSession();
  const parsed = updateSubmissionSchema.parse(input);

  const existing = await db.projectSubmission.findUnique({
    where: { id: parsed.submissionId },
    select: { id: true, userId: true, status: true },
  });
  if (!existing) throw new Error("NOT_FOUND: Submission not found");
  if (existing.userId !== userId) throw new Error("FORBIDDEN: You can only edit your own submission");
  if (existing.status !== "SUBMITTED") throw new Error("CONFLICT: Cannot edit a submission that is already under review");

  const submission = await db.projectSubmission.update({
    where: { id: parsed.submissionId },
    data: {
      title: parsed.title,
      description: parsed.description,
      submissionUrl: parsed.submissionUrl,
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "submission.update",
    targetType: "ProjectSubmission",
    targetId: submission.id,
    details: { title: parsed.title },
  });

  return submission;
}

// ─── Get My Submission for Lesson ──────────────────────

export async function getMySubmission(input: { courseId: string; lessonId: string }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) return null;

  const submission = await db.projectSubmission.findFirst({
    where: { userId: session.user.id, courseId: input.courseId, lessonId: input.lessonId },
    select: { id: true, title: true, description: true, submissionUrl: true, status: true, submittedAt: true },
  });
  return submission;
}
