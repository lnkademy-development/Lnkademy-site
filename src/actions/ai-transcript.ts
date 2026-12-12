"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { can, getUserWithRoles } from "@/lib/authorization";
import { createAuditLog } from "@/lib/services/audit";
import { isCourseAiEnabled, isUserAiEligible } from "@/lib/services/ai";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";

// ─── Session Helpers ─────────────────────────────────────

async function requireInstructorSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "course.create"))
    throw new Error("FORBIDDEN: Instructor role required");
  return { userId: session.user.id, user };
}

async function requireAdminSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "admin.settings.edit"))
    throw new Error("FORBIDDEN: Admin role required");
  return { userId: session.user.id, user };
}

// ─── Instructor: Upload Transcript ───────────────────────

export async function uploadCourseTranscript(input: {
  courseId: string;
  transcript: string;
  language?: "EN" | "AR";
  segments?: { start: number; end: number; text: string }[];
}) {
  const { userId, user } = await requireInstructorSession();

  if (!(await isCourseAiEnabled(input.courseId))) {
    throw new Error("FORBIDDEN: AI not enabled for this course");
  }

  const course = await db.course.findUnique({
    where: { id: input.courseId },
    select: { instructorId: true },
  });
  if (!course) throw new Error("NOT_FOUND: Course not found");
  if (course.instructorId !== userId)
    throw new Error("FORBIDDEN: Not the course instructor");

  const { allowed } = await checkRateLimit(
    `transcript:${userId}`,
    RATE_LIMITS.ADMIN_ACTION,
  );
  if (!allowed)
    throw new Error("RATE_LIMITED: Too many requests. Please wait.");

  const lang = input.language ?? "EN";

  const transcript = await db.courseTranscript.upsert({
    where: {
      courseId_language: { courseId: input.courseId, language: lang },
    },
    update: {
      transcript: input.transcript,
      segments: input.segments ?? undefined,
      processingStatus: "COMPLETED",
      source: "MANUAL",
      uploadedById: userId,
    },
    create: {
      courseId: input.courseId,
      language: lang,
      transcript: input.transcript,
      segments: input.segments ?? undefined,
      processingStatus: "COMPLETED",
      source: "MANUAL",
      uploadedById: userId,
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "course.transcript.upload",
    targetType: "CourseTranscript",
    targetId: transcript.id,
    details: {
      courseId: input.courseId,
      language: lang,
      segmentCount: input.segments?.length ?? 0,
    },
  });

  return transcript;
}

// ─── Instructor: Remove Transcript ───────────────────────

export async function deleteCourseTranscript(input: {
  courseId: string;
  language?: "EN" | "AR";
}) {
  const { userId } = await requireInstructorSession();

  const course = await db.course.findUnique({
    where: { id: input.courseId },
    select: { instructorId: true },
  });
  if (!course) throw new Error("NOT_FOUND: Course not found");
  if (course.instructorId !== userId)
    throw new Error("FORBIDDEN: Not the course instructor");

  const lang = input.language ?? "EN";

  const existing = await db.courseTranscript.findUnique({
    where: {
      courseId_language: { courseId: input.courseId, language: lang },
    },
  });
  if (!existing) throw new Error("NOT_FOUND: Transcript not found");

  await db.courseTranscript.delete({ where: { id: existing.id } });

  await createAuditLog({
    actorUserId: userId,
    action: "course.transcript.delete",
    targetType: "CourseTranscript",
    targetId: existing.id,
    details: { courseId: input.courseId, language: lang },
  });

  return { id: existing.id };
}

// ─── Read Transcript (enrolled user or owner) ────────────

export async function getCourseTranscript(courseId: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");

  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");

  if (!(await isCourseAiEnabled(courseId))) {
    return null;
  }

  const course = await db.course.findUnique({
    where: { id: courseId },
    select: { instructorId: true, language: true },
  });
  if (!course) throw new Error("NOT_FOUND: Course not found");

  const isOwner = course.instructorId === session.user.id;
  const isAdmin = can(user, "admin.settings.edit");

  if (!isOwner && !isAdmin) {
    // AI eligibility (a purchased entitlement) is not an access grant on its
    // own: the transcript is course content, so the reader must still be an
    // active/completed student of this specific course.
    const enrollment = await db.enrollment.findUnique({
      where: {
        userId_courseId: { userId: session.user.id, courseId },
      },
      select: { status: true },
    });
    if (
      !enrollment ||
      (enrollment.status !== "ACTIVE" && enrollment.status !== "COMPLETED")
    ) {
      throw new Error("FORBIDDEN: Not enrolled in this course");
    }

    const { eligible } = await isUserAiEligible(session.user.id, courseId);
    if (!eligible) {
      throw new Error("FORBIDDEN: AI not available for this course");
    }
  }

  const transcript = await db.courseTranscript.findFirst({
    where: { courseId, language: course.language },
    orderBy: { updatedAt: "desc" },
  });

  return transcript;
}

// ─── Admin: Force Processing Status ──────────────────────

export async function forceTranscriptStatus(input: {
  transcriptId: string;
  status: "NOT_STARTED" | "QUEUED" | "PROCESSING" | "COMPLETED" | "FAILED";
}) {
  const { userId } = await requireAdminSession();

  const transcript = await db.courseTranscript.findUnique({
    where: { id: input.transcriptId },
  });
  if (!transcript)
    throw new Error("NOT_FOUND: Transcript not found");

  const updated = await db.courseTranscript.update({
    where: { id: input.transcriptId },
    data: { processingStatus: input.status },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "admin.transcript.status",
    targetType: "CourseTranscript",
    targetId: input.transcriptId,
    details: { courseId: transcript.courseId, status: input.status },
  });

  return updated;
}
