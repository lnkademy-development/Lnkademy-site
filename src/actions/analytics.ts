"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { can, getUserWithRoles } from "@/lib/authorization";
import { getNumberSetting } from "@/lib/services/settings";
import { createAuditLog } from "@/lib/services/audit";
import { createNotification } from "@/lib/services/notification";
import { Prisma } from "@prisma/client";

async function requireSuperAdminSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "superadmin.analytics.view")) throw new Error("FORBIDDEN: Super Admin role required");
  return { userId: session.user.id, user };
}

async function requireInstructorSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "instructor.analytics.view")) throw new Error("FORBIDDEN: Instructor role required");
  return { userId: session.user.id, user };
}

// ─── PLATFORM ANALYTICS ──────────────────────────────────

export async function getGrowthTrends(days: number = 30) {
  await requireSuperAdminSession();

  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);

  const [users, enrollments, courses, certificates] = await Promise.all([
    db.user.findMany({
      where: { createdAt: { gte: startDate } },
      select: { createdAt: true },
      orderBy: { createdAt: "asc" },
    }),
    db.enrollment.findMany({
      where: { enrolledAt: { gte: startDate } },
      select: { enrolledAt: true },
      orderBy: { enrolledAt: "asc" },
    }),
    db.course.findMany({
      where: { createdAt: { gte: startDate } },
      select: { createdAt: true },
      orderBy: { createdAt: "asc" },
    }),
    db.certificate.findMany({
      where: { issuedAt: { gte: startDate } },
      select: { issuedAt: true },
      orderBy: { issuedAt: "asc" },
    }),
  ]);

  return {
    users: groupByDay(users, "createdAt", days),
    enrollments: groupByDay(enrollments, "enrolledAt", days),
    courses: groupByDay(courses, "createdAt", days),
    completions: groupByDay(certificates, "issuedAt", days),
  };
}

export async function getRevenueTrends(days: number = 30) {
  await requireSuperAdminSession();

  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);

  const entries = await db.walletLedgerEntry.findMany({
    where: { createdAt: { gte: startDate } },
    select: { amount: true, type: true, createdAt: true },
    orderBy: { createdAt: "asc" },
  });

  const topUps = entries.filter((e) => e.type === "TOP_UP");
  const payouts = entries.filter((e) => e.type === "PAYOUT");
  const enrollments = entries.filter((e) => e.type === "ENROLLMENT_PURCHASE");
  const earnings = entries.filter((e) => e.type === "INSTRUCTOR_EARNING");

  return {
    topUps: groupByDaySum(topUps, "createdAt", "amount", days),
    payouts: groupByDaySum(payouts, "createdAt", "amount", days),
    enrollments: groupByDaySum(enrollments, "createdAt", "amount", days),
    earnings: groupByDaySum(earnings, "createdAt", "amount", days),
  };
}

export async function getEngagementTrends(days: number = 30) {
  await requireSuperAdminSession();

  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);

  const [activeEnrollments, messages, lessonProgress] = await Promise.all([
    db.enrollment.findMany({
      where: {
        lastActivityAt: { gte: startDate },
        status: "ACTIVE",
      },
      select: { lastActivityAt: true },
    }),
    db.discussionMessage.findMany({
      where: { createdAt: { gte: startDate } },
      select: { createdAt: true },
    }),
    db.lessonProgress.findMany({
      where: {
        lastPingAt: { gte: startDate },
        completed: true,
      },
      select: { completedAt: true, lastPingAt: true },
    }),
  ]);

  return {
    activeUsers: groupByDay(activeEnrollments, "lastActivityAt", days),
    discussionMessages: groupByDay(messages, "createdAt", days),
    lessonsCompleted: groupByDay(
      lessonProgress.map((lp) => ({ date: lp.completedAt ?? lp.lastPingAt })),
      "date",
      days
    ),
  };
}

export async function getPlatformHealthMetrics() {
  await requireSuperAdminSession();

  const [
    totalUsers,
    totalCourses,
    totalEnrollments,
    totalCertificates,
    pendingTopUps,
    pendingPayouts,
    pendingReviews,
    pendingPromoPurchases,
    totalWalletBalance,
    activeCourses,
  ] = await Promise.all([
    db.user.count(),
    db.course.count(),
    db.enrollment.count(),
    db.certificate.count(),
    db.topUpRequest.count({ where: { status: "PENDING_APPROVAL" } }),
    db.payoutRequest.count({ where: { status: "PENDING_APPROVAL" } }),
    db.course.count({ where: { status: "PENDING_REVIEW" } }),
    db.promoCodePurchase.count({ where: { status: "PENDING_APPROVAL" } }),
    db.wallet.aggregate({ _sum: { balance: true } }),
    db.course.count({ where: { status: "PUBLISHED" } }),
  ]);

  const maxCommissionRate = await getNumberSetting("admin_max_commission_rate", 0.5);

  return {
    totalUsers,
    totalCourses,
    activeCourses,
    totalEnrollments,
    totalCertificates,
    pendingTopUps,
    pendingPayouts,
    pendingReviews,
    pendingPromoPurchases,
    totalWalletBalance: Number(totalWalletBalance._sum.balance ?? 0),
    maxCommissionRate,
  };
}

