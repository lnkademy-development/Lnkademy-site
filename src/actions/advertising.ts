"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { can, getUserWithRoles } from "@/lib/authorization";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { createAuditLog } from "@/lib/services/audit";
import { createNotification } from "@/lib/services/notification";
import { isFeatureEnabled } from "@/lib/services/feature-flags";
import { enqueueAdvertisingBlast } from "@/lib/queue";
import { serializeSegment } from "@/lib/services/advertising-segments";
import { createWalletEntryTx } from "@/lib/services/wallet";
import {
  createAdvertisingPlanSchema,
  updateAdvertisingPlanSchema,
  deleteAdvertisingPlanSchema,
  createAdvertisingPurchaseSchema,
  reviewAdvertisingPurchaseSchema,
  type CreateAdvertisingPlanInput,
  type UpdateAdvertisingPlanInput,
  type DeleteAdvertisingPlanInput,
  type CreateAdvertisingPurchaseInput,
  type ReviewAdvertisingPurchaseInput,
} from "@/lib/validations/advertising";

// ─── Session Helpers ───────────────────────────────────

async function requireInstructorSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "advertising.purchase.create")) throw new Error("FORBIDDEN: Instructor role required");
  return { userId: session.user.id, user };
}

async function requireAdminSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "advertising.purchase.approve")) throw new Error("FORBIDDEN: Admin role required");
  return { userId: session.user.id, user };
}

async function assertInstructorCourseOwner(courseId: string, userId: string): Promise<void> {
  const course = await db.course.findUnique({
    where: { id: courseId },
    select: { instructorId: true },
  });
  if (!course) throw new Error("NOT_FOUND: Course not found");
  if (course.instructorId !== userId) throw new Error("FORBIDDEN: Not course owner");
}

// ─── Instructor: Calculator / Browse ────────────────────

export async function getAdvertisingPlans() {
  const { userId } = await requireInstructorSession();
  if (!(await isFeatureEnabled("advertising_purchases"))) return [];

  const plans = await db.advertisingPlan.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: "asc" }, { adType: "asc" }, { durationDays: "asc" }],
  });

  return plans.map((p) => ({
    ...p,
    price: Number(p.price),
  }));
}

export async function getMyCoursesForAdvertising() {
  const { userId } = await requireInstructorSession();

  const courses = await db.course.findMany({
    where: { instructorId: userId, status: "PUBLISHED" },
    select: {
      id: true,
      title: true,
      slug: true,
      price: true,
      categoryId: true,
      category: { select: { id: true, name: true } },
    },
    orderBy: { title: "asc" },
  });

  return courses.map((c) => ({
    ...c,
    price: Number(c.price ?? 0),
  }));
}

export async function getAdvertisingTargetCategories() {
  const { userId } = await requireInstructorSession();

  return db.category.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true, slug: true },
  });
}

// ─── Instructor: Purchase Request ───────────────────────

