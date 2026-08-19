"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { can, getUserWithRoles } from "@/lib/authorization";
import { db } from "@/lib/db";
import { getSetting, setSetting } from "@/lib/services/settings";
import { isFeatureEnabled } from "@/lib/services/feature-flags";
import { z } from "zod";

// ─── Types ─────────────────────────────────────────────

export interface HelpArticle {
  title: string;
  url: string;
  description: string;
}

export interface HelpLanguageContent {
  videoUrl: string;
  videoTitle: string;
  articles: HelpArticle[];
}

export interface HelpContent {
  en: HelpLanguageContent;
  ar: HelpLanguageContent;
}

/** Per-role help content — keys match dashboard sections. */
export type HelpRoleKey = "student" | "instructor" | "volunteer" | "affiliate";

export type PerRoleHelpContent = Record<HelpRoleKey, HelpContent>;

export interface MyHelpRolesResult {
  roles: HelpRoleKey[];
  defaultRole: HelpRoleKey;
  content: PerRoleHelpContent;
}

// ─── Role Mapping ──────────────────────────────────────

const ROLE_TO_HELP_KEY: Record<string, HelpRoleKey> = {
  STUDENT: "student",
  INSTRUCTOR: "instructor",
  INSTRUCTOR_ASSOCIATE: "instructor",
  VOLUNTEER: "volunteer",
  COMMITTEE_HEAD: "volunteer",
  COMMITTEE_VICE_HEAD: "volunteer",
  HEAD_OF_VOLUNTEERS: "volunteer",
  AFFILIATE: "affiliate",
};

/** Priority order for determining the default help tab (highest first). */
const HELP_ROLE_PRIORITY: HelpRoleKey[] = [
  "instructor",
  "volunteer",
  "affiliate",
  "student",
];

// ─── Validation ────────────────────────────────────────

const helpArticleSchema = z.object({
  title: z.string().max(200),
  url: z.string().max(1000),
  description: z.string().max(500),
});

const helpLanguageContentSchema = z.object({
  videoUrl: z.string().max(500),
  videoTitle: z.string().max(200),
  articles: z.array(helpArticleSchema).max(10),
});

const helpContentSchema = z.object({
  en: helpLanguageContentSchema,
  ar: helpLanguageContentSchema,
});

const perRoleHelpContentSchema = z.object({
  student: helpContentSchema,
  instructor: helpContentSchema,
  volunteer: helpContentSchema,
  affiliate: helpContentSchema,
});

// ─── Helpers ───────────────────────────────────────────

const EMPTY_LANG: HelpLanguageContent = { videoUrl: "", videoTitle: "", articles: [] };

const EMPTY_HELP_CONTENT: HelpContent = { en: EMPTY_LANG, ar: EMPTY_LANG };

const EMPTY_PER_ROLE: PerRoleHelpContent = {
  student: EMPTY_HELP_CONTENT,
  instructor: EMPTY_HELP_CONTENT,
  volunteer: EMPTY_HELP_CONTENT,
  affiliate: EMPTY_HELP_CONTENT,
};

function parseHelpLanguageContent(raw: unknown): HelpLanguageContent {
  if (!raw || typeof raw !== "object") return EMPTY_LANG;
  const d = raw as Record<string, unknown>;
  return {
    videoUrl: typeof d.videoUrl === "string" ? d.videoUrl : "",
    videoTitle: typeof d.videoTitle === "string" ? d.videoTitle : "",
    articles: Array.isArray(d.articles)
      ? d.articles.filter((a): a is HelpArticle =>
          typeof a === "object" && a !== null && "title" in a)
      : [],
  };
}

function parseHelpContent(raw: unknown): HelpContent {
  if (!raw || typeof raw !== "object") return EMPTY_HELP_CONTENT;
  const obj = raw as Record<string, unknown>;
  return {
    en: parseHelpLanguageContent(obj.en),
    ar: parseHelpLanguageContent(obj.ar),
  };
}

function parsePerRoleHelpContent(raw: unknown): PerRoleHelpContent {
  if (!raw || typeof raw !== "object") return EMPTY_PER_ROLE;
  const obj = raw as Record<string, unknown>;
  return {
    student: parseHelpContent(obj.student),
    instructor: parseHelpContent(obj.instructor),
    volunteer: parseHelpContent(obj.volunteer),
    affiliate: parseHelpContent(obj.affiliate),
  };
}

// ─── Actions ───────────────────────────────────────────

/** Check if help tab feature is enabled — callable from client. */
export async function isHelpTabEnabled(): Promise<boolean> {
  return isFeatureEnabled("help_tab");
}

/**
 * Returns the current user's applicable help roles, the default role,
 * and the full per-role help content. The client uses this to render
 * role tabs and content.
 */
export async function getMyHelpRoles(): Promise<MyHelpRolesResult> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED");

  // Fetch roles from DB
  const roleAssignments = await db.roleAssignment.findMany({
    where: { userId: session.user.id, revokedAt: null },
    select: { role: true },
  });

  // Map to help role keys, dedup, filter out admin
  const helpRoleSet = new Set<HelpRoleKey>();
  for (const ra of roleAssignments) {
    const helpKey = ROLE_TO_HELP_KEY[ra.role];
    if (helpKey) helpRoleSet.add(helpKey);
  }

  // Everyone is implicitly a student
  if (helpRoleSet.size === 0) {
    helpRoleSet.add("student");
  }

  // Sort by priority (highest first)
  const roles = HELP_ROLE_PRIORITY.filter((r) => helpRoleSet.has(r));
  const defaultRole = roles[0] ?? "student";

  // Load content
  const enabled = await isFeatureEnabled("help_tab");
  if (!enabled) return { roles, defaultRole, content: EMPTY_PER_ROLE };

  const setting = await getSetting("help_content");
  if (!setting) return { roles, defaultRole, content: EMPTY_PER_ROLE };

  try {
    const parsed = JSON.parse(setting.value);
    // Backward compat: if old flat format, wrap in per-role
    if (parsed.en && parsed.ar && !parsed.student) {
      const flat = parseHelpContent(parsed);
      return {
        roles,
        defaultRole,
        content: { ...EMPTY_PER_ROLE, student: flat },
      };
    }
    return { roles, defaultRole, content: parsePerRoleHelpContent(parsed) };
  } catch {
    return { roles, defaultRole, content: EMPTY_PER_ROLE };
  }
}

/** Save help content — super admin only. Saves the full per-role structure. */
export async function saveHelpContent(content: PerRoleHelpContent): Promise<void> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "admin.audit.view")) throw new Error("FORBIDDEN: Super Admin role required");

  const parsed = perRoleHelpContentSchema.parse(content);

  await setSetting(
    "help_content",
    parsed,
    "JSON",
    "Per-role help/How-to content for the LNKADEMY help tab",
    session.user.id,
  );
}

/** Admin: get the full per-role content for editing. */
export async function getHelpContentForAdmin(): Promise<PerRoleHelpContent> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "admin.audit.view")) throw new Error("FORBIDDEN: Super Admin required");

  const setting = await getSetting("help_content");
  if (!setting) return EMPTY_PER_ROLE;

  try {
    const parsed = JSON.parse(setting.value);
    if (parsed.en && parsed.ar && !parsed.student) {
      const flat = parseHelpContent(parsed);
      return { ...EMPTY_PER_ROLE, student: flat };
    }
    return parsePerRoleHelpContent(parsed);
  } catch {
    return EMPTY_PER_ROLE;
  }
}
