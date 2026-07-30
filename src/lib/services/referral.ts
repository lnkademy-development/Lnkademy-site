import crypto from "node:crypto";
import { cookies } from "next/headers";
import { db } from "@/lib/db";

const REFERRAL_COOKIE = "ref_instructor_id";
const REFERRAL_MAX_AGE = 86400;

export function generateReferralToken(): string {
  return crypto.randomUUID().replace(/-/g, "").slice(0, 16);
}

export async function setReferralCookie(instructorId: string) {
  const c = await cookies();
  c.set(REFERRAL_COOKIE, instructorId, {
    maxAge: REFERRAL_MAX_AGE,
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
  });
}

export async function clearReferralCookie() {
  const c = await cookies();
  c.delete(REFERRAL_COOKIE);
}

export async function getReferralInstructorId(): Promise<string | null> {
  const c = await cookies();
  const val = c.get(REFERRAL_COOKIE)?.value;
  return val ?? null;
}

export async function lookupReferralToken(token: string) {
  return db.instructorProfile.findUnique({
    where: { referralToken: token },
    select: { userId: true, user: { select: { name: true } } },
  });
}

export async function getReferralStats(userId: string) {
  const enrollments = await db.enrollment.findMany({
    where: { referredByUserId: userId },
    select: {
      id: true,
      enrolledAt: true,
      course: { select: { id: true, title: true, slug: true } },
      user: { select: { id: true, name: true } },
      walletDebitEntry: { select: { amount: true } },
    },
    orderBy: { enrolledAt: "desc" },
  });

  const totalReferralEnrollments = enrollments.length;
  const totalReferralRevenue = enrollments.reduce((sum, e) => {
    if (e.walletDebitEntry) {
      return sum + Number(e.walletDebitEntry.amount);
    }
    return sum;
  }, 0);

  return {
    totalReferralEnrollments,
    totalReferralRevenue,
    enrollments: enrollments.map((e) => ({
      id: e.id,
      enrolledAt: e.enrolledAt,
      courseTitle: e.course.title,
      courseSlug: e.course.slug,
      studentName: e.user.name,
      amount: e.walletDebitEntry ? Number(e.walletDebitEntry.amount) : 0,
    })),
  };
}

export async function getReferralAnomalyCount(): Promise<number> {
  const threshold = 10;
  const windowMs = 3600000;

  const recent = await db.enrollment.findMany({
    where: {
      referredByUserId: { not: null },
      enrolledAt: { gte: new Date(Date.now() - windowMs) },
    },
    select: { referredByUserId: true, enrolledAt: true, courseId: true },
  });

  const sessions = new Map<string, { count: number; courseIds: Set<string> }>();
  for (const r of recent) {
    const uid = r.referredByUserId!;
    const existing = sessions.get(uid) ?? { count: 0, courseIds: new Set<string>() };
    existing.count++;
    existing.courseIds.add(r.courseId);
    sessions.set(uid, existing);
  }

  let anomalyCount = 0;
  for (const [, s] of sessions) {
    if (s.count > threshold && s.courseIds.size <= 2) {
      anomalyCount++;
    }
  }

  return anomalyCount;
}

export type ReferralStats = Awaited<ReturnType<typeof getReferralStats>>;
