"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { can, getUserWithRoles, ADMIN_PAGES, ADMIN_DEFAULT_PAGES } from "@/lib/authorization";
import { createAuditLog } from "@/lib/services/audit";
import { createNotification } from "@/lib/services/notification";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { inviteAdminSchema } from "@/lib/validations/admin";
import { toDemoAccountSummary } from "@/lib/demo-accounts";
import crypto from "crypto";
import { hashPassword } from "@better-auth/utils/password";

function generateTempPassword(): string {
  // 24 random bytes -> 32-character base64url string (~192 bits of entropy).
  return crypto.randomBytes(24).toString("base64url");
}

async function requireSuperAdminSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "admin.audit.view")) throw new Error("FORBIDDEN: Super Admin role required");
  return { userId: session.user.id, user };
}

// ─── Admin Management ────────────────────────────────────

export async function listAdmins() {
  await requireSuperAdminSession();

  const admins = await db.roleAssignment.findMany({
    where: {
      role: { in: ["ADMIN", "SUPER_ADMIN"] },
      revokedAt: null,
    },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          avatarUrl: true,
          createdAt: true,
        },
      },
      grantedBy: {
        select: { id: true, name: true },
      },
    },
    orderBy: { grantedAt: "desc" },
  });

  const adminIds = admins.map((a) => a.userId);

  const auditCounts = await db.auditLog.groupBy({
    by: ["actorUserId"],
    where: { actorUserId: { in: adminIds } },
    _count: { id: true },
  });

  const countMap = new Map(auditCounts.map((a) => [a.actorUserId, a._count.id]));

  const pageGrants = await db.adminPageGrant.findMany({
    where: { userId: { in: adminIds } },
    select: { userId: true, page: true },
  });

  const grantsMap = new Map<string, string[]>();
  for (const g of pageGrants) {
    const arr = grantsMap.get(g.userId) ?? [];
    arr.push(g.page);
    grantsMap.set(g.userId, arr);
  }

  return admins.map((a) => ({
    ...a,
    actionsCount: countMap.get(a.userId) ?? 0,
    pages: grantsMap.get(a.userId) ?? [],
  }));
}

export async function searchUsers(query: string) {
  await requireSuperAdminSession();
  if (!query?.trim()) return [];
  const q = query.trim();

  const users = await db.user.findMany({
    where: {
      isSystem: false,
      OR: [
        { name: { contains: q, mode: "insensitive" } },
        { email: { contains: q, mode: "insensitive" } },
      ],
    },
    select: {
      id: true,
      name: true,
      email: true,
      avatarUrl: true,
      roleAssignments: {
        where: { revokedAt: null },
        select: { role: true },
      },
    },
    take: 10,
    orderBy: { createdAt: "desc" },
  });

  return users.map((u) => ({
    id: u.id,
    name: u.name,
    email: u.email,
    avatarUrl: u.avatarUrl,
    roles: u.roleAssignments.map((r) => r.role),
  }));
}

