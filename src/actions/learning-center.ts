"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { can, getUserWithRoles, hasRole } from "@/lib/authorization";
import { createAuditLog } from "@/lib/services/audit";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { getNumberSetting } from "@/lib/services/settings";
import {
  computeUnlockedTracks,
  summarizeProgramCompletion,
  isExemptSkippedForUser,
  isLessonDone,
  type HubLessonProgressView,
  type HubProgramShape,
} from "@/lib/services/learning-center";
import type { InstructorHubTrack } from "@prisma/client";
import {
  learningProgramUpsertSchema,
  learningProgramIdSchema,
  learningModuleUpsertSchema,
  learningModuleUpdateSchema,
  learningModuleIdSchema,
  learningLessonUpsertSchema,
  learningLessonUpdateSchema,
  learningLessonIdSchema,
  hubWatchPingSchema,
  hubMarkCompleteSchema,
  type HubWatchPingInput,
  type HubMarkCompleteInput,
  type LearningProgramUpsertInput,
  type LearningModuleUpdateInput,
  type LearningLessonUpdateInput,
} from "@/lib/validations/learning-center";
import { z } from "zod";

// ─── Session Helpers ───────────────────────────────────

async function requireInstructorSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!hasRole(user, "INSTRUCTOR")) throw new Error("FORBIDDEN: Instructor role required");
  return { userId: session.user.id, user };
}

async function requireAdminHubSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "instructor.hub.manage")) {
    throw new Error("FORBIDDEN: Admin role required");
  }
  return { userId: session.user.id, user };
}

// ─── Shared: progress map + unlock for an instructor ───

async function getLearnerContext(userId: string) {
  const profile = await db.instructorProfile.findUnique({
    where: { userId },
    select: { hubTrack: true },
  });
  return profile?.hubTrack ?? null;
}

async function getProgressMap(userId: string, programId?: string) {
  const rows = await db.instructorHubProgress.findMany({
    where: { userId, ...(programId ? { programId } : {}) },
    select: { lessonId: true, state: true, watchedDurationSec: true },
  });
  const map = new Map<string, HubLessonProgressView>();
  for (const r of rows) map.set(r.lessonId, { lessonId: r.lessonId, state: r.state, watchedDurationSec: r.watchedDurationSec });
  return map;
}

/** Persist SKIPPED rows for lessons exempted for this EXEMPT-track instructor. */
async function syncExemptSkips(
  userId: string,
  programId: string,
  modules: { id: string; isExemptSkippable: boolean; lessons: { id: string }[] }[],
  progressByLesson: Map<string, HubLessonProgressView>,
) {
  for (const module of modules) {
    if (!module.isExemptSkippable) continue;
    for (const lesson of module.lessons) {
      const existing = progressByLesson.get(lesson.id);
      if (existing?.state === "COMPLETED") continue;
      await db.instructorHubProgress.upsert({
        where: { userId_lessonId: { userId, lessonId: lesson.id } },
        update: { state: "SKIPPED", skippedAt: new Date() },
        create: {
          userId,
          programId,
          lessonId: lesson.id,
          state: "SKIPPED",
          skippedAt: new Date(),
        },
      });
    }
  }
}

/** A lesson may only be acted on when the instructor's track unlocks its program. */
async function requireLessonAccess(
  lessonId: string,
  userTrack: InstructorHubTrack,
  userId: string,
): Promise<string> {
  const lesson = await db.learningLesson.findUnique({
    where: { id: lessonId },
    select: {
      id: true,
      module: {
        select: {
          id: true,
          isExemptSkippable: true,
          program: { select: { id: true, track: true, status: true } },
        },
      },
    },
  });
  if (!lesson) throw new Error("NOT_FOUND: Lesson not found");

  if (isExemptSkippedForUser(userTrack, lesson.module.isExemptSkippable)) {
    throw new Error("FORBIDDEN: This lesson is exempted for your track");
  }

  const progressMap = await getProgressMap(userId, lesson.module.program.id);
  const program = await db.learningProgram.findUnique({
    where: { id: lesson.module.program.id },
    select: {
      slug: true,
      track: true,
      status: true,
      modules: {
        select: {
          title: true,
          isExemptSkippable: true,
          lessons: { select: { id: true, title: true, type: true, isRequired: true } },
        },
      },
    },
  });
  if (!program) throw new Error("NOT_FOUND: Program not found");

  const shape: HubProgramShape = {
    slug: program.slug,
    track: program.track,
    modules: program.modules,
  };
  const completion = summarizeProgramCompletion(shape, userTrack, progressMap);
  const unlocked = computeUnlockedTracks(userTrack, { [shape.slug]: completion.completed }).includes(
    shape.track,
  );

  const adminPreview =
    program.status !== "PUBLISHED" &&
    (await canViewUnpublished(userId));

  if (!unlocked && !adminPreview) throw new Error("FORBIDDEN: Program is not unlocked for you");
  if (program.status !== "PUBLISHED" && !adminPreview) {
    throw new Error("FORBIDDEN: Program is not published yet");
  }

  return lesson.module.program.id;
}

