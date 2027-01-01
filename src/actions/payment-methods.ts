"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { can, getUserWithRoles } from "@/lib/authorization";
import { createAuditLog } from "@/lib/services/audit";
import { updatePaymentMethodSchema, type UpdatePaymentMethodInput } from "@/lib/validations/payment-methods";

async function requireAdminSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "admin.settings.edit")) throw new Error("FORBIDDEN: Admin role required");
  return { userId: session.user.id, user };
}

// ─── Public: Active Payment Methods ─────────────────────
// The transfer numbers shown in the top-up flow come straight from this table,
// so an admin edit is reflected live on the next load.

// A method without a transfer number is not offered at all: a student must never
// be able to choose a method with nowhere to send the money.
export async function getActivePaymentMethods() {
  const methods = await db.paymentMethodConfig.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: "asc" },
  });

  return methods.filter((method) => method.transferNumber.trim().length > 0);
}

// ─── Admin: Manage Payment Methods ──────────────────────

export async function listPaymentMethods() {
  await requireAdminSession();
  return db.paymentMethodConfig.findMany({
    orderBy: { sortOrder: "asc" },
  });
}

export async function updatePaymentMethod(input: UpdatePaymentMethodInput) {
  const { userId } = await requireAdminSession();
  const parsed = updatePaymentMethodSchema.parse(input);

  const existing = await db.paymentMethodConfig.findUnique({ where: { code: parsed.code } });
  if (!existing) throw new Error("NOT_FOUND: Payment method not found");

  const updated = await db.paymentMethodConfig.update({
    where: { code: parsed.code },
    data: {
      label: parsed.label,
      transferNumber: parsed.transferNumber,
      instructions: parsed.instructions?.trim() || null,
      isActive: parsed.isActive,
      sortOrder: parsed.sortOrder,
      updatedByUserId: userId,
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "payment.method.update",
    targetType: "PaymentMethodConfig",
    targetId: parsed.code,
    details: {
      code: parsed.code,
      label: parsed.label,
      transferNumber: parsed.transferNumber,
      isActive: parsed.isActive,
      sortOrder: parsed.sortOrder,
    },
  });

  return updated;
}
