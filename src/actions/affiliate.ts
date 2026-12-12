"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { can, getUserWithRoles, hasRole, isSuperAdmin } from "@/lib/authorization";
import { createAuditLog } from "@/lib/services/audit";
import { createNotification } from "@/lib/services/notification";
import { getWithdrawableBalance } from "@/lib/services/wallet";
import { setSetting } from "@/lib/services/settings";
import { createCommissionRule } from "@/lib/services/commission";
import {
  AFFILIATE_ATTRIBUTION_WINDOW_DAYS_KEY,
  generateAffiliateCode,
  getAffiliateAttributionWindowDays,
  getAffiliateProgramEnabled,
  resolveAffiliateCommissionRate,
} from "@/lib/services/affiliate";
import { setFeatureFlag } from "@/lib/services/feature-flags";
import {
  applyAsAffiliateSchema,
  reviewAffiliateApplicationSchema,
  updateAffiliateProgramSchema,
  type ApplyAsAffiliateInput,
  type ReviewAffiliateApplicationInput,
  type UpdateAffiliateProgramInput,
} from "@/lib/validations/affiliate";

// ─── Session Helpers ───────────────────────────────────

async function requireStudentSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "affiliate.apply")) throw new Error("FORBIDDEN: Student role required");
  return { userId: session.user.id, user };
}

async function requireAffiliateSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!hasRole(user, "AFFILIATE")) throw new Error("FORBIDDEN: Affiliate role required");
  return { userId: session.user.id, user };
}

async function requireAffiliateReviewSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!isSuperAdmin(user) && !can(user, "affiliate.application.review")) {
    throw new Error("FORBIDDEN: Admin role required");
  }
  return { userId: session.user.id, user };
}

async function requireAffiliateProgramSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!isSuperAdmin(user) && !can(user, "affiliate.program.manage")) {
    throw new Error("FORBIDDEN: Admin role required");
  }
  return { userId: session.user.id, user };
}

// ─── Apply as Affiliate ──────────────────────────────

export async function applyAsAffiliate(input: ApplyAsAffiliateInput) {
  const { userId } = await requireStudentSession();

  if (!(await getAffiliateProgramEnabled())) {
    throw new Error("CONFLICT: The affiliate program is currently disabled.");
  }

  const parsed = applyAsAffiliateSchema.parse(input);

  const existing = await db.roleApplication.findUnique({
    where: { userId_targetRole: { userId, targetRole: "AFFILIATE" } },
  });
  if (existing && existing.status !== "REJECTED") {
    throw new Error("CONFLICT: You already have a pending or approved application");
  }

  const application = await db.roleApplication.create({
    data: {
      userId,
      targetRole: "AFFILIATE",
      status: "APPLIED",
      payload: {
        motivation: parsed.motivation,
      },
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "affiliate.apply",
    targetType: "RoleApplication",
    targetId: application.id,
    details: { motivationLength: parsed.motivation.length },
  });

  await createNotification({
    userId: userId,
    type: "application_submitted",
    title: "Affiliate Application Submitted",
    body: "Your affiliate application has been submitted for review.",
    link: "/dashboard",
  });

  return application;
}

// ─── Get My Application ────────────────────────────────

export async function getMyAffiliateApplication() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");

  return db.roleApplication.findUnique({
    where: { userId_targetRole: { userId: session.user.id, targetRole: "AFFILIATE" } },
    include: {
      reviewedBy: { select: { id: true, name: true } },
    },
  });
}

// ─── Admin: Get All Affiliate Applications ─────────────

export async function getAffiliateApplications() {
  await requireAffiliateReviewSession();

  return db.roleApplication.findMany({
    where: { targetRole: "AFFILIATE" },
    orderBy: { createdAt: "desc" },
    include: {
      user: { select: { id: true, name: true, email: true, username: true } },
      reviewedBy: { select: { id: true, name: true } },
    },
  });
}

// ─── Admin: Review Application ─────────────────────────

