"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { can, getUserWithRoles, type UserWithRoles } from "@/lib/authorization";
import { createWalletEntryTx, settleCourseCommissionInTx } from "@/lib/services/wallet";
import { resolveTransactionCommission } from "@/lib/services/commission";
import { getReferralInstructorId, clearReferralCookie } from "@/lib/services/referral";
import {
  clearAffiliateCookie,
  creditAffiliateCommission,
  resolveAffiliateAttribution,
} from "@/lib/services/affiliate";
import { createAuditLog } from "@/lib/services/audit";
import { createNotification } from "@/lib/services/notification";
import { recomputeInstructorBadges } from "@/lib/services/badges";
import { getNumberSetting } from "@/lib/services/settings";
import { isFeatureEnabled } from "@/lib/services/feature-flags";
import { enrollCourseSchema, refundEnrollmentSchema } from "@/lib/validations/wallet";
import { enqueueRecommendationRecompute } from "@/lib/queue";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";

// ─── Session Helpers ───────────────────────────────────

async function requireStudentSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "enrollment.create")) throw new Error("FORBIDDEN: Student role required");
  return { userId: session.user.id, user };
}

async function requireAdminSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "enrollment.approve")) throw new Error("FORBIDDEN: Admin role required");
  return { userId: session.user.id, user };
}

// ─── Promo Code Helpers ────────────────────────────────

function calculateDiscount(price: number, discountType: string, discountValue: number): number {
  if (discountType === "PERCENTAGE") {
    return Math.round((price * discountValue) / 100);
  }
  return Math.min(discountValue, price);
}

// ─── Student: Enroll in Course ─────────────────────────