async function canViewUnpublished(userId: string): Promise<boolean> {
  const user = await getUserWithRoles(userId);
  return user ? can(user, "instructor.hub.manage") : false;
}

// ─── Instructor: Landing ───────────────────────────────

export async function getInstructorHubLanding() {
  const { userId, user } = await requireInstructorSession();

  const profile = await db.instructorProfile.findUnique({
    where: { userId },
    select: { hubTrack: true, hubTrackReason: true, hubTrackAssignedAt: true },
  });
  if (!profile?.hubTrack) {
    return {
      track: null,
      hubTrackReason: null,
      hubTrackAssignedAt: null,
      policy: null,
      unlockedTracks: [],
      programs: [],
      isAdminPreview: false,
    };
  }

  const isAdmin = can(user, "instructor.hub.manage");

  const [policy, programs, progressRows] = await Promise.all([
    db.instructorHubPolicy.findUnique({ where: { id: "singleton" } }),
    db.learningProgram.findMany({
      orderBy: { sortOrder: "asc" },
      select: {
        id: true,
        slug: true,
        title: true,
        description: true,
        thumbnailUrl: true,
        track: true,
        status: true,
        modules: {
          orderBy: { sortOrder: "asc" },
          select: {
            title: true,
            isExemptSkippable: true,
            lessons: {
              orderBy: { sortOrder: "asc" },
              select: { id: true, title: true, type: true, isRequired: true },
            },
          },
        },
      },
    }),
    db.instructorHubProgress.findMany({
      where: { userId },
      select: { lessonId: true, state: true, watchedDurationSec: true },
    }),
  ]);

  const progressMap = new Map<string, HubLessonProgressView>();
  for (const r of progressRows) {
    progressMap.set(r.lessonId, { lessonId: r.lessonId, state: r.state, watchedDurationSec: r.watchedDurationSec });
  }

  const completionBySlug: Record<string, boolean> = {};
  const summaries: Record<string, ReturnType<typeof summarizeProgramCompletion>> = {};
  for (const p of programs) {
    const shape: HubProgramShape = {
      slug: p.slug,
      track: p.track,
      modules: p.modules,
    };
    summaries[p.slug] = summarizeProgramCompletion(shape, profile.hubTrack, progressMap);
    completionBySlug[p.slug] = summaries[p.slug].completed;
  }

  const unlockedTracks = computeUnlockedTracks(profile.hubTrack, completionBySlug);
  const isUnlocked = (track: string) => (unlockedTracks as string[]).includes(track);

  // Base rank determines what is shown vs omitted vs teased as the next step.
  const baseRank: Record<string, number> = { BEGINNER: 0, ADVANCED: 1, EXEMPT: 2 };
  const userRank = baseRank[profile.hubTrack];

  const programViews = programs.map((p) => {
    const s = summaries[p.slug];
    let availability: "available" | "comingSoon" | "locked" = "locked";
    if (isUnlocked(p.track)) {
      availability = p.status === "PUBLISHED" ? "available" : "comingSoon";
    } else if (p.track === "ADVANCED" && profile.hubTrack === "BEGINNER") {
      availability = "locked";
    }
    const previewable = isAdmin && availability === "comingSoon";
    return {
      id: p.id,
      slug: p.slug,
      title: p.title,
      description: p.description,
      thumbnailUrl: p.thumbnailUrl,
      track: p.track,
      status: p.status,
      availability,
      previewable,
      moduleCount: p.modules.length,
      lessonCount: p.modules.reduce((n, m) => n + m.lessons.length, 0),
      completedLessons: s.completedLessons,
      requiredLessons: s.requiredLessons,
      skippedLessons: s.skippedLessons,
      completed: s.completed,
    };
  });

  return {
    track: profile.hubTrack,
    hubTrackReason: profile.hubTrackReason,
    hubTrackAssignedAt: profile.hubTrackAssignedAt,
    policy,
    unlockedTracks,
    programs: programViews,
    isAdminPreview: isAdmin,
  };
}

