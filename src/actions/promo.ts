"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { can, getUserWithRoles } from "@/lib/authorization";
import { createAuditLog } from "@/lib/services/audit";
import { isFeatureEnabled } from "@/lib/services/feature-flags";
import {
  createPromoCodeSchema,
  updatePromoCodeSchema,
  deletePromoCodeSchema,
  type CreatePromoCodeInput,
  type UpdatePromoCodeInput,
} from "@/lib/validations/wallet";

// ─── Session Helper ────────────────────────────────────

async function requireAdminSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "admin.promo.manage")) throw new Error("FORBIDDEN: Admin role required");
  return { userId: session.user.id, user };
}

// ─── Admin: Create Promo Code ──────────────────────────

export async function createPromoCode(input: CreatePromoCodeInput) {
  const { userId } = await requireAdminSession();
  const parsed = createPromoCodeSchema.parse(input);

  const existing = await db.promoCode.findUnique({ where: { code: parsed.code } });
  if (existing) throw new Error("CONFLICT: Promo code already exists");

  if (parsed.courseId) {
    const course = await db.course.findUnique({ where: { id: parsed.courseId } });
    if (!course) throw new Error("NOT_FOUND: Course not found");
  }

  const promoCode = await db.promoCode.create({
    data: {
      code: parsed.code,
      discountType: parsed.discountType,
      discountValue: parsed.discountValue,
      maxUses: parsed.maxUses ?? null,
      expiresAt: parsed.expiresAt ? new Date(parsed.expiresAt) : null,
      courseId: parsed.courseId ?? null,
      isActive: true,
      createdByUserId: userId,
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "promo.create",
    targetType: "PromoCode",
    targetId: promoCode.id,
    details: {
      code: parsed.code,
      discountType: parsed.discountType,
      discountValue: parsed.discountValue,
      courseId: parsed.courseId,
      maxUses: parsed.maxUses,
    },
  });

  return promoCode;
}

// ─── Admin: Update Promo Code ──────────────────────────

export async function updatePromoCode(input: UpdatePromoCodeInput) {
  const { userId } = await requireAdminSession();
  const parsed = updatePromoCodeSchema.parse(input);

  const existing = await db.promoCode.findUnique({ where: { id: parsed.id } });
  if (!existing) throw new Error("NOT_FOUND: Promo code not found");

  const promoCode = await db.promoCode.update({
    where: { id: parsed.id },
    data: {
      ...(parsed.isActive !== undefined && { isActive: parsed.isActive }),
      ...(parsed.maxUses !== undefined && { maxUses: parsed.maxUses }),
      ...(parsed.expiresAt !== undefined && { expiresAt: parsed.expiresAt ? new Date(parsed.expiresAt) : null }),
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "promo.update",
    targetType: "PromoCode",
    targetId: promoCode.id,
    details: { before: { isActive: existing.isActive }, after: { isActive: promoCode.isActive } },
  });

  return promoCode;
}

// ─── Admin: Delete Promo Code ──────────────────────────

export async function deletePromoCode(promoCodeId: string) {
  const { userId } = await requireAdminSession();
  const parsed = deletePromoCodeSchema.parse({ id: promoCodeId });

  const existing = await db.promoCode.findUnique({ where: { id: parsed.id } });
  if (!existing) throw new Error("NOT_FOUND: Promo code not found");

  await db.promoCode.delete({ where: { id: parsed.id } });

  await createAuditLog({
    actorUserId: userId,
    action: "promo.delete",
    targetType: "PromoCode",
    targetId: parsed.id,
    details: { code: existing.code },
  });
}

// ─── Admin: List All Promo Codes ───────────────────────

export async function listPromoCodes() {
  await requireAdminSession();
  return db.promoCode.findMany({
    orderBy: { createdAt: "desc" },
    include: { course: { select: { id: true, title: true, slug: true } } },
  });
}

// ─── Public: Validate Promo Code (read-only) ───────────

export async function validatePromoCode(code: string, courseId: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");

  if (!(await isFeatureEnabled("promo_codes"))) {
    throw new Error("CONFLICT: Promo codes are currently disabled");
  }

  const promoCode = await db.promoCode.findUnique({ where: { code } });
  if (!promoCode) throw new Error("NOT_FOUND: Promo code not found");
  if (!promoCode.isActive) throw new Error("CONFLICT: Promo code is inactive");
  if (promoCode.expiresAt && new Date() > promoCode.expiresAt) {
    throw new Error("CONFLICT: Promo code has expired");
  }
  if (promoCode.maxUses !== null && promoCode.currentUses >= promoCode.maxUses) {
    throw new Error("CONFLICT: Promo code usage limit reached");
  }
  if (promoCode.courseId !== null && promoCode.courseId !== courseId) {
    throw new Error("CONFLICT: Promo code is not valid for this course");
  }

  return {
    valid: true,
    discountType: promoCode.discountType,
    discountValue: Number(promoCode.discountValue),
    promoCodeId: promoCode.id,
  };
}