export async function enrollCourse(input: { courseId: string; promoCode?: string }) {
  const { userId } = await requireStudentSession();
  const parsed = enrollCourseSchema.parse(input);

  const { allowed } = await checkRateLimit(`enroll:${userId}`, RATE_LIMITS.ENROLL);
  if (!allowed) throw new Error("RATE_LIMITED: Too many enrollment attempts. Please wait.");

  const course = await db.course.findUnique({ where: { id: parsed.courseId } });
  if (!course) throw new Error("NOT_FOUND: Course not found");
  if (course.status !== "PUBLISHED") throw new Error("CONFLICT: Course is not published");

  // A BUNDLE_ONLY diploma blocks individual enrollment server-side.
  const bundleOnlyDiploma = await db.diploma.findFirst({
    where: {
      status: "PUBLISHED",
      pricingPolicy: "BUNDLE_ONLY",
      courses: { some: { courseId: course.id } },
    },
    select: { id: true, title: true, slug: true },
  });
  if (bundleOnlyDiploma) {
    throw new Error(
      `BUNDLE_ONLY:${bundleOnlyDiploma.slug}: This course is only available through the diploma "${bundleOnlyDiploma.title}" — enroll via the diploma instead`
    );
  }

  const existing = await db.enrollment.findUnique({
    where: { userId_courseId: { userId, courseId: parsed.courseId } },
  });
  if (existing) throw new Error("CONFLICT: Already enrolled in this course");

  const priceNum = Number(course.price);

  // ─── Resolve affiliate attribution (cookie or manual code) ─────
  const affiliateAttribution = await resolveAffiliateAttribution(userId, parsed.referralCode);

  // ─── Instructor referral cookie — independent of affiliate attribution ───
  let referringInstructorId: string | null = null;
  let isReferral = false;
  let shouldClearReferralCookie = false;

  const cookieInstructorId = await getReferralInstructorId();
  if (cookieInstructorId && cookieInstructorId === course.instructorId) {
    referringInstructorId = cookieInstructorId;
    isReferral = true;
    shouldClearReferralCookie = true;
  }

  // ─── Free course (or zero after promo) — instant ACTIVE ───
  if (priceNum === 0) {
    const enrollment = await db.enrollment.create({
      data: {
        userId,
        courseId: parsed.courseId,
        status: "ACTIVE",
        ...(referringInstructorId ? { referredByUserId: referringInstructorId } : {}),
      },
    });

    await db.course.update({
      where: { id: parsed.courseId },
      data: { enrolledCount: { increment: 1 } },
    });

    await db.instructorProfile.update({
      where: { userId: course.instructorId },
      data: { totalStudents: { increment: 1 } },
    });

    if (shouldClearReferralCookie) clearReferralCookie().catch(console.error);

    await createAuditLog({
      actorUserId: userId,
      action: "enrollment.create",
      targetType: "Enrollment",
      targetId: enrollment.id,
      details: { courseId: parsed.courseId, price: 0 },
    });

    enqueueRecommendationRecompute(userId).catch(console.error);
    recomputeInstructorBadges(course.instructorId).catch(console.error);

    return enrollment;
  }

  // ─── Validate promo code (if provided) ────────────────────
  let promoCodeId: string | null = null;
  let discountAmount = 0;
  let finalPrice = priceNum;

  if (parsed.promoCode) {
    if (!(await isFeatureEnabled("promo_codes"))) {
      throw new Error("CONFLICT: Promo codes are currently disabled");
    }
    const promoCode = await db.promoCode.findUnique({ where: { code: parsed.promoCode } });
    if (!promoCode) throw new Error("NOT_FOUND: Promo code not found");
    if (!promoCode.isActive) throw new Error("CONFLICT: Promo code is inactive");
    if (promoCode.expiresAt && new Date() > promoCode.expiresAt) {
      throw new Error("CONFLICT: Promo code has expired");
    }
    if (promoCode.maxUses !== null && promoCode.currentUses >= promoCode.maxUses) {
      throw new Error("CONFLICT: Promo code usage limit reached");
    }
    if (promoCode.courseId !== null && promoCode.courseId !== parsed.courseId) {
      throw new Error("CONFLICT: Promo code is not valid for this course");
    }

    discountAmount = calculateDiscount(priceNum, promoCode.discountType, Number(promoCode.discountValue));
    finalPrice = Math.max(0, priceNum - discountAmount);
    promoCodeId = promoCode.id;
  }

  // ─── Zero after promo — instant ACTIVE, no wallet interaction ───
  if (finalPrice === 0) {
    const result = await db.$transaction(async (tx) => {
      if (promoCodeId) {
        await tx.promoCode.update({
          where: { id: promoCodeId },
          data: { currentUses: { increment: 1 } },
        });
      }

      const enrollment = await tx.enrollment.create({
        data: {
          userId,
          courseId: parsed.courseId,
          status: "ACTIVE",
          ...(referringInstructorId ? { referredByUserId: referringInstructorId } : {}),
        },
      });

      await tx.course.update({
        where: { id: parsed.courseId },
        data: { enrolledCount: { increment: 1 } },
      });

      await tx.instructorProfile.update({
        where: { userId: course.instructorId },
        data: { totalStudents: { increment: 1 } },
      });

      return { enrollment };
    });

    await createAuditLog({
      actorUserId: userId,
      action: "enrollment.create",
      targetType: "Enrollment",
      targetId: result.enrollment.id,
      details: { courseId: parsed.courseId, price: priceNum, discount: discountAmount, finalPrice: 0, promoCodeId },
    });

    if (shouldClearReferralCookie) clearReferralCookie().catch(console.error);

    recomputeInstructorBadges(course.instructorId).catch(console.error);

    return result.enrollment;
  }

  // ─── Paid course — atomic: wallet debit + enrollment ──────
  const wallet = await db.wallet.findUnique({ where: { userId } });
  if (!wallet) throw new Error("NOT_FOUND: Wallet not found");
  const walletId = wallet.id;

  // ─── Resolve commission BEFORE the transaction ──────────
  // commissionRate = platform CUT (30% GLOBAL / 15% REFERRAL); instructor
  // share = 1 - rate. Commission + earning settle atomically with the enrollment.
  let commissionRate: number;
  let commissionRuleId: string | undefined;
  let commissionScope: string | undefined;
  try {
    const commission = await resolveTransactionCommission(course.instructorId, isReferral);
    commissionRate = commission.rate;
    commissionRuleId = commission.ruleId;
    commissionScope = commission.scope;
  } catch {
    const fallback = await getNumberSetting("instructor_earning_percent", 70);
    commissionRate = 1 - fallback / 100;
  }

  const result = await db.$transaction(async (tx) => {
    // The balance guard is inside the UPDATE itself (a conditional decrement), not a
    // read followed by a write. Two concurrent purchases can no longer both pass the
    // same balance check and overdraw the wallet.
    let ledgerEntry;
    try {
      ledgerEntry = await createWalletEntryTx(tx, {
        walletId,
        amount: -finalPrice,
        type: "ENROLLMENT_PURCHASE",
        referenceType: "Course",
        referenceId: parsed.courseId,
        description: `Enrolled in: ${course.title}${promoCodeId ? ` (promo: ${parsed.promoCode})` : ""}`,
        createdByUserId: userId,
        reason: `Course purchase: ${course.title}`,
      });
    } catch (error) {
      if (error instanceof Error && error.message === "Insufficient wallet balance") {
        throw new Error("INSUFFICIENT_BALANCE: Insufficient wallet balance");
      }
      throw error;
    }

    if (promoCodeId) {
      await tx.promoCode.update({
        where: { id: promoCodeId },
        data: { currentUses: { increment: 1 } },
      });
    }

    const enrollment = await tx.enrollment.create({
      data: {
        userId,
        courseId: parsed.courseId,
        status: "ACTIVE",
        walletDebitEntryId: ledgerEntry.id,
        ...(referringInstructorId ? { referredByUserId: referringInstructorId } : {}),
      },
    });

    await tx.course.update({
      where: { id: parsed.courseId },
      data: { enrolledCount: { increment: 1 } },
    });

    await tx.instructorProfile.update({
      where: { userId: course.instructorId },
      data: { totalStudents: { increment: 1 } },
    });

    // ─── Atomic settlement: instructor NET + platform commission ───
    const instructorWallet = await tx.wallet.findUnique({
      where: { userId: course.instructorId },
    });
    const settlement = instructorWallet
      ? await settleCourseCommissionInTx(tx, {
          instructorWalletId: instructorWallet.id,
          instructorUserId: course.instructorId,
          enrollmentId: enrollment.id,
          courseTitle: course.title,
          grossAmount: finalPrice,
          commissionRate,
          ruleId: commissionRuleId,
          scope: commissionScope,
          createdByUserId: userId,
        })
      : null;

    return { enrollment, ledgerEntry, settlement };
  });

  if (shouldClearReferralCookie) clearReferralCookie().catch(console.error);

  // ─── Instructor earning notification (post-commit) ──────
  const netEarningAmount = result.settlement?.netAmount ?? 0;
  if (netEarningAmount > 0) {
    await createNotification({
      userId: course.instructorId,
      type: "instructor_earning",
      title: "New Earning",
      body: `You earned ${netEarningAmount} EGP from a new enrollment in "${course.title}".`,
      link: "/dashboard/instructor/earnings",
    });
  }

  // ─── Affiliate commission (one-time; window + closure enforced) ─────
  if (affiliateAttribution && finalPrice > 0) {
    const credit = await creditAffiliateCommission({
      affiliateProfileId: affiliateAttribution.affiliateId,
      affiliateUserId: affiliateAttribution.affiliateUserId,
      referredUserId: userId,
      courseId: parsed.courseId,
      courseTitle: course.title,
      enrollmentId: result.enrollment.id,
      finalPrice,
      referenceType: "Enrollment",
    });

    if (credit.credited && credit.amount > 0) {
      await createNotification({
        userId: affiliateAttribution.affiliateUserId,
        type: "affiliate_commission",
        title: "Commission Earned",
        body: `You earned ${credit.amount} EGP commission from a referred enrollment in "${course.title}".`,
        link: "/dashboard/affiliate",
      });
      clearAffiliateCookie().catch(console.error);
    }
  }

  await createAuditLog({
    actorUserId: userId,
    action: "enrollment.create",
    targetType: "Enrollment",
    targetId: result.enrollment.id,
    details: {
      courseId: parsed.courseId,
      originalPrice: priceNum,
      discount: discountAmount,
      finalPrice,
      promoCodeId,
      referralCode: parsed.referralCode ?? null,
      instructorShare: Number((1 - commissionRate).toFixed(4)),
      commissionRate: Number(commissionRate.toFixed(4)),
      netAmount: result.settlement?.netAmount ?? 0,
      commissionAmount: result.settlement?.commissionAmount ?? 0,
      commissionRuleId: commissionRuleId ?? null,
      commissionScope: commissionScope ?? null,
      walletDebitEntryId: result.ledgerEntry.id,
    },
  });

  enqueueRecommendationRecompute(userId).catch(console.error);
  recomputeInstructorBadges(course.instructorId).catch(console.error);

  return result.enrollment;
}