// ─── Instructor: Program Overview + Player Data ─────────

export async function getLearningProgram(slug: string) {
  const { userId, user } = await requireInstructorSession();
  const track = await getLearnerContext(userId);
  if (!track) {
    return { accessible: false as const, reason: "NO_TRACK" as const };
  }

  const program = await db.learningProgram.findUnique({
    where: { slug },
    select: {
      id: true,
      slug: true,
      title: true,
      description: true,
      thumbnailUrl: true,
      track: true,
      status: true,
      modules: {
        orderBy: { sortOrder: "asc" },
        select: {
          id: true,
          title: true,
          isExemptSkippable: true,
          lessons: {
            orderBy: { sortOrder: "asc" },
            select: {
              id: true,
              title: true,
              type: true,
              content: true,
              videoUrl: true,
              videoDurationSec: true,
              externalUrl: true,
              isRequired: true,
              sortOrder: true,
            },
          },
        },
      },
    },
  });
  if (!program) throw new Error("NOT_FOUND: Program not found");

  const progressMap = await getProgressMap(userId, program.id);
  const shape: HubProgramShape = {
    slug: program.slug,
    track: program.track,
    modules: program.modules,
  };
  const summary = summarizeProgramCompletion(shape, track, progressMap);
  const unlockedTracks = computeUnlockedTracks(track, { [program.slug]: summary.completed });
  const unlocked = (unlockedTracks as string[]).includes(program.track);
  const isAdmin = can(user, "instructor.hub.manage");

  if (!unlocked && !isAdmin) {
    return { accessible: false as const, reason: "LOCKED" as const };
  }
  if (program.status !== "PUBLISHED" && !isAdmin) {
    return { accessible: false as const, reason: "COMING_SOON" as const };
  }

  if (track === "EXEMPT") {
    await syncExemptSkips(
      userId,
      program.id,
      program.modules.map((m) => ({ id: m.id, isExemptSkippable: m.isExemptSkippable, lessons: m.lessons.map((l) => ({ id: l.id })) })),
      progressMap,
    );
    const refreshed = await getProgressMap(userId, program.id);
    progressMap.clear();
    for (const [k, v] of refreshed) progressMap.set(k, v);
  }

  const modulesView = program.modules.map((m) => ({
    id: m.id,
    title: m.title,
    isExemptSkippable: m.isExemptSkippable,
    exemptSkipped: isExemptSkippedForUser(track, m.isExemptSkippable),
    lessons: m.lessons.map((l) => {
      const p = progressMap.get(l.id);
      return {
        ...l,
        state: p?.state ?? "NOT_STARTED",
        watchedDurationSec: p?.watchedDurationSec ?? 0,
        completed: isLessonDone(p?.state),
        skipped: p?.state === "SKIPPED",
      };
    }),
  }));

  const allLessons = program.modules.flatMap((m) => m.lessons);
  const completedLessons = modulesView
    .flatMap((m) => m.lessons)
    .filter((l) => l.completed && !l.skipped).length;

  const hubCertificate = summary.completed
    ? await db.hubCertificate.findUnique({
        where: { userId_programId: { userId, programId: program.id } },
        select: { id: true, verificationCode: true, issuedAt: true, pdfUrl: true },
      })
    : null;

  return {
    accessible: true as const,
    preview: program.status !== "PUBLISHED",
    track: profileTrackLabel(track),
    program: {
      id: program.id,
      slug: program.slug,
      title: program.title,
      description: program.description,
      thumbnailUrl: program.thumbnailUrl,
      track: program.track,
      status: program.status,
      moduleCount: program.modules.length,
      lessonCount: allLessons.length,
      completedLessons,
      requiredLessons: summary.requiredLessons,
      skippedLessons: summary.skippedLessons,
      completed: summary.completed,
      hubCertificate,
      modules: modulesView,
    },
  };
}

function profileTrackLabel(track: string): string {
  return track;
}

// ─── Instructor: Rigorous Lesson Progress ──────────────

