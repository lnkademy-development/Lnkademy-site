"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { can, getUserWithRoles } from "@/lib/authorization";
import { createAuditLog } from "@/lib/services/audit";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { getSettingValue, setSetting } from "@/lib/services/settings";
import {
  socialLinksSchema,
  exploreConfigSchema,
} from "@/lib/validations/nav-config";
import {
  SOCIAL_LINKS_SETTING_KEY,
  EXPLORE_CONFIG_SETTING_KEY,
  DEFAULT_SOCIAL_LINKS,
  DEFAULT_EXPLORE_CONFIG,
} from "@/lib/nav-config";
import { isFeatureEnabled } from "@/lib/services/feature-flags";
import type {
  SocialLink,
  ExploreConfig,
} from "@/lib/validations/nav-config";

async function requireAdminSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "admin.sitePages.manage")) throw new Error("FORBIDDEN: Admin role required");
  return { userId: session.user.id, user };
}

// ─── Public reads (no auth) ─────────────────────────────

export async function getSocialLinks(): Promise<SocialLink[]> {
  const raw = await getSettingValue<unknown>(SOCIAL_LINKS_SETTING_KEY);
  if (raw == null) return DEFAULT_SOCIAL_LINKS;
  const parsed = socialLinksSchema.safeParse(raw);
  if (!parsed.success || parsed.data.links.length === 0) return DEFAULT_SOCIAL_LINKS;
  return parsed.data.links;
}

export async function getExploreConfig(): Promise<ExploreConfig> {
  if (!(await isFeatureEnabled("explore_menu"))) {
    return { ...DEFAULT_EXPLORE_CONFIG, enabled: false };
  }
  const raw = await getSettingValue<unknown>(EXPLORE_CONFIG_SETTING_KEY);
  if (raw == null) return DEFAULT_EXPLORE_CONFIG;
  const parsed = exploreConfigSchema.safeParse(raw);
  if (!parsed.success) return DEFAULT_EXPLORE_CONFIG;
  return parsed.data;
}

// ─── Admin mutations ────────────────────────────────────

export async function saveSocialLinks(input: { links: SocialLink[] }) {
  const { userId } = await requireAdminSession();
  const parsed = socialLinksSchema.parse(input);

  const { allowed } = await checkRateLimit(`social-links:${userId}`, RATE_LIMITS.ADMIN_ACTION);
  if (!allowed) throw new Error("RATE_LIMITED: Too many requests. Please wait.");

  await setSetting(
    SOCIAL_LINKS_SETTING_KEY,
    parsed,
    "JSON",
    "Platform-wide social media links rendered in the site footer",
    userId
  );

  await createAuditLog({
    actorUserId: userId,
    action: "socialLinks.update",
    targetType: "PlatformSetting",
    targetId: SOCIAL_LINKS_SETTING_KEY,
    details: { linkCount: parsed.links.length },
  });

  return { links: parsed.links };
}

export async function saveExploreConfig(input: ExploreConfig) {
  const { userId } = await requireAdminSession();
  const parsed = exploreConfigSchema.parse(input);

  const { allowed } = await checkRateLimit(`explore-config:${userId}`, RATE_LIMITS.ADMIN_ACTION);
  if (!allowed) throw new Error("RATE_LIMITED: Too many requests. Please wait.");

  await setSetting(
    EXPLORE_CONFIG_SETTING_KEY,
    parsed,
    "JSON",
    "Explore mega-menu visibility and category curation (pinned/hidden)",
    userId
  );

  await createAuditLog({
    actorUserId: userId,
    action: "navConfig.update",
    targetType: "PlatformSetting",
    targetId: EXPLORE_CONFIG_SETTING_KEY,
    details: {
      enabled: parsed.enabled,
      pinnedCount: parsed.pinned.length,
      hiddenCount: parsed.hidden.length,
    },
  });

  return parsed;
}
