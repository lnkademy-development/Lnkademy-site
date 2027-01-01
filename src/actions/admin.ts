"use server";

import { auth } from "@/lib/auth";
import { clampLimit, clampPage, MAX_LIST_ROWS } from "@/lib/pagination";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { storage } from "@/lib/storage";
import { can, getUserWithRoles, type UserWithRoles } from "@/lib/authorization";
import { createAuditLog } from "@/lib/services/audit";
import { createNotification } from "@/lib/services/notification";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { getReferralAnomalyCount as getReferralAnomalyCountService } from "@/lib/services/referral";
import { getAllSettings, getSetting, getNumberSetting, setSetting, type SettingValueType } from "@/lib/services/settings";
import {
  updateUserRoleSchema,
  revokeUserRoleSchema,
  updatePlatformSettingSchema,
  type UpdateUserRoleInput,
} from "@/lib/validations/admin";
import { reviewPromoPurchaseSchema, type ReviewPromoPurchaseInput } from "@/lib/validations/financial-policy";

// ─── Session Helper ─────────────────────────────────────

async function requireAdminSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "admin.users.manage")) throw new Error("FORBIDDEN: Admin role required");
  return { userId: session.user.id, user };
}

async function requireSuperAdminSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "admin.audit.view")) throw new Error("FORBIDDEN: Super Admin role required");
  return { userId: session.user.id, user };
}

// ─── Dashboard Stats ────────────────────────────────────

export async function getAdminDashboardStats() {
  await requireAdminSession();

  const [
    totalUsers,
    totalCourses,
    totalEnrollments,
    pendingTopUps,
    pendingPayouts,
    pendingReviews,
    pendingPromoPurchases,
    pendingInstructorApps,
    totalWalletBalance,
    pendingServiceRequests,
    pendingProviderApplications,
  ] = await Promise.all([
    db.user.count(),
    db.course.count(),
    db.enrollment.count(),
    db.topUpRequest.count({ where: { status: "PENDING_APPROVAL" } }),
    db.payoutRequest.count({ where: { status: "PENDING_APPROVAL" } }),
    db.course.count({ where: { status: "PENDING_REVIEW" } }),
    db.promoCodePurchase.count({ where: { status: "PENDING_APPROVAL" } }),
    db.roleApplication.count({ where: { status: { in: ["APPLIED", "PENDING_REVIEW"] }, targetRole: "INSTRUCTOR" } }),
    db.wallet.aggregate({ _sum: { balance: true } }),
    db.serviceRequest.count({
      where: { status: { in: ["REQUESTED", "UNDER_REVIEW", "SENT_TO_PARTNER"] } },
    }),
    db.providerApplication.count({ where: { status: "PENDING" } }),
  ]);

  return {
    totalUsers,
    totalCourses,
    totalEnrollments,
    pendingTopUps,
    pendingPayouts,
    pendingReviews,
    pendingPromoPurchases,
    pendingInstructorApps,
    totalWalletBalance: Number(totalWalletBalance._sum.balance ?? 0),
    pendingServiceRequests,
    pendingProviderApplications,
  };
}

// ─── User Management ────────────────────────────────────

export async function listUsers(search?: string, page: number = 1, pageSize: number = 20) {
  const safePage = clampPage(page);
  const safePageSize = clampLimit(pageSize);
  await requireAdminSession();

  const where = search
    ? {
        isSystem: false,
        OR: [
          { id: { contains: search, mode: "insensitive" as const } },
          { name: { contains: search, mode: "insensitive" as const } },
          { email: { contains: search, mode: "insensitive" as const } },
        ],
      }
    : { isSystem: false };

  const [users, total] = await Promise.all([
    db.user.findMany({
      where,
      include: {
        roleAssignments: {
          select: {
            id: true,
            role: true,
            scopeType: true,
            scopeId: true,
            grantedAt: true,
            revokedAt: true,
            notes: true,
          },
        },
        wallet: {
          select: { balance: true },
        },
        _count: {
          select: { enrollments: true },
        },
      },
      orderBy: { createdAt: "desc" },
      take: safePageSize,
      skip: (safePage - 1) * safePageSize,
    }),
    db.user.count({ where }),
  ]);

  return {
    users: users.map((u) => ({
      ...u,
      wallet: u.wallet ? { ...u.wallet, balance: Number(u.wallet.balance) } : null,
      walletBalance: u.wallet ? Number(u.wallet.balance) : null,
      enrollmentCount: u._count.enrollments,
    })),
    total,
    page: safePage,
    pageSize: safePageSize,
    totalPages: Math.ceil(total / safePageSize),
  };
}

export async function getUserDetail(userId: string) {
  await requireAdminSession();

  const user = await db.user.findUnique({
    where: { id: userId },
    include: {
      roleAssignments: {
        orderBy: { grantedAt: "desc" },
        select: {
          id: true,
          role: true,
          scopeType: true,
          scopeId: true,
          grantedAt: true,
          revokedAt: true,
          notes: true,
          grantedBy: { select: { id: true, name: true } },
        },
      },
      wallet: {
        select: { id: true, balance: true, currency: true },
      },
      _count: {
        select: { enrollments: true, certificates: true },
      },
    },
  });

  if (!user) throw new Error("NOT_FOUND: User not found");

  return {
    ...user,
    wallet: user.wallet ? { ...user.wallet, balance: Number(user.wallet.balance) } : null,
    walletBalance: user.wallet ? Number(user.wallet.balance) : null,
    enrollmentCount: user._count.enrollments,
    certificateCount: user._count.certificates,
  };
}

