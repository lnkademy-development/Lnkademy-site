import { db } from "@/lib/db";
import type { InstructorHubTrack, InstructorHubPolicy } from "@prisma/client";
import type { HubIntake } from "@/lib/validations/instructor";

export const HUB_TRACKS: InstructorHubTrack[] = ["BEGINNER", "ADVANCED", "EXEMPT"];

const DEFAULT_POLICY = {
  minYearsForAdvanced: 2,
  priorTeachingRequiredForAdvanced: true,
  courseCreationRequiredForAdvanced: true,
  publishedCoursesForExempt: 1,
};

/** Return the singleton policy, creating it with defaults if missing. */
export async function getOrCreateHubPolicy(): Promise<InstructorHubPolicy> {
  const existing = await db.instructorHubPolicy.findUnique({ where: { id: "singleton" } });
  if (existing) return existing;
  return db.instructorHubPolicy.create({
    data: { id: "singleton", ...DEFAULT_POLICY },
  });
}

export interface TrackDecision {
  track: InstructorHubTrack;
  reason: string;
}

/**
 * Policy-driven track assignment for a new instructor application.
 * Order of checks:
 *   1. EXEMPT   — applicant already has published course(s) on platform
 *                 at or above the policy threshold (documented exemption).
 *   2. ADVANCED — meets the advanced teaching + course-creation thresholds.
 *   3. BEGINNER — everyone else.
 * All thresholds are read from the DB policy, never hardcoded here.
 */
export function computeHubTrack(
  intake: HubIntake,
  policy: Pick<
    InstructorHubPolicy,
    | "minYearsForAdvanced"
    | "priorTeachingRequiredForAdvanced"
    | "courseCreationRequiredForAdvanced"
    | "publishedCoursesForExempt"
  >,
  publishedCourses: number,
): TrackDecision {
  if (publishedCourses >= policy.publishedCoursesForExempt) {
    return {
      track: "EXEMPT",
      reason: `Already has ${publishedCourses} published course(s) on the platform (exempt threshold is ${policy.publishedCoursesForExempt})`,
    };
  }

  const hasTeaching =
    !policy.priorTeachingRequiredForAdvanced ||
    intake.priorTeachingYears >= policy.minYearsForAdvanced;
  const hasCreation =
    !policy.courseCreationRequiredForAdvanced || intake.hasPriorCourseCreation;

  if (hasTeaching && hasCreation) {
    return {
      track: "ADVANCED",
      reason: `Meets advanced thresholds (${intake.priorTeachingYears} teaching year(s) vs min ${policy.minYearsForAdvanced}; prior course creation: ${intake.hasPriorCourseCreation ? "yes" : "no"})`,
    };
  }

  return {
    track: "BEGINNER",
    reason: "Does not meet advanced thresholds — assigned to the beginner track",
  };
}