export async function getAdminActivity(adminUserId: string, page: number = 1, pageSize: number = 30) {
  await requireSuperAdminSession();

  const [logs, total] = await Promise.all([
    db.auditLog.findMany({
      where: { actorUserId: adminUserId },
      include: {
        actor: { select: { id: true, name: true, email: true } },
      },
      orderBy: { createdAt: "desc" },
      take: pageSize,
      skip: (page - 1) * pageSize,
    }),
    db.auditLog.count({ where: { actorUserId: adminUserId } }),
  ]);

  return { logs, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
}

export async function promoteToAdmin(userId: string, pages: string[] = []) {
  const { userId: superAdminId } = await requireSuperAdminSession();
  const { allowed } = await checkRateLimit(`adminAction:${superAdminId}`, RATE_LIMITS.ADMIN_ACTION);
  if (!allowed) throw new Error("RATE_LIMITED: Too many admin actions. Please wait.");

  const targetUser = await db.user.findUnique({ where: { id: userId } });
  if (!targetUser) throw new Error("NOT_FOUND: User not found");

  const existing = await db.roleAssignment.findFirst({
    where: { userId, role: "ADMIN", revokedAt: null },
  });
  if (existing) throw new Error("CONFLICT: User already has ADMIN role");

  const validPages = (pages.length > 0 ? pages : ADMIN_DEFAULT_PAGES).filter((p) =>
    ADMIN_PAGES.some((ap) => ap.href === p)
  );

  const assignment = await db.roleAssignment.create({
    data: {
      userId,
      role: "ADMIN",
      scopeType: "GLOBAL",
      grantedByUserId: superAdminId,
      notes: "Promoted to Admin by Super Admin",
    },
  });

  if (validPages.length > 0) {
    await db.adminPageGrant.createMany({
      data: validPages.map((page) => ({ userId, page, grantedByUserId: superAdminId })),
    });
  }

  await createNotification({
    userId,
    type: "role_granted",
    title: "Admin Role Granted",
    body: "You have been granted the Admin role by a Super Admin.",
    link: "/dashboard/admin",
  });

  await createAuditLog({
    actorUserId: superAdminId,
    action: "superadmin.admin.promote",
    targetType: "RoleAssignment",
    targetId: assignment.id,
    details: { userId, role: "ADMIN", pages: validPages },
  });

  return { ...assignment, pages: validPages };
}

export async function inviteAdmin(input: { name: string; email: string; pages: string[] }) {
  const { userId: superAdminId } = await requireSuperAdminSession();
  const { allowed } = await checkRateLimit(`adminAction:${superAdminId}`, RATE_LIMITS.ADMIN_ACTION);
  if (!allowed) throw new Error("RATE_LIMITED: Too many admin actions. Please wait.");

  const parsed = inviteAdminSchema.parse(input);

  const existingUser = await db.user.findUnique({ where: { email: parsed.email } });
  if (existingUser) throw new Error("CONFLICT: A user with this email already exists");

  const tempPassword = generateTempPassword();
  const username = `admin-${parsed.name.toLowerCase().replace(/[^a-z0-9]/g, "")}-${Date.now().toString(36)}`;

  const newUser = await db.user.create({
    data: {
      email: parsed.email,
      name: parsed.name,
      username,
      // Never pre-verify an invited administrator: the address must be
      // proven through the standard verification email before sign-in.
      emailVerified: false,
    },
  });

  const hashedPassword = await hashPassword(tempPassword);
  await db.account.create({
    data: {
      userId: newUser.id,
      providerId: "credential",
      accountId: newUser.id,
      password: hashedPassword,
    },
  });

  // The invited admin must verify their email before sign-in. The standard
  // verification flow is used instead of marking the address verified.
  try {
    await auth.api.sendVerificationEmail({
      body: {
        email: parsed.email,
        callbackURL: process.env.NEXT_PUBLIC_APP_URL
          ? `${process.env.NEXT_PUBLIC_APP_URL}/dashboard`
          : "/dashboard",
      },
    });
  } catch (error) {
    console.error(
      "[super-admin] Failed to send admin invite verification email:",
      error instanceof Error ? error.message : error
    );
  }

  await db.roleAssignment.create({
    data: {
      userId: newUser.id,
      role: "ADMIN",
      scopeType: "GLOBAL",
      grantedByUserId: superAdminId,
      notes: "Invited as Admin by Super Admin",
    },
  });

  const validPages = (parsed.pages.length > 0 ? parsed.pages : ADMIN_DEFAULT_PAGES).filter((p) =>
    ADMIN_PAGES.some((ap) => ap.href === p)
  );
  if (validPages.length > 0) {
    await db.adminPageGrant.createMany({
      data: validPages.map((page) => ({ userId: newUser.id, page, grantedByUserId: superAdminId })),
    });
  }

  await createNotification({
    userId: newUser.id,
    type: "role_granted",
    title: "Admin Role Granted",
    body: "You have been granted the Admin role by a Super Admin. Verify your email address, then sign in with the temporary password shared with you by the inviting Super Admin.",
    link: "/dashboard/admin",
  });

  await createAuditLog({
    actorUserId: superAdminId,
    action: "superadmin.admin.invite",
    targetType: "User",
    targetId: newUser.id,
    details: { email: parsed.email, role: "ADMIN", pages: validPages },
  });

  return {
    userId: newUser.id,
    email: parsed.email,
    name: parsed.name,
    tempPassword,
  };
}

export async function updateAdminPageGrants(userId: string, pages: string[]) {
  const { userId: superAdminId } = await requireSuperAdminSession();
  const { allowed } = await checkRateLimit(`adminAction:${superAdminId}`, RATE_LIMITS.ADMIN_ACTION);
  if (!allowed) throw new Error("RATE_LIMITED: Too many admin actions. Please wait.");

  const targetUser = await db.user.findUnique({ where: { id: userId } });
  if (!targetUser) throw new Error("NOT_FOUND: User not found");

  const isAdmin = await db.roleAssignment.findFirst({
    where: { userId, role: "ADMIN", revokedAt: null },
  });
  if (!isAdmin) throw new Error("FORBIDDEN: Target user is not an Admin");

  const validPages = pages.filter((p) => ADMIN_PAGES.some((ap) => ap.href === p));

  await db.$transaction([
    db.adminPageGrant.deleteMany({ where: { userId } }),
    db.adminPageGrant.createMany({
      data: validPages.map((page) => ({ userId, page, grantedByUserId: superAdminId })),
    }),
  ]);

  await createAuditLog({
    actorUserId: superAdminId,
    action: "superadmin.admin.pages.update",
    targetType: "User",
    targetId: userId,
    details: { pages: validPages },
  });

  return { pages: validPages };
}

export async function getAdminPageGrants(userId: string) {
  await requireSuperAdminSession();
  const grants = await db.adminPageGrant.findMany({
    where: { userId },
    select: { page: true },
  });
  return grants.map((g) => g.page);
}

export async function listDemoAccounts() {
  await requireSuperAdminSession();

  const users = await db.user.findMany({
    where: { email: { endsWith: "@lnkademy.com" }, isSystem: false },
    include: {
      roleAssignments: {
        where: { revokedAt: null },
        select: { role: true, scopeType: true, scopeId: true },
      },
    },
    orderBy: { createdAt: "asc" },
  });

  return users.map(toDemoAccountSummary);
}

export async function demoteFromAdmin(roleAssignmentId: string) {
  const { userId: superAdminId } = await requireSuperAdminSession();
  const { allowed } = await checkRateLimit(`adminAction:${superAdminId}`, RATE_LIMITS.ADMIN_ACTION);
  if (!allowed) throw new Error("RATE_LIMITED: Too many admin actions. Please wait.");

  const assignment = await db.roleAssignment.findUnique({ where: { id: roleAssignmentId } });
  if (!assignment) throw new Error("NOT_FOUND: Role assignment not found");
  if (assignment.revokedAt) throw new Error("CONFLICT: Role already revoked");
  if (assignment.role === "SUPER_ADMIN") throw new Error("FORBIDDEN: Cannot demote a Super Admin");

  await db.roleAssignment.update({
    where: { id: roleAssignmentId },
    data: { revokedAt: new Date() },
  });

  await createNotification({
    userId: assignment.userId,
    type: "role_revoked",
    title: "Admin Role Revoked",
    body: "Your Admin role has been revoked by a Super Admin.",
    link: "/dashboard",
  });

  await createAuditLog({
    actorUserId: superAdminId,
    action: "superadmin.admin.demote",
    targetType: "RoleAssignment",
    targetId: roleAssignmentId,
    details: { userId: assignment.userId, role: assignment.role },
  });
}

// ─── Certificate Registry ────────────────────────────────

export async function listAllCertificates(filters: {
  userId?: string;
  courseId?: string;
  startDate?: string;
  endDate?: string;
  page?: number;
  pageSize?: number;
} = {}) {
  await requireSuperAdminSession();

  const { userId, courseId, startDate, endDate, page = 1, pageSize = 30 } = filters;

  const where = {
    ...(userId ? { userId } : {}),
    ...(courseId ? { courseId } : {}),
    ...(startDate || endDate
      ? {
          issuedAt: {
            ...(startDate ? { gte: new Date(startDate) } : {}),
            ...(endDate ? { lte: new Date(endDate + "T23:59:59.999Z") } : {}),
          },
        }
      : {}),
  };

  const [certificates, total] = await Promise.all([
    db.certificate.findMany({
      where,
      include: {
        user: { select: { id: true, name: true, email: true } },
        course: {
          select: {
            id: true,
            title: true,
            instructor: { select: { id: true, name: true } },
          },
        },
      },
      orderBy: { issuedAt: "desc" },
      take: pageSize,
      skip: (page - 1) * pageSize,
    }),
    db.certificate.count({ where }),
  ]);

  return { certificates, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
}

export async function getCertificateStats() {
  await requireSuperAdminSession();

  const [total, thisMonth, byCourse] = await Promise.all([
    db.certificate.count(),
    db.certificate.count({
      where: {
        issuedAt: { gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1) },
      },
    }),
    db.certificate.groupBy({
      by: ["courseId"],
      _count: { id: true },
      orderBy: { _count: { id: "desc" } },
      take: 10,
    }),
  ]);

  const courseIds = byCourse.map((c) => c.courseId);
  const courses = await db.course.findMany({
    where: { id: { in: courseIds } },
    select: { id: true, title: true },
  });
  const courseMap = new Map(courses.map((c) => [c.id, c.title]));

  return {
    total,
    thisMonth,
    topCourses: byCourse.map((c) => ({
      courseId: c.courseId,
      courseTitle: courseMap.get(c.courseId) ?? "Unknown",
      count: c._count.id,
    })),
  };
}

// ─── Volunteer Oversight ─────────────────────────────────

export async function listCommitteesWithHeads() {
  await requireSuperAdminSession();

  const committees = await db.committee.findMany({
    include: {
      head: { select: { id: true, name: true, email: true } },
      viceHead: { select: { id: true, name: true, email: true } },
      _count: { select: { members: true, tasks: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const headOfVolunteers = await db.roleAssignment.findFirst({
    where: { role: "HEAD_OF_VOLUNTEERS", revokedAt: null },
    include: {
      user: { select: { id: true, name: true, email: true } },
    },
  });

  return { committees, headOfVolunteers };
}

export async function appointHeadOfVolunteers(userId: string) {
  const { userId: superAdminId } = await requireSuperAdminSession();

  const targetUser = await db.user.findUnique({ where: { id: userId } });
  if (!targetUser) throw new Error("NOT_FOUND: User not found");

  const existing = await db.roleAssignment.findFirst({
    where: { role: "HEAD_OF_VOLUNTEERS", revokedAt: null },
  });
  if (existing) throw new Error("CONFLICT: A Head of Volunteers already exists. Remove them first.");

  const volunteerRole = await db.roleAssignment.findFirst({
    where: { userId, role: "VOLUNTEER", revokedAt: null },
  });
  if (!volunteerRole) {
    await db.roleAssignment.create({
      data: {
        userId,
        role: "VOLUNTEER",
        scopeType: "GLOBAL",
        grantedByUserId: superAdminId,
      },
    });
  }

  const assignment = await db.roleAssignment.create({
    data: {
      userId,
      role: "HEAD_OF_VOLUNTEERS",
      scopeType: "GLOBAL",
      grantedByUserId: superAdminId,
      notes: "Appointed Head of Volunteers by Super Admin",
    },
  });

  await createNotification({
    userId,
    type: "role_granted",
    title: "Head of Volunteers Appointed",
    body: "You have been appointed as Head of Volunteers by a Super Admin.",
    link: "/dashboard/volunteer",
  });

  await createAuditLog({
    actorUserId: superAdminId,
    action: "superadmin.volunteer.head_appoint",
    targetType: "RoleAssignment",
    targetId: assignment.id,
    details: { userId, role: "HEAD_OF_VOLUNTEERS" },
  });

  return assignment;
}

export async function removeHeadOfVolunteers(roleAssignmentId: string) {
  const { userId: superAdminId } = await requireSuperAdminSession();

  const assignment = await db.roleAssignment.findUnique({ where: { id: roleAssignmentId } });
  if (!assignment) throw new Error("NOT_FOUND: Role assignment not found");
  if (assignment.revokedAt) throw new Error("CONFLICT: Role already revoked");
  if (assignment.role !== "HEAD_OF_VOLUNTEERS") throw new Error("FORBIDDEN: Not a Head of Volunteers assignment");

  await db.roleAssignment.update({
    where: { id: roleAssignmentId },
    data: { revokedAt: new Date() },
  });

  await createNotification({
    userId: assignment.userId,
    type: "role_revoked",
    title: "Head of Volunteers Removed",
    body: "Your Head of Volunteers role has been removed by a Super Admin.",
    link: "/dashboard/volunteer",
  });

  await createAuditLog({
    actorUserId: superAdminId,
    action: "superadmin.volunteer.head_remove",
    targetType: "RoleAssignment",
    targetId: roleAssignmentId,
    details: { userId: assignment.userId },
  });
}

export async function createCommitteeForSuperAdmin(name: string, description?: string) {
  const { userId: superAdminId } = await requireSuperAdminSession();

  const committee = await db.committee.create({
    data: {
      name,
      description: description ?? null,
    },
  });

  await createAuditLog({
    actorUserId: superAdminId,
    action: "superadmin.committee.create",
    targetType: "Committee",
    targetId: committee.id,
    details: { name },
  });

  return committee;
}

export async function deleteCommitteeForSuperAdmin(committeeId: string) {
  const { userId: superAdminId } = await requireSuperAdminSession();

  const committee = await db.committee.findUnique({
    where: { id: committeeId },
    include: { _count: { select: { members: true, tasks: true } } },
  });
  if (!committee) throw new Error("NOT_FOUND: Committee not found");
  if (committee._count.members > 0) throw new Error("CONFLICT: Committee has members. Remove them first.");
  if (committee._count.tasks > 0) throw new Error("CONFLICT: Committee has tasks. Delete them first.");

  await db.committee.delete({ where: { id: committeeId } });

  await createAuditLog({
    actorUserId: superAdminId,
    action: "superadmin.committee.delete",
    targetType: "Committee",
    targetId: committeeId,
    details: { name: committee.name },
  });
}

// ─── Financial Policy Management ─────────────────────────

export async function listCommissionRules() {
  await requireSuperAdminSession();

  return db.commissionRule.findMany({
    include: {
      createdBy: { select: { id: true, name: true } },
      instructor: { select: { id: true, name: true } },
    },
    orderBy: { effectiveFrom: "desc" },
  });
}

export async function createCommissionRuleForSuperAdmin(params: {
  scope: "GLOBAL" | "INSTRUCTOR" | "REFERRAL";
  instructorId?: string;
  rate: number;
  effectiveFrom?: string;
}) {
  const { userId: superAdminId } = await requireSuperAdminSession();

  const { createCommissionRule } = await import("@/lib/services/commission");

  const ruleId = await createCommissionRule({
    scope: params.scope,
    instructorId: params.instructorId,
    rate: params.rate,
    effectiveFrom: params.effectiveFrom ? new Date(params.effectiveFrom) : undefined,
    createdByUserId: superAdminId,
  });

  await createAuditLog({
    actorUserId: superAdminId,
    action: "superadmin.commission.create",
    targetType: "CommissionRule",
    targetId: ruleId,
    details: { scope: params.scope, rate: params.rate, instructorId: params.instructorId },
  });

  return ruleId;
}

export async function updatePricingSettingsForSuperAdmin(params: {
  baseFee: number;
  perHourFee: number;
}) {
  const { userId: superAdminId } = await requireSuperAdminSession();

  const existing = await db.promoCodePricingSetting.findFirst();
  if (existing) {
    await db.promoCodePricingSetting.update({
      where: { id: existing.id },
      data: {
        baseFee: params.baseFee,
        perHourFee: params.perHourFee,
        updatedByUserId: superAdminId,
      },
    });
  } else {
    await db.promoCodePricingSetting.create({
      data: {
        baseFee: params.baseFee,
        perHourFee: params.perHourFee,
        updatedByUserId: superAdminId,
      },
    });
  }

  await createAuditLog({
    actorUserId: superAdminId,
    action: "superadmin.pricing.update",
    targetType: "PromoCodePricingSetting",
    targetId: existing?.id ?? "new",
    details: { baseFee: params.baseFee, perHourFee: params.perHourFee },
  });
}

export async function getPricingSettingsForSuperAdmin() {
  await requireSuperAdminSession();
  return db.promoCodePricingSetting.findFirst();
}

export async function listValidityTiersForSuperAdmin() {
  await requireSuperAdminSession();
  return db.promoCodeValidityTier.findMany({ orderBy: { sortOrder: "asc" } });
}

export async function createValidityTierForSuperAdmin(params: {
  label: string;
  months: number;
  multiplier: number;
  sortOrder?: number;
}) {
  const { userId: superAdminId } = await requireSuperAdminSession();

  const tier = await db.promoCodeValidityTier.create({
    data: {
      label: params.label,
      months: params.months,
      multiplier: params.multiplier,
      sortOrder: params.sortOrder ?? 0,
    },
  });

  await createAuditLog({
    actorUserId: superAdminId,
    action: "superadmin.tier.create",
    targetType: "PromoCodeValidityTier",
    targetId: tier.id,
    details: { label: params.label, months: params.months, multiplier: params.multiplier },
  });

  return tier;
}

export async function updateValidityTierForSuperAdmin(
  tierId: string,
  params: { label?: string; months?: number; multiplier?: number; sortOrder?: number; isActive?: boolean }
) {
  const { userId: superAdminId } = await requireSuperAdminSession();

  const tier = await db.promoCodeValidityTier.update({
    where: { id: tierId },
    data: params,
  });

  await createAuditLog({
    actorUserId: superAdminId,
    action: "superadmin.tier.update",
    targetType: "PromoCodeValidityTier",
    targetId: tierId,
    details: params,
  });

  return tier;
}

export async function deleteValidityTierForSuperAdmin(tierId: string) {
  const { userId: superAdminId } = await requireSuperAdminSession();

  const purchases = await db.promoCodePurchase.count({ where: { validityTierId: tierId } });
  if (purchases > 0) throw new Error("CONFLICT: Tier has existing purchases. Deactivate instead.");

  await db.promoCodeValidityTier.delete({ where: { id: tierId } });

  await createAuditLog({
    actorUserId: superAdminId,
    action: "superadmin.tier.delete",
    targetType: "PromoCodeValidityTier",
    targetId: tierId,
  });
}
