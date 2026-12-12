"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { getNumberSetting } from "@/lib/services/settings";
import { recomputeInstructorBadges } from "@/lib/services/badges";
import { requireEnrollment } from "@/actions/enrollment";
import { issueCourseCertificate } from "@/lib/certificates/issue-course-certificate";
import { enqueueRecommendationRecompute } from "@/lib/queue";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { createAuditLog } from "@/lib/services/audit";
import { watchPingSchema, markCompleteSchema } from "@/lib/validations/learning";

// ─── Get Course for Learning Player ────────────────────

async function tryIssueCertificate(userId: string, courseId: string) {
  try {
    const result = await issueCourseCertificate({ userId, courseId });
    if (result.issued) {
      enqueueRecommendationRecompute(userId).catch(console.error);
      const course = await db.course.findUnique({
        where: { id: courseId },
        select: { instructorId: true },
      });
      if (course) recomputeInstructorBadges(course.instructorId).catch(console.error);
    }
  } catch {
    // Certificate issuance is best-effort — don't fail the lesson completion
  }
}

export async function getCourseForLearning(slug: string) {
  const course = await db.course.findUnique({
    where: { slug },
    select: {
      id: true, title: true, slug: true, description: true,
      instructorId: true,
      instructor: { select: { id: true, name: true, username: true } },
      modules: {
        orderBy: { sortOrder: "asc" },
        select: {
          id: true, title: true, sortOrder: true,
          lessons: {
            orderBy: { sortOrder: "asc" },
            select: {
              id: true, title: true, type: true, videoUrl: true,
              videoDurationSec: true, content: true, isPreview: true,
              sortOrder: true,
              attachments: { select: { id: true, fileName: true, fileUrl: true, fileSize: true } },
            },
          },
        },
      },
    },
  });

  if (!course) throw new Error("NOT_FOUND: Course not found");

  const { userId } = await requireEnrollment(course.id);

  const progress = await db.lessonProgress.findMany({
    where: { userId, lesson: { module: { courseId: course.id } } },
    select: { lessonId: true, completed: true, watchedDurationSec: true },
  });

  const progressMap = new Map(progress.map((p) => [p.lessonId, p]));

  const modulesWithProgress = course.modules.map((mod) => ({
    ...mod,
    lessons: mod.lessons.map((lesson) => {
      const p = progressMap.get(lesson.id);
      return {
        ...lesson,
        completed: p?.completed ?? false,
        watchedDurationSec: p?.watchedDurationSec ?? 0,
      };
    }),
  }));

  const totalLessons = modulesWithProgress.reduce((sum, m) => sum + m.lessons.length, 0);
  const completedLessons = modulesWithProgress.reduce(
    (sum, m) => sum + m.lessons.filter((l) => l.completed).length, 0
  );
  const progressPercent = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;

  return {
    ...course,
    modules: modulesWithProgress,
    totalLessons,
    completedLessons,
    progressPercent,
    userId,
  };
}

// ─── Record Watch Ping (Anti-Cheat) ────────────────────

