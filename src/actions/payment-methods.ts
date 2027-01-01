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
  const rows = await db.paymentMethodConfig.findMany({
    orderBy: { sortOrder: "asc" },
  });

  // Show every method the enum supports, including ones nobody has configured
  // yet: an admin needs a row to fill in when the business hands over an
  // account number. Unconfigured methods appear inactive with an empty number,
  // and saving one upserts the row.
  const known = new Set(rows.map((r) => r.code));
  const placeholders = (["VODAFONE_CASH", "INSTAPAY", "BANK_TRANSFER", "QNB", "BANQUE_MISR", "OTHER"] as const)
    .filter((code) => !known.has(code))
    .map((code) => ({
      code,
      label: PLACEHOLDER_LABELS[code],
      transferNumber: "",
      instructions: null,
      isActive: false,
      sortOrder: 90,
      updatedByUserId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    }));

  return [...rows, ...placeholders].sort((a, b) => a.sortOrder - b.sortOrder);
}

const PLACEHOLDER_LABELS: Record<string, string> = {
  VODAFONE_CASH: "Vodafone Cash",
  INSTAPAY: "InstaPay",
  BANK_TRANSFER: "Bank Transfer",
  QNB: "QNB",
  BANQUE_MISR: "Banque Misr",
  OTHER: "Other",
};

export async function updatePaymentMethod(input: UpdatePaymentMethodInput) {
  const { userId } = await requireAdminSession();
  const parsed = updatePaymentMethodSchema.parse(input);

  const existing = await db.paymentMethodConfig.findUnique({ where: { code: parsed.code } });

  // Upsert: an admin adds a method that does not exist yet (a new bank, say) and
  // edits the ones that do. A method created this way is inactive until it has
  // a transfer number, which the schema enforces.
  const updated = await db.paymentMethodConfig.upsert({
    where: { code: parsed.code },
    create: {
      code: parsed.code,
      label: parsed.label,
      transferNumber: parsed.transferNumber.trim(),
      instructions: parsed.instructions?.trim() || null,
      isActive: parsed.isActive,
      sortOrder: parsed.sortOrder,
      updatedByUserId: userId,
    },
    update: {
      label: parsed.label,
      transferNumber: parsed.transferNumber.trim(),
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
