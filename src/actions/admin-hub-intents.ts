"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { can, getUserWithRoles } from "@/lib/authorization";
import { createAuditLog } from "@/lib/services/audit";
import {
  hubIntentRuleSchema,
  hubIntentRuleUpdateSchema,
  type HubIntentRuleInput,
  type HubIntentRuleUpdateInput,
} from "@/lib/validations/hub-intents";
import type { Prisma } from "@prisma/client";

async function requireAdminHubSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "instructor.hub.manage")) {
    throw new Error("FORBIDDEN: Admin role required");
  }
  return { userId: session.user.id, user };
}

export interface AdminIntentRuleView {
  id: string;
  ruleKey: string;
  messageKey: string;
  keywords: string[];
  actionSpec: unknown[];
  enabled: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

export async function listHubIntentRules(): Promise<AdminIntentRuleView[]> {
  await requireAdminHubSession();
  const rows = await db.hubAssistantIntentRule.findMany({
    orderBy: [{ sortOrder: "asc" }, { ruleKey: "asc" }],
  });
  return rows.map((r) => ({
    id: r.id,
    ruleKey: r.ruleKey,
    messageKey: r.messageKey,
    keywords: r.keywords,
    actionSpec: r.actionSpec as unknown[],
    enabled: r.enabled,
    sortOrder: r.sortOrder,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  }));
}

export async function createHubIntentRule(input: HubIntentRuleInput) {
  const { userId } = await requireAdminHubSession();
  const parsed = hubIntentRuleSchema.parse(input);

  const existing = await db.hubAssistantIntentRule.findUnique({
    where: { ruleKey: parsed.ruleKey },
  });
  if (existing) throw new Error("CONFLICT: A rule with this key already exists");

  const rule = await db.hubAssistantIntentRule.create({
    data: {
      ruleKey: parsed.ruleKey,
      messageKey: parsed.messageKey,
      keywords: parsed.keywords,
      actionSpec: parsed.actionSpec as Prisma.InputJsonValue,
      enabled: parsed.enabled,
      sortOrder: parsed.sortOrder,
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "hub.assistant.rule.create",
    targetType: "HubAssistantIntentRule",
    targetId: rule.id,
    details: { ruleKey: rule.ruleKey, messageKey: rule.messageKey, actionCount: parsed.actionSpec.length },
  });

  return rule;
}

export async function updateHubIntentRule(input: HubIntentRuleUpdateInput) {
  const { userId } = await requireAdminHubSession();
  const parsed = hubIntentRuleUpdateSchema.parse(input);

  const rule = await db.hubAssistantIntentRule.findUnique({ where: { id: parsed.id } });
  if (!rule) throw new Error("NOT_FOUND: Rule not found");

  if (parsed.ruleKey !== undefined && parsed.ruleKey !== rule.ruleKey) {
    const existing = await db.hubAssistantIntentRule.findUnique({
      where: { ruleKey: parsed.ruleKey },
      select: { id: true },
    });
    if (existing && existing.id !== parsed.id) {
      throw new Error("CONFLICT: A rule with this key already exists");
    }
  }

  const updated = await db.hubAssistantIntentRule.update({
    where: { id: parsed.id },
    data: {
      ...(parsed.ruleKey !== undefined ? { ruleKey: parsed.ruleKey } : {}),
      ...(parsed.messageKey !== undefined ? { messageKey: parsed.messageKey } : {}),
      ...(parsed.keywords !== undefined ? { keywords: parsed.keywords } : {}),
      ...(parsed.actionSpec !== undefined
        ? { actionSpec: parsed.actionSpec as Prisma.InputJsonValue }
        : {}),
      ...(parsed.enabled !== undefined ? { enabled: parsed.enabled } : {}),
      ...(parsed.sortOrder !== undefined ? { sortOrder: parsed.sortOrder } : {}),
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "hub.assistant.rule.update",
    targetType: "HubAssistantIntentRule",
    targetId: updated.id,
    details: { ruleKey: updated.ruleKey, changes: input },
  });

  return updated;
}

export async function deleteHubIntentRule(id: string) {
  const { userId } = await requireAdminHubSession();
  const rule = await db.hubAssistantIntentRule.findUnique({ where: { id } });
  if (!rule) throw new Error("NOT_FOUND: Rule not found");

  await db.hubAssistantIntentRule.delete({ where: { id } });

  await createAuditLog({
    actorUserId: userId,
    action: "hub.assistant.rule.delete",
    targetType: "HubAssistantIntentRule",
    targetId: id,
    details: { ruleKey: rule.ruleKey },
  });

  return { deleted: true };
}
