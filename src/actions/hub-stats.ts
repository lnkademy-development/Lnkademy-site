"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { can, getUserWithRoles } from "@/lib/authorization";
import {
  getHubOverviewStats,
  getTopServiceTypes,
  getTopPartners,
  getAvgTurnaround,
  getProgramCompletionStats,
  getIntentMatchStats,
  getServiceUsageCorrelation,
} from "@/lib/services/hub-stats";
import { getSettingValue, setSetting } from "@/lib/services/settings";
import { createAuditLog } from "@/lib/services/audit";
import { hubLandingCmsSchema, type HubLandingCms } from "@/lib/validations/hub-landing";

const HUB_LANDING_CMS_KEY = "hub_landing_cms";

const DEFAULT_HUB_LANDING_CMS: HubLandingCms = {
  heroTitle: "Instructor Success Hub",
  heroSubtitle: "Programs, partner services, resources, and insights — everything an instructor needs to grow on LNKADEMY.",
  featuredTitle: "Learning Center",
  featuredHref: "/dashboard/instructor/hub/learning",
  featuredDescription: "Guided programs for every track — Beginner, Advanced, and Exempt.",
};

async function requireHubAdmin() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "instructor.hub.manage")) {
    throw new Error("FORBIDDEN: Admin role required");
  }
  return { userId: session.user.id };
}

export interface HubStatsPayload {
  overview: Awaited<ReturnType<typeof getHubOverviewStats>>;
  topServices: Awaited<ReturnType<typeof getTopServiceTypes>>;
  topPartners: Awaited<ReturnType<typeof getTopPartners>>;
  programs: Awaited<ReturnType<typeof getProgramCompletionStats>>;
  intents: Awaited<ReturnType<typeof getIntentMatchStats>>;
  correlation: Awaited<ReturnType<typeof getServiceUsageCorrelation>>;
  rawCounts: {
    programs: number;
    resources: number;
    partners: number;
    serviceTypes: number;
    serviceRequests: number;
  };
}

export async function getHubStats(): Promise<HubStatsPayload> {
  await requireHubAdmin();
  const [overview, topServices, topPartners, programs, intents, correlation, rawCounts] =
    await Promise.all([
      getHubOverviewStats(),
      getTopServiceTypes(5),
      getTopPartners(5),
      getProgramCompletionStats(),
      getIntentMatchStats(8),
      getServiceUsageCorrelation(),
      (async () => {
        const [programs, resources, partners, serviceTypes, serviceRequests] = await Promise.all([
          db.learningProgram.count({ where: { track: { not: "EXEMPT" } } }),
          db.resourceLibraryItem.count(),
          db.partnerProfile.count(),
          db.serviceType.count(),
          db.serviceRequest.count(),
        ]);
        return { programs, resources, partners, serviceTypes, serviceRequests };
      })(),
    ]);
  return { overview, topServices, topPartners, programs, intents, correlation, rawCounts };
}

export async function getHubTurnaround() {
  await requireHubAdmin();
  return getAvgTurnaround();
}

export async function getHubLandingCms(): Promise<HubLandingCms> {
  await requireHubAdmin();
  const cms = await getSettingValue<HubLandingCms>(HUB_LANDING_CMS_KEY);
  return { ...DEFAULT_HUB_LANDING_CMS, ...(cms ?? {}) };
}

export async function updateHubLandingCms(input: HubLandingCms) {
  const { userId } = await requireHubAdmin();
  const parsed = hubLandingCmsSchema.parse(input);
  await setSetting(HUB_LANDING_CMS_KEY, parsed, "JSON", "Instructor Hub landing CMS", userId);
  await createAuditLog({
    actorUserId: userId,
    action: "instructor.hub.landing.update",
    targetType: "PlatformSetting",
    targetId: HUB_LANDING_CMS_KEY,
    details: { heroTitle: parsed.heroTitle },
  });
  return parsed;
}