export async function createAdvertisingPurchaseRequest(input: CreateAdvertisingPurchaseInput) {
  if (!(await isFeatureEnabled("advertising_purchases"))) {
    throw new Error("CONFLICT: Advertising purchases are currently disabled");
  }
  const { userId } = await requireInstructorSession();
  const { allowed } = await checkRateLimit(`advertisingPurchase:${userId}`, RATE_LIMITS.ADVERTISING_PURCHASE);
  if (!allowed) throw new Error("RATE_LIMITED: Too many advertising requests. Please wait.");
  const parsed = createAdvertisingPurchaseSchema.parse(input);
  await assertInstructorCourseOwner(parsed.courseId, userId);

  const plan = await db.advertisingPlan.findUnique({ where: { id: parsed.planId } });
  if (!plan) throw new Error("NOT_FOUND: Plan not found");
  if (!plan.isActive) throw new Error("CONFLICT: Plan is no longer active");

  const needsSegment = plan.adType === "EMAIL_BLAST" || plan.adType === "BOTH";
  let targetingSegment: string | null = null;
  if (needsSegment) {
    if (!parsed.targetCategoryId) {
      throw new Error("BAD_REQUEST: A targeting category is required for email blast plans");
    }
    const category = await db.category.findUnique({ where: { id: parsed.targetCategoryId } });
    if (!category) throw new Error("NOT_FOUND: Targeting category not found");
    targetingSegment = serializeSegment({ categoryId: parsed.targetCategoryId });
  }

  const price = Number(plan.price);

  const purchase = await db.advertisingPurchase.create({
    data: {
      instructorId: userId,
      planId: plan.id,
      courseId: parsed.courseId,
      price,
      status: "PENDING_APPROVAL",
      targetingSegment,
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "advertising.purchase.request",
    targetType: "AdvertisingPurchase",
    targetId: purchase.id,
    details: { planId: plan.id, planName: plan.name, courseId: parsed.courseId, price },
  });

  return { id: purchase.id, price };
}

export async function getMyAdvertisingPurchases() {
  const { userId } = await requireInstructorSession();

  const purchases = await db.advertisingPurchase.findMany({
    where: { instructorId: userId },
    include: {
      course: { select: { id: true, title: true, slug: true } },
      plan: { select: { id: true, name: true, adType: true, durationDays: true } },
      reviewedBy: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return purchases.map((p) => ({
    ...p,
    price: Number(p.price),
    endDate: p.endDate ? p.endDate.toISOString() : null,
    startDate: p.startDate ? p.startDate.toISOString() : null,
    reviewedAt: p.reviewedAt ? p.reviewedAt.toISOString() : null,
    createdAt: p.createdAt.toISOString(),
  }));
}

// ─── Admin: Plan CRUD ───────────────────────────────────

export async function listAdvertisingPlans() {
  await requireAdminSession();

  const plans = await db.advertisingPlan.findMany({
    orderBy: [{ sortOrder: "asc" }, { adType: "asc" }, { durationDays: "asc" }],
    include: { _count: { select: { purchases: true } } },
  });

  return plans.map((p) => ({ ...p, price: Number(p.price) }));
}

export async function createAdvertisingPlan(input: CreateAdvertisingPlanInput) {
  const { userId } = await requireAdminSession();
  const parsed = createAdvertisingPlanSchema.parse(input);

  const plan = await db.advertisingPlan.create({
    data: {
      name: parsed.name,
      description: parsed.description ?? null,
      adType: parsed.adType,
      durationDays: parsed.durationDays,
      price: parsed.price,
      isActive: parsed.isActive ?? true,
      sortOrder: parsed.sortOrder ?? 0,
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "advertising.plan.create",
    targetType: "AdvertisingPlan",
    targetId: plan.id,
    details: { name: plan.name, adType: plan.adType, durationDays: plan.durationDays, price: Number(plan.price) },
  });

  return plan;
}

export async function updateAdvertisingPlan(input: UpdateAdvertisingPlanInput) {
  const { userId } = await requireAdminSession();
  const parsed = updateAdvertisingPlanSchema.parse(input);

  const plan = await db.advertisingPlan.update({
    where: { id: parsed.id },
    data: {
      name: parsed.name,
      description: parsed.description === undefined ? undefined : parsed.description,
      adType: parsed.adType,
      durationDays: parsed.durationDays,
      price: parsed.price,
      isActive: parsed.isActive,
      sortOrder: parsed.sortOrder,
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "advertising.plan.update",
    targetType: "AdvertisingPlan",
    targetId: plan.id,
    details: {
      name: plan.name,
      adType: plan.adType,
      durationDays: plan.durationDays,
      price: Number(plan.price),
      isActive: plan.isActive,
    },
  });

  return plan;
}

export async function deleteAdvertisingPlan(input: DeleteAdvertisingPlanInput) {
  const { userId } = await requireAdminSession();
  const parsed = deleteAdvertisingPlanSchema.parse(input);

  const usage = await db.advertisingPurchase.count({ where: { planId: parsed.id } });
  if (usage > 0) {
    throw new Error("CONFLICT: This plan has purchases. Deactivate it instead of deleting.");
  }

  const plan = await db.advertisingPlan.delete({ where: { id: parsed.id } });

  await createAuditLog({
    actorUserId: userId,
    action: "advertising.plan.delete",
    targetType: "AdvertisingPlan",
    targetId: plan.id,
    details: { name: plan.name },
  });

  return plan;
}

// ─── Admin: Purchase Review ─────────────────────────────

export async function listAdvertisingPurchases() {
  await requireAdminSession();

  const purchases = await db.advertisingPurchase.findMany({
    include: {
      instructor: { select: { id: true, name: true, email: true } },
      course: { select: { id: true, title: true, slug: true } },
      plan: { select: { id: true, name: true, adType: true, durationDays: true, price: true } },
      reviewedBy: { select: { id: true, name: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  return purchases.map((p) => ({
    ...p,
    price: Number(p.price),
    plan: { ...p.plan, price: Number(p.plan.price) },
    endDate: p.endDate ? p.endDate.toISOString() : null,
    startDate: p.startDate ? p.startDate.toISOString() : null,
    reviewedAt: p.reviewedAt ? p.reviewedAt.toISOString() : null,
    createdAt: p.createdAt.toISOString(),
  }));
}

export async function approveAdvertisingPurchase(input: ReviewAdvertisingPurchaseInput) {
  const { userId: adminId } = await requireAdminSession();
  const { allowed } = await checkRateLimit(`adminAdvertising:${adminId}`, RATE_LIMITS.ADMIN_ACTION);
  if (!allowed) throw new Error("RATE_LIMITED: Too many admin actions. Please wait.");
  const parsed = reviewAdvertisingPurchaseSchema.parse(input);

  const purchase = await db.advertisingPurchase.findUnique({
    where: { id: parsed.advertisingPurchaseId },
    include: {
      instructor: { select: { id: true, name: true } },
      course: { select: { title: true } },
      plan: true,
    },
  });
  if (!purchase) throw new Error("NOT_FOUND: Purchase not found");
  if (purchase.status !== "PENDING_APPROVAL") throw new Error("CONFLICT: Purchase already reviewed");

  const wallet = await db.wallet.findUnique({ where: { userId: purchase.instructorId } });
  if (!wallet) throw new Error("CONFLICT: Instructor has no wallet");

  // Price is recomputed server-side from the CURRENT plan at purchase time —
  // the client never supplies a price, and admin plan edits apply immediately.
  const price = Number(purchase.plan.price);
  const walletId = wallet.id;
  const now = new Date();
  const endDate = new Date(now);
  endDate.setDate(endDate.getDate() + purchase.plan.durationDays);

  await db.$transaction(async (tx) => {
    // Claim the purchase first so concurrent approvals serialize on the
    // purchase row. A second approval aborts before any wallet mutation.
    const claimed = await tx.advertisingPurchase.updateMany({
      where: { id: purchase.id, status: "PENDING_APPROVAL" },
      data: {
        status: "APPROVED",
        price,
        startDate: now,
        endDate,
        reviewedByUserId: adminId,
        reviewedAt: now,
      },
    });
    if (claimed.count !== 1) {
      throw new Error("CONFLICT: Purchase was already reviewed by another admin");
    }

    let ledgerEntry: Awaited<ReturnType<typeof createWalletEntryTx>>;
    try {
      ledgerEntry = await createWalletEntryTx(tx, {
        walletId,
        amount: -price,
        type: "ADVERTISING",
        referenceType: "AdvertisingPurchase",
        referenceId: purchase.id,
        description: `Advertising "${purchase.plan.name}" for "${purchase.course.title}"`,
        createdByUserId: adminId,
        reason: "Advertising purchase approval",
      });
    } catch (error) {
      if (error instanceof Error && error.message === "Insufficient wallet balance") {
        throw new Error("CONFLICT: Insufficient wallet balance");
      }
      if (error instanceof Error && error.message === "Wallet not found") {
        throw new Error("CONFLICT: Wallet disappeared");
      }
      throw error;
    }

    if (purchase.plan.adType === "TOP_PLACEMENT" || purchase.plan.adType === "BOTH") {
      await tx.sponsoredPlacement.create({
        data: {
          courseId: purchase.courseId,
          homepageSection: "sponsored",
          startDate: now,
          endDate,
          costEntryId: ledgerEntry.id,
        },
      });
    }
  });

  await createNotification({
    userId: purchase.instructorId,
    type: "advertising_purchase_approved",
    title: "Advertising Purchase Approved",
    body: `Your "${purchase.plan.name}" for "${purchase.course.title}" is live.`,
    link: "/dashboard/instructor/advertising",
  });

  await createAuditLog({
    actorUserId: adminId,
    action: "advertising.purchase.approve",
    targetType: "AdvertisingPurchase",
    targetId: purchase.id,
    details: {
      instructorId: purchase.instructorId,
      courseId: purchase.courseId,
      planId: purchase.planId,
      planName: purchase.plan.name,
      adType: purchase.plan.adType,
      price,
      startDate: now.toISOString(),
      endDate: endDate.toISOString(),
    },
  });

  // Email blasts dispatch async via the worker (in-app notification today,
  // real email transport consumed by Prompt 12).
  // Gated on the advertising_email_enabled feature flag — when off, the blast
  // job still runs but emails are skipped (in-app notifications still fire).
  if (purchase.plan.adType === "EMAIL_BLAST" || purchase.plan.adType === "BOTH") {
    const emailAdsEnabled = await isFeatureEnabled("advertising_email_enabled");
    if (emailAdsEnabled) {
      enqueueAdvertisingBlast(purchase.id).catch((e) =>
        console.error("[advertising] Failed to enqueue blast:", e)
      );
    } else {
      console.log(
        `[advertising] Email advertising disabled — skipping blast enqueue for purchase ${purchase.id}`
      );
    }
  }

  return { id: purchase.id, price, endDate };
}

export async function rejectAdvertisingPurchase(input: ReviewAdvertisingPurchaseInput) {
  const { userId: adminId } = await requireAdminSession();
  const { allowed } = await checkRateLimit(`adminAdvertising:${adminId}`, RATE_LIMITS.ADMIN_ACTION);
  if (!allowed) throw new Error("RATE_LIMITED: Too many admin actions. Please wait.");
  const parsed = reviewAdvertisingPurchaseSchema.parse(input);

  const purchase = await db.advertisingPurchase.findUnique({
    where: { id: parsed.advertisingPurchaseId },
    include: {
      instructor: { select: { id: true, name: true } },
      course: { select: { title: true } },
      plan: { select: { name: true } },
    },
  });
  if (!purchase) throw new Error("NOT_FOUND: Purchase not found");
  if (purchase.status !== "PENDING_APPROVAL") throw new Error("CONFLICT: Purchase already reviewed");

  const updated = await db.advertisingPurchase.updateMany({
    where: { id: purchase.id, status: "PENDING_APPROVAL" },
    data: { status: "REJECTED", reviewedByUserId: adminId, reviewedAt: new Date() },
  });
  if (updated.count === 0) {
    throw new Error("CONFLICT: Purchase was already reviewed by another admin");
  }

  await createNotification({
    userId: purchase.instructorId,
    type: "advertising_purchase_rejected",
    title: "Advertising Purchase Rejected",
    body: `Your "${purchase.plan.name}" for "${purchase.course.title}" was rejected. ${parsed.reason ?? ""}`,
    link: "/dashboard/instructor/advertising",
  });

  await createAuditLog({
    actorUserId: adminId,
    action: "advertising.purchase.reject",
    targetType: "AdvertisingPurchase",
    targetId: purchase.id,
    details: { instructorId: purchase.instructorId, courseId: purchase.courseId, reason: parsed.reason ?? null },
  });
}