export async function grantUserRole(input: UpdateUserRoleInput) {
  const { userId: adminId, user: adminUser } = await requireAdminSession();
  const { allowed } = await checkRateLimit(`adminAction:${adminId}`, RATE_LIMITS.ADMIN_ACTION);
  if (!allowed) throw new Error("RATE_LIMITED: Too many admin actions. Please wait.");
  const parsed = updateUserRoleSchema.parse(input);

  const ROLE_HIERARCHY: Record<string, number> = {
    STUDENT: 0, INSTRUCTOR: 1, INSTRUCTOR_ASSOCIATE: 1, AFFILIATE: 1, VOLUNTEER: 1,
    COMMITTEE_VICE_HEAD: 2, COMMITTEE_HEAD: 3, HEAD_OF_VOLUNTEERS: 4, ADMIN: 5, SUPER_ADMIN: 6,
  };
  const adminLevel = Math.max(...adminUser.roleAssignments.map((r) => ROLE_HIERARCHY[r.role] ?? 0));
  const targetLevel = ROLE_HIERARCHY[parsed.role] ?? 0;
  if (targetLevel >= adminLevel) {
    throw new Error("FORBIDDEN: Cannot grant a role at or above your own level");
  }

  const targetUser = await db.user.findUnique({ where: { id: parsed.userId } });
  if (!targetUser) throw new Error("NOT_FOUND: User not found");

  const existing = await db.roleAssignment.findFirst({
    where: {
      userId: parsed.userId,
      role: parsed.role,
      scopeType: parsed.scopeType,
      scopeId: parsed.scopeId ?? null,
      revokedAt: null,
    },
  });
  if (existing) throw new Error("CONFLICT: User already has this active role");

  const assignment = await db.roleAssignment.create({
    data: {
      userId: parsed.userId,
      role: parsed.role,
      scopeType: parsed.scopeType,
      scopeId: parsed.scopeId ?? null,
      grantedByUserId: adminId,
      notes: parsed.notes,
    },
  });

  await createNotification({
    userId: parsed.userId,
    type: "role_granted",
    title: "Role Granted",
    body: `You have been granted the ${parsed.role} role.`,
    link: "/dashboard",
  });

  await createAuditLog({
    actorUserId: adminId,
    action: "role.grant",
    targetType: "RoleAssignment",
    targetId: assignment.id,
    details: { userId: parsed.userId, role: parsed.role, scopeType: parsed.scopeType, scopeId: parsed.scopeId },
  });

  if (parsed.role === "AFFILIATE") {
    const existingProfile = await db.affiliateProfile.findUnique({
      where: { userId: parsed.userId },
    });
    if (!existingProfile) {
      const nameTag = (targetUser.name ?? targetUser.email)
        .replace(/[^a-zA-Z0-9]/g, "").substring(0, 4).toUpperCase();
      const randomTag = Math.random().toString(36).substring(2, 8).toUpperCase();
      const referralCode = `${nameTag}-${randomTag}`;

      await db.affiliateProfile.create({
        data: {
          userId: parsed.userId,
          referralCode,
        },
      });
    }
  }

  // Every INSTRUCTOR account must have an InstructorProfile (enrollment and
  // instructor-hub code assume it exists). The application-approval flow
  // creates it; the direct admin grant must too — mirror the AFFILIATE block.
  if (parsed.role === "INSTRUCTOR") {
    const existingProfile = await db.instructorProfile.findUnique({
      where: { userId: parsed.userId },
    });
    if (!existingProfile) {
      await db.instructorProfile.create({
        data: {
          userId: parsed.userId,
          bio: "",
          experience: null,
          domains: [],
          cvUrl: null,
          socialLinks: {},
        },
      });
    }
  }

  return assignment;
}

export async function revokeUserRole(input: { roleAssignmentId: string }) {
  const { userId: adminId, user: adminUser } = await requireAdminSession();
  const { allowed } = await checkRateLimit(`adminAction:${adminId}`, RATE_LIMITS.ADMIN_ACTION);
  if (!allowed) throw new Error("RATE_LIMITED: Too many admin actions. Please wait.");
  const parsed = revokeUserRoleSchema.parse(input);

  const assignment = await db.roleAssignment.findUnique({ where: { id: parsed.roleAssignmentId } });
  if (!assignment) throw new Error("NOT_FOUND: Role assignment not found");
  if (assignment.revokedAt) throw new Error("CONFLICT: Role already revoked");

  const ROLE_HIERARCHY: Record<string, number> = {
    STUDENT: 0, INSTRUCTOR: 1, INSTRUCTOR_ASSOCIATE: 1, AFFILIATE: 1, VOLUNTEER: 1,
    COMMITTEE_VICE_HEAD: 2, COMMITTEE_HEAD: 3, HEAD_OF_VOLUNTEERS: 4, ADMIN: 5, SUPER_ADMIN: 6,
  };
  const adminLevel = Math.max(...adminUser.roleAssignments.map((r) => ROLE_HIERARCHY[r.role] ?? 0));
  const targetLevel = ROLE_HIERARCHY[assignment.role] ?? 0;
  if (targetLevel >= adminLevel) {
    throw new Error("FORBIDDEN: Cannot revoke a role at or above your own level");
  }

  await db.roleAssignment.update({
    where: { id: parsed.roleAssignmentId },
    data: { revokedAt: new Date() },
  });

  await createNotification({
    userId: assignment.userId,
    type: "role_revoked",
    title: "Role Revoked",
    body: `Your ${assignment.role} role has been revoked.`,
    link: "/dashboard",
  });

  await createAuditLog({
    actorUserId: adminId,
    action: "role.revoke",
    targetType: "RoleAssignment",
    targetId: parsed.roleAssignmentId,
    details: { userId: assignment.userId, role: assignment.role },
  });
}

// ─── Course Review Queue ─────────────────────────────────

export async function listAllCourses(statusFilter?: string, page: number = 1, pageSize: number = 20) {
  const safePage = clampPage(page);
  const safePageSize = clampLimit(pageSize);
  await requireAdminSession();

  const where = statusFilter && statusFilter !== "ALL"
    ? { status: statusFilter as "DRAFT" | "PENDING_REVIEW" | "PUBLISHED" | "ARCHIVED" }
    : {};

  const [courses, total] = await Promise.all([
    db.course.findMany({
      where,
      include: {
        instructor: { select: { id: true, name: true, email: true } },
        category: { select: { id: true, name: true, slug: true } },
        _count: {
          select: { enrollments: true, reviews: true, modules: true },
        },
      },
      orderBy: { updatedAt: "desc" },
      take: safePageSize,
      skip: (safePage - 1) * safePageSize,
    }),
    db.course.count({ where }),
  ]);

  return {
    courses: courses.map((c) => ({
      ...c,
      price: Number(c.price ?? 0),
      averageRating: Number(c.averageRating ?? 0),
    })),
    total,
    page: safePage,
    pageSize: safePageSize,
    totalPages: Math.ceil(total / safePageSize),
  };
}

// ─── Admin: Live Enrollment Progress ───────────────────

