"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { can, getUserWithRoles } from "@/lib/authorization";
import { createAuditLog } from "@/lib/services/audit";
import { createNotification } from "@/lib/services/notification";
import { submitProjectSchema } from "@/lib/validations/submission";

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
  title: string;
  description: string;
  submissionUrl: string;
}) {
  const { userId } = await requireStudentSession();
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

  const existingSubmission = await db.projectSubmission.findFirst({
    where: { userId, courseId: parsed.courseId },
    select: { id: true, status: true },
  });
  if (existingSubmission) {
    throw new Error("CONFLICT: You already have a submission for this course");
  }

  const submission = await db.projectSubmission.create({
    data: {
      courseId: parsed.courseId,
      userId,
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

// ─── Get Submissions for Course ────────────────────────

export async function getSubmissions(courseId: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "submission.view")) throw new Error("FORBIDDEN: Access denied");

  const course = await db.course.findUnique({ where: { id: courseId } });
  if (!course) throw new Error("NOT_FOUND: Course not found");

  const isInstructor = course.instructorId === session.user.id;
  const isAdmin = can(user, "admin.settings.edit");

  if (isInstructor || isAdmin) {
    return db.projectSubmission.findMany({
      where: { courseId },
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
    where: { userId: session.user.id, courseId },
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
