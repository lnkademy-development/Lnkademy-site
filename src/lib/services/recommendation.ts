import { db } from "@/lib/db";
import {
  getInstructorBadgeWeight,
  getInstructorStandingScoreMap,
} from "@/lib/services/badges";
import { isFeatureEnabled } from "@/lib/services/feature-flags";

// ─── Internal Types ──────────────────────────────────────

interface CandidateCourse {
  id: string;
  categoryId: string;
  enrolledCount: number;
  averageRating: number | null;
  createdAt: Date;
  instructorId: string;
}

interface EnrollmentWithCourse {
  courseId: string;
  status: string;
  enrolledAt: Date;
  course: {
    id: string;
    categoryId: string;
    enrolledCount: number;
    averageRating: number | null;
    createdAt: Date;
  };
}

interface ScoreResult {
  courseId: string;
  categoryAffinity: number;
  recencyScore: number;
  completionSignal: number;
  popularityScore: number;
  ratingScore: number;
  sponsoredBoost: number;
  categoryPopularity: number;
  instructorStanding: number;
  compositeScore: number;
}

// ─── Scoring Weights (personalized — user has enrollments) ──
const WEIGHT_CATEGORY_AFFINITY = 0.25;
const WEIGHT_RECENCY = 0.18;
const WEIGHT_COMPLETION = 0.12;
const WEIGHT_POPULARITY = 0.15;
const WEIGHT_RATING = 0.10;
const WEIGHT_CATEGORY_POPULARITY = 0.05;
const WEIGHT_SPONSORED = 0.05;

// ─── Cold-Start Weights (no enrollments — quality + popularity) ──
const COLD_WEIGHT_POPULARITY = 0.30;
const COLD_WEIGHT_RATING = 0.25;
const COLD_WEIGHT_CATEGORY_POPULARITY = 0.15;
const COLD_WEIGHT_SPONSORED = 0.15;
const COLD_WEIGHT_RECENCY = 0.10;
const COLD_WEIGHT_INSTRUCTOR_STANDING = 0.05;

// ─── Recency Half-Life (days) ──────────────────────────
const RECENCY_HALF_LIFE_DAYS = 14;

// ─── Sponsored Boost Cap ───────────────────────────────
// Maximum boost a sponsored course can receive (prevents domination)
const SPONSORED_BOOST_CAP = 0.15;