async function computeEnrollmentProgressForAdmin(
  userIds: string[],
  courseIds: string[],
): Promise<Map<string, number>> {
  if (userIds.length === 0 || courseIds.length === 0) return new Map();

  const totalByModule = await db.lesson.groupBy({
    by: ["moduleId"],
    where: { module: { courseId: { in: courseIds } } },
    _count: { id: true },
  });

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

  const completedRows = await db.lessonProgress.findMany({
    where: {
      userId: { in: userIds },
      completed: true,
      lesson: { module: { courseId: { in: courseIds } } },
    },
    select: { userId: true, lessonId: true },
  });

  const lessonIdToCourseId = new Map<string, string>();
  if (completedRows.length > 0) {
    const uniqueLessonIds = [...new Set(completedRows.map((r) => r.lessonId))];
    const lessons = await db.lesson.findMany({
      where: { id: { in: uniqueLessonIds } },
      select: { id: true, moduleId: true },
    });
    for (const l of lessons) {
      const courseId = moduleIdToCourseId.get(l.moduleId);
      if (courseId) lessonIdToCourseId.set(l.id, courseId);
    }
  }

  const completedByPair = new Map<string, number>();
  for (const row of completedRows) {
    const courseId = lessonIdToCourseId.get(row.lessonId);
    if (courseId) {
      const key = `${row.userId}:${courseId}`;
      completedByPair.set(key, (completedByPair.get(key) ?? 0) + 1);
    }
  }

  const result = new Map<string, number>();
  for (const userId of userIds) {
    for (const courseId of courseIds) {
      const total = totalByCourse.get(courseId) ?? 0;
      const completed = completedByPair.get(`${userId}:${courseId}`) ?? 0;
      result.set(`${userId}:${courseId}`, total > 0 ? Math.round((completed / total) * 100) : 0);
    }
  }
  return result;
}

// ─── Enrollment List ────────────────────────────────────

export async function listEnrollments(filters: {
  userId?: string;
  courseId?: string;
  status?: string;
  page?: number;
  pageSize?: number;
} = {}) {
  await requireAdminSession();

  const { userId, courseId, status, page = 1, pageSize = 20 } = filters;
  const safePage = clampPage(page);
  const safePageSize = clampLimit(pageSize);

  const where = {
    ...(userId ? { userId } : {}),
    ...(courseId ? { courseId } : {}),
    ...(status && status !== "ALL" ? { status: status as "ACTIVE" | "COMPLETED" | "CANCELLED" | "REJECTED" } : {}),
  };

  const [enrollments, total] = await Promise.all([
    db.enrollment.findMany({
      where,
      include: {
        user: { select: { id: true, name: true, email: true } },
        course: { select: { id: true, title: true, slug: true } },
      },
      orderBy: { enrolledAt: "desc" },
      take: safePageSize,
      skip: (safePage - 1) * safePageSize,
    }),
    db.enrollment.count({ where }),
  ]);

  const courseIds = [...new Set(enrollments.map((e) => e.courseId))];
  const userIds = [...new Set(enrollments.map((e) => e.userId))];
  const progressMap = courseIds.length > 0
    ? await computeEnrollmentProgressForAdmin(userIds, courseIds)
    : new Map<string, number>();

  return {
    enrollments: enrollments.map((e) => ({
      ...e,
      progressPercent: progressMap.get(`${e.userId}:${e.courseId}`) ?? 0,
    })),
    total,
    page: safePage,
    pageSize: safePageSize,
    totalPages: Math.ceil(total / safePageSize),
  };
}

// ─── Settings Editor ────────────────────────────────────

export async function getPlatformSettings() {
  await requireSuperAdminSession();
  return getAllSettings();
}

// ─── Payout Queue (all statuses) ────────────────────────

export async function listAllPayoutRequests(statusFilter?: string, page: number = 1, pageSize: number = 20) {
  const safePage = clampPage(page);
  const safePageSize = clampLimit(pageSize);
  await requireAdminSession();

  const where = statusFilter && statusFilter !== "ALL"
    ? { status: statusFilter as "PENDING_APPROVAL" | "APPROVED" | "PROCESSING" | "COMPLETED" | "REJECTED" }
    : {};

  const [requests, total] = await Promise.all([
    db.payoutRequest.findMany({
      where,
      include: { user: { select: { id: true, name: true, email: true } } },
      orderBy: { createdAt: "desc" },
      take: safePageSize,
      skip: (safePage - 1) * safePageSize,
    }),
    db.payoutRequest.count({ where }),
  ]);

  return {
    requests: requests.map((r) => ({ ...r, amount: Number(r.amount) })),
    total,
    page: safePage,
    pageSize: safePageSize,
    totalPages: Math.ceil(total / safePageSize),
  };
}

export async function updatePlatformSetting(input: {
  key: string;
  value: string;
  valueType: SettingValueType;
  description: string;
}) {
  const { userId } = await requireSuperAdminSession();
  const parsed = updatePlatformSettingSchema.parse(input);

  const setting = await setSetting(
    parsed.key,
    parsed.valueType === "JSON" ? JSON.parse(parsed.value) : parsed.value,
    parsed.valueType,
    parsed.description,
    userId,
  );

  await createAuditLog({
    actorUserId: userId,
    action: "admin.settings.update",
    targetType: "PlatformSetting",
    targetId: setting.id,
    details: { key: parsed.key, valueType: parsed.valueType },
  });

  return setting;
}

// ─── Promo Code Purchase Approval ────────────────────────

export async function listPendingPromoPurchases() {
  await requireAdminSession();

  const purchases = await db.promoCodePurchase.findMany({
      take: MAX_LIST_ROWS,
    where: { status: "PENDING_APPROVAL" },
    include: {
      instructor: { select: { id: true, name: true, email: true } },
      course: { select: { id: true, title: true } },
      validityTier: { select: { label: true, months: true, multiplier: true } },
    },
    orderBy: { createdAt: "asc" },
  });

  return purchases.map((p) => ({
    ...p,
    packagePrice: Number(p.packagePrice),
  }));
}