// ─── Admin/Instructor: Refund Enrollment ───────────────

export async function refundEnrollment(input: { enrollmentId: string; reason: string }) {
  const { userId: adminUserId } = await requireAdminSession();
  const parsed = refundEnrollmentSchema.parse(input);

  const enrollment = await db.enrollment.findUnique({
    where: { id: parsed.enrollmentId },
    include: { walletDebitEntry: true },
  });
  if (!enrollment) throw new Error("NOT_FOUND: Enrollment not found");
  if (enrollment.status !== "ACTIVE") {
    throw new Error(`CONFLICT: Cannot refund enrollment with status ${enrollment.status}`);
  }
  if (enrollment.diplomaId) {
    throw new Error("CONFLICT: Diploma enrollments must be refunded as a group via the diploma");
  }
  if (!enrollment.walletDebitEntry) {
    throw new Error("CONFLICT: Free enrollment cannot be refunded via wallet");
  }

  // One transaction, and the status flip is conditional: only the caller that moves
  // the enrollment out of ACTIVE credits the wallet. A crash or a concurrent second
  // call cannot refund twice, and the ledger key makes a duplicate impossible.
  const creditEntry = await db.$transaction(async (tx) => {
    const claimed = await tx.enrollment.updateMany({
      where: { id: enrollment.id, status: "ACTIVE" },
      data: { status: "CANCELLED" },
    });

    if (claimed.count === 0) {
      throw new Error("CONFLICT: This enrollment is no longer active, so it cannot be refunded");
    }

    const entry = await createWalletEntryTx(tx, {
      walletId: enrollment.walletDebitEntry!.walletId,
      amount: Math.abs(Number(enrollment.walletDebitEntry!.amount)),
      type: "ENROLLMENT_REFUND",
      description: "Refund for course enrollment",
      referenceType: "Enrollment",
      referenceId: enrollment.id,
      createdByUserId: adminUserId,
      reason: parsed.reason,
      idempotencyKey: `refund:${enrollment.id}`,
    });

    await tx.course.update({
      where: { id: enrollment.courseId },
      data: { enrolledCount: { decrement: 1 } },
    });

    return entry;
  });

  const enrollmentCourse = await db.course.findUnique({
    where: { id: enrollment.courseId },
    select: { instructorId: true },
  });
  if (enrollmentCourse) {
    await db.instructorProfile.update({
      where: { userId: enrollmentCourse.instructorId },
      data: { totalStudents: { decrement: 1 } },
    });
  }

  await createAuditLog({
    actorUserId: adminUserId,
    action: "enrollment.refund",
    targetType: "Enrollment",
    targetId: enrollment.id,
    details: {
      userId: enrollment.userId,
      courseId: enrollment.courseId,
      amount: Math.abs(Number(enrollment.walletDebitEntry.amount)),
      reason: parsed.reason,
      creditEntryId: creditEntry.id,
    },
  });

  await createNotification({
    userId: enrollment.userId,
    type: "enrollment_refunded",
    title: "Enrollment Refunded",
    body: "Your enrollment has been refunded. The amount has been credited back to your wallet.",
    link: "/dashboard/enrollments",
  });

  return { enrollment, creditEntry };
}

