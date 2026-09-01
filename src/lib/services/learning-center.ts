import type { HubProgressState, InstructorHubTrack, LearningLesson } from "@prisma/client";
import { db } from "@/lib/db";

export const BEGINNER_PROGRAM_SLUG = "instructor-success-basics";

/**
 * Track hierarchy used for content unlocking.
 * EXEMPT is a lateral track, not a higher level: exempt instructors skip the
 * foundational (BEGINNER) programs entirely and are treated as advanced.
 */
export const TRACK_RANK: Record<InstructorHubTrack, number> = {
  BEGINNER: 0,
  ADVANCED: 1,
  EXEMPT: 2,
};

export interface HubLessonProgressView {
  lessonId: string;
  state: HubProgressState;
  watchedDurationSec: number;
}

export interface HubProgramShape {
  slug: string;
  track: InstructorHubTrack;
  isCore?: boolean;
  modules: {
    title: string;
    isExemptSkippable: boolean;
    lessons: Pick<LearningLesson, "id" | "title" | "type" | "isRequired">[];
  }[];
}

export type HubAvailability = "available" | "comingSoon";

/**
 * Hub programs are now ALWAYS open to every instructor. There is no "locked"
 * state — a program is either available (PUBLISHED) or coming soon
 * (DRAFT / ARCHIVED, i.e. disabled by an admin).
 */
export function programAvailability(status: LearningProgramStatusLike): HubAvailability {
  return status === "PUBLISHED" ? "available" : "comingSoon";
}

type LearningProgramStatusLike = "DRAFT" | "PUBLISHED" | "ARCHIVED";

/** True when this user's track exempts them from a module's lessons. */
export function isExemptSkippedForUser(
  userTrack: InstructorHubTrack,
  moduleIsExemptSkippable: boolean,
): boolean {
  return userTrack === "EXEMPT" && moduleIsExemptSkippable;
}

/**
 * Compute the tracks whose programs this instructor may access.
 * - BEGINNER: the beginner track, plus ADVANCED once the beginner program is completed.
 * - ADVANCED: the advanced track.
 * - EXEMPT: exempt + advanced tracks (foundational content is skipped).
 */
export function computeUnlockedTracks(
  userTrack: InstructorHubTrack,
  programCompleted: Record<string, boolean>,
): InstructorHubTrack[] {
  switch (userTrack) {
    case "BEGINNER":
      return programCompleted[BEGINNER_PROGRAM_SLUG]
        ? ["BEGINNER", "ADVANCED"]
        : ["BEGINNER"];
    case "ADVANCED":
      return ["ADVANCED"];
    case "EXEMPT":
      return ["EXEMPT", "ADVANCED"];
  }
}

/**
 * A lesson is "done" for a user when it is COMPLETED or SKIPPED
 * (exempt-skipped lessons count as satisfied, never as blockers).
 */
export function isLessonDone(state: HubProgressState | undefined): boolean {
  return state === "COMPLETED" || state === "SKIPPED";
}

export interface ProgramCompletionSummary {
  requiredLessons: number;
  completedLessons: number;
  skippedLessons: number;
  completed: boolean;
}

/**
 * Count completion against the lessons that are actually required for THIS
 * user's track (exempt-skippable modules are excluded for EXEMPT users).
 */
export function summarizeProgramCompletion(
  program: HubProgramShape,
  userTrack: InstructorHubTrack,
  progressByLesson: Map<string, HubLessonProgressView>,
): ProgramCompletionSummary {
  let requiredLessons = 0;
  let completedLessons = 0;
  let skippedLessons = 0;

  for (const module of program.modules) {
    const exempt = isExemptSkippedForUser(userTrack, module.isExemptSkippable);
    for (const lesson of module.lessons) {
      // The whole exempt-skippable module is excluded for EXEMPT users.
      if (exempt) continue;
      // Optional lessons never count toward completion.
      if (!lesson.isRequired) continue;
      requiredLessons += 1;
      const state = progressByLesson.get(lesson.id)?.state;
      if (state === "COMPLETED") completedLessons += 1;
      if (state === "SKIPPED") skippedLessons += 1;
    }
  }

  return {
    requiredLessons,
    completedLessons,
    skippedLessons,
    completed: requiredLessons > 0 && requiredLessons === completedLessons + skippedLessons,
  };
}

/**
 * Count, per instructor, how many ADDITIONAL (non-core) hub programs they have
 * fully completed. Completing additional programs earns a bonus that boosts an
 * instructor's standing/visibility (in addition to the core roadmap).
 */
export async function getAdditionalProgramBonusMap(
  instructorIds: string[],
): Promise<Map<string, number>> {
  const map = new Map<string, number>(instructorIds.map((id) => [id, 0]));
  if (instructorIds.length === 0) return map;

  const [programs, progressRows] = await Promise.all([
    db.learningProgram.findMany({
      where: { status: "PUBLISHED", isCore: false },
      select: {
        id: true,
        modules: {
          select: { lessons: { where: { isRequired: true }, select: { id: true } } },
        },
      },
    }),
    db.instructorHubProgress.findMany({
      where: { userId: { in: instructorIds }, state: { in: ["COMPLETED", "SKIPPED"] } },
      select: { userId: true, lessonId: true },
    }),
  ]);

  const requiredByProgram = new Map<string, Set<string>>();
  for (const p of programs) {
    requiredByProgram.set(
      p.id,
      new Set(p.modules.flatMap((m) => m.lessons.map((l) => l.id))),
    );
  }

  const doneByUser = new Map<string, Set<string>>();
  for (const r of progressRows) {
    if (!doneByUser.has(r.userId)) doneByUser.set(r.userId, new Set());
    doneByUser.get(r.userId)!.add(r.lessonId);
  }

  for (const [programId, required] of requiredByProgram) {
    if (required.size === 0) continue;
    for (const instructorId of instructorIds) {
      const done = doneByUser.get(instructorId) ?? new Set();
      let complete = true;
      for (const lessonId of required) {
        if (!done.has(lessonId)) {
          complete = false;
          break;
        }
      }
      if (complete) map.set(instructorId, (map.get(instructorId) ?? 0) + 1);
    }
  }

  return map;
}