export async function approvePromoPurchase(input: ReviewPromoPurchaseInput) {
  const { userId: adminId } = await requireAdminSession();
  const { allowed } = await checkRateLimit(`adminAction:${adminId}`, RATE_LIMITS.ADMIN_ACTION);
  if (!allowed) throw new Error("RATE_LIMITED: Too many admin actions. Please wait.");
  const parsed = reviewPromoPurchaseSchema.parse(input);

  const purchase = await db.promoCodePurchase.findUnique({
    where: { id: parsed.promoPurchaseId },
    include: {
      instructor: { select: { id: true, name: true } },
      course: { select: { title: true } },
      validityTier: true,
    },
  });
  if (!purchase) throw new Error("NOT_FOUND: Purchase not found");
  if (purchase.status !== "PENDING_APPROVAL") throw new Error("CONFLICT: Purchase already reviewed");

  const wallet = await db.wallet.findUnique({
    where: { userId: purchase.instructorId },
  });
  if (!wallet) throw new Error("CONFLICT: Instructor has no wallet");
  if (Number(wallet.balance) < Number(purchase.packagePrice)) {
    throw new Error("CONFLICT: Insufficient wallet balance");
  }

  const activatedCode = parsed.editedCode || purchase.proposedCode;
  if (!activatedCode) throw new Error("BAD_REQUEST: No promo code provided or proposed");

  const existing = await db.promoCode.findUnique({ where: { code: activatedCode } });
  if (existing) throw new Error("CONFLICT: Promo code is already taken");

  const price = Number(purchase.packagePrice);
  const expiresAt = new Date(Date.now() + purchase.validityTier.months * 30 * 24 * 60 * 60 * 1000);

  await db.$transaction(async (tx) => {
    const w = await tx.wallet.findUnique({ where: { id: wallet.id } });
    if (!w) throw new Error("CONFLICT: Wallet disappeared");
    const currentBalance = Number(w.balance);
    const newBalance = currentBalance - price;
    if (newBalance < 0) throw new Error("CONFLICT: Insufficient wallet balance");

    await tx.walletLedgerEntry.create({
      data: {
        walletId: wallet.id,
        amount: -price,
        balanceAfter: newBalance,
        type: "PROMO_DISCOUNT",
        referenceType: "PromoCodePurchase",
        referenceId: purchase.id,
        description: `Promo package debit for "${purchase.course.title}" — code: ${activatedCode}`,
        createdByUserId: adminId,
        reason: "Promo package purchase",
      },
    });

    await tx.wallet.update({
      where: { id: wallet.id },
      data: { balance: newBalance },
    });

    await tx.promoCode.create({
      data: {
        code: activatedCode,
        discountType: "PERCENTAGE",
        discountValue: 100,
        maxUses: purchase.studentCount,
        expiresAt,
        courseId: purchase.courseId,
        isActive: true,
        createdByUserId: adminId,
      },
    });

    await tx.promoCodePurchase.update({
      where: { id: parsed.promoPurchaseId },
      data: {
        status: "APPROVED",
        activatedCode,
        reviewedByUserId: adminId,
        reviewedAt: new Date(),
      },
    });
  });

  await createNotification({
    userId: purchase.instructorId,
    type: "promo_purchase_approved",
    title: "Promo Package Approved",
    body: `Your promo package for "${purchase.course.title}" has been approved. Code: ${activatedCode}`,
    link: "/dashboard/instructor",
  });

  await createAuditLog({
    actorUserId: adminId,
    action: "promo.purchase.approve",
    targetType: "PromoCodePurchase",
    targetId: parsed.promoPurchaseId,
    details: { instructorId: purchase.instructorId, courseId: purchase.courseId, price, activatedCode },
  });
}

export async function rejectPromoPurchase(input: ReviewPromoPurchaseInput) {
  const { userId: adminId } = await requireAdminSession();
  const parsed = reviewPromoPurchaseSchema.parse(input);

  const purchase = await db.promoCodePurchase.findUnique({
    where: { id: parsed.promoPurchaseId },
    include: {
      instructor: { select: { id: true, name: true } },
      course: { select: { title: true } },
    },
  });
  if (!purchase) throw new Error("NOT_FOUND: Purchase not found");
  if (purchase.status !== "PENDING_APPROVAL") throw new Error("CONFLICT: Purchase already reviewed");

  await db.promoCodePurchase.update({
    where: { id: parsed.promoPurchaseId },
    data: {
      status: "REJECTED",
      reviewedByUserId: adminId,
      rejectionReason: parsed.reason ?? "Rejected by admin",
      reviewedAt: new Date(),
    },
  });

  await createNotification({
    userId: purchase.instructorId,
    type: "promo_purchase_rejected",
    title: "Promo Package Rejected",
    body: `Your promo package for "${purchase.course.title}" was rejected. ${parsed.reason ?? ""}`,
    link: "/dashboard/instructor",
  });

  await createAuditLog({
    actorUserId: adminId,
    action: "promo.purchase.reject",
    targetType: "PromoCodePurchase",
    targetId: parsed.promoPurchaseId,
    details: { instructorId: purchase.instructorId, courseId: purchase.courseId, reason: parsed.reason },
  });
}

// ─── Unified Approval Queue ──────────────────────────────

export interface QueueItem {
  type: string;
  id: string;
  title: string;
  description: string;
  requesterName: string;
  requesterEmail: string;
  amount: number | null;
  createdAt: Date;
  meta: Record<string, unknown>;
}

