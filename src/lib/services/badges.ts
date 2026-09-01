import { db } from "@/lib/db";
import { getNumberSetting } from "@/lib/services/settings";
import { createNotification } from "@/lib/services/notification";
import type { BadgeMetric } from "@prisma/client";

// ─── Tier Titles (small, clean hierarchy — keys map to i18n) ──

export const BADGE_TITLE_TIERS = [
  { minPoints: 80, key: "masterInstructor" },
  { minPoints: 50, key: "expertInstructor" },
  { minPoints: 25, key: "establishedInstructor" },
  { minPoints: 10, key: "risingInstructor" },
] as const;

export function titleKeyForPoints(points: number): string | null {
  for (const tier of BADGE_TITLE_TIERS) {
    if (points >= tier.minPoints) return tier.key;
  }
  return null;
}

// ─── Ranking Weight (admin-tunable via PlatformSetting) ──

export const DEFAULT_BADGE_WEIGHT = 0.05;
const MAX_BADGE_WEIGHT = 0.5;

// Visibility bonus for completing additional (non-core) hub programs.
const HUB_ADDITIONAL_BONUS_PER_PROGRAM = 0.05;
const HUB_ADDITIONAL_BONUS_CAP = 0.2;

export async function getInstructorBadgeWeight(): Promise<number> {
  const weight = await getNumberSetting("instructor_badge_weight", DEFAULT_BADGE_WEIGHT);
  if (!Number.isFinite(weight)) return DEFAULT_BADGE_WEIGHT;
  return Math.max(0, Math.min(MAX_BADGE_WEIGHT, weight));
}

// ─── Metric Computation (live aggregates over PUBLISHED courses) ──

export async function computeBadgeMetricValue(
  instructorId: string,
  metric: BadgeMetric
): Promise<number> {
  switch (metric) {
    case "PUBLISHED_COURSES":
      return db.course.count({ where: { instructorId, status: "PUBLISHED" } });
    case "TOTAL_STUDENTS": {
      const enrollments = await db.enrollment.findMany({
        where: {
          course: { instructorId, status: "PUBLISHED" },
          status: { in: ["ACTIVE", "COMPLETED"] },
        },
        select: { userId: true },
      });
      return new Set(enrollments.map((e) => e.userId)).size;
    }
    case "AVERAGE_RATING": {
      const agg = await db.course.aggregate({
        where: { instructorId, status: "PUBLISHED", averageRating: { gt: 0 } },
        _avg: { averageRating: true },
      });
      return agg._avg.averageRating ?? 0;
    }
    case "TOTAL_REVIEWS":
      return db.courseReview.count({
        where: { course: { instructorId, status: "PUBLISHED" } },
      });
    case "CERTIFIED_STUDENTS":
      return db.certificate.count({
        where: { course: { instructorId, status: "PUBLISHED" } },
      });
    default:
      return 0;
  }
}

// ─── Award Engine (idempotent: a badge is awarded once) ──

export interface BadgeRecomputeResult {
  newlyAwarded: number;
  points: number;
}

export async function recomputeInstructorBadges(
  instructorId: string
): Promise<BadgeRecomputeResult> {
  const badges = await db.instructorBadge.findMany({ where: { enabled: true } });
  if (badges.length === 0) return { newlyAwarded: 0, points: 0 };

  const evaluated = await Promise.all(
    badges.map(async (badge) => ({
      badge,
      metricValue: await computeBadgeMetricValue(instructorId, badge.metric),
    }))
  );

  const earned = evaluated.filter((e) => e.metricValue >= e.badge.threshold);

  const existing = await db.instructorBadgeAward.findMany({
    where: { instructorId },
    select: { badgeId: true },
  });
  const existingIds = new Set(existing.map((a) => a.badgeId));
  const newlyEarned = earned.filter((e) => !existingIds.has(e.badge.id));

  if (earned.length > 0) {
    await db.instructorBadgeAward.createMany({
      data: earned.map((e) => ({
        instructorId,
        badgeId: e.badge.id,
        metricValue: e.metricValue,
      })),
      skipDuplicates: true,
    });
  }

  if (newlyEarned.length > 0) {
    const titles = newlyEarned.map((e) => e.badge.title).join(", ");
    await createNotification({
      userId: instructorId,
      type: "badge_earned",
      title: `New badge earned: ${titles}`,
      body: `Congratulations — you earned ${newlyEarned.length === 1 ? "a new badge" : "new badges"}: ${titles}.`,
      link: `/instructors/${instructorId}`,
    });
  }

  const points = earned.reduce((sum, e) => sum + e.badge.points, 0);
  return { newlyAwarded: newlyEarned.length, points };
}

