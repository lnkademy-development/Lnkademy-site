"use server";

import { auth } from "@/lib/auth";
import { MAX_LIST_ROWS } from "@/lib/pagination";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { computeEnrollmentProgress } from "@/lib/services/enrollment-progress";
import { createGoalSchema, updateGoalSchema, deleteGoalSchema } from "@/lib/validations/goals";
import { createAuditLog } from "@/lib/services/audit";

async function requireStudentSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  return session.user.id;
}

// ─── Learning Streak ─────────────────────────────────────

export async function getLearningStreak(): Promise<number> {
  const userId = await requireStudentSession();

  const progress = await db.lessonProgress.findMany({
    where: { userId },
    select: { lastPingAt: true },
    orderBy: { lastPingAt: "desc" },
  });

  if (progress.length === 0) return 0;

  const dates = new Set<string>();
  for (const p of progress) {
    dates.add(p.lastPingAt.toISOString().split("T")[0]);
  }

  const sorted = [...dates].sort().reverse();
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let streak = 0;
  for (const dateStr of sorted) {
    const current = new Date(dateStr + "T00:00:00");
    const expected = new Date(today);
    expected.setDate(expected.getDate() - streak);

    if (current.getTime() === expected.getTime()) {
      streak++;
    } else {
      break;
    }
  }

  return streak;
}

// ─── Activity Heatmap ────────────────────────────────────

export interface HeatmapDay {
  date: string;
  count: number;
}

export async function getActivityHeatmap(days = 90): Promise<HeatmapDay[]> {
  const userId = await requireStudentSession();

  const since = new Date();
  since.setDate(since.getDate() - days);
  since.setHours(0, 0, 0, 0);

  const progress = await db.lessonProgress.findMany({
    where: {
      userId,
      lastPingAt: { gte: since },
    },
    select: { lastPingAt: true },
  });

  const counts: Record<string, number> = {};
  for (const p of progress) {
    const dateStr = p.lastPingAt.toISOString().split("T")[0];
    counts[dateStr] = (counts[dateStr] || 0) + 1;
  }

  const result: HeatmapDay[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(since);
    d.setDate(d.getDate() + i);
    const dateStr = d.toISOString().split("T")[0];
    result.push({ date: dateStr, count: counts[dateStr] || 0 });
  }

  return result;
}

// ─── Achievement Badges ──────────────────────────────────

export interface Badge {
  id: string;
  label: string;
  description: string;
  icon: string;
  earned: boolean;
  earnedAt: string | null;
}

export async function getAchievementBadges(): Promise<Badge[]> {
  const userId = await requireStudentSession();

  const [certCount, enrollCount, streak, reviewCount, completedLessonCount] = await Promise.all([
    db.certificate.count({ where: { userId } }),
    db.enrollment.count({ where: { userId } }),
    getLearningStreak(),
    db.peerReview.count({ where: { reviewerId: userId } }),
    db.lessonProgress.count({ where: { userId, completed: true } }),
  ]);

  const firstCert = await db.certificate.findFirst({
    where: { userId },
    orderBy: { issuedAt: "asc" },
    select: { issuedAt: true },
  });

  const firstReview = await db.peerReview.findFirst({
    where: { reviewerId: userId },
    orderBy: { createdAt: "asc" },
    select: { createdAt: true },
  });

  const allBadges: Badge[] = [
    {
      id: "first_lesson",
      label: "First Steps",
      description: "Complete your first lesson",
      icon: "play",
      earned: completedLessonCount >= 1,
      earnedAt: null,
    },
    {
      id: "first_certificate",
      label: "First Certificate",
      description: "Earn your first certificate",
      icon: "award",
      earned: certCount >= 1,
      earnedAt: firstCert ? firstCert.issuedAt.toISOString() : null,
    },
    {
      id: "five_courses",
      label: "Explorer",
      description: "Enroll in 5 courses",
      icon: "book",
      earned: enrollCount >= 5,
      earnedAt: null,
    },
    {
      id: "week_streak",
      label: "7-Day Streak",
      description: "Study for 7 days in a row",
      icon: "flame",
      earned: streak >= 7,
      earnedAt: null,
    },
    {
      id: "first_review",
      label: "Peer Reviewer",
      description: "Give your first peer review",
      icon: "message",
      earned: reviewCount >= 1,
      earnedAt: firstReview ? firstReview.createdAt.toISOString() : null,
    },
    {
      id: "ten_lessons",
      label: "Dedicated",
      description: "Complete 10 lessons",
      icon: "check",
      earned: completedLessonCount >= 10,
      earnedAt: null,
    },
  ];

  return allBadges;
}

// ─── Continue Learning ──────────────────────────────────

