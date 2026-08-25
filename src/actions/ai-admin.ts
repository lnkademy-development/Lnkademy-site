"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { can, getUserWithRoles } from "@/lib/authorization";
import { createAuditLog } from "@/lib/services/audit";
import { setSetting, getAllSettings } from "@/lib/services/settings";
import { AI_SETTING_KEYS } from "@/lib/services/ai";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";

// ─── Session Helper ──────────────────────────────────────

async function requireAdminSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "admin.settings.edit"))
    throw new Error("FORBIDDEN: Admin role required");
  return { userId: session.user.id, user };
}

// ─── Read All AI Settings ────────────────────────────────

export interface AiSettingsSnapshot {
  enabled: boolean;
  instructorToggle: boolean;
  studentVisible: boolean;
  provider: string;
  dailyMessageLimit: number;
}

export async function getAiSettings(): Promise<AiSettingsSnapshot> {
  await requireAdminSession();
  const all = await getAllSettings();
  const get = (key: string, fallback: string) =>
    all.find((s) => s.key === key)?.value ?? fallback;

  return {
    enabled: get(AI_SETTING_KEYS.AI_ENABLED, "true") === "true",
    instructorToggle:
      get(AI_SETTING_KEYS.AI_INSTRUCTOR_TOGGLE, "true") === "true",
    studentVisible:
      get(AI_SETTING_KEYS.AI_STUDENT_VISIBLE, "true") === "true",
    provider: get(AI_SETTING_KEYS.AI_PROVIDER, ""),
    dailyMessageLimit: Number(
      get(AI_SETTING_KEYS.AI_DAILY_MSG_LIMIT, "20")
    ),
  };
}

// ─── Update a Single AI Setting ──────────────────────────

export async function updateAiSetting(input: {
  key: string;
  value: string;
  description: string;
}) {
  const { userId } = await requireAdminSession();

  const allowedKeys = Object.values(AI_SETTING_KEYS);
  if (!allowedKeys.includes(input.key as (typeof allowedKeys)[number])) {
    throw new Error("INVALID_KEY: Not an AI setting key");
  }

  const { allowed } = await checkRateLimit(
    `ai-settings:${userId}`,
    RATE_LIMITS.ADMIN_ACTION,
  );
  if (!allowed)
    throw new Error("RATE_LIMITED: Too many requests. Please wait.");

  const isStringKey = input.key === AI_SETTING_KEYS.AI_PROVIDER;
  const valueType = isStringKey ? "STRING" : input.key === AI_SETTING_KEYS.AI_DAILY_MSG_LIMIT ? "NUMBER" : "BOOLEAN";

  const setting = await setSetting(
    input.key,
    input.value,
    valueType,
    input.description,
    userId,
  );

  await createAuditLog({
    actorUserId: userId,
    action: "admin.settings.update",
    targetType: "PlatformSetting",
    targetId: setting.id,
    details: { key: input.key, section: "ai" },
  });

  return setting;
}

// ─── Bulk Toggle (convenience) ───────────────────────────

export async function setAiGloballyEnabled(enabled: boolean) {
  return updateAiSetting({
    key: AI_SETTING_KEYS.AI_ENABLED,
    value: String(enabled),
    description:
      "Master switch for Course AI Assistant. When false, all AI features are disabled platform-wide.",
  });
}

// ─── Pricing Rules CRUD ──────────────────────────────────

export interface AiPricingRuleInput {
  minHours: number;
  maxHours: number | null;
  price: number;
  label: string;
  sortOrder?: number;
}

export async function listAiPricingRules() {
  await requireAdminSession();
  const rules = await db.aiPricingRule.findMany({
    orderBy: [{ sortOrder: "asc" }, { minHours: "asc" }],
  });
  return rules.map((r) => ({
    ...r,
    price: Number(r.price),
  }));
}

export async function createAiPricingRule(input: AiPricingRuleInput) {
  const { userId } = await requireAdminSession();

  const { allowed } = await checkRateLimit(
    `ai-pricing:${userId}`,
    RATE_LIMITS.ADMIN_ACTION,
  );
  if (!allowed)
    throw new Error("RATE_LIMITED: Too many requests. Please wait.");

  if (input.minHours < 0) throw new Error("INVALID: minHours must be >= 0");
  if (input.maxHours !== null && input.maxHours < input.minHours) {
    throw new Error("INVALID: maxHours must be >= minHours");
  }
  if (input.price < 0) throw new Error("INVALID: price must be >= 0");

  const rule = await db.aiPricingRule.create({
    data: {
      minHours: input.minHours,
      maxHours: input.maxHours,
      price: input.price,
      label: input.label,
      sortOrder: input.sortOrder ?? 0,
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "admin.ai_pricing.create",
    targetType: "AiPricingRule",
    targetId: rule.id,
    details: {
      minHours: rule.minHours,
      maxHours: rule.maxHours,
      price: Number(rule.price),
      label: rule.label,
    },
  });

  return rule;
}

export async function updateAiPricingRule(
  id: string,
  input: AiPricingRuleInput,
) {
  const { userId } = await requireAdminSession();

  const existing = await db.aiPricingRule.findUnique({ where: { id } });
  if (!existing) throw new Error("NOT_FOUND: Pricing rule not found");

  const { allowed } = await checkRateLimit(
    `ai-pricing:${userId}`,
    RATE_LIMITS.ADMIN_ACTION,
  );
  if (!allowed)
    throw new Error("RATE_LIMITED: Too many requests. Please wait.");

  const rule = await db.aiPricingRule.update({
    where: { id },
    data: {
      minHours: input.minHours,
      maxHours: input.maxHours,
      price: input.price,
      label: input.label,
      sortOrder: input.sortOrder ?? existing.sortOrder,
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "admin.ai_pricing.update",
    targetType: "AiPricingRule",
    targetId: id,
    details: {
      minHours: rule.minHours,
      maxHours: rule.maxHours,
      price: Number(rule.price),
      label: rule.label,
    },
  });

  return rule;
}

export async function deleteAiPricingRule(id: string) {
  const { userId } = await requireAdminSession();

  const existing = await db.aiPricingRule.findUnique({ where: { id } });
  if (!existing) throw new Error("NOT_FOUND: Pricing rule not found");

  await db.aiPricingRule.delete({ where: { id } });

  await createAuditLog({
    actorUserId: userId,
    action: "admin.ai_pricing.delete",
    targetType: "AiPricingRule",
    targetId: id,
    details: {
      minHours: existing.minHours,
      price: Number(existing.price),
      label: existing.label,
    },
  });

  return { id };
}

export async function toggleAiPricingRule(id: string, isActive: boolean) {
  const { userId } = await requireAdminSession();

  const rule = await db.aiPricingRule.findUnique({ where: { id } });
  if (!rule) throw new Error("NOT_FOUND: Pricing rule not found");

  const updated = await db.aiPricingRule.update({
    where: { id },
    data: { isActive },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "admin.ai_pricing.toggle",
    targetType: "AiPricingRule",
    targetId: id,
    details: { isActive },
  });

  return updated;
}