// ─── Standing (points + tier title + badge list) for rendering ──

export interface InstructorBadgeStanding {
  points: number;
  maxAchievablePoints: number;
  titleKey: string | null;
  badges: {
    id: string;
    key: string;
    title: string;
    description: string;
    icon: string;
    points: number;
    metric: BadgeMetric;
    threshold: number;
    metricValue: number;
    earned: boolean;
    awardedAt: Date | null;
  }[];
}

export async function getInstructorBadgeStanding(
  instructorId: string
): Promise<InstructorBadgeStanding> {
  const [badges, awards] = await Promise.all([
    db.instructorBadge.findMany({
      where: { enabled: true },
      orderBy: { sortOrder: "asc" },
    }),
    db.instructorBadgeAward.findMany({ where: { instructorId } }),
  ]);

  const awardByBadge = new Map(awards.map((a) => [a.badgeId, a]));
  const maxAchievablePoints = badges.reduce((sum, b) => sum + b.points, 0);
  let points = 0;

  const list = badges.map((badge) => {
    const award = awardByBadge.get(badge.id);
    if (award) points += badge.points;
    return {
      id: badge.id,
      key: badge.key,
      title: badge.title,
      description: badge.description,
      icon: badge.icon,
      points: badge.points,
      metric: badge.metric,
      threshold: badge.threshold,
      metricValue: award?.metricValue ?? 0,
      earned: Boolean(award),
      awardedAt: award?.awardedAt ?? null,
    };
  });

  return {
    points,
    maxAchievablePoints,
    titleKey: titleKeyForPoints(points),
    badges: list,
  };
}

// ─── Ranking helpers (points + normalized standing per instructor) ──

export async function getInstructorBadgePointsMap(
  instructorIds: string[]
): Promise<Map<string, number>> {
  const ids = [...new Set(instructorIds.filter((id): id is string => Boolean(id)))];
  const pointsByBadge = new Map<string, number>();
  const badges = await db.instructorBadge.findMany({
    where: { enabled: true },
    select: { id: true, points: true },
  });
  for (const b of badges) pointsByBadge.set(b.id, b.points);

  const map = new Map<string, number>();
  for (const id of ids) map.set(id, 0);
  if (ids.length > 0) {
    const awards = await db.instructorBadgeAward.findMany({
      where: { instructorId: { in: ids } },
      select: { instructorId: true, badgeId: true },
    });
    for (const a of awards) {
      const pts = pointsByBadge.get(a.badgeId) ?? 0;
      map.set(a.instructorId, (map.get(a.instructorId) ?? 0) + pts);
    }
  }
  return map;
}

export async function getInstructorStandingScoreMap(
  instructorIds: string[]
): Promise<Map<string, number>> {
  const points = await getInstructorBadgePointsMap(instructorIds);
  const max = await db.instructorBadge.aggregate({
    where: { enabled: true },
    _sum: { points: true },
  });
  const maxPoints = max._sum.points ?? 0;
  // Instructors who complete ADDITIONAL hub programs earn a visibility bonus
  // on top of their badge-based standing (more completed additional programs →
  // more "appearing"/visibility weight).
  const { getAdditionalProgramBonusMap } = await import("@/lib/services/learning-center");
  const hubBonus = await getAdditionalProgramBonusMap(instructorIds);
  const map = new Map<string, number>();
  for (const [id, pts] of points) {
    const base = maxPoints > 0 ? Math.min(1, pts / maxPoints) : 0;
    const bonus = Math.min((hubBonus.get(id) ?? 0) * HUB_ADDITIONAL_BONUS_PER_PROGRAM, HUB_ADDITIONAL_BONUS_CAP);
    map.set(id, Math.min(1, base + bonus));
  }
  return map;
}
