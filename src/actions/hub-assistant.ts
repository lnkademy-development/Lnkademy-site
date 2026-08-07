"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { getUserWithRoles, hasRole } from "@/lib/authorization";
import { createAuditLog } from "@/lib/services/audit";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { getStringSetting } from "@/lib/services/settings";
import {
  computeUnlockedTracks,
  summarizeProgramCompletion,
  type HubLessonProgressView,
} from "@/lib/services/learning-center";
import {
  routeHubHelpRequest,
  type HubAssistantAction,
  type HubAssistantContext,
  type HubAssistantReply,
} from "@/lib/services/hub-assistant";
import type { InstructorHubTrack, PartnerIntegrationMode, ServiceRequestStatus, PartnerHandoffStatus } from "@prisma/client";
import { z } from "zod";
import {
  createServiceRequest,
  transitionServiceRequest,
  ServiceRequestError,
} from "@/lib/services/service-request-lifecycle";

// ─── Session ────────────────────────────────────────────

async function requireInstructorSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!hasRole(user, "INSTRUCTOR")) throw new Error("FORBIDDEN: Instructor role required");
  return { userId: session.user.id, user };
}

// ─── Shared Context ─────────────────────────────────────

async function buildAssistantContext(
  userId: string,
): Promise<HubAssistantContext> {
  const profile = await db.instructorProfile.findUnique({
    where: { userId },
    select: { hubTrack: true },
  });
  const userTrack: InstructorHubTrack | null = profile?.hubTrack ?? null;

  const [programs, progressRows, resources, services] = await Promise.all([
    db.learningProgram.findMany({
      orderBy: { sortOrder: "asc" },
      select: {
        slug: true,
        title: true,
        track: true,
        status: true,
        modules: {
          select: {
            title: true,
            isExemptSkippable: true,
            lessons: { select: { id: true, title: true, type: true, isRequired: true } },
          },
        },
      },
    }),
    db.instructorHubProgress.findMany({
      where: { userId },
      select: { lessonId: true, state: true, watchedDurationSec: true },
    }),
    db.resourceLibraryItem.findMany({
      where: { isActive: true },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        title: true,
        category: { select: { name: true } },
      },
    }),
    db.serviceType.findMany({
      where: {
        isActive: true,
        offers: { some: { isActive: true, partner: { isActive: true } } },
      },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        name: true,
        offers: {
          where: { isActive: true, partner: { isActive: true } },
          orderBy: { sortOrder: "asc" },
          select: { partner: { select: { id: true, name: true } } },
        },
      },
    }),
  ]);

  const progressMap = new Map<string, HubLessonProgressView>();
  for (const r of progressRows) {
    progressMap.set(r.lessonId, { lessonId: r.lessonId, state: r.state, watchedDurationSec: r.watchedDurationSec });
  }

  const completionBySlug: Record<string, boolean> = {};
  if (userTrack) {
    for (const p of programs) {
      const shape = {
        slug: p.slug,
        track: p.track as InstructorHubTrack,
        modules: p.modules,
      };
      completionBySlug[p.slug] = summarizeProgramCompletion(shape, userTrack, progressMap).completed;
    }
  }

  const unlockedTracks = userTrack ? computeUnlockedTracks(userTrack, completionBySlug) : [];

  return {
    userTrack,
    programs: programs.map((p) => ({
      slug: p.slug,
      title: p.title,
      track: p.track,
      status: p.status,
      unlocked: unlockedTracks.includes(p.track),
    })),
    resources: resources.map((r) => ({
      id: r.id,
      title: r.title,
      categoryName: r.category?.name ?? null,
    })),
    services: services.map((s) => {
      const primary = s.offers[0];
      return {
        id: s.id,
        partnerId: primary?.partner.id ?? "",
        name: s.name,
        partnerName: primary?.partner.name ?? "",
      };
    }),
  };
}

// ─── Instructor: Chat ───────────────────────────────────

const chatInputSchema = z.object({
  message: z.string().trim().min(1).max(500),
});

export type ChatHubAssistantResult =
  | { ok: true; reply: HubAssistantReply; supportEmail: string }
  | { ok: false; error: string };

