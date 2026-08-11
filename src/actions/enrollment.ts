"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { can, getUserWithRoles, type UserWithRoles } from "@/lib/authorization";
import { createWalletEntry, settleCourseCommissionInTx } from "@/lib/services/wallet";
import { resolveTransactionCommission } from "@/lib/services/commission";
import { getReferralInstructorId, clearReferralCookie } from "@/lib/services/referral";
import { createAuditLog } from "@/lib/services/audit";
import { createNotification } from "@/lib/services/notification";
import { recomputeInstructorBadges } from "@/lib/services/badges";
import { getNumberSetting } from "@/lib/services/settings";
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

  // ─── Resolve referral code (if provided) ────────────────
  let affiliateProfile: { id: string; userId: string } | null = null;
  let isReferral = false;
  let referringInstructorId: string | null = null;
  let shouldClearReferralCookie = false;

  if (parsed.referralCode) {
    const profile = await db.affiliateProfile.findUnique({
      where: { referralCode: parsed.referralCode },
      select: { id: true, userId: true },
    });
    if (profile) {
      affiliateProfile = profile;
      isReferral = true;
    }
  }

  // ─── Instructor referral cookie — only if NOT already an affiliate referral ───
  if (!affiliateProfile) {
    const cookieInstructorId = await getReferralInstructorId();
    if (cookieInstructorId && cookieInstructorId === course.instructorId) {
      referringInstructorId = cookieInstructorId;
      isReferral = true;
      shouldClearReferralCookie = true;
    }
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
    const currentWallet = await tx.wallet.findUnique({ where: { id: walletId } });
    if (!currentWallet) throw new Error("NOT_FOUND: Wallet not found");

    const currentBalance = Number(currentWallet.balance);
    if (currentBalance < finalPrice) {
      throw new Error("INSUFFICIENT_BALANCE: Insufficient wallet balance");
    }

    const newBalance = currentBalance - finalPrice;

    const ledgerEntry = await tx.walletLedgerEntry.create({
      data: {
        walletId,
        amount: -finalPrice,
        balanceAfter: newBalance,
        type: "ENROLLMENT_PURCHASE",
        referenceType: "Course",
        referenceId: parsed.courseId,
        description: `Enrolled in: ${course.title}${promoCodeId ? ` (promo: ${parsed.promoCode})` : ""}`,
        createdByUserId: userId,
        reason: `Course purchase: ${course.title}`,
      },
    });

    await tx.wallet.update({
      where: { id: walletId },
      data: { balance: newBalance },
    });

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

  // ─── Affiliate commission (if referred) ─────────────────
  if (affiliateProfile && finalPrice > 0) {
    const referralAffiliatePercent = await getNumberSetting("referral_affiliate_percent", 5);
    const affiliateAmount = Math.round(finalPrice * (referralAffiliatePercent / 100));
    if (affiliateAmount > 0) {
      const affiliateWallet = await db.wallet.findUnique({
        where: { userId: affiliateProfile.userId },
      });
      if (affiliateWallet) {
        await createWalletEntry({
          walletId: affiliateWallet.id,
          amount: affiliateAmount,
          type: "AFFILIATE_COMMISSION",
          description: `Commission from referred enrollment in: ${course.title}`,
          referenceType: "Enrollment",
          referenceId: result.enrollment.id,
          createdByUserId: userId,
          reason: `Affiliate commission: ${referralAffiliatePercent}% of ${finalPrice} EGP`,
        });
      }

      await db.referralTracking.create({
        data: {
          affiliateId: affiliateProfile.id,
          referredUserId: userId,
          courseId: course.id,
          enrollmentId: result.enrollment.id,
          commissionAmount: affiliateAmount,
          status: "PAID",
        },
      });

      await db.affiliateProfile.update({
        where: { id: affiliateProfile.id },
        data: {
          totalReferrals: { increment: 1 },
          totalCommission: { increment: affiliateAmount },
        },
      });

      await createNotification({
        userId: affiliateProfile.userId,
        type: "affiliate_commission",
        title: "Commission Earned",
        body: `You earned ${affiliateAmount} EGP commission from a referral enrollment in "${course.title}".`,
        link: "/dashboard/wallet",
      });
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

  const creditEntry = await createWalletEntry({
    walletId: enrollment.walletDebitEntry.walletId,
    amount: Math.abs(Number(enrollment.walletDebitEntry.amount)),
    type: "ENROLLMENT_REFUND",
    description: "Refund for course enrollment",
    referenceType: "Enrollment",
    referenceId: enrollment.id,
    createdByUserId: adminUserId,
    reason: parsed.reason,
  });

  await db.enrollment.update({
    where: { id: enrollment.id },
    data: { status: "CANCELLED" },
  });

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

// ─── Student: Get Own Enrollments ──────────────────────

export async function getMyEnrollments() {
  const { userId } = await requireStudentSession();
  return db.enrollment.findMany({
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
    if (!enrollment || enrollment.status !== "ACTIVE") {
      throw new Error("FORBIDDEN: Not enrolled in this course");
    }
  }

  return { userId: session.user.id, user, course, isOwner, isAdmin };
}