export async function recordHubWatchPing(input: HubWatchPingInput) {
  const parsed = hubWatchPingSchema.parse(input);
  const { lessonId, currentPositionSec, durationSec } = parsed;

  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const userId = session.user.id;

  const { allowed } = await checkRateLimit(`hubWatchPing:${userId}`, RATE_LIMITS.WATCH_PING);
  if (!allowed) throw new Error("RATE_LIMITED: Too many watch pings. Please wait.");

  const track = await getLearnerContext(userId);
  if (!track) throw new Error("FORBIDDEN: No instructor track assigned");
  const programId = await requireLessonAccess(lessonId, track, userId);

  const lesson = await db.learningLesson.findUnique({
    where: { id: lessonId },
    select: { videoDurationSec: true },
  });
  if (!lesson) throw new Error("NOT_FOUND: Lesson not found");

  const threshold = await getNumberSetting("lesson_completion_threshold", 80);

  const progress = await db.instructorHubProgress.upsert({
    where: { userId_lessonId: { userId, lessonId } },
    update: {},
    create: { userId, programId, lessonId, watchedDurationSec: 0, state: "IN_PROGRESS" },
  });

  if (progress.state === "COMPLETED" || progress.state === "SKIPPED") {
    return { completed: true, watchedDurationSec: progress.watchedDurationSec, autoCompleted: false };
  }

  // At this point the row is NOT_STARTED or IN_PROGRESS (never already completed).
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
  const shouldComplete = watchPercent >= threshold;

  const updated = await db.instructorHubProgress.update({
    where: { id: progress.id },
    data: {
      watchedDurationSec: newWatched,
      state: shouldComplete ? "COMPLETED" : "IN_PROGRESS",
      completedAt: shouldComplete ? new Date() : progress.completedAt,
      lastPingAt: new Date(),
    },
  });

  const result = {
    completed: updated.state === "COMPLETED",
    watchedDurationSec: updated.watchedDurationSec,
    autoCompleted: shouldComplete,
  };

  if (result.autoCompleted) {
    await createAuditLog({
      actorUserId: userId,
      action: "hub.lesson.complete.auto",
      targetType: "InstructorHubProgress",
      targetId: lessonId,
      details: { programId, watchedDurationSec: newWatched, watchPercent },
    });

    await issueHubCertificateBestEffort(userId, programId);
  }

  return result;
}

export async function markHubLessonComplete(input: HubMarkCompleteInput) {
  const parsed = hubMarkCompleteSchema.parse(input);
  const { lessonId } = parsed;

  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const userId = session.user.id;

  const track = await getLearnerContext(userId);
  if (!track) throw new Error("FORBIDDEN: No instructor track assigned");
  const programId = await requireLessonAccess(lessonId, track, userId);

  const { allowed } = await checkRateLimit(`hubMarkComplete:${userId}`, RATE_LIMITS.WATCH_PING);
  if (!allowed) throw new Error("RATE_LIMITED: Too many completion requests. Please wait.");

  const lesson = await db.learningLesson.findUnique({
    where: { id: lessonId },
    select: { videoDurationSec: true },
  });
  if (!lesson) throw new Error("NOT_FOUND: Lesson not found");

  const effectiveDuration = lesson.videoDurationSec ?? 0;

  const updated = await db.instructorHubProgress.upsert({
    where: { userId_lessonId: { userId, lessonId } },
    update: {
      state: "COMPLETED",
      completedAt: new Date(),
      watchedDurationSec: effectiveDuration,
      lastPingAt: new Date(),
    },
    create: {
      userId,
      programId,
      lessonId,
      state: "COMPLETED",
      completedAt: new Date(),
      watchedDurationSec: effectiveDuration,
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "hub.lesson.complete.manual",
    targetType: "InstructorHubProgress",
    targetId: lessonId,
    details: { programId, watchedDurationSec: updated.watchedDurationSec },
  });

  await issueHubCertificateBestEffort(userId, programId);

  return { completed: true, watchedDurationSec: updated.watchedDurationSec };
}

/**
 * Best-effort program certificate issuance — never blocks the lesson flow
 * even if certificate generation or storage fails.
 */
async function issueHubCertificateBestEffort(userId: string, programId: string) {
  try {
    const { tryIssueHubProgramCertificate } = await import("@/actions/hub-certificates");
    await tryIssueHubProgramCertificate(userId, programId);
  } catch (e) {
    console.error("[learning-center] hub certificate issuance failed:", e);
  }
}

export async function getHubLessonProgress(lessonId: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) return null;

  const progress = await db.instructorHubProgress.findUnique({
    where: { userId_lessonId: { userId: session.user.id, lessonId } },
    select: { state: true, watchedDurationSec: true, completedAt: true },
  });

  return progress ?? { state: "NOT_STARTED", watchedDurationSec: 0, completedAt: null };
}