export async function chatHubAssistant(raw: string): Promise<ChatHubAssistantResult> {
  try {
    const { userId } = await requireInstructorSession();

    await checkRateLimit(`hubAssistant:${userId}`, RATE_LIMITS.HUB_ASSISTANT);

    const { message } = chatInputSchema.parse({ message: raw });

    const ctx = await buildAssistantContext(userId);
    const reply = routeHubHelpRequest(message, ctx);
    const supportEmail = await getStringSetting("support_email", "support@lnkademy.com");

    await createAuditLog({
      actorUserId: userId,
      action: "hub.assistant.chat",
      targetType: "InstructorHub",
      targetId: "assistant",
      details: { intent: reply.intentId, matched: reply.matched },
    });

    return { ok: true, reply, supportEmail };
  } catch (error) {
    console.error("[hub-assistant] chat failed:", error);
    return {
      ok: false,
      error: error instanceof Error ? error.message : "INTERNAL_ERROR",
    };
  }
}

// ─── Instructor: Resource Library Browse ────────────────

export interface HubResourceBrowseView {
  id: string;
  title: string;
  description: string | null;
  itemType: string;
  tags: string[];
  categoryName: string | null;
}

export async function getHubResources(): Promise<HubResourceBrowseView[]> {
  await requireInstructorSession();
  const items = await db.resourceLibraryItem.findMany({
    where: { isActive: true },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      title: true,
      description: true,
      itemType: true,
      tags: true,
      category: { select: { name: true } },
    },
  });
  return items.map((i) => ({
    id: i.id,
    title: i.title,
    description: i.description,
    itemType: i.itemType,
    tags: i.tags,
    categoryName: i.category?.name ?? null,
  }));
}

// ─── Instructor: Partner Services Browse ────────────────

export interface HubServicePartnerLite {
  id: string;
  name: string;
  websiteUrl: string | null;
  averageTurnaroundDays: number | null;
  slaText: string | null;
}

export interface HubServiceBrowseView {
  id: string;
  name: string;
  description: string | null;
  pricingInfo: string | null;
  deliveryNote: string | null;
  partners: HubServicePartnerLite[];
}

export async function getHubServices(): Promise<HubServiceBrowseView[]> {
  await requireInstructorSession();
  const services = await db.serviceType.findMany({
    where: {
      isActive: true,
      offers: { some: { isActive: true, partner: { isActive: true } } },
    },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      description: true,
      pricingInfo: true,
      deliveryNote: true,
      offers: {
        where: { isActive: true, partner: { isActive: true } },
        orderBy: { sortOrder: "asc" },
        select: {
          partner: {
            select: {
              id: true,
              name: true,
              websiteUrl: true,
              averageTurnaroundDays: true,
              slaText: true,
            },
          },
        },
      },
    },
  });
  return services.map((s) => ({
    id: s.id,
    name: s.name,
    description: s.description,
    pricingInfo: s.pricingInfo,
    deliveryNote: s.deliveryNote,
    partners: s.offers.map((o) => o.partner),
  }));
}

// ─── Instructor: Request a service (real H5 flow) ───────

const requestServiceSchema = z.object({
  serviceTypeId: z.string().min(1),
  partnerId: z.string().min(1),
  message: z.string().trim().max(2000).optional(),
});

export interface MyServiceRequestLogEntry {
  id: string;
  statusFrom: ServiceRequestStatus | null;
  statusTo: ServiceRequestStatus;
  note: string | null;
  changedByName: string | null;
  createdAt: Date;
}

export interface MyServiceRequestView {
  id: string;
  requestNumber: string;
  status: ServiceRequestStatus;
  integrationMode: PartnerIntegrationMode;
  handoffStatus: PartnerHandoffStatus;
  externalReferenceId: string | null;
  partnerName: string;
  partnerSlaText: string | null;
  serviceName: string;
  message: string | null;
  createdAt: Date;
  updatedAt: Date;
  expectedDeliveryAt: Date | null;
  changeLog: MyServiceRequestLogEntry[];
}