// ─── Live Progress Computation ─────────────────────────

/**
 * Computes live progressPercent for a set of enrollments by counting
 * completed vs total lessons per course. Returns a Map from courseId → percent.
 */
export async function computeEnrollmentProgress(
  userId: string,
  courseIds: string[],
): Promise<Map<string, number>> {
  if (courseIds.length === 0) return new Map();

  const [totalByModule, completedLessons] = await Promise.all([
    db.lesson.groupBy({
      by: ["moduleId"],
      where: { module: { courseId: { in: courseIds } } },
      _count: { id: true },
    }),
    db.lessonProgress.findMany({
      where: {
        userId,
        completed: true,
        lesson: { module: { courseId: { in: courseIds } } },
      },
      select: { lessonId: true },
    }),
  ]);

  const moduleToCourse = await db.module.findMany({
    where: { courseId: { in: courseIds } },
    select: { id: true, courseId: true },
  });
  const moduleIdToCourseId = new Map(moduleToCourse.map((m) => [m.id, m.courseId]));

  const totalByCourse = new Map<string, number>();
  for (const row of totalByModule) {
    const courseId = moduleIdToCourseId.get(row.moduleId);
    if (courseId) {
      totalByCourse.set(courseId, (totalByCourse.get(courseId) ?? 0) + row._count.id);
    }
  }

  const completedByCourse = new Map<string, number>();
  if (completedLessons.length > 0) {
    const lessonIds = completedLessons.map((r) => r.lessonId);
    const lessonModules = await db.lesson.findMany({
      where: { id: { in: lessonIds } },
      select: { id: true, moduleId: true },
    });
    const lessonIdToCourseId = new Map(
      lessonModules
        .map((l) => [l.id, moduleIdToCourseId.get(l.moduleId)] as const)
        .filter((pair): pair is [string, string] => pair[1] !== undefined),
    );
    for (const row of completedLessons) {
      const courseId = lessonIdToCourseId.get(row.lessonId);
      if (courseId) {
        completedByCourse.set(courseId, (completedByCourse.get(courseId) ?? 0) + 1);
      }
    }
  }

  const result = new Map<string, number>();
  for (const cid of courseIds) {
    const total = totalByCourse.get(cid) ?? 0;
    const completed = completedByCourse.get(cid) ?? 0;
    result.set(cid, total > 0 ? Math.round((completed / total) * 100) : 0);
  }
  return result;
}