// ─── Cold-Start Detection ──────────────────────────────
const COLD_START_ENROLLMENT_THRESHOLD = 0;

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

  const isColdStart = enrollments.length <= COLD_START_ENROLLMENT_THRESHOLD;

  // 2. Fetch all published courses (exclude already enrolled for personalized; include all for cold-start)
  const candidateWhere = isColdStart
    ? { status: "PUBLISHED" as const }
    : {
        status: "PUBLISHED" as const,
        id: { notIn: enrollments.map((e) => e.courseId) },
      };

  const candidateCourses = await db.course.findMany({
    where: candidateWhere,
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

  // 3. Fetch active sponsored placements for boost signal
  const websiteAdsEnabled = await isFeatureEnabled("advertising_website_enabled");
  const activeSponsoredCourseIds = new Set<string>();
  if (websiteAdsEnabled) {
    const sponsoredPlacements = await db.sponsoredPlacement.findMany({
      where: { startDate: { lte: now }, endDate: { gte: now } },
      select: { courseId: true },
    });
    for (const sp of sponsoredPlacements) activeSponsoredCourseIds.add(sp.courseId);
  }

  // 4. Instructor standing (badge-based) for candidates
  const standingWeight = await getInstructorBadgeWeight();
  const instructorStandingMap = await getInstructorStandingScoreMap(
    candidateCourses.map((c) => c.instructorId)
  );

  // 5. Compute category popularity (total enrollments per category across all published courses)
  const categoryEnrollmentMap = new Map<string, number>();
  for (const c of candidateCourses) {
    categoryEnrollmentMap.set(
      c.categoryId,
      (categoryEnrollmentMap.get(c.categoryId) ?? 0) + c.enrolledCount
    );
  }
  const maxCategoryPopularity = Math.max(1, ...categoryEnrollmentMap.values());

  // 6. Max enrolled count for normalization
  const maxEnrolled = Math.max(1, ...candidateCourses.map((c) => c.enrolledCount));

  if (isColdStart) {
    return computeColdStartScores(
      candidateCourses,
      activeSponsoredCourseIds,
      instructorStandingMap,
      categoryEnrollmentMap,
      maxCategoryPopularity,
      maxEnrolled,
      standingWeight
    );
  }

  return computePersonalizedScores(
    enrollments as EnrollmentWithCourse[],
    candidateCourses,
    activeSponsoredCourseIds,
    instructorStandingMap,
    categoryEnrollmentMap,
    maxCategoryPopularity,
    maxEnrolled,
    standingWeight,
    now
  );
}

// ─── Personalized Scoring (user has enrollment history) ──

async function computePersonalizedScores(
  enrollments: EnrollmentWithCourse[],
  candidateCourses: CandidateCourse[],
  activeSponsoredCourseIds: Set<string>,
  instructorStandingMap: Map<string, number>,
  categoryEnrollmentMap: Map<string, number>,
  maxCategoryPopularity: number,
  maxEnrolled: number,
  standingWeight: number,
  now: Date
) {
  // Build category affinity map from enrollments
  const categoryCounts = new Map<string, number>();
  const completedCourseIds = new Set<string>();

  for (const enr of enrollments) {
    const catId = enr.course.categoryId;
    categoryCounts.set(catId, (categoryCounts.get(catId) ?? 0) + 1);
    if (enr.status === "COMPLETED") completedCourseIds.add(enr.courseId);
  }

  const totalEnrolled = enrollments.length;
  const completionRate = totalEnrolled > 0 ? completedCourseIds.size / totalEnrolled : 0;

  const scores: Array<{
    courseId: string;
    categoryAffinity: number;
    recencyScore: number;
    completionSignal: number;
    popularityScore: number;
    ratingScore: number;
    sponsoredBoost: number;
    categoryPopularity: number;
    instructorStanding: number;
    compositeScore: number;
  }> = [];

  for (const course of candidateCourses) {
    // Category affinity: fraction of user's enrolled courses in this category
    const catCount = categoryCounts.get(course.categoryId) ?? 0;
    const categoryAffinity = catCount / totalEnrolled;

    // Recency score: exponential decay from most recent enrollment in this category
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
      recencyScore = Math.pow(0.5, daysSince / RECENCY_HALF_LIFE_DAYS);
    }

    // Completion signal: higher completion rate → stronger signal
    const completionSignal = completionRate;

    // Popularity: normalized enrollment count
    const popularityScore = course.enrolledCount / maxEnrolled;

    // Rating: normalized average rating (0-5 scale → 0-1)
    const ratingScore = Math.min(1, (course.averageRating ?? 0) / 5);

    // Category popularity: how popular is this category overall
    const catPop = categoryEnrollmentMap.get(course.categoryId) ?? 0;
    const categoryPopularity = catPop / maxCategoryPopularity;

    // Sponsored boost: small boost for actively sponsored courses
    const sponsoredBoost = activeSponsoredCourseIds.has(course.id)
      ? Math.min(SPONSORED_BOOST_CAP, 1)
      : 0;

    // Instructor standing: badge-based reputation (normalized 0..1)
    const instructorStanding = instructorStandingMap.get(course.instructorId) ?? 0;

    // Composite score
    const classicScore =
      WEIGHT_CATEGORY_AFFINITY * categoryAffinity +
      WEIGHT_RECENCY * recencyScore +
      WEIGHT_COMPLETION * completionSignal +
      WEIGHT_POPULARITY * popularityScore +
      WEIGHT_RATING * ratingScore +
      WEIGHT_CATEGORY_POPULARITY * categoryPopularity +
      WEIGHT_SPONSORED * sponsoredBoost;

    const compositeScore =
      (1 - standingWeight) * classicScore + standingWeight * instructorStanding;

    scores.push({
      courseId: course.id,
      categoryAffinity,
      recencyScore,
      completionSignal,
      popularityScore,
      ratingScore,
      sponsoredBoost,
      categoryPopularity,
      instructorStanding,
      compositeScore,
    });
  }

  scores.sort((a, b) => b.compositeScore - a.compositeScore);
  return scores;
}