export async function recordWatchPing(input: {
  lessonId: string;
  currentPositionSec: number;
  durationSec: number;
}) {
  const parsed = watchPingSchema.parse(input);
  const { lessonId, currentPositionSec, durationSec } = parsed;

  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const userId = session.user.id;

  const { allowed } = await checkRateLimit(`watchPing:${userId}`, RATE_LIMITS.WATCH_PING);
  if (!allowed) throw new Error("RATE_LIMITED: Too many watch pings. Please wait.");

  const lesson = await db.lesson.findUnique({
    where: { id: lessonId },
    select: { id: true, moduleId: true, videoDurationSec: true },
  });
  if (!lesson) throw new Error("NOT_FOUND: Lesson not found");

  const module = await db.module.findUnique({
    where: { id: lesson.moduleId },
    select: { courseId: true },
  });
  if (!module) throw new Error("NOT_FOUND: Module not found");

  await requireEnrollment(module.courseId);

  const lessonCompletionThreshold = await getNumberSetting("lesson_completion_threshold", 80);

  const progress = await db.lessonProgress.upsert({
    where: { userId_lessonId: { userId, lessonId } },
    update: {},
    create: { userId, lessonId, watchedDurationSec: 0, completed: false },
  });

  if (progress.completed) {
    return { completed: true, watchedDurationSec: progress.watchedDurationSec, autoCompleted: false };
  }

  const lastPosition = progress.watchedDurationSec;
  const delta = currentPositionSec - lastPosition;

  if (delta <= 0) {
    return { completed: false, watchedDurationSec: progress.watchedDurationSec, autoCompleted: false };
  }

  const maxDelta = durationSec * 0.5;
  if (delta > maxDelta) {
    return { completed: false, watchedDurationSec: progress.watchedDurationSec, autoCompleted: false };
  }

  const effectiveDuration = durationSec > 0 ? durationSec : (lesson.videoDurationSec ?? durationSec);
  const newWatched = Math.min(lastPosition + delta, effectiveDuration);
  const watchPercent = effectiveDuration > 0 ? (newWatched / effectiveDuration) * 100 : 0;
  const shouldComplete = watchPercent >= lessonCompletionThreshold;

  const updated = await db.lessonProgress.update({
    where: { id: progress.id },
    data: {
      watchedDurationSec: newWatched,
      completed: shouldComplete,
      completedAt: shouldComplete && !progress.completed ? new Date() : progress.completedAt,
      lastPingAt: new Date(),
    },
  });

  const result = {
    completed: updated.completed,
    watchedDurationSec: updated.watchedDurationSec,
    autoCompleted: shouldComplete && !progress.completed,
  };

  if (result.autoCompleted) {
    await tryIssueCertificate(userId, module.courseId);
    await createAuditLog({
      actorUserId: userId,
      action: "lesson.complete.auto",
      targetType: "LessonProgress",
      targetId: lessonId,
      details: { courseId: module.courseId, watchedDurationSec: newWatched, watchPercent },
    });
  }

  return result;
}

// ─── Mark Lesson Complete (Manual) ─────────────────────

export async function markLessonComplete(input: { lessonId: string }) {
  const parsed = markCompleteSchema.parse(input);

  const lesson = await db.lesson.findUnique({
    where: { id: parsed.lessonId },
    select: { id: true, moduleId: true, videoDurationSec: true, type: true },
  });
  if (!lesson) throw new Error("NOT_FOUND: Lesson not found");
  if (lesson.type === "QUIZ") {
    throw new Error("CONFLICT: Quiz lessons can only be completed by passing the quiz");
  }
  if (lesson.type === "PEER_REVIEW") {
    throw new Error("CONFLICT: Peer review lessons are completed when your submission receives enough reviews");
  }

  const module = await db.module.findUnique({
    where: { id: lesson.moduleId },
    select: { courseId: true },
  });
  if (!module) throw new Error("NOT_FOUND: Module not found");

  await requireEnrollment(module.courseId);

  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const userId = session.user.id;

  const { allowed } = await checkRateLimit(`markComplete:${userId}`, RATE_LIMITS.WATCH_PING);
  if (!allowed) throw new Error("RATE_LIMITED: Too many completion requests. Please wait.");

  const effectiveDuration = lesson.videoDurationSec ?? 0;

  const updated = await db.lessonProgress.upsert({
    where: { userId_lessonId: { userId, lessonId: parsed.lessonId } },
    update: {
      completed: true,
      completedAt: new Date(),
      watchedDurationSec: effectiveDuration,
      lastPingAt: new Date(),
    },
    create: {
      userId,
      lessonId: parsed.lessonId,
      completed: true,
      completedAt: new Date(),
      watchedDurationSec: effectiveDuration,
    },
  });

  await tryIssueCertificate(userId, module.courseId);

  await createAuditLog({
    actorUserId: userId,
    action: "lesson.complete.manual",
    targetType: "LessonProgress",
    targetId: parsed.lessonId,
    details: { courseId: module.courseId, watchedDurationSec: updated.watchedDurationSec },
  });

  return { completed: true, watchedDurationSec: updated.watchedDurationSec };
}

// ─── Get Lesson Progress ───────────────────────────────

export async function getLessonProgress(lessonId: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) return null;

  const progress = await db.lessonProgress.findUnique({
    where: { userId_lessonId: { userId: session.user.id, lessonId } },
    select: { completed: true, watchedDurationSec: true, completedAt: true },
  });

  return progress ?? { completed: false, watchedDurationSec: 0, completedAt: null };
}