export async function listCoursesForAdminAnalytics(): Promise<
  { id: string; title: string; slug: string; enrolledCount: number; instructorName: string }[]
> {
  await requireSuperAdminSession();
  const courses = await db.course.findMany({
    select: { id: true, title: true, slug: true, enrolledCount: true, instructor: { select: { name: true } } },
    orderBy: { enrolledCount: "desc" },
  });
  return courses.map((c) => ({ id: c.id, title: c.title, slug: c.slug, enrolledCount: c.enrolledCount, instructorName: c.instructor.name }));
}

// ─── STUDENT BEHAVIOR ANALYTICS (Admin) ──────────────────

export interface LessonAnalytics {
  lessonId: string;
  title: string;
  type: string;
  sortOrder: number;
  moduleTitle: string;
  totalStarted: number;
  totalCompleted: number;
  completionRate: number;
  avgWatchPercent: number;
  dropOffRate: number;
}

export interface QuizAnalytics {
  lessonId: string;
  title: string;
  moduleTitle: string;
  totalAttempts: number;
  avgScore: number;
  passRate: number;
}

export interface CourseBehaviorAnalytics {
  courseId: string;
  courseTitle: string;
  totalEnrolled: number;
  totalCompleted: number;
  totalActive: number;
  averageProgressPercent: number;
  averageTimeToFirstLesson: number;
  averageTimeToDropOff: number;
  lessons: LessonAnalytics[];
  quizzes: QuizAnalytics[];
  dropOffPoint: { lessonId: string; title: string; moduleTitle: string; dropOffRate: number } | null;
  enrollmentTrend: { date: string; count: number }[];
}