export interface ContinueLearningData {
  enrollmentId: string;
  courseId: string;
  courseTitle: string;
  courseSlug: string;
  thumbnailUrl: string | null;
  progressPercent: number;
  lastActivityAt: string | null;
  lastLessonId: string | null;
}

export async function getContinueLearning(): Promise<ContinueLearningData | null> {
  const userId = await requireStudentSession();

  const lastProgress = await db.lessonProgress.findFirst({
    where: { userId },
    orderBy: { lastPingAt: "desc" },
    select: {
      lessonId: true,
      lastPingAt: true,
      lesson: {
        select: {
          module: {
            select: { courseId: true },
          },
        },
      },
    },
  });

  if (!lastProgress) return null;

  const courseId = lastProgress.lesson.module.courseId;

  const enrollment = await db.enrollment.findUnique({
    where: { userId_courseId: { userId, courseId } },
  });

  if (!enrollment || enrollment.status !== "ACTIVE") return null;

  const progressMap = await computeEnrollmentProgress(userId, [courseId]);
  const progressPercent = progressMap.get(courseId) ?? 0;

  return {
    enrollmentId: enrollment.id,
    courseId,
    courseTitle: "",
    courseSlug: "",
    thumbnailUrl: null,
    progressPercent,
    lastActivityAt: lastProgress.lastPingAt.toISOString(),
    lastLessonId: lastProgress.lessonId,
  };
}