export async function reviewAffiliateApplication(input: ReviewAffiliateApplicationInput) {
  const { userId: adminUserId } = await requireAffiliateReviewSession();
  const parsed = reviewAffiliateApplicationSchema.parse(input);

  const application = await db.roleApplication.findUnique({
    where: { id: parsed.applicationId },
    include: { user: { select: { id: true, name: true, email: true } } },
  });
  if (!application) throw new Error("NOT_FOUND: Application not found");
  if (application.status !== "APPLIED") {
    throw new Error(`CONFLICT: Application is ${application.status} — only APPLIED can be reviewed`);
  }
  if (application.userId === adminUserId) {
    throw new Error("FORBIDDEN: Cannot review your own application");
  }

  const updated = await db.roleApplication.update({
    where: { id: parsed.applicationId },
    data: {
      status: parsed.decision,
      reviewedByUserId: adminUserId,
      rejectionReason: parsed.decision === "REJECTED" ? parsed.rejectionReason : null,
      reviewedAt: new Date(),
    },
  });

  if (parsed.decision === "APPROVED") {
    await db.roleAssignment.create({
      data: {
        userId: application.userId,
        role: "AFFILIATE",
        scopeType: "GLOBAL",
        grantedByUserId: adminUserId,
      },
    });

    const existingProfile = await db.affiliateProfile.findUnique({
      where: { userId: application.userId },
    });
    if (!existingProfile) {
      const name = application.user?.name ?? application.user?.email ?? "affiliate";
      const referralCode = generateAffiliateCode(name);
      await db.affiliateProfile.create({
        data: {
          userId: application.userId,
          referralCode,
        },
      });
    }

    await createNotification({
      userId: application.userId,
      type: "application_approved",
      title: "Affiliate Application Approved",
      body: "Congratulations! Your affiliate application was approved. Share your link to start earning.",
      link: "/dashboard/affiliate",
    });
  } else {
    await createNotification({
      userId: application.userId,
      type: "application_rejected",
      title: "Affiliate Application Rejected",
      body: parsed.rejectionReason || "Your affiliate application was rejected.",
      link: "/dashboard",
    });
  }

  await createAuditLog({
    actorUserId: adminUserId,
    action: "affiliate.application.review",
    targetType: "RoleApplication",
    targetId: application.id,
    details: { decision: parsed.decision },
  });

  return updated;
}

// ─── Affiliate: Dashboard ──────────────────────────────

export async function getMyAffiliateDashboard() {
  const { userId } = await requireAffiliateSession();

  const profile = await db.affiliateProfile.findUnique({
    where: { userId },
    include: {
      user: { select: { name: true, email: true } },
    },
  });
  if (!profile) throw new Error("NOT_FOUND: Affiliate profile not found");

  const tracking = await db.referralTracking.findMany({
    where: { affiliateId: profile.id },
    select: { id: true, status: true, commissionAmount: true, createdAt: true, referredUser: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
  });

  const wallet = await db.wallet.findUnique({ where: { userId } });
  const withdrawable = wallet ? await getWithdrawableBalance(wallet.id) : 0;

  const pending = tracking.filter((t) => t.status === "PENDING");
  const paid = tracking.filter((t) => t.status === "PAID");

  const origin = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  return {
    profile: {
      id: profile.id,
      referralCode: profile.referralCode,
      link: `${origin}/a/${profile.referralCode}`,
      clicks: profile.clicks,
      totalReferrals: profile.totalReferrals,
      totalCommission: Number(profile.totalCommission),
    },
    stats: {
      pendingCount: pending.length,
      pendingAmount: pending.reduce((s, t) => s + Number(t.commissionAmount), 0),
      paidCount: paid.length,
      paidAmount: paid.reduce((s, t) => s + Number(t.commissionAmount), 0),
      withdrawable,
    },
    recent: tracking.slice(0, 20).map((t) => ({
      id: t.id,
      status: t.status,
      commissionAmount: Number(t.commissionAmount),
      createdAt: t.createdAt,
      referredUser: t.referredUser,
    })),
    program: {
      enabled: await getAffiliateProgramEnabled(),
      windowDays: await getAffiliateAttributionWindowDays(),
      rate: await resolveAffiliateCommissionRate(),
    },
  };
}

// ─── Admin: Program Configuration ──────────────────────

export async function getAffiliateProgramConfig() {
  await requireAffiliateProgramSession();

  return {
    enabled: await getAffiliateProgramEnabled(),
    windowDays: await getAffiliateAttributionWindowDays(),
    rate: await resolveAffiliateCommissionRate(),
  };
}

export async function updateAffiliateProgramConfig(input: UpdateAffiliateProgramInput) {
  const { userId: adminUserId } = await requireAffiliateProgramSession();
  const parsed = updateAffiliateProgramSchema.parse(input);

  await setSetting(
    AFFILIATE_ATTRIBUTION_WINDOW_DAYS_KEY,
    parsed.windowDays,
    "NUMBER",
    "Attribution window (days) for affiliate commissions.",
    adminUserId
  );
  await setFeatureFlag("affiliate_program", parsed.enabled, adminUserId);
  await createCommissionRule({
    scope: "AFFILIATE",
    rate: parsed.rate,
    createdByUserId: adminUserId,
  });

  await createAuditLog({
    actorUserId: adminUserId,
    action: "affiliate.program.manage",
    targetType: "FeatureFlag",
    targetId: "affiliate_program",
    details: { ...parsed },
  });

  return {
    enabled: parsed.enabled,
    windowDays: parsed.windowDays,
    rate: parsed.rate,
  };
}