async function fetchCourseBehaviorAnalytics(courseId: string): Promise<CourseBehaviorAnalytics> {
  const course = await db.course.findUnique({
    where: { id: courseId },
    select: { id: true, title: true, enrolledCount: true },
  });
  if (!course) throw new Error("NOT_FOUND: Course not found");

  const [enrollments, modules, allLessonProgress, allQuizAttempts] = await Promise.all([
    db.enrollment.findMany({
      where: { courseId },
      select: { id: true, progressPercent: true, enrolledAt: true, lastActivityAt: true, completedAt: true, status: true },
    }),
    db.module.findMany({
      where: { courseId },
      orderBy: { sortOrder: "asc" },
      select: {
        id: true,
        title: true,
        lessons: {
          orderBy: { sortOrder: "asc" },
          select: { id: true, title: true, type: true, sortOrder: true, videoDurationSec: true },
        },
      },
    }),
    db.lessonProgress.findMany({
      where: { lesson: { module: { courseId } } },
      select: { userId: true, lessonId: true, completed: true, watchedDurationSec: true, lastPingAt: true },
    }),
    db.quizAttempt.findMany({
      where: { lesson: { module: { courseId } } },
      select: { userId: true, lessonId: true, gradePercent: true, passed: true, attemptNumber: true },
      orderBy: { attemptNumber: "desc" },
    }),
  ]);

  const totalEnrolled = enrollments.length;
  const totalCompleted = enrollments.filter((e) => e.completedAt).length;
  const totalActive = enrollments.filter((e) => e.status === "ACTIVE" && e.progressPercent > 0).length;
  const averageProgressPercent = totalEnrolled > 0
    ? Math.round(enrollments.reduce((sum, e) => sum + e.progressPercent, 0) / totalEnrolled)
    : 0;

  const timeToFirstLesson = enrollments.map((e) => {
    const firstProgress = allLessonProgress
      .filter((lp) => {
        const lesson = modules.flatMap((m) => m.lessons).find((l) => l.id === lp.lessonId);
        return lesson && lp.userId === e.id;
      })
      .sort((a, b) => new Date(a.lastPingAt).getTime() - new Date(b.lastPingAt).getTime())[0];
    if (!firstProgress) return null;
    return (new Date(firstProgress.lastPingAt).getTime() - new Date(e.enrolledAt).getTime()) / (1000 * 60 * 60 * 24);
  }).filter((d): d is number => d !== null);
  const averageTimeToFirstLesson = timeToFirstLesson.length > 0
    ? Math.round(timeToFirstLesson.reduce((s, d) => s + d, 0) / timeToFirstLesson.length * 10) / 10
    : 0;

  const inactiveEnrollments = enrollments.filter((e) => e.status === "ACTIVE" && !e.completedAt && e.progressPercent > 0 && e.progressPercent < 100);
  const timeToDropOff = inactiveEnrollments.map((e) => {
    return (new Date(e.lastActivityAt).getTime() - new Date(e.enrolledAt).getTime()) / (1000 * 60 * 60 * 24);
  });
  const averageTimeToDropOff = timeToDropOff.length > 0
    ? Math.round(timeToDropOff.reduce((s, d) => s + d, 0) / timeToDropOff.length * 10) / 10
    : 0;

  const lessonIdSet = new Set(modules.flatMap((m) => m.lessons.map((l) => l.id)));
  const progressByLesson = new Map<string, { completed: number; total: number; watchSum: number; watchCount: number }>();
  for (const lessonId of lessonIdSet) {
    const progress = allLessonProgress.filter((lp) => lp.lessonId === lessonId);
    const uniqueUsers = new Set(progress.map((lp) => lp.userId));
    const completed = progress.filter((lp) => lp.completed).length;
    const lesson = modules.flatMap((m) => m.lessons).find((l) => l.id === lessonId);
    const videoDuration = lesson?.videoDurationSec ?? 0;
    const watchEntries = progress.filter((lp) => videoDuration > 0 && lp.watchedDurationSec > 0);
    const watchSum = watchEntries.reduce((s, lp) => s + Math.min(lp.watchedDurationSec / videoDuration, 1), 0);
    progressByLesson.set(lessonId, {
      completed,
      total: uniqueUsers.size,
      watchSum,
      watchCount: watchEntries.length,
    });
  }

  let prevTotal = totalEnrolled;
  const lessons: LessonAnalytics[] = [];
  for (const mod of modules) {
    for (const lesson of mod.lessons) {
      const stats = progressByLesson.get(lesson.id) ?? { completed: 0, total: 0, watchSum: 0, watchCount: 0 };
      const started = stats.total;
      const completed = stats.completed;
      const completionRate = prevTotal > 0 ? Math.round((completed / prevTotal) * 100) : 0;
      const avgWatchPercent = stats.watchCount > 0 ? Math.round((stats.watchSum / stats.watchCount) * 100) : 0;
      const dropOffRate = prevTotal > 0 ? Math.round(((prevTotal - completed) / prevTotal) * 100) : 0;
      lessons.push({
        lessonId: lesson.id,
        title: lesson.title,
        type: lesson.type,
        sortOrder: lesson.sortOrder,
        moduleTitle: mod.title,
        totalStarted: started,
        totalCompleted: completed,
        completionRate,
        avgWatchPercent,
        dropOffRate,
      });
      if (completed > 0) prevTotal = completed;
    }
  }

  const quizzes: QuizAnalytics[] = [];
  for (const mod of modules) {
    for (const lesson of mod.lessons) {
      if (lesson.type !== "QUIZ") continue;
      const attempts = allQuizAttempts.filter((qa) => qa.lessonId === lesson.id);
      if (attempts.length === 0) continue;
      const uniqueAttempts = new Map<string, typeof attempts[0]>();
      for (const a of attempts) {
        const existing = uniqueAttempts.get(a.userId);
        if (!existing || a.attemptNumber > existing.attemptNumber) uniqueAttempts.set(a.userId, a);
      }
      const best = Array.from(uniqueAttempts.values());
      const avgScore = Math.round(best.reduce((s, a) => s + a.gradePercent, 0) / best.length);
      const passRate = Math.round((best.filter((a) => a.passed).length / best.length) * 100);
      quizzes.push({
        lessonId: lesson.id,
        title: lesson.title,
        moduleTitle: mod.title,
        totalAttempts: best.length,
        avgScore,
        passRate,
      });
    }
  }

  const dropOffPoint = lessons.length > 0
    ? lessons.reduce((worst, l) => (l.dropOffRate > (worst?.dropOffRate ?? 0) ? l : worst), lessons[0])
    : null;

  const enrollmentDates = enrollments.map((e) => e.enrolledAt);
  const enrollmentTrend = groupByDay(enrollmentDates.map((d) => ({ date: d })), "date", 30);

  return {
    courseId,
    courseTitle: course.title,
    totalEnrolled,
    totalCompleted,
    totalActive,
    averageProgressPercent,
    averageTimeToFirstLesson,
    averageTimeToDropOff,
    lessons,
    quizzes,
    dropOffPoint: dropOffPoint ? { lessonId: dropOffPoint.lessonId, title: dropOffPoint.title, moduleTitle: dropOffPoint.moduleTitle, dropOffRate: dropOffPoint.dropOffRate } : null,
    enrollmentTrend,
  };
}