// ─── Admin: Program CRUD ───────────────────────────────

export async function getAdminHubPrograms() {
  await requireAdminHubSession();

  return db.learningProgram.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    select: {
      id: true,
      slug: true,
      title: true,
      description: true,
      track: true,
      status: true,
      sortOrder: true,
      updatedAt: true,
      _count: {
        select: { modules: true },
      },
      modules: { select: { _count: { select: { lessons: true } } } },
    },
  });
}

function normalizeUrl(url: string | undefined): string | null {
  return url && url.length > 0 ? url : null;
}

export async function createLearningProgram(input: LearningProgramUpsertInput) {
  const { userId } = await requireAdminHubSession();
  const parsed = learningProgramUpsertSchema.parse(input);

  try {
    const program = await db.learningProgram.create({
      data: {
        slug: parsed.slug,
        title: parsed.title,
        description: parsed.description,
        track: parsed.track,
        status: parsed.status,
        thumbnailUrl: normalizeUrl(parsed.thumbnailUrl),
        sortOrder: parsed.sortOrder,
      },
    });

    await createAuditLog({
      actorUserId: userId,
      action: "hub.program.create",
      targetType: "LearningProgram",
      targetId: program.id,
      details: { slug: parsed.slug, title: parsed.title, track: parsed.track },
    });

    return program;
  } catch (err: unknown) {
    if (isUniqueViolation(err)) throw new Error("CONFLICT: A program with this slug already exists");
    throw err;
  }
}