export async function getUnifiedApprovalQueue() {
  await requireAdminSession();

  const [topUps, payouts, courses, instructorApps, affiliateApps, promoPurchases, advertisingPurchases, diplomas] = await Promise.all([
    db.topUpRequest.findMany({
      take: MAX_LIST_ROWS,
      where: { status: "PENDING_APPROVAL" },
      include: { user: { select: { id: true, name: true, email: true } } },
      orderBy: { createdAt: "asc" },
    }),
    db.payoutRequest.findMany({
      take: MAX_LIST_ROWS,
      where: { status: "PENDING_APPROVAL" },
      include: { user: { select: { id: true, name: true, email: true } } },
      orderBy: { createdAt: "asc" },
    }),
    db.course.findMany({
      take: MAX_LIST_ROWS,
      where: { status: "PENDING_REVIEW" },
      include: {
        instructor: { select: { id: true, name: true, email: true } },
        category: { select: { name: true } },
        _count: { select: { modules: true } },
      },
      orderBy: { createdAt: "asc" },
    }),
    db.roleApplication.findMany({
      take: MAX_LIST_ROWS,
      where: { status: { in: ["APPLIED", "PENDING_REVIEW"] }, targetRole: "INSTRUCTOR" },
      include: { user: { select: { id: true, name: true, email: true } } },
      orderBy: { createdAt: "asc" },
    }),
    db.roleApplication.findMany({
      take: MAX_LIST_ROWS,
      where: { status: { in: ["APPLIED", "PENDING_REVIEW"] }, targetRole: "AFFILIATE" },
      include: { user: { select: { id: true, name: true, email: true } } },
      orderBy: { createdAt: "asc" },
    }),
    db.promoCodePurchase.findMany({
      take: MAX_LIST_ROWS,
      where: { status: "PENDING_APPROVAL" },
      include: {
        instructor: { select: { id: true, name: true, email: true } },
        course: { select: { title: true } },
        validityTier: { select: { label: true } },
      },
      orderBy: { createdAt: "asc" },
    }),
    db.advertisingPurchase.findMany({
      take: MAX_LIST_ROWS,
      where: { status: "PENDING_APPROVAL" },
      include: {
        instructor: { select: { id: true, name: true, email: true } },
        course: { select: { title: true } },
        plan: { select: { name: true, adType: true, durationDays: true } },
      },
      orderBy: { createdAt: "asc" },
    }),
    db.diploma.findMany({
      take: MAX_LIST_ROWS,
      where: { status: "PENDING_REVIEW" },
      include: {
        instructor: { select: { id: true, name: true, email: true } },
        _count: { select: { courses: true } },
      },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  const items: QueueItem[] = [];

  for (const t of topUps) {
    items.push({
      type: "TOP_UP",
      id: t.id,
      title: `Wallet Top-Up — ${Number(t.amount)} EGP`,
      description: `${t.paymentMethod}${t.transactionRef ? ` (${t.transactionRef})` : ""}`,
      requesterName: t.user.name ?? t.user.email,
      requesterEmail: t.user.email,
      amount: Number(t.amount),
      createdAt: t.createdAt,
      meta: { userId: t.user.id, paymentMethod: t.paymentMethod, transactionRef: t.transactionRef },
    });
  }

  for (const p of payouts) {
    items.push({
      type: "PAYOUT",
      id: p.id,
      title: `Payout Request — ${Number(p.amount)} EGP`,
      description: `${p.paymentMethod} to ${p.paymentDetails}`,
      requesterName: p.user.name ?? p.user.email,
      requesterEmail: p.user.email,
      amount: Number(p.amount),
      createdAt: p.createdAt,
      meta: { userId: p.user.id, paymentMethod: p.paymentMethod, dueBy: p.dueBy },
    });
  }

  for (const c of courses) {
    items.push({
      type: "COURSE_REVIEW",
      id: c.id,
      title: `Course Review — ${c.title}`,
      description: `${c.category.name} • ${c._count.modules} modules • ${c.language}`,
      requesterName: c.instructor.name ?? c.instructor.email,
      requesterEmail: c.instructor.email,
      amount: c.price ? Number(c.price) : null,
      createdAt: c.createdAt,
      meta: { instructorId: c.instructor.id, categoryId: c.categoryId, slug: c.slug },
    });
  }

  for (const a of instructorApps) {
    const payload = (typeof a.payload === "object" && a.payload !== null ? a.payload : {}) as Record<string, unknown>;
    items.push({
      type: "INSTRUCTOR_APPLICATION",
      id: a.id,
      title: `Instructor Application — ${a.user.name ?? a.user.email}`,
      description: `Experience: ${(payload.experience as string) ?? "N/A"} • Domains: ${(payload.domains as string) ?? "N/A"}`,
      requesterName: a.user.name ?? a.user.email,
      requesterEmail: a.user.email,
      amount: null,
      createdAt: a.createdAt,
      meta: { userId: a.user.id, bio: payload.bio, experience: payload.experience, domains: payload.domains },
    });
  }

  for (const a of affiliateApps) {
    const payload = (typeof a.payload === "object" && a.payload !== null ? a.payload : {}) as Record<string, unknown>;
    items.push({
      type: "AFFILIATE_APPLICATION",
      id: a.id,
      title: `Affiliate Application — ${a.user.name ?? a.user.email}`,
      description: `Motivation: ${((payload.motivation as string) ?? "N/A").slice(0, 80)}${((payload.motivation as string)?.length ?? 0) > 80 ? "…" : ""}`,
      requesterName: a.user.name ?? a.user.email,
      requesterEmail: a.user.email,
      amount: null,
      createdAt: a.createdAt,
      meta: { userId: a.user.id, motivation: payload.motivation },
    });
  }

  for (const pp of promoPurchases) {
    items.push({
      type: "PROMO_PURCHASE",
      id: pp.id,
      title: `Promo Package — ${pp.course.title} (${pp.validityTier.label})`,
      description: `${pp.studentCount} students • ${Number(pp.packagePrice)} EGP`,
      requesterName: pp.instructor.name ?? pp.instructor.email,
      requesterEmail: pp.instructor.email,
      amount: Number(pp.packagePrice),
      createdAt: pp.createdAt,
      meta: { instructorId: pp.instructorId, courseId: pp.courseId, studentCount: pp.studentCount },
    });
  }

  for (const ap of advertisingPurchases) {
    items.push({
      type: "ADVERTISING_PURCHASE",
      id: ap.id,
      title: `Advertising — ${ap.plan.name} (${ap.course.title})`,
      description: `${ap.plan.adType.replace(/_/g, " ")} • ${ap.plan.durationDays} days`,
      requesterName: ap.instructor.name ?? ap.instructor.email,
      requesterEmail: ap.instructor.email,
      amount: Number(ap.price),
      createdAt: ap.createdAt,
      meta: { instructorId: ap.instructorId, courseId: ap.courseId, planId: ap.planId },
    });
  }

  for (const d of diplomas) {
    items.push({
      type: "DIPLOMA_REVIEW",
      id: d.id,
      title: `Diploma Review — ${d.title}`,
      description: `${d._count.courses} courses • ${d.pricingPolicy} • ${d.price !== null ? `${Number(d.price)} EGP` : "Free"}`,
      requesterName: d.instructor.name ?? d.instructor.email,
      requesterEmail: d.instructor.email,
      amount: d.price !== null ? Number(d.price) : null,
      createdAt: d.createdAt,
      meta: { instructorId: d.instructor.id, slug: d.slug, pricingPolicy: d.pricingPolicy },
    });
  }

  items.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

  return items;
}

export type QueueItemDetail =
  | { type: "TOP_UP"; request: unknown; walletBalance: number; recentTopUps: unknown[] }
  | { type: "PAYOUT"; request: unknown; walletBalance: number; earningsHistory: unknown[]; payoutHistory: unknown[] }
  | { type: "COURSE_REVIEW"; course: unknown; modules: unknown[]; reviews: unknown[]; instructorProfile: unknown }
  | { type: "DIPLOMA_REVIEW"; diploma: unknown; courses: unknown[]; instructorProfile: unknown }
  | { type: "INSTRUCTOR_APPLICATION"; application: unknown; existingProfile: unknown }
  | { type: "AFFILIATE_APPLICATION"; application: unknown; existingProfile: unknown }
  | { type: "PROMO_PURCHASE"; purchase: unknown; pricingBreakdown: unknown; instructorProfile: unknown }
  | { type: "ADVERTISING_PURCHASE"; purchase: unknown; instructorProfile: unknown };

export async function getQueueItemDetail(type: string, id: string): Promise<QueueItemDetail> {
  await requireAdminSession();

  switch (type) {
    case "TOP_UP": {
      const request = await db.topUpRequest.findUnique({
        where: { id },
        include: {
          user: { select: { id: true, name: true, email: true, avatarUrl: true } },
          reviewedBy: { select: { id: true, name: true, email: true } },
        },
      });
      if (!request) throw new Error("NOT_FOUND: Top-up request not found");
      const wallet = await db.wallet.findUnique({ where: { userId: request.user.id } });
      const recentTopUps = await db.topUpRequest.findMany({
        where: { userId: request.user.id },
        orderBy: { createdAt: "desc" },
        take: 5,
      });
      // receiptUrl holds a storage key; the admin needs a short-lived signed link.
      const receiptUrl = request.receiptUrl
        ? /^https?:\/\//i.test(request.receiptUrl)
          ? request.receiptUrl
          : await storage.getSignedUrl(request.receiptUrl)
        : null;
      return { type: "TOP_UP", request: { ...request, amount: Number(request.amount), receiptUrl }, walletBalance: wallet ? Number(wallet.balance) : 0, recentTopUps: recentTopUps.map((r) => ({ ...r, amount: Number(r.amount) })) };
    }

    case "PAYOUT": {
      const request = await db.payoutRequest.findUnique({
        where: { id },
        include: {
          user: { select: { id: true, name: true, email: true, avatarUrl: true } },
          reviewedBy: { select: { id: true, name: true, email: true } },
        },
      });
      if (!request) throw new Error("NOT_FOUND: Payout request not found");
      const wallet = await db.wallet.findUnique({ where: { userId: request.user.id } });
      const earningsHistory = await db.walletLedgerEntry.findMany({
        where: { walletId: wallet?.id ?? "", type: "INSTRUCTOR_EARNING" },
        orderBy: { createdAt: "desc" },
        take: 10,
      });
      const payoutHistory = await db.payoutRequest.findMany({
        where: { userId: request.user.id, id: { not: id } },
        orderBy: { createdAt: "desc" },
        take: 5,
      });
      return {
        type: "PAYOUT",
        request: { ...request, amount: Number(request.amount) },
        walletBalance: wallet ? Number(wallet.balance) : 0,
        earningsHistory: earningsHistory.map((e) => ({ ...e, amount: Number(e.amount), balanceAfter: Number(e.balanceAfter) })),
        payoutHistory: payoutHistory.map((p) => ({ ...p, amount: Number(p.amount) })),
      };
    }

    case "COURSE_REVIEW": {
      const course = await db.course.findUnique({
        where: { id },
        include: {
          instructor: { select: { id: true, name: true, email: true, avatarUrl: true } },
          category: { select: { id: true, name: true, slug: true } },
          _count: { select: { modules: true, enrollments: true, reviews: true } },
        },
      });
      if (!course) throw new Error("NOT_FOUND: Course not found");
      const modules = await db.module.findMany({
        where: { courseId: id },
        include: { lessons: { select: { id: true, title: true, type: true, isPreview: true } } },
        orderBy: { sortOrder: "asc" },
      });
      const reviews = await db.courseReview.findMany({
        where: { courseId: id },
        include: { user: { select: { id: true, name: true, avatarUrl: true } } },
        orderBy: { createdAt: "desc" },
        take: 10,
      });
      const instructorProfile = await db.instructorProfile.findUnique({
        where: { userId: course.instructor.id },
      });
      return { type: "COURSE_REVIEW", course: { ...course, price: course.price != null ? Number(course.price) : null }, modules, reviews, instructorProfile };
    }

    case "DIPLOMA_REVIEW": {
      const diploma = await db.diploma.findUnique({
        where: { id },
        include: {
          instructor: { select: { id: true, name: true, email: true, avatarUrl: true } },
          _count: { select: { courses: true, enrollments: true } },
        },
      });
      if (!diploma) throw new Error("NOT_FOUND: Diploma not found");
      const courses = await db.diplomaCourse.findMany({
        where: { diplomaId: id },
        orderBy: { sortOrder: "asc" },
        include: {
          course: {
            select: {
              id: true,
              title: true,
              slug: true,
              price: true,
              status: true,
              enrolledCount: true,
            },
          },
        },
      });
      const instructorProfile = await db.instructorProfile.findUnique({
        where: { userId: diploma.instructor.id },
      });
      return {
        type: "DIPLOMA_REVIEW",
        diploma: { ...diploma, price: diploma.price != null ? Number(diploma.price) : null },
        courses: courses.map((dc) => ({ ...dc, course: { ...dc.course, price: dc.course.price != null ? Number(dc.course.price) : null } })),
        instructorProfile,
      };
    }

    case "INSTRUCTOR_APPLICATION": {
      const application = await db.roleApplication.findUnique({
        where: { id },
        include: { user: { select: { id: true, name: true, email: true, avatarUrl: true } } },
      });
      if (!application) throw new Error("NOT_FOUND: Application not found");
      const existingProfile = await db.instructorProfile.findUnique({
        where: { userId: application.user.id },
      });
      return { type: "INSTRUCTOR_APPLICATION", application, existingProfile };
    }

    case "AFFILIATE_APPLICATION": {
      const application = await db.roleApplication.findUnique({
        where: { id },
        include: { user: { select: { id: true, name: true, email: true, avatarUrl: true } } },
      });
      if (!application) throw new Error("NOT_FOUND: Application not found");
      const existingProfile = await db.affiliateProfile.findUnique({
        where: { userId: application.user.id },
      });
      return { type: "AFFILIATE_APPLICATION", application, existingProfile };
    }

    case "PROMO_PURCHASE": {
      const purchase = await db.promoCodePurchase.findUnique({
        where: { id },
        include: {
          instructor: { select: { id: true, name: true, email: true, avatarUrl: true } },
          course: { select: { id: true, title: true, slug: true, price: true } },
          validityTier: { select: { id: true, label: true, months: true, multiplier: true } },
          reviewedBy: { select: { id: true, name: true } },
        },
      });
      if (!purchase) throw new Error("NOT_FOUND: Promo purchase not found");
      const pricingSettings = await db.promoCodePricingSetting.findFirst();
      const instructorProfile = await db.instructorProfile.findUnique({
        where: { userId: purchase.instructorId },
      });
      const pricingBreakdown = pricingSettings
        ? {
            baseFee: Number(pricingSettings.baseFee),
            perHourFee: Number(pricingSettings.perHourFee),
            studentCount: purchase.studentCount,
            validityMultiplier: Number(purchase.validityTier.multiplier),
            packagePrice: Number(purchase.packagePrice),
          }
        : null;
      return {
        type: "PROMO_PURCHASE",
        purchase: {
          ...purchase,
          packagePrice: Number(purchase.packagePrice),
          course: purchase.course ? { ...purchase.course, price: purchase.course.price != null ? Number(purchase.course.price) : null } : null,
          validityTier: purchase.validityTier ? { ...purchase.validityTier, multiplier: Number(purchase.validityTier.multiplier) } : null,
        },
        pricingBreakdown,
        instructorProfile,
      };
    }

    case "ADVERTISING_PURCHASE": {
      const purchase = await db.advertisingPurchase.findUnique({
        where: { id },
        include: {
          instructor: { select: { id: true, name: true, email: true, avatarUrl: true } },
          course: { select: { id: true, title: true, slug: true, price: true } },
          plan: { select: { id: true, name: true, adType: true, durationDays: true, price: true, description: true } },
          reviewedBy: { select: { id: true, name: true } },
        },
      });
      if (!purchase) throw new Error("NOT_FOUND: Advertising purchase not found");
      const instructorProfile = await db.instructorProfile.findUnique({
        where: { userId: purchase.instructorId },
      });
      return {
        type: "ADVERTISING_PURCHASE",
        purchase: {
          ...purchase,
          price: Number(purchase.price),
          course: purchase.course ? { ...purchase.course, price: purchase.course.price != null ? Number(purchase.course.price) : null } : null,
          plan: purchase.plan ? { ...purchase.plan, price: Number(purchase.plan.price) } : null,
        },
        instructorProfile,
      };
    }

    default:
      throw new Error(`BAD_REQUEST: Unknown queue item type: ${type}`);
  }
}

// ─── Course Feature/Unfeature ────────────────────────────

export async function featureCourse(courseId: string) {
  const { userId: adminId } = await requireAdminSession();

  const course = await db.course.findUnique({ where: { id: courseId } });
  if (!course) throw new Error("NOT_FOUND: Course not found");
  if (course.status !== "PUBLISHED") throw new Error("CONFLICT: Only PUBLISHED courses can be featured");

  await db.course.update({ where: { id: courseId }, data: { isFeatured: true } });

  await createAuditLog({
    actorUserId: adminId,
    action: "course.feature",
    targetType: "Course",
    targetId: courseId,
    details: { title: course.title },
  });
}

export async function unfeatureCourse(courseId: string) {
  const { userId: adminId } = await requireAdminSession();

  const course = await db.course.findUnique({ where: { id: courseId } });
  if (!course) throw new Error("NOT_FOUND: Course not found");

  await db.course.update({ where: { id: courseId }, data: { isFeatured: false } });

  await createAuditLog({
    actorUserId: adminId,
    action: "course.unfeature",
    targetType: "Course",
    targetId: courseId,
    details: { title: course.title },
  });
}

// ─── Certificate Viewer (Admin read-only) ────────────────

export async function listCertificatesForAdmin(filters: {
  userId?: string;
  courseId?: string;
  page?: number;
  pageSize?: number;
} = {}) {
  await requireAdminSession();
  const { userId, courseId, page = 1, pageSize = 20 } = filters;
  const safePage = clampPage(page);
  const safePageSize = clampLimit(pageSize);

  const where: Record<string, unknown> = {};
  if (userId) where.userId = userId;
  if (courseId) where.courseId = courseId;

  const [certificates, total] = await Promise.all([
    db.certificate.findMany({
      where,
      include: {
        user: { select: { id: true, name: true, email: true } },
        course: { select: { id: true, title: true, instructor: { select: { name: true } } } },
      },
      orderBy: { issuedAt: "desc" },
      take: safePageSize,
      skip: (safePage - 1) * safePageSize,
    }),
    db.certificate.count({ where }),
  ]);

  return { certificates, total, page, pageSize, totalPages: Math.ceil(total / safePageSize) };
}

// ─── Instructor Commission Override (bounded) ────────────

export async function listInstructorsForAdmin() {
  await requireAdminSession();

  const instructors = await db.roleAssignment.findMany({
      take: MAX_LIST_ROWS,
    where: { role: "INSTRUCTOR", revokedAt: null },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          _count: { select: { coursesCreated: true } },
        },
      },
    },
  });

  return instructors.map((ra) => ({
    userId: ra.user.id,
    name: ra.user.name,
    email: ra.user.email,
    courseCount: ra.user._count.coursesCreated,
    assignmentId: ra.id,
  }));
}

export async function listCommissionRulesForAdmin() {
  await requireAdminSession();

  const rules = await db.commissionRule.findMany({
      take: MAX_LIST_ROWS,
    include: {
      createdBy: { select: { id: true, name: true } },
      instructor: { select: { id: true, name: true } },
    },
    orderBy: { effectiveFrom: "desc" },
  });

  return rules.map((r) => ({ ...r, rate: Number(r.rate) }));
}

export async function createInstructorCommissionOverride(params: {
  instructorId: string;
  rate: number;
  effectiveFrom?: string;
}) {
  const { userId: adminId } = await requireAdminSession();

  const maxRate = await getNumberSetting("admin_max_commission_rate", 0.5);
  if (params.rate > maxRate) {
    throw new Error(`FORBIDDEN: Rate exceeds maximum allowed (${(maxRate * 100).toFixed(0)}%). Increase via Platform Settings if needed.`);
  }
  if (params.rate < 0) {
    throw new Error("VALIDATION: Rate must be non-negative");
  }

  const instructorAssignment = await db.roleAssignment.findFirst({
    where: { userId: params.instructorId, role: "INSTRUCTOR", revokedAt: null },
  });
  if (!instructorAssignment) throw new Error("NOT_FOUND: User is not an active instructor");

  const { createCommissionRule } = await import("@/lib/services/commission");
  const ruleId = await createCommissionRule({
    scope: "INSTRUCTOR",
    instructorId: params.instructorId,
    rate: params.rate,
    effectiveFrom: params.effectiveFrom ? new Date(params.effectiveFrom) : undefined,
    createdByUserId: adminId,
  });

  await createAuditLog({
    actorUserId: adminId,
    action: "commission.instructor.create",
    targetType: "CommissionRule",
    targetId: ruleId,
    details: { instructorId: params.instructorId, rate: params.rate },
  });

  return ruleId;
}

// ─── Affiliates ──────────────────────────────────────────

export async function listAffiliates(page: number = 1, pageSize: number = 20) {
  const safePage = clampPage(page);
  const safePageSize = clampLimit(pageSize);
  await requireAdminSession();

  const affiliateAssignments = await db.roleAssignment.findMany({
    where: { role: "AFFILIATE", revokedAt: null },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          createdAt: true,
          wallet: { select: { balance: true } },
          affiliateProfile: { select: { id: true, referralCode: true, clicks: true, totalReferrals: true, totalCommission: true } },
          _count: { select: { enrollments: true, referralsReceived: true } },
        },
      },
    },
    orderBy: { grantedAt: "desc" },
    take: safePageSize,
    skip: (safePage - 1) * safePageSize,
  });

  const total = await db.roleAssignment.count({
    where: { role: "AFFILIATE", revokedAt: null },
  });

  return {
    affiliates: affiliateAssignments.map((ra) => ({
      userId: ra.user.id,
      name: ra.user.name,
      email: ra.user.email,
      joinedAt: ra.user.createdAt,
      grantDate: ra.grantedAt,
      walletBalance: ra.user.wallet ? Number(ra.user.wallet.balance) : 0,
      enrollmentCount: ra.user._count.enrollments,
      referralCount: ra.user._count.referralsReceived,
      affiliateProfile: ra.user.affiliateProfile
        ? {
            id: ra.user.affiliateProfile.id,
            referralCode: ra.user.affiliateProfile.referralCode,
            clicks: ra.user.affiliateProfile.clicks,
            totalReferrals: ra.user.affiliateProfile.totalReferrals,
            totalCommission: Number(ra.user.affiliateProfile.totalCommission),
          }
        : null,
      assignmentId: ra.id,
    })),
    total,
    page: safePage,
    pageSize: safePageSize,
    totalPages: Math.ceil(total / safePageSize),
  };
}

