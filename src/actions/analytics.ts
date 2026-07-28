"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { can, getUserWithRoles } from "@/lib/authorization";
import { getNumberSetting } from "@/lib/services/settings";

async function requireSuperAdminSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "superadmin.analytics.view")) throw new Error("FORBIDDEN: Super Admin role required");
  return { userId: session.user.id, user };
}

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