export async function getCourseBehaviorAnalytics(courseId: string): Promise<CourseBehaviorAnalytics> {
  await requireSuperAdminSession();
  return fetchCourseBehaviorAnalytics(courseId);
}

// ─── DEEP ANALYSIS REQUESTS ─────────────────────────────

export interface AnalysisRequestItem {
  id: string;
  title: string;
  type: "course" | "diploma";
}

export interface AnalysisRequestRecord {
  id: string;
  instructorId: string;
  instructorName: string;
  instructorEmail: string;
  courseIds: AnalysisRequestItem[];
  message: string;
  totalPrice: number;
  currency: string;
  status: "PENDING" | "IN_PROGRESS" | "DELIVERED" | "CANCELLED";
  reportFileUrl: string | null;
  reportFileName: string | null;
  deliveredAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export async function getDeepAnalysisPrices(): Promise<{ coursePrice: number; diplomaPrice: number }> {
  const coursePrice = await getNumberSetting("deep_analysis_course_price", 50);
  const diplomaPrice = await getNumberSetting("deep_analysis_diploma_price", 100);
  return { coursePrice, diplomaPrice };
}

export async function getRequestPricing(itemIds: { id: string; type: "course" | "diploma" }[]): Promise<{
  items: AnalysisRequestItem[];
  coursePrice: number;
  diplomaPrice: number;
  totalCourseCost: number;
  totalDiplomaCost: number;
  totalPrice: number;
}> {
  const { coursePrice, diplomaPrice } = await getDeepAnalysisPrices();

  const courseIds = itemIds.filter((i) => i.type === "course").map((i) => i.id);
  const diplomaIds = itemIds.filter((i) => i.type === "diploma").map((i) => i.id);

  const [courses, diplomas] = await Promise.all([
    courseIds.length > 0
      ? db.course.findMany({ where: { id: { in: courseIds } }, select: { id: true, title: true } })
      : Promise.resolve([]),
    diplomaIds.length > 0
      ? db.diploma.findMany({ where: { id: { in: diplomaIds } }, select: { id: true, title: true } })
      : Promise.resolve([]),
  ]);

  const items: AnalysisRequestItem[] = [
    ...courses.map((c) => ({ id: c.id, title: c.title, type: "course" as const })),
    ...diplomas.map((d) => ({ id: d.id, title: d.title, type: "diploma" as const })),
  ];

  const totalCourseCost = courses.length * coursePrice;
  const totalDiplomaCost = diplomas.length * diplomaPrice;
  const totalPrice = totalCourseCost + totalDiplomaCost;

  return { items, coursePrice, diplomaPrice, totalCourseCost, totalDiplomaCost, totalPrice };
}

export async function submitAnalyticsRequest(
  itemIds: { id: string; type: "course" | "diploma" }[],
  message: string
): Promise<{ success: boolean; requestId: string }> {
  const { userId } = await requireInstructorSession();

  if (!itemIds || itemIds.length === 0) throw new Error("BAD_REQUEST: At least one course or diploma must be selected");
  if (!message || message.trim().length === 0) throw new Error("BAD_REQUEST: A message describing your analysis needs is required");

  const { items, totalPrice, coursePrice, diplomaPrice } = await getRequestPricing(itemIds);
  if (items.length === 0) throw new Error("NOT_FOUND: None of the selected items exist");

  const wallet = await db.wallet.findUnique({ where: { userId } });
  if (!wallet) throw new Error("NOT_FOUND: Wallet not found");

  const currentBalance = Number(wallet.balance);
  if (currentBalance < totalPrice) throw new Error("INSUFFICIENT_BALANCE: Insufficient wallet balance for this request");

  const result = await db.$transaction(async (tx) => {
    const w = await tx.wallet.findUnique({ where: { id: wallet.id } });
    if (!w) throw new Error("NOT_FOUND: Wallet not found");
    const bal = Number(w.balance);
    if (bal < totalPrice) throw new Error("INSUFFICIENT_BALANCE: Insufficient wallet balance");
    const newBalance = bal - totalPrice;

    const ledgerEntry = await tx.walletLedgerEntry.create({
      data: {
        walletId: wallet.id,
        amount: -totalPrice,
        balanceAfter: newBalance,
        type: "ANALYTICS_DEEP_ANALYSIS",
        description: `Deep analysis request: ${items.map((i) => i.title).join(", ")}`,
        createdByUserId: userId,
      },
    });

    await tx.wallet.update({ where: { id: wallet.id }, data: { balance: newBalance } });

    const courseCount = items.filter((i) => i.type === "course").length;
    const diplomaCount = items.filter((i) => i.type === "diploma").length;
    const pricingBreakdown: Record<string, unknown> = {};
    if (courseCount > 0) pricingBreakdown.courses = `${courseCount} x ${coursePrice}`;
    if (diplomaCount > 0) pricingBreakdown.diplomas = `${diplomaCount} x ${diplomaPrice}`;

    const request = await tx.analyticsRequest.create({
      data: {
        instructorId: userId,
        courseIds: items as unknown as Prisma.InputJsonValue,
        message: message.trim(),
        totalPrice,
        currency: "EGP",
        walletDebitEntryId: ledgerEntry.id,
        status: "PENDING",
      },
    });

    return { requestId: request.id, ledgerEntryId: ledgerEntry.id, courseCount, diplomaCount };
  });

  await createAuditLog({
    actorUserId: userId,
    action: "analytics_request.submit",
    targetType: "AnalyticsRequest",
    targetId: result.requestId,
    details: {
      ledgerEntryId: result.ledgerEntryId,
      totalPrice,
      courseCount: result.courseCount,
      diplomaCount: result.diplomaCount,
    },
  });

  const superAdmins = await db.user.findMany({
    where: {
      roleAssignments: {
        some: { role: "SUPER_ADMIN", revokedAt: null },
      },
    },
    select: { id: true },
  });
  await Promise.all(
    superAdmins.map((admin) =>
      createNotification({
        userId: admin.id,
        type: "analytics_request_submitted",
        title: "New Analytics Request",
        body: `An instructor has submitted a deep analysis request (${result.courseCount} courses, ${result.diplomaCount} diplomas) for EGP ${totalPrice}.`,
        link: `/dashboard/admin/student-analytics`,
      })
    )
  );

  return { success: true, requestId: result.requestId };
}

export async function listInstructorItemsForAnalysis(): Promise<{
  courses: { id: string; title: string; enrolledCount: number }[];
  diplomas: { id: string; title: string; courseCount: number }[];
}> {
  const { userId } = await requireInstructorSession();

  const [courses, diplomas] = await Promise.all([
    db.course.findMany({
      where: { instructorId: userId },
      select: { id: true, title: true, enrolledCount: true },
      orderBy: { createdAt: "desc" },
    }),
    db.diploma.findMany({
      where: { instructorId: userId },
      select: { id: true, title: true, _count: { select: { courses: true } } },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return {
    courses,
    diplomas: diplomas.map((d) => ({ id: d.id, title: d.title, courseCount: d._count.courses })),
  };
}

export async function listMyAnalyticsRequests(): Promise<AnalysisRequestRecord[]> {
  const { userId } = await requireInstructorSession();

  const requests = await db.analyticsRequest.findMany({
    where: { instructorId: userId },
    include: {
      instructor: { select: { id: true, name: true, email: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return requests.map((r) => ({
    id: r.id,
    instructorId: r.instructorId,
    instructorName: r.instructor.name,
    instructorEmail: r.instructor.email,
    courseIds: (r.courseIds as unknown as AnalysisRequestItem[]) ?? [],
    message: r.message,
    totalPrice: Number(r.totalPrice),
    currency: r.currency,
    status: r.status as AnalysisRequestRecord["status"],
    reportFileUrl: r.reportFileUrl,
    reportFileName: r.reportFileName,
    deliveredAt: r.deliveredAt,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  }));
}

export async function getDeliveredAnalysis(requestId: string): Promise<{
  id: string;
  reportFileUrl: string;
  reportFileName: string;
  deliveredAt: Date;
  courseIds: AnalysisRequestItem[];
}> {
  const { userId } = await requireInstructorSession();

  const request = await db.analyticsRequest.findUnique({ where: { id: requestId } });
  if (!request) throw new Error("NOT_FOUND: Request not found");
  if (request.instructorId !== userId) throw new Error("FORBIDDEN: You do not own this request");
  if (request.status !== "DELIVERED") throw new Error("CONFLICT: This request has not been delivered yet");
  if (!request.reportFileUrl) throw new Error("NOT_FOUND: Report file not found");

  return {
    id: request.id,
    reportFileUrl: request.reportFileUrl,
    reportFileName: request.reportFileName ?? "analytics-report.pdf",
    deliveredAt: request.deliveredAt!,
    courseIds: (request.courseIds as unknown as AnalysisRequestItem[]) ?? [],
  };
}

export async function cancelAnalyticsRequest(requestId: string): Promise<{ success: boolean }> {
  const { userId } = await requireInstructorSession();

  const request = await db.analyticsRequest.findUnique({ where: { id: requestId } });
  if (!request) throw new Error("NOT_FOUND: Request not found");
  if (request.instructorId !== userId) throw new Error("FORBIDDEN: You do not own this request");
  if (request.status !== "PENDING") throw new Error("CONFLICT: Only PENDING requests can be cancelled");

  await db.$transaction(async (tx) => {
    await tx.analyticsRequest.update({
      where: { id: requestId },
      data: { status: "CANCELLED" },
    });

    if (request.walletDebitEntryId) {
      const ledgerEntry = await tx.walletLedgerEntry.findUnique({
        where: { id: request.walletDebitEntryId },
      });
      if (ledgerEntry) {
        const wallet = await tx.wallet.findUnique({ where: { userId } });
        if (wallet) {
          const currentBalance = Number(wallet.balance);
          const refundAmount = Number(Math.abs(Number(ledgerEntry.amount)));
          const newBalance = currentBalance + refundAmount;

          await tx.wallet.update({
            where: { id: wallet.id },
            data: { balance: newBalance },
          });

          await tx.walletLedgerEntry.create({
            data: {
              walletId: wallet.id,
              amount: refundAmount,
              balanceAfter: newBalance,
              type: "ADMIN_ADJUSTMENT",
              description: `Refund for cancelled analytics request`,
              createdByUserId: userId,
            },
          });
        }
      }
    }
  });

  await createAuditLog({
    actorUserId: userId,
    action: "analytics_request.cancel",
    targetType: "AnalyticsRequest",
    targetId: requestId,
    details: {},
  });

  return { success: true };
}

export async function listAnalyticsRequests(status?: string): Promise<AnalysisRequestRecord[]> {
  await requireSuperAdminSession();

  const where = status && ["PENDING", "IN_PROGRESS", "DELIVERED", "CANCELLED"].includes(status)
    ? { status: status as "PENDING" | "IN_PROGRESS" | "DELIVERED" | "CANCELLED" }
    : {};

  const requests = await db.analyticsRequest.findMany({
    where,
    include: {
      instructor: { select: { id: true, name: true, email: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return requests.map((r) => ({
    id: r.id,
    instructorId: r.instructorId,
    instructorName: r.instructor.name,
    instructorEmail: r.instructor.email,
    courseIds: (r.courseIds as unknown as AnalysisRequestItem[]) ?? [],
    message: r.message,
    totalPrice: Number(r.totalPrice),
    currency: r.currency,
    status: r.status as AnalysisRequestRecord["status"],
    reportFileUrl: r.reportFileUrl,
    reportFileName: r.reportFileName,
    deliveredAt: r.deliveredAt,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  }));
}

export async function updateRequestStatus(
  requestId: string,
  newStatus: "IN_PROGRESS" | "DELIVERED"
): Promise<{ success: boolean }> {
  await requireSuperAdminSession();

  const request = await db.analyticsRequest.findUnique({ where: { id: requestId } });
  if (!request) throw new Error("NOT_FOUND: Request not found");

  const validTransitions: Record<string, string[]> = {
    PENDING: ["IN_PROGRESS", "CANCELLED"],
    IN_PROGRESS: ["DELIVERED"],
  };

  if (!validTransitions[request.status]?.includes(newStatus)) {
    throw new Error(`CONFLICT: Cannot transition from ${request.status} to ${newStatus}`);
  }

  const updateData: Record<string, unknown> = { status: newStatus };
  if (newStatus === "DELIVERED") updateData.deliveredAt = new Date();

  await db.analyticsRequest.update({ where: { id: requestId }, data: updateData });

  await createNotification({
    userId: request.instructorId,
    type: "analytics_report_delivered",
    title: "Analytics Request Updated",
    body: `Your deep analysis request has been updated to ${newStatus.replace("_", " ").toLowerCase()}.`,
    link: `/dashboard/instructor/student-analytics`,
  });

  await createAuditLog({
    actorUserId: request.instructorId,
    action: `analytics_request.${newStatus.toLowerCase()}`,
    targetType: "AnalyticsRequest",
    targetId: requestId,
    details: { previousStatus: request.status, newStatus },
  });

  return { success: true };
}

export async function completeRequestDelivery(
  requestId: string,
  fileUrl: string,
  fileName: string
): Promise<{ success: boolean }> {
  await requireSuperAdminSession();

  const request = await db.analyticsRequest.findUnique({ where: { id: requestId } });
  if (!request) throw new Error("NOT_FOUND: Request not found");
  if (request.status !== "IN_PROGRESS") throw new Error("CONFLICT: Only IN_PROGRESS requests can be marked as delivered");

  await db.analyticsRequest.update({
    where: { id: requestId },
    data: {
      status: "DELIVERED",
      reportFileUrl: fileUrl,
      reportFileName: fileName,
      deliveredAt: new Date(),
    },
  });

  await createNotification({
    userId: request.instructorId,
    type: "analytics_report_delivered",
    title: "Analytics Report Ready",
    body: `Your deep analysis report is ready for download.`,
    link: `/dashboard/instructor/student-analytics`,
  });

  await createAuditLog({
    actorUserId: request.instructorId,
    action: "analytics_request.delivered",
    targetType: "AnalyticsRequest",
    targetId: requestId,
    details: { previousStatus: request.status, reportFileName: fileName },
  });

  return { success: true };
}

export async function updateDeepAnalysisPrices(
  coursePrice: number,
  diplomaPrice: number
): Promise<{ success: boolean }> {
  const { userId } = await requireSuperAdminSession();

  if (coursePrice < 0 || diplomaPrice < 0) throw new Error("BAD_REQUEST: Prices cannot be negative");

  const { setSetting } = await import("@/lib/services/settings");
  await setSetting("deep_analysis_course_price", String(coursePrice), "NUMBER", "Price per course for deep analysis request", userId);
  await setSetting("deep_analysis_diploma_price", String(diplomaPrice), "NUMBER", "Price per diploma for deep analysis request", userId);

  return { success: true };
}

// ─── ANALYTICS ACCESS ───────────────────────────────────

export interface AnalyticsAccessRecord {
  id: string;
  instructorId: string;
  instructorName: string;
  instructorEmail: string;
  courseId: string;
  courseTitle: string;
  source: string;
  grantedByName: string | null;
  createdAt: Date;
}

export async function approveAnalyticsRequest(requestId: string): Promise<{ success: boolean; accessCount: number }> {
  const { userId } = await requireSuperAdminSession();

  const request = await db.analyticsRequest.findUnique({ where: { id: requestId } });
  if (!request) throw new Error("NOT_FOUND: Request not found");
  if (request.status !== "PENDING" && request.status !== "IN_PROGRESS") {
    throw new Error("CONFLICT: Only PENDING or IN_PROGRESS requests can be approved");
  }

  const items = (request.courseIds as unknown as AnalysisRequestItem[]) ?? [];
  const courseItems = items.filter((i) => i.type === "course");

  const result = await db.$transaction(async (tx) => {
    await tx.analyticsRequest.update({
      where: { id: requestId },
      data: { status: "DELIVERED", deliveredAt: new Date(), reviewedByUserId: userId },
    });

    let accessCount = 0;
    for (const item of courseItems) {
      try {
        await tx.analyticsAccess.create({
          data: {
            instructorId: request.instructorId,
            courseId: item.id,
            source: "REQUEST",
            grantedByUserId: userId,
            analyticsRequestId: requestId,
          },
        });
        accessCount++;
      } catch {
        // unique constraint violation = already has access, skip
      }
    }
    return { accessCount };
  });

  await createNotification({
    userId: request.instructorId,
    type: "analytics_report_delivered",
    title: "Analytics Access Granted",
    body: `Your deep analysis request has been approved. You now have access to view analytics for ${result.accessCount} course(s).`,
    link: `/dashboard/instructor/student-analytics`,
  });

  await createAuditLog({
    actorUserId: userId,
    action: "analytics_request.approved",
    targetType: "AnalyticsRequest",
    targetId: requestId,
    details: { accessCount: result.accessCount },
  });

  return { success: true, accessCount: result.accessCount };
}

export async function grantAnalyticsAccess(
  instructorId: string,
  courseIds: string[]
): Promise<{ success: boolean; granted: number }> {
  const { userId } = await requireSuperAdminSession();

  if (!instructorId) throw new Error("BAD_REQUEST: instructorId is required");
  if (!courseIds || courseIds.length === 0) throw new Error("BAD_REQUEST: At least one courseId is required");

  const instructor = await db.user.findUnique({ where: { id: instructorId }, select: { id: true, name: true } });
  if (!instructor) throw new Error("NOT_FOUND: Instructor not found");

  let granted = 0;
  for (const courseId of courseIds) {
    try {
      await db.analyticsAccess.create({
        data: {
          instructorId,
          courseId,
          source: "ADMIN_GRANT",
          grantedByUserId: userId,
        },
      });
      granted++;
    } catch {
      // unique constraint = already has access
    }
  }

  await createNotification({
    userId: instructorId,
    type: "analytics_report_delivered",
    title: "Analytics Access Granted",
    body: `An admin has granted you access to view analytics for ${granted} course(s).`,
    link: `/dashboard/instructor/student-analytics`,
  });

  await createAuditLog({
    actorUserId: userId,
    action: "analytics_access.grant",
    targetType: "User",
    targetId: instructorId,
    details: { courseIds, granted },
  });

  return { success: true, granted };
}

export async function revokeAnalyticsAccess(
  instructorId: string,
  courseIds: string[]
): Promise<{ success: boolean; revoked: number }> {
  const { userId } = await requireSuperAdminSession();

  if (!instructorId) throw new Error("BAD_REQUEST: instructorId is required");
  if (!courseIds || courseIds.length === 0) throw new Error("BAD_REQUEST: At least one courseId is required");

  const result = await db.analyticsAccess.deleteMany({
    where: { instructorId, courseId: { in: courseIds } },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "analytics_access.revoke",
    targetType: "User",
    targetId: instructorId,
    details: { courseIds, revoked: result.count },
  });

  return { success: true, revoked: result.count };
}

export async function listAllAnalyticsAccess(): Promise<AnalyticsAccessRecord[]> {
  await requireSuperAdminSession();

  const accesses = await db.analyticsAccess.findMany({
    include: {
      instructor: { select: { id: true, name: true, email: true } },
      course: { select: { id: true, title: true } },
      grantedBy: { select: { name: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return accesses.map((a) => ({
    id: a.id,
    instructorId: a.instructorId,
    instructorName: a.instructor.name,
    instructorEmail: a.instructor.email,
    courseId: a.courseId,
    courseTitle: a.course.title,
    source: a.source,
    grantedByName: a.grantedBy?.name ?? null,
    createdAt: a.createdAt,
  }));
}

export async function listMyAnalyticsAccess(): Promise<{
  courses: { id: string; title: string; slug: string; enrolledCount: number; grantedAt: Date; source: string }[];
}> {
  const { userId } = await requireInstructorSession();

  const accesses = await db.analyticsAccess.findMany({
    where: { instructorId: userId },
    include: {
      course: { select: { id: true, title: true, slug: true, enrolledCount: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return {
    courses: accesses.map((a) => ({
      id: a.course.id,
      title: a.course.title,
      slug: a.course.slug,
      enrolledCount: a.course.enrolledCount,
      grantedAt: a.createdAt,
      source: a.source,
    })),
  };
}

export async function hasAnalyticsAccess(courseId: string, userId: string): Promise<boolean> {
  const access = await db.analyticsAccess.findUnique({
    where: { instructorId_courseId: { instructorId: userId, courseId } },
    select: { id: true },
  });
  return !!access;
}

export async function getCourseBehaviorAnalyticsForInstructor(courseId: string): Promise<CourseBehaviorAnalytics> {
  const { userId } = await requireInstructorSession();

  const access = await db.analyticsAccess.findUnique({
    where: { instructorId_courseId: { instructorId: userId, courseId } },
    select: { id: true },
  });
  if (!access) throw new Error("FORBIDDEN: You do not have access to analytics for this course");

  return fetchCourseBehaviorAnalytics(courseId);
}

export async function getAdminPendingRequestCount(): Promise<number> {
  await requireSuperAdminSession();
  return db.analyticsRequest.count({ where: { status: "PENDING" } });
}

export async function listInstructorsForGrant(): Promise<{ id: string; name: string; email: string }[]> {
  await requireSuperAdminSession();

  const instructors = await db.user.findMany({
    where: {
      roleAssignments: {
        some: { role: "INSTRUCTOR", revokedAt: null },
      },
    },
    select: { id: true, name: true, email: true },
    orderBy: { name: "asc" },
  });

  return instructors;
}

export async function listCoursesForGrant(): Promise<{ id: string; title: string; slug: string; instructorName: string }[]> {
  await requireSuperAdminSession();

  const courses = await db.course.findMany({
    select: { id: true, title: true, slug: true, instructor: { select: { name: true } } },
    where: { status: "PUBLISHED" },
    orderBy: { title: "asc" },
  });

  return courses.map((c) => ({ id: c.id, title: c.title, slug: c.slug, instructorName: c.instructor.name }));
}

// ─── Helpers ─────────────────────────────────────────────

function groupByDay(
  items: { [key: string]: Date }[],
  dateField: string,
  days: number
): { date: string; count: number }[] {
  const counts = new Map<string, number>();
  const now = new Date();

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    counts.set(d.toISOString().split("T")[0], 0);
  }

  for (const item of items) {
    const dateVal = (item as Record<string, unknown>)[dateField] as Date;
    const key = new Date(dateVal).toISOString().split("T")[0];
    if (counts.has(key)) {
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }

  return Array.from(counts.entries()).map(([date, count]) => ({ date, count }));
}

function groupByDaySum(
  items: { createdAt: Date; amount: number | unknown }[],
  dateField: string,
  amountField: string,
  days: number
): { date: string; total: number }[] {
  const totals = new Map<string, number>();
  const now = new Date();

  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    totals.set(d.toISOString().split("T")[0], 0);
  }

  for (const item of items) {
    const dateVal = item[dateField as keyof typeof item] as Date;
    const amountVal = item[amountField as keyof typeof item];
    const key = new Date(dateVal).toISOString().split("T")[0];
    if (totals.has(key)) {
      totals.set(key, (totals.get(key) ?? 0) + Number(amountVal));
    }
  }

  return Array.from(totals.entries()).map(([date, total]) => ({
    date,
    total: Math.round(total * 100) / 100,
  }));
}
