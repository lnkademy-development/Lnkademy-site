import type { HubProgressState, InstructorHubTrack, LearningLesson } from "@prisma/client";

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
  modules: {
    title: string;
    isExemptSkippable: boolean;
    lessons: Pick<LearningLesson, "id" | "title" | "type" | "isRequired">[];
  }[];
}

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