export async function updateLearningProgram(id: string, input: LearningProgramUpsertInput) {
  const { userId } = await requireAdminHubSession();
  const parsedId = learningProgramIdSchema.parse({ id });
  const parsed = learningProgramUpsertSchema.parse(input);

  const program = await db.learningProgram.update({
    where: { id: parsedId.id },
    data: {
      slug: parsed.slug,
      title: parsed.title,
      description: parsed.description,
      track: parsed.track,
      status: parsed.status,
      thumbnailUrl: normalizeUrl(parsed.thumbnailUrl),
      sortOrder: parsed.sortOrder,
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "hub.program.update",
    targetType: "LearningProgram",
    targetId: parsedId.id,
    details: { slug: parsed.slug, title: parsed.title },
  });

  return program;
}

export async function setLearningProgramStatus(id: string, status: "DRAFT" | "PUBLISHED" | "ARCHIVED") {
  const { userId } = await requireAdminHubSession();
  const parsedId = learningProgramIdSchema.parse({ id });

  const program = await db.learningProgram.update({
    where: { id: parsedId.id },
    data: { status },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "hub.program.status",
    targetType: "LearningProgram",
    targetId: parsedId.id,
    details: { status },
  });

  return program;
}

export async function deleteLearningProgram(id: string) {
  const { userId } = await requireAdminHubSession();
  const parsedId = learningProgramIdSchema.parse({ id });

  await db.learningProgram.delete({ where: { id: parsedId.id } });

  await createAuditLog({
    actorUserId: userId,
    action: "hub.program.delete",
    targetType: "LearningProgram",
    targetId: parsedId.id,
    details: {},
  });
}

export async function getLearningProgramForEdit(id: string) {
  await requireAdminHubSession();

  const program = await db.learningProgram.findUnique({
    where: { id },
    select: {
      id: true,
      slug: true,
      title: true,
      description: true,
      thumbnailUrl: true,
      track: true,
      status: true,
      sortOrder: true,
      modules: {
        orderBy: { sortOrder: "asc" },
        select: {
          id: true,
          title: true,
          isExemptSkippable: true,
          sortOrder: true,
          lessons: {
            orderBy: { sortOrder: "asc" },
            select: {
              id: true,
              title: true,
              type: true,
              content: true,
              videoUrl: true,
              videoDurationSec: true,
              externalUrl: true,
              isRequired: true,
              sortOrder: true,
            },
          },
        },
      },
    },
  });
  if (!program) throw new Error("NOT_FOUND: Program not found");
  return program;
}

// ─── Admin: Module CRUD ────────────────────────────────

export async function createLearningModule(input: z.input<typeof learningModuleUpsertSchema>) {
  const { userId } = await requireAdminHubSession();
  const parsed = learningModuleUpsertSchema.parse(input);

  const maxSort = await db.learningModule.aggregate({
    where: { programId: parsed.programId },
    _max: { sortOrder: true },
  });

  const module = await db.learningModule.create({
    data: {
      programId: parsed.programId,
      title: parsed.title,
      isExemptSkippable: parsed.isExemptSkippable,
      sortOrder: parsed.sortOrder ?? (maxSort._max.sortOrder ?? 0) + 1,
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "hub.module.create",
    targetType: "LearningModule",
    targetId: module.id,
    details: { programId: parsed.programId, title: parsed.title },
  });

  return module;
}

export async function updateLearningModule(input: LearningModuleUpdateInput) {
  const { userId } = await requireAdminHubSession();
  const parsed = learningModuleUpdateSchema.parse(input);

  const module = await db.learningModule.update({
    where: { id: parsed.id },
    data: {
      ...(parsed.title !== undefined && { title: parsed.title }),
      ...(parsed.isExemptSkippable !== undefined && { isExemptSkippable: parsed.isExemptSkippable }),
      ...(parsed.sortOrder !== undefined && { sortOrder: parsed.sortOrder }),
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "hub.module.update",
    targetType: "LearningModule",
    targetId: parsed.id,
    details: { title: parsed.title, isExemptSkippable: parsed.isExemptSkippable },
  });

  return module;
}

export async function deleteLearningModule(id: string) {
  const { userId } = await requireAdminHubSession();
  const parsedId = learningModuleIdSchema.parse({ id });

  await db.learningModule.delete({ where: { id: parsedId.id } });

  await createAuditLog({
    actorUserId: userId,
    action: "hub.module.delete",
    targetType: "LearningModule",
    targetId: parsedId.id,
    details: {},
  });
}

// ─── Admin: Lesson CRUD ────────────────────────────────

export async function createLearningLesson(input: z.input<typeof learningLessonUpsertSchema>) {
  const { userId } = await requireAdminHubSession();
  const parsed = learningLessonUpsertSchema.parse(input);

  const maxSort = await db.learningLesson.aggregate({
    where: { moduleId: parsed.moduleId },
    _max: { sortOrder: true },
  });

  const lesson = await db.learningLesson.create({
    data: {
      moduleId: parsed.moduleId,
      title: parsed.title,
      type: parsed.type,
      content: parsed.content,
      videoUrl: normalizeUrl(parsed.videoUrl),
      videoDurationSec: parsed.videoDurationSec,
      externalUrl: normalizeUrl(parsed.externalUrl),
      isRequired: parsed.isRequired,
      sortOrder: parsed.sortOrder ?? (maxSort._max.sortOrder ?? 0) + 1,
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "hub.lesson.create",
    targetType: "LearningLesson",
    targetId: lesson.id,
    details: { moduleId: parsed.moduleId, title: parsed.title, type: parsed.type },
  });

  return lesson;
}

export async function updateLearningLesson(input: LearningLessonUpdateInput) {
  const { userId } = await requireAdminHubSession();
  const parsed = learningLessonUpdateSchema.parse(input);

  const lesson = await db.learningLesson.update({
    where: { id: parsed.id },
    data: {
      ...(parsed.title !== undefined && { title: parsed.title }),
      ...(parsed.type !== undefined && { type: parsed.type }),
      ...(parsed.content !== undefined && { content: parsed.content }),
      ...(parsed.videoUrl !== undefined && { videoUrl: normalizeUrl(parsed.videoUrl) }),
      ...(parsed.videoDurationSec !== undefined && { videoDurationSec: parsed.videoDurationSec }),
      ...(parsed.externalUrl !== undefined && { externalUrl: normalizeUrl(parsed.externalUrl) }),
      ...(parsed.isRequired !== undefined && { isRequired: parsed.isRequired }),
      ...(parsed.sortOrder !== undefined && { sortOrder: parsed.sortOrder }),
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "hub.lesson.update",
    targetType: "LearningLesson",
    targetId: parsed.id,
    details: { title: parsed.title, type: parsed.type },
  });

  return lesson;
}

export async function deleteLearningLesson(id: string) {
  const { userId } = await requireAdminHubSession();
  const parsedId = learningLessonIdSchema.parse({ id });

  await db.learningLesson.delete({ where: { id: parsedId.id } });

  await createAuditLog({
    actorUserId: userId,
    action: "hub.lesson.delete",
    targetType: "LearningLesson",
    targetId: parsedId.id,
    details: {},
  });
}

// ─── Helpers ───────────────────────────────────────────

function isUniqueViolation(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: string }).code === "P2002"
  );
}