export async function getMyServiceRequests(): Promise<MyServiceRequestView[]> {
  const { userId } = await requireInstructorSession();
  const rows = await db.serviceRequest.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      status: true,
      integrationMode: true,
      handoffStatus: true,
      externalReferenceId: true,
      message: true,
      createdAt: true,
      updatedAt: true,
      partner: { select: { name: true, averageTurnaroundDays: true, slaText: true } },
      serviceType: { select: { name: true } },
      changeLog: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          statusFrom: true,
          statusTo: true,
          note: true,
          createdAt: true,
          changedBy: { select: { name: true } },
        },
      },
    },
  });
  return rows.map((r) => ({
    id: r.id,
    requestNumber: r.id.slice(0, 8).toUpperCase(),
    status: r.status,
    integrationMode: r.integrationMode,
    handoffStatus: r.handoffStatus,
    externalReferenceId: r.externalReferenceId,
    partnerName: r.partner.name,
    partnerSlaText: r.partner.slaText,
    serviceName: r.serviceType.name,
    message: r.message,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
    expectedDeliveryAt: r.partner.averageTurnaroundDays
      ? new Date(r.createdAt.getTime() + r.partner.averageTurnaroundDays * 86_400_000)
      : null,
    changeLog: r.changeLog.map((c) => ({
      id: c.id,
      statusFrom: c.statusFrom,
      statusTo: c.statusTo,
      note: c.note,
      changedByName: c.changedBy?.name ?? null,
      createdAt: c.createdAt,
    })),
  }));
}

export type RequestHubServiceResult =
  | {
      ok: true;
      requestId: string;
      requestNumber: string;
      status: ServiceRequestStatus;
      integrationMode: PartnerIntegrationMode;
      handoffStatus: PartnerHandoffStatus;
    }
  | { ok: false; error: string };

/**
 * H6: creates a real ServiceRequest in REQUESTED. Dispatch to the partner does
 * NOT happen here — an admin first moves the request UNDER_REVIEW and then
 * routes it through the integration layer (API / manual relay / deep link).
 */
export async function requestHubService(
  serviceTypeId: string,
  partnerId: string,
  message?: string,
): Promise<RequestHubServiceResult> {
  try {
    const { userId } = await requireInstructorSession();

    await checkRateLimit(`hubServiceRequest:${userId}`, RATE_LIMITS.HUB_ASSISTANT);

    const { serviceTypeId: stParsed, partnerId: pParsed, message: messageParsed } =
      requestServiceSchema.parse({ serviceTypeId, partnerId, message });

    const instructor = await db.user.findUnique({
      where: { id: userId },
      select: { name: true, email: true },
    });

    const result = await createServiceRequest({
      userId,
      partnerId: pParsed,
      serviceTypeId: stParsed,
      message: messageParsed ?? null,
      instructorName: instructor?.name,
      instructorEmail: instructor?.email,
    });

    return {
      ok: true,
      requestId: result.id,
      requestNumber: result.requestNumber,
      status: result.status,
      integrationMode: result.integrationMode as PartnerIntegrationMode,
      handoffStatus: "PENDING",
    };
  } catch (error) {
    console.error("[hub-assistant] service request failed:", error);
    return {
      ok: false,
      error: error instanceof Error ? error.message : "INTERNAL_ERROR",
    };
  }
}

const cancelRequestSchema = z.object({
  requestId: z.string().min(1),
  note: z.string().trim().max(1000).optional(),
});

/**
 * Instructors may withdraw their own request while it is still REQUESTED or
 * UNDER_REVIEW (before it has been sent to a partner). Anything later is the
 * admin's call.
 */
export async function cancelMyServiceRequest(
  requestId: string,
  note?: string,
): Promise<{ ok: true; status: ServiceRequestStatus } | { ok: false; error: string }> {
  try {
    const { userId } = await requireInstructorSession();
    await checkRateLimit(`hubServiceRequest:${userId}`, RATE_LIMITS.HUB_ASSISTANT);

    const { requestId: id, note: n } = cancelRequestSchema.parse({ requestId, note });

    const request = await db.serviceRequest.findUnique({
      where: { id },
      select: { userId: true, status: true },
    });
    if (!request) return { ok: false, error: "NOT_FOUND" };
    if (request.userId !== userId) return { ok: false, error: "FORBIDDEN" };
    if (!["REQUESTED", "UNDER_REVIEW"].includes(request.status)) {
      return { ok: false, error: "INVALID_TRANSITION" };
    }

    const result = await transitionServiceRequest({
      requestId: id,
      to: "CANCELLED",
      note: n,
      changedById: userId,
    });
    return { ok: true, status: result.to };
  } catch (error) {
    console.error("[hub-assistant] cancel request failed:", error);
    return {
      ok: false,
      error: error instanceof ServiceRequestError ? error.message : "INTERNAL_ERROR",
    };
  }
}
