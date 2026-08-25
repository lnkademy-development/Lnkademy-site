import { db } from "@/lib/db";
import {
  getInstructorBadgeWeight,
  getInstructorStandingScoreMap,
} from "@/lib/services/badges";

// ─── Scoring Weights ────────────────────────────────────
// The instructor-standing weight (admin-tunable via PlatformSetting
// `instructor_badge_weight`) scales the four classic components down so the
// composite stays in [0, 1]: composite = (1-w) * classic + w * standing.
const WEIGHT_CATEGORY_AFFINITY = 0.35;
const WEIGHT_RECENCY = 0.25;
const WEIGHT_COMPLETION = 0.20;
const WEIGHT_POPULARITY = 0.20;

// ─── Recency Half-Life (days) ──────────────────────────
const RECENCY_HALF_LIFE_DAYS = 14;

// ─── Compute Scores for a Single User ──────────────────

export async function computeRecommendationScores(userId: string) {
  const now = new Date();

  // 1. Fetch user's enrollment data
  const enrollments = await db.enrollment.findMany({
    where: { userId, status: { in: ["ACTIVE", "COMPLETED"] } },
    include: {
      course: {
        select: {
          id: true,
          categoryId: true,
          enrolledCount: true,
          averageRating: true,
          createdAt: true,
        },
      },
    },
  });

  if (enrollments.length === 0) return [];

  // 2. Build category affinity map
  const categoryCounts = new Map<string, number>();
  const enrolledCourseIds = new Set<string>();
  const completedCourseIds = new Set<string>();

  for (const enr of enrollments) {
    enrolledCourseIds.add(enr.courseId);
    const catId = enr.course.categoryId;
    categoryCounts.set(catId, (categoryCounts.get(catId) ?? 0) + 1);
    if (enr.status === "COMPLETED") {
      completedCourseIds.add(enr.courseId);
    }
  }

  const totalEnrolled = enrollments.length;
  const totalCompleted = completedCourseIds.size;
  const completionRate = totalEnrolled > 0 ? totalCompleted / totalEnrolled : 0;

  // 3. Fetch all published courses NOT yet enrolled in
  const candidateCourses = await db.course.findMany({
    where: {
      status: "PUBLISHED",
      id: { notIn: Array.from(enrolledCourseIds) },
    },
    select: {
      id: true,
      categoryId: true,
      enrolledCount: true,
      averageRating: true,
      createdAt: true,
      instructorId: true,
    },
  });

  if (candidateCourses.length === 0) return [];

  // 3b. Instructor standing (badge-based) for the candidates' instructors,
  // normalized to [0,1] and weighted by the admin-tunable setting.
  const standingWeight = await getInstructorBadgeWeight();
  const instructorStandingMap = await getInstructorStandingScoreMap(
    candidateCourses.map((c) => c.instructorId)
  );

  // 4. Compute scores for each candidate
  const scores: Array<{
    courseId: string;
    categoryAffinity: number;
    recencyScore: number;
    completionSignal: number;
    popularityScore: number;
    instructorStanding: number;
    compositeScore: number;
  }> = [];

  // Max enrolled count for normalization
  const maxEnrolled = Math.max(
    1,
    ...candidateCourses.map((c) => c.enrolledCount)
  );

  for (const course of candidateCourses) {
    // Category affinity: fraction of user's enrolled courses in this category
    const catCount = categoryCounts.get(course.categoryId) ?? 0;
    const categoryAffinity = catCount / totalEnrolled;

    // Recency score: based on how recently the user enrolled in similar category courses
    // Find the most recent enrollment in this category
    const categoryEnrollments = enrollments.filter(
      (e) => e.course.categoryId === course.categoryId
    );
    let recencyScore = 0;
    if (categoryEnrollments.length > 0) {
      const mostRecent = categoryEnrollments.reduce((latest, e) =>
        e.enrolledAt > latest.enrolledAt ? e : latest
      );
      const daysSince = Math.max(
        0,
        (now.getTime() - mostRecent.enrolledAt.getTime()) / (1000 * 60 * 60 * 24)
      );
      // Exponential decay: 1.0 at 0 days, 0.5 at half-life
      recencyScore = Math.pow(0.5, daysSince / RECENCY_HALF_LIFE_DAYS);
    }

    // Completion signal: completion rate boosts recommendation strength
    const completionSignal = completionRate;

    // Popularity: normalized enrollment count
    const popularityScore = course.enrolledCount / maxEnrolled;

    // Instructor standing: badge-based reputation signal (normalized 0..1)
    const instructorStanding =
      instructorStandingMap.get(course.instructorId) ?? 0;

    // Composite score (classic components scaled by (1 - standing weight),
    // standing weighted by the admin-tunable `instructor_badge_weight`)
    const classicScore =
      WEIGHT_CATEGORY_AFFINITY * categoryAffinity +
      WEIGHT_RECENCY * recencyScore +
      WEIGHT_COMPLETION * completionSignal +
      WEIGHT_POPULARITY * popularityScore;

    const compositeScore =
      (1 - standingWeight) * classicScore + standingWeight * instructorStanding;

    scores.push({
      courseId: course.id,
      categoryAffinity,
      recencyScore,
      completionSignal,
      popularityScore,
      instructorStanding,
      compositeScore,
    });
  }

  // Sort by composite score descending
  scores.sort((a, b) => b.compositeScore - a.compositeScore);

  return scores;
}

// ─── Persist Scores ────────────────────────────────────

export async function recomputeAndPersistScores(userId: string) {
  const scores = await computeRecommendationScores(userId);
  const now = new Date();

  // Delete old scores for this user
  await db.recommendationScore.deleteMany({ where: { userId } });

  // Insert new scores (top 100 candidates)
  const topScores = scores.slice(0, 100);

  if (topScores.length === 0) return;

  await db.recommendationScore.createMany({
    data: topScores.map((s) => ({
      userId,
      courseId: s.courseId,
      categoryAffinity: s.categoryAffinity,
      recencyScore: s.recencyScore,
      completionSignal: s.completionSignal,
      popularityScore: s.popularityScore,
      instructorStanding: s.instructorStanding,
      compositeScore: s.compositeScore,
      computedAt: now,
    })),
  });
}

// ─── Read Scores ───────────────────────────────────────

export async function getRecommendedCourses(
  userId: string,
  limit: number = 20,
  excludeCourseIds: string[] = [],
) {
  const scores = await db.recommendationScore.findMany({
    where: {
      userId,
      ...(excludeCourseIds.length > 0 ? { courseId: { notIn: excludeCourseIds } } : {}),
    },
    include: {
      course: {
        include: {
          category: { select: { id: true, name: true, slug: true } },
          instructor: { select: { id: true, name: true } },
        },
      },
    },
    orderBy: { compositeScore: "desc" },
    take: limit,
  });

  return scores.map((s) => ({
    ...s.course,
    price: Number(s.course.price ?? 0),
    averageRating: Number(s.course.averageRating ?? 0),
    compositeScore: s.compositeScore,
    scoreBreakdown: {
      categoryAffinity: s.categoryAffinity,
      recencyScore: s.recencyScore,
      completionSignal: s.completionSignal,
      popularityScore: s.popularityScore,
      instructorStanding: s.instructorStanding,
    },
  }));
}