// ─── Cold-Start Scoring (no enrollment history) ──────────

async function computeColdStartScores(
  candidateCourses: CandidateCourse[],
  activeSponsoredCourseIds: Set<string>,
  instructorStandingMap: Map<string, number>,
  categoryEnrollmentMap: Map<string, number>,
  maxCategoryPopularity: number,
  maxEnrolled: number,
  standingWeight: number
) {
  const now = new Date();
  const scores: Array<{
    courseId: string;
    categoryAffinity: number;
    recencyScore: number;
    completionSignal: number;
    popularityScore: number;
    ratingScore: number;
    sponsoredBoost: number;
    categoryPopularity: number;
    instructorStanding: number;
    compositeScore: number;
  }> = [];

  for (const course of candidateCourses) {
    // Cold-start: no category affinity (user has no history)
    const categoryAffinity = 0;

    // Recency: based on course publish date (newer courses get a small boost)
    const daysSincePublished = Math.max(
      0,
      (now.getTime() - course.createdAt.getTime()) / (1000 * 60 * 60 * 24)
    );
    const recencyScore = Math.pow(0.5, daysSincePublished / 60); // 60-day half-life for cold-start

    // No completion signal for cold-start
    const completionSignal = 0;

    // Popularity: normalized enrollment count
    const popularityScore = course.enrolledCount / maxEnrolled;

    // Rating: normalized average rating
    const ratingScore = Math.min(1, (course.averageRating ?? 0) / 5);

    // Category popularity
    const catPop = categoryEnrollmentMap.get(course.categoryId) ?? 0;
    const categoryPopularity = catPop / maxCategoryPopularity;

    // Sponsored boost
    const sponsoredBoost = activeSponsoredCourseIds.has(course.id)
      ? Math.min(SPONSORED_BOOST_CAP, 1)
      : 0;

    // Instructor standing
    const instructorStanding = instructorStandingMap.get(course.instructorId) ?? 0;

    // Cold-start composite: quality + popularity focused
    const classicScore =
      COLD_WEIGHT_POPULARITY * popularityScore +
      COLD_WEIGHT_RATING * ratingScore +
      COLD_WEIGHT_CATEGORY_POPULARITY * categoryPopularity +
      COLD_WEIGHT_SPONSORED * sponsoredBoost +
      COLD_WEIGHT_RECENCY * recencyScore +
      COLD_WEIGHT_INSTRUCTOR_STANDING * instructorStanding;

    // Cold-start uses a fixed standing weight (no admin tuning for anonymous users)
    const compositeScore =
      (1 - 0.05) * classicScore + 0.05 * instructorStanding;

    scores.push({
      courseId: course.id,
      categoryAffinity,
      recencyScore,
      completionSignal,
      popularityScore,
      ratingScore,
      sponsoredBoost,
      categoryPopularity,
      instructorStanding,
      compositeScore,
    });
  }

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
      ratingScore: s.ratingScore,
      sponsoredBoost: s.sponsoredBoost,
      categoryPopularity: s.categoryPopularity,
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
      ratingScore: s.ratingScore,
      sponsoredBoost: s.sponsoredBoost,
      categoryPopularity: s.categoryPopularity,
      instructorStanding: s.instructorStanding,
    },
  }));
}