export async function getContinueLearningFull(): Promise<ContinueLearningData | null> {
  const userId = await requireStudentSession();

  const lastProgress = await db.lessonProgress.findFirst({
    where: { userId },
    orderBy: { lastPingAt: "desc" },
    select: {
      lessonId: true,
      lastPingAt: true,
      lesson: {
        select: {
          id: true,
          sortOrder: true,
          module: {
            select: {
              courseId: true,
              course: {
                select: {
                  id: true,
                  title: true,
                  slug: true,
                  thumbnailUrl: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!lastProgress) return null;

  const course = lastProgress.lesson.module.course;

  const enrollment = await db.enrollment.findUnique({
    where: { userId_courseId: { userId, courseId: course.id } },
  });

  if (!enrollment || enrollment.status !== "ACTIVE") return null;

  const progressMap = await computeEnrollmentProgress(userId, [course.id]);
  const progressPercent = progressMap.get(course.id) ?? 0;

  return {
    enrollmentId: enrollment.id,
    courseId: course.id,
    courseTitle: course.title,
    courseSlug: course.slug,
    thumbnailUrl: course.thumbnailUrl,
    progressPercent,
    lastActivityAt: lastProgress.lastPingAt.toISOString(),
    lastLessonId: lastProgress.lesson.id,
  };
}

// ─── Personalized Insight ───────────────────────────────

export interface InsightLine {
  text: string;
  type: "streak" | "inactive" | "progress" | "achievement" | "empty";
}

export async function getPersonalizedInsight(): Promise<InsightLine> {
  const userId = await requireStudentSession();

  const [streak, activeEnrollments, certCount] = await Promise.all([
    getLearningStreak(),
    db.enrollment.findMany({
      take: MAX_LIST_ROWS,
      where: { userId, status: "ACTIVE" },
      select: {
        id: true,
        courseId: true,
        course: { select: { title: true } },
      },
      orderBy: { lastActivityAt: "desc" },
    }),
    db.certificate.count({ where: { userId } }),
  ]);

  if (streak >= 3) {
    return { text: `You're on a ${streak}-day learning streak! Keep the momentum going.`, type: "streak" };
  }

  if (streak === 0 && activeEnrollments.length > 0) {
    const lastProgress = await db.lessonProgress.findFirst({
      where: { userId },
      orderBy: { lastPingAt: "desc" },
      select: { lastPingAt: true },
    });

    if (lastProgress) {
      const daysSince = Math.floor(
        (Date.now() - lastProgress.lastPingAt.getTime()) / 86400000
      );
      if (daysSince >= 2) {
        return { text: `You haven't studied in ${daysSince} days. Pick up where you left off!`, type: "inactive" };
      }
    }
  }

  if (activeEnrollments.length > 0) {
    const top = activeEnrollments[0];
    const progressMap = await computeEnrollmentProgress(userId, activeEnrollments.map((e) => e.courseId));
    const pct = progressMap.get(top.courseId) ?? 0;
    return { text: `You're ${pct}% through ${top.course.title} — keep going!`, type: "progress" };
  }

  if (certCount > 0) {
    return { text: `You've earned ${certCount} certificate${certCount > 1 ? "s" : ""}! View them in your profile.`, type: "achievement" };
  }

  return { text: "Ready to start learning? Browse our catalog and enroll in a course.", type: "empty" };
}

// ─── Learning Goals ──────────────────────────────────────

export interface GoalData {
  id: string;
  goalType: string;
  title: string;
  courseId: string | null;
  targetDate: string | null;
  targetValue: number;
  currentValue: number;
  isComplete: boolean;
  courseTitle?: string;
}

export async function getLearningGoals(): Promise<GoalData[]> {
  const userId = await requireStudentSession();

  const goals = await db.learningGoal.findMany({
      take: MAX_LIST_ROWS,
    where: { userId },
    include: { course: { select: { title: true } } },
    orderBy: { createdAt: "desc" },
  });

  return goals.map((g) => ({
    id: g.id,
    goalType: g.goalType,
    title: g.title,
    courseId: g.courseId,
    targetDate: g.targetDate?.toISOString() ?? null,
    targetValue: g.targetValue,
    currentValue: g.currentValue,
    isComplete: g.isComplete,
    courseTitle: g.course?.title,
  }));
}

export async function createLearningGoal(input: {
  goalType: "COMPLETE_COURSE" | "STUDY_MINUTES_WEEKLY" | "COMPLETE_LESSONS";
  title: string;
  courseId?: string;
  targetDate?: string;
  targetValue?: number;
}) {
  const userId = await requireStudentSession();
  const parsed = createGoalSchema.parse(input);

  const goal = await db.learningGoal.create({
    data: {
      userId,
      goalType: parsed.goalType,
      title: parsed.title,
      courseId: parsed.courseId ?? null,
      targetDate: parsed.targetDate ? new Date(parsed.targetDate) : null,
      targetValue: parsed.targetValue,
      currentValue: 0,
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "goal.create",
    targetType: "LearningGoal",
    targetId: goal.id,
    details: { goalType: parsed.goalType, title: parsed.title },
  });

  return goal;
}

export async function updateLearningGoal(input: {
  id: string;
  title?: string;
  targetDate?: string;
  targetValue?: number;
}) {
  const userId = await requireStudentSession();
  const parsed = updateGoalSchema.parse(input);

  const goal = await db.learningGoal.findFirst({
    where: { id: parsed.id, userId },
  });
  if (!goal) throw new Error("NOT_FOUND: Goal not found");

  const updated = await db.learningGoal.update({
    where: { id: parsed.id },
    data: {
      title: parsed.title,
      targetDate: parsed.targetDate !== undefined
        ? (parsed.targetDate ? new Date(parsed.targetDate) : null)
        : undefined,
      targetValue: parsed.targetValue,
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "goal.update",
    targetType: "LearningGoal",
    targetId: parsed.id,
    details: { title: parsed.title, targetValue: parsed.targetValue },
  });

  return updated;
}

export async function deleteLearningGoal(input: { id: string }) {
  const userId = await requireStudentSession();
  const parsed = deleteGoalSchema.parse(input);

  const goal = await db.learningGoal.findFirst({
    where: { id: parsed.id, userId },
  });
  if (!goal) throw new Error("NOT_FOUND: Goal not found");

  await db.learningGoal.delete({ where: { id: parsed.id } });

  await createAuditLog({
    actorUserId: userId,
    action: "goal.delete",
    targetType: "LearningGoal",
    targetId: parsed.id,
    details: {},
  });
}

export async function recomputeGoalProgress(): Promise<void> {
  const userId = await requireStudentSession();

  const goals = await db.learningGoal.findMany({
    where: { userId, isComplete: false },
  });

  for (const goal of goals) {
    let currentValue = 0;

    if (goal.goalType === "COMPLETE_LESSONS") {
      currentValue = await db.lessonProgress.count({
        where: { userId, completed: true },
      });
    } else if (goal.goalType === "COMPLETE_COURSE" && goal.courseId) {
      const hasCert = await db.certificate.findUnique({
        where: { userId_courseId: { userId, courseId: goal.courseId } },
      });
      currentValue = hasCert ? 1 : 0;
    } else if (goal.goalType === "STUDY_MINUTES_WEEKLY") {
      const weekAgo = new Date();
      weekAgo.setDate(weekAgo.getDate() - 7);
      const result = await db.lessonProgress.aggregate({
        where: {
          userId,
          lastPingAt: { gte: weekAgo },
        },
        _sum: { watchedDurationSec: true },
      });
      currentValue = Math.round((result._sum.watchedDurationSec ?? 0) / 60);
    }

    const isComplete = currentValue >= goal.targetValue;

    if (currentValue !== goal.currentValue || isComplete !== goal.isComplete) {
      await db.learningGoal.update({
        where: { id: goal.id },
        data: { currentValue, isComplete },
      });
    }
  }
}
