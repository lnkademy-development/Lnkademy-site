import type { Role } from "./authorization";

/**
 * Single source of truth for role→dashboard-route mappings.
 *
 * Every time a new Role is added to the system, it MUST be added here
 * (even if it has no dedicated dashboard — point it at the fallback and
 * document in PROJECT_MAP.md's Known Gaps).
 */

/** Role → primary dashboard route (highest-priority role wins for multi-role users). */
export const ROLE_PRIORITY: Record<string, string> = {
  SUPER_ADMIN: "/dashboard/super-admin",
  ADMIN: "/dashboard/admin",
  HEAD_OF_VOLUNTEERS: "/dashboard/volunteer/leadership",
  COMMITTEE_HEAD: "/dashboard/volunteer/leadership",
  COMMITTEE_VICE_HEAD: "/dashboard/volunteer/leadership",
  INSTRUCTOR: "/dashboard/instructor",
  VOLUNTEER: "/dashboard/volunteer",
  AFFILIATE: "/dashboard",
  INSTRUCTOR_ASSOCIATE: "/dashboard",
  STUDENT: "/dashboard",
};

/** Priority order for redirect — highest-privilege role checked first. */
export const ROLE_PRIORITY_ORDERED: string[] = [
  "SUPER_ADMIN",
  "ADMIN",
  "HEAD_OF_VOLUNTEERS",
  "COMMITTEE_HEAD",
  "COMMITTEE_VICE_HEAD",
  "INSTRUCTOR",
  "VOLUNTEER",
  "AFFILIATE",
  "INSTRUCTOR_ASSOCIATE",
  "STUDENT",
];

/**
 * Return the highest-priority dashboard route for a set of roles.
 * Returns null if no role matches (shouldn't happen — every user has STUDENT).
 */
export function getDashboardRoute(roles: string[]): string | null {
  for (const r of ROLE_PRIORITY_ORDERED) {
    if (roles.includes(r)) return ROLE_PRIORITY[r];
  }
  return null;
}

// ─── Role group constants ────────────────────────────────────────────

export const ADMIN_ROLES = ["ADMIN", "SUPER_ADMIN"] as const;
export const INSTRUCTOR_ROLES = ["INSTRUCTOR", "INSTRUCTOR_ASSOCIATE"] as const;
export const VOLUNTEER_ROLES = [
  "VOLUNTEER",
  "COMMITTEE_HEAD",
  "COMMITTEE_VICE_HEAD",
  "HEAD_OF_VOLUNTEERS",
] as const;
export const LEADERSHIP_ROLES = [
  "COMMITTEE_HEAD",
  "COMMITTEE_VICE_HEAD",
  "HEAD_OF_VOLUNTEERS",
] as const;

// ─── Workspace definitions ───────────────────────────────────────────

export interface WorkspaceDef {
  labelKey: string;
  href: string;
  icon: string;
  roles: string[];
}

export const WORKSPACES: WorkspaceDef[] = [
  {
    labelKey: "student",
    href: "/dashboard",
    icon: "LayoutDashboard",
    roles: ["STUDENT", "AFFILIATE", "INSTRUCTOR_ASSOCIATE"],
  },
  {
    labelKey: "instructor",
    href: "/dashboard/instructor",
    icon: "GraduationCap",
    roles: ["INSTRUCTOR"],
  },
  {
    labelKey: "volunteer",
    href: "/dashboard/volunteer",
    icon: "ClipboardList",
    roles: ["VOLUNTEER"],
  },
  {
    labelKey: "leadership",
    href: "/dashboard/volunteer/leadership",
    icon: "Users",
    roles: ["COMMITTEE_HEAD", "COMMITTEE_VICE_HEAD", "HEAD_OF_VOLUNTEERS"],
  },
  {
    labelKey: "admin",
    href: "/dashboard/admin",
    icon: "Shield",
    roles: ["ADMIN"],
  },
  {
    labelKey: "superAdmin",
    href: "/dashboard/super-admin",
    icon: "Shield",
    roles: ["SUPER_ADMIN"],
  },
];