// ─── Referral Anomaly Detection ────────────────────────

export async function getReferralAnomalyCountAction() {
  await requireAdminSession();
  return getReferralAnomalyCountService();
}

// ─── User Moderation: Ban / Unban / Warn / Delete ─────────

import { isSuperAdmin } from "@/lib/authorization";
import { performSafeUserDeletion } from "@/lib/services/user-deletion";

async function assertModerationTarget(
  adminId: string,
  adminUser: UserWithRoles,
  targetUserId: string
) {
  if (targetUserId === adminId) {
    throw new Error("FORBIDDEN: You cannot moderate your own account");
  }
  const target = await db.user.findUnique({
    where: { id: targetUserId },
    select: {
      id: true,
      name: true,
      email: true,
      deletedAt: true,
      isSystem: true,
      roleAssignments: {
        where: { revokedAt: null },
        select: { role: true },
      },
    },
  });
  if (!target || target.deletedAt || target.isSystem) {
    throw new Error("NOT_FOUND: User not found");
  }
  if (
    target.roleAssignments.some((r) => r.role === "SUPER_ADMIN") &&
    !isSuperAdmin(adminUser)
  ) {
    throw new Error("FORBIDDEN: Only a Super Admin can moderate a Super Admin");
  }
  return target;
}

/** Ban a user: revokes platform access immediately (sessions cleared + login blocked). */
export async function banUser(input: { userId: string; reason: string }) {
  const { userId: adminId, user: adminUser } = await requireAdminSession();
  const { allowed } = await checkRateLimit(`adminAction:${adminId}`, RATE_LIMITS.ADMIN_ACTION);
  if (!allowed) throw new Error("RATE_LIMITED: Too many admin actions. Please wait.");

  const reason = input.reason?.trim();
  if (!reason || reason.length > 500) {
    throw new Error("VALIDATION: A reason (max 500 chars) is required to ban a user");
  }

  const target = await assertModerationTarget(adminId, adminUser, input.userId);

  await db.user.update({
    where: { id: target.id },
    data: { bannedAt: new Date(), banReason: reason },
  });

  // Force logout everywhere; auth.ts session-create hook blocks re-login.
  await db.session.deleteMany({ where: { userId: target.id } });

  await createNotification({
    userId: target.id,
    type: "account_banned",
    title: "Account Suspended",
    body: `Your account has been suspended. Reason: ${reason}`,
  });

  await createAuditLog({
    actorUserId: adminId,
    action: "admin.user.ban",
    targetType: "User",
    targetId: target.id,
    details: { reason },
  });
}