// ─── Student: Get Own Enrollments ──────────────────────

export async function getMyEnrollments() {
  const { userId } = await requireStudentSession();
  const enrollments = await db.enrollment.findMany({
    where: { userId },
    include: {
      course: {
        select: {
          id: true, title: true, slug: true, thumbnailUrl: true,
          averageRating: true, enrolledCount: true,
        },
      },
    },
    orderBy: { enrolledAt: "desc" },
  });

  if (enrollments.length === 0) return [];

  const courseIds = enrollments.map((e) => e.courseId);
  const progressMap = await computeEnrollmentProgress(userId, courseIds);

  return enrollments.map((enrollment) => ({
    ...enrollment,
    progressPercent: progressMap.get(enrollment.courseId) ?? 0,
  }));
}

// ─── Public: Check Enrollment Status ───────────────────

export async function isEnrolledInCourse(courseId: string): Promise<boolean> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) return false;
  const enrollment = await db.enrollment.findUnique({
    where: { userId_courseId: { userId: session.user.id, courseId } },
  });
  return enrollment?.status === "ACTIVE";
}

// ─── Internal: Require Active Enrollment ───────────────

export async function requireEnrollment(courseId: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");

  const course = await db.course.findUnique({ where: { id: courseId } });
  if (!course) throw new Error("NOT_FOUND: Course not found");

  const isOwner = course.instructorId === session.user.id;
  const isAdmin = can(user, "admin.settings.edit");

  if (!isOwner && !isAdmin) {
    if (!can(user, "lesson.read")) throw new Error("FORBIDDEN: Student role required");
    const enrollment = await db.enrollment.findUnique({
      where: { userId_courseId: { userId: session.user.id, courseId } },
    });
    // COMPLETED is a progress state, not an access-control state: students
    // keep lifetime access to review videos, materials and notes.
    if (!enrollment || (enrollment.status !== "ACTIVE" && enrollment.status !== "COMPLETED")) {
      throw new Error("FORBIDDEN: Not enrolled in this course");
    }
  }

  return { userId: session.user.id, user, course, isOwner, isAdmin };
}
