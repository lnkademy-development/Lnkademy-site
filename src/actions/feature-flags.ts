"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { can, getUserWithRoles } from "@/lib/authorization";
import {
  FEATURE_FLAGS,
  getAllFeatureFlags,
  isFeatureEnabled,
  setFeatureFlag,
  type FeatureFlagKey,
} from "@/lib/services/feature-flags";
import { createAuditLog } from "@/lib/services/audit";
import { z } from "zod";

async function requireSuperAdminSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "featureflag.manage")) throw new Error("FORBIDDEN: Super Admin role required");
  return { userId: session.user.id };
}

const updateFeatureFlagSchema = z.object({
  key: z.string().min(1),
  enabled: z.boolean(),
});

// ─── Reads ──────────────────────────────────────────────

export async function listFeatureFlags() {
  await requireSuperAdminSession();
  return getAllFeatureFlags();
}

/**
 * Public read used by client components to gate UI on feature flags. Returns
 * the effective (cached) value for every known flag as a { key: boolean } map;
 * safe to call for any session.
 */
export async function getFeatureFlagMap(): Promise<Record<string, boolean>> {
  const rows = await getAllFeatureFlags();
  return Object.fromEntries(rows.map((f) => [f.key, f.enabled]));
}

/**
 * Public read used by client components to gate UI on a feature flag. Returns
 * the effective (cached) value; safe to call for any session.
 */
export async function getFeatureFlagStatus(key: string): Promise<boolean> {
  if (!(key in FEATURE_FLAGS)) throw new Error("NOT_FOUND: Unknown feature flag");
  return isFeatureEnabled(key as FeatureFlagKey);
}

// ─── Write (Super Admin) ────────────────────────────────

export async function updateFeatureFlag(input: { key: string; enabled: boolean }) {
  const { userId } = await requireSuperAdminSession();
  const parsed = updateFeatureFlagSchema.parse(input);
  if (!(parsed.key in FEATURE_FLAGS)) throw new Error("NOT_FOUND: Unknown feature flag");

  await setFeatureFlag(parsed.key as FeatureFlagKey, parsed.enabled, userId);

  await createAuditLog({
    actorUserId: userId,
    action: "featureflag.update",
    targetType: "FeatureFlag",
    targetId: parsed.key,
    details: { key: parsed.key, enabled: parsed.enabled },
  });

  return { key: parsed.key, enabled: parsed.enabled };
}