/** Lift an existing ban. */
export async function unbanUser(input: { userId: string }) {
  const { userId: adminId, user: adminUser } = await requireAdminSession();
  const { allowed } = await checkRateLimit(`adminAction:${adminId}`, RATE_LIMITS.ADMIN_ACTION);
  if (!allowed) throw new Error("RATE_LIMITED: Too many admin actions. Please wait.");

  const target = await assertModerationTarget(adminId, adminUser, input.userId);

  const existing = await db.user.findUnique({
    where: { id: target.id },
    select: { bannedAt: true },
  });
  if (!existing?.bannedAt) throw new Error("CONFLICT: User is not banned");

  await db.user.update({
    where: { id: target.id },
    data: { bannedAt: null, banReason: null },
  });

  await createNotification({
    userId: target.id,
    type: "account_unbanned",
    title: "Account Reinstated",
    body: "Your account suspension has been lifted. Welcome back!",
    link: "/dashboard",
  });

  await createAuditLog({
    actorUserId: adminId,
    action: "admin.user.unban",
    targetType: "User",
    targetId: target.id,
    details: {},
  });
}

/** Issue a formal warning that is recorded and notified in-platform. */
export async function warnUser(input: { userId: string; message: string }) {
  const { userId: adminId, user: adminUser } = await requireAdminSession();
  const { allowed } = await checkRateLimit(`adminAction:${adminId}`, RATE_LIMITS.ADMIN_ACTION);
  if (!allowed) throw new Error("RATE_LIMITED: Too many admin actions. Please wait.");

  const message = input.message?.trim();
  if (!message || message.length > 2000) {
    throw new Error("VALIDATION: Warning message is required (max 2000 chars)");
  }

  const target = await assertModerationTarget(adminId, adminUser, input.userId);

  await db.userWarning.create({
    data: {
      userId: target.id,
      message,
      issuedById: adminId,
    },
  });

  await createNotification({
    userId: target.id,
    type: "account_warning",
    title: "Warning from LNKADEMY",
    body: message,
    link: "/dashboard/settings",
  });

  await createAuditLog({
    actorUserId: adminId,
    action: "admin.user.warn",
    targetType: "User",
    targetId: target.id,
    details: { message },
  });
}

/** Warning history for the user-detail modal. */
export async function listUserWarnings(userId: string) {
  await requireAdminSession();

  return db.userWarning.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: { issuedBy: { select: { name: true } } },
  });
}

/**
 * Delete a user account (admin action). Requires typing the user's email as
 * confirmation. Uses the same safe/anonymizing deletion core as self-service
 * deletion — financial/audit records are preserved.
 */
export async function adminDeleteUser(input: { userId: string; confirmEmail: string }) {
  const { userId: adminId, user: adminUser } = await requireAdminSession();
  const { allowed } = await checkRateLimit(`adminAction:${adminId}`, RATE_LIMITS.SENSITIVE);
  if (!allowed) throw new Error("RATE_LIMITED: Too many admin actions. Please wait.");

  const target = await assertModerationTarget(adminId, adminUser, input.userId);

  if (input.confirmEmail?.trim().toLowerCase() !== target.email.toLowerCase()) {
    throw new Error("VALIDATION: Type the user's email exactly to confirm deletion");
  }

  await performSafeUserDeletion({
    userId: target.id,
    actorId: adminId,
    action: "admin.user.delete",
  });

  return { ok: true };
}
