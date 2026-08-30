import { db } from "@/lib/db";

/**
 * Central registry of platform feature flags. Every feature that can be toggled
 * platform-wide by a Super Admin lives here. `isFeatureEnabled` is the single
 * source of truth checked everywhere; toggling a flag off degrades the feature
 * gracefully (never crashes mid-flow) and back on restores it instantly.
 */
export const FEATURE_FLAGS = {
  affiliate_program: {
    label: "Affiliate Program",
    description:
      "Enables the affiliate program: referral links, commission attribution, and the affiliate dashboard platform-wide.",
    defaultValue: true,
  },
  ai_hub_assistant: {
    label: "AI Hub Assistant",
    description:
      "Enables the instructor Hub Assistant AI chat and AI-assisted hub service requests.",
    defaultValue: true,
  },
  course_ai_assistant: {
    label: "Course AI Assistant",
    description:
      "Enables the AI tutor feature for courses: add-on purchase, daily message limits, and AI chat in the learning area.",
    defaultValue: true,
  },
  code_execution: {
    label: "Code Execution",
    description: "Enables running student code in code exercises (sandboxed execution).",
    defaultValue: true,
  },
  diplomas: {
    label: "Diplomas",
    description:
      "Enables diplomas platform-wide: creation, catalog pages, enrollment, and purchase.",
    defaultValue: true,
  },
  promo_codes: {
    label: "Promo Codes",
    description:
      "Enables promo code redemption on course/diploma purchases and instructor promo-code package purchases.",
    defaultValue: true,
  },
  advertising_purchases: {
    label: "Advertising / Boost Purchases",
    description:
      "Enables instructor purchases of sponsored placements and advertising campaigns.",
    defaultValue: true,
  },
  explore_menu: {
    label: "Explore Menu",
    description: "Shows the Explore mega-menu in the main navigation.",
    defaultValue: true,
  },
  help_tab: {
    label: "Help / How To Use LNKADEMY",
    description:
      "Shows the 'How to use LNKADEMY' help tab in all user dashboards (Student, Instructor, Volunteer, Affiliate).",
    defaultValue: true,
  },
  instructor_referral: {
    label: "Instructor Referral Program",
    description:
      "Enables the instructor referral program: referral links, referral stats, and balances for referring new instructors.",
    defaultValue: true,
  },
  instructor_assistants: {
    label: "Instructor Assistants (Team Roles)",
    description:
      "Enables instructor assistants: inviting assistant accounts and delegating course management tasks (editing, analytics, replies).",
    defaultValue: true,
  },
  recording_places: {
    label: "Nearby Recording Places",
    description:
      "Shows the 'Nearby Recording Places' tab in the Instructor Hub where instructors can find studios and venues.",
    defaultValue: true,
  },
  advertising_website_enabled: {
    label: "Website Advertising (Sponsored Placements)",
    description:
      "Displays sponsored course placements on the homepage and in recommendation results. When off, no sponsored content appears on the site.",
    defaultValue: true,
  },
  advertising_email_enabled: {
    label: "Email Advertising (Blast Campaigns)",
    description:
      "Enables dispatch of email blast advertising campaigns. When off, approved email blast purchases are acknowledged but emails are not sent.",
    defaultValue: true,
  },
} as const;

export type FeatureFlagKey = keyof typeof FEATURE_FLAGS;

export interface FeatureFlagState {
  key: string;
  label: string;
  description: string;
  enabled: boolean;
  defaultValue: boolean;
  updatedAt: Date | null;
}

const DEFAULT_TTL_MS = 15_000;

interface CacheEntry {
  value: boolean;
  updatedAt: number;
}

const flagCache = new Map<FeatureFlagKey, CacheEntry>();

function cachedValue(key: FeatureFlagKey): boolean | null {
  const entry = flagCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.updatedAt > DEFAULT_TTL_MS) {
    flagCache.delete(key);
    return null;
  }
  return entry.value;
}

export async function isFeatureEnabled(key: FeatureFlagKey): Promise<boolean> {
  const meta = FEATURE_FLAGS[key];
  const cached = cachedValue(key);
  if (cached !== null) return cached;

  const flag = await db.featureFlag.findUnique({ where: { key } });
  const enabled = flag?.enabled ?? meta.defaultValue;
  flagCache.set(key, { value: enabled, updatedAt: Date.now() });
  return enabled;
}

export async function getAllFeatureFlags(): Promise<FeatureFlagState[]> {
  const rows = await db.featureFlag.findMany();

  return (Object.keys(FEATURE_FLAGS) as FeatureFlagKey[]).map((key) => {
    const meta = FEATURE_FLAGS[key];
    const row = rows.find((r) => r.key === key);
    return {
      key,
      label: meta.label,
      description: meta.description,
      enabled: row?.enabled ?? meta.defaultValue,
      defaultValue: meta.defaultValue,
      updatedAt: row?.updatedAt ?? null,
    };
  });
}

export async function setFeatureFlag(
  key: FeatureFlagKey,
  enabled: boolean,
  updatedByUserId: string
): Promise<void> {
  const meta = FEATURE_FLAGS[key];
  await db.featureFlag.upsert({
    where: { key },
    update: { enabled, updatedByUserId, updatedAt: new Date() },
    create: { key, label: meta.label, description: meta.description, enabled, updatedByUserId },
  });
  flagCache.set(key, { value: enabled, updatedAt: Date.now() });
}

export function refreshFeatureFlags(): void {
  flagCache.clear();
}
