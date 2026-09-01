"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { getUserWithRoles, can } from "@/lib/authorization";
import { createAuditLog } from "@/lib/services/audit";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import {
  getPartnerIntegration,
  buildServiceRequestPayload,
  type IntegrationContext,
} from "@/lib/services/partner-integrations";
import {
  transitionServiceRequest,
  routeServiceRequestToPartner,
  ServiceRequestError,
} from "@/lib/services/service-request-lifecycle";
import {
  partnerProfileSchema,
  serviceTypeSchema,
  partnerLogoUploadSchema,
  requestStatusTransitionSchema,
  markHandledSchema,
  partnerOfferSchema,
} from "@/lib/validations/partner-services";
import type {
  PartnerIntegrationMode,
  PartnerHandoffStatus,
  ServiceRequestStatus,
} from "@prisma/client";

// ─── Session ────────────────────────────────────────────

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

// ─── Partner Profile CRUD ───────────────────────────────

export interface AdminPartnerView {
  id: string;
  name: string;
  description: string | null;
  bio: string | null;
  keywords: string[];
  portfolio: Array<{ title: string; url?: string; description?: string }> | null;
  logoUrl: string | null;
  websiteUrl: string | null;
  contactName: string | null;
  contactEmail: string | null;
  contactMethods: Array<{ type: string; value: string }> | null;
  apiEndpointUrl: string | null;
  hasApiSecret: boolean;
  categoriesServed: string[];
  slaText: string | null;
  averageTurnaroundDays: number | null;
  integrationMode: PartnerIntegrationMode;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  offers: {
    id: string;
    serviceTypeId: string;
    name: string;
    cost: number | null;
    description: string | null;
    deliveryNote: string | null;
    isActive: boolean;
    sortOrder: number;
    requestCount: number;
    rating: { average: number | null; count: number };
  }[];
  requestCount: number;
  rating: { average: number | null; count: number };
}

function toAdminPartnerView(p: {
  id: string;
  name: string;
  description: string | null;
  bio: string | null;
  keywords: string[];
  portfolio: unknown;
  logoUrl: string | null;
  websiteUrl: string | null;
  contactName: string | null;
  contactEmail: string | null;
  contactMethods: unknown;
  apiEndpointUrl: string | null;
  apiSharedSecret: string | null;
  categoriesServed: string[];
  slaText: string | null;
  averageTurnaroundDays: number | null;
  integrationMode: PartnerIntegrationMode;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  offers: {
    id: string;
    cost: unknown;
    description: string | null;
    deliveryNote: string | null;
    isActive: boolean;
    sortOrder: number;
    serviceType: { id: string; name: string };
  }[];
  _count: { serviceRequests: number };
  ratings: { rating: number }[];
  offerUsage: Record<string, number>;
}): AdminPartnerView {
  const ratingCount = p.ratings.length;
  const ratingAvg = ratingCount
    ? p.ratings.reduce((s, r) => s + r.rating, 0) / ratingCount
    : null;
  return {
    id: p.id,
    name: p.name,
    description: p.description,
    bio: p.bio,
    keywords: p.keywords,
    portfolio: Array.isArray(p.portfolio)
      ? (p.portfolio as Array<{ title: string; url?: string; description?: string }>)
      : null,
    logoUrl: p.logoUrl,
    websiteUrl: p.websiteUrl,
    contactName: p.contactName,
    contactEmail: p.contactEmail,
    contactMethods: Array.isArray(p.contactMethods) ? (p.contactMethods as Array<{ type: string; value: string }>) : null,
    apiEndpointUrl: p.apiEndpointUrl,
    hasApiSecret: Boolean(p.apiSharedSecret),
    categoriesServed: p.categoriesServed,
    slaText: p.slaText,
    averageTurnaroundDays: p.averageTurnaroundDays,
    integrationMode: p.integrationMode,
    isActive: p.isActive,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    offers: p.offers.map((o) => ({
      id: o.id,
      serviceTypeId: o.serviceType.id,
      name: o.serviceType.name,
      cost: o.cost != null ? Number(o.cost) : null,
      description: o.description,
      deliveryNote: o.deliveryNote,
      isActive: o.isActive,
      sortOrder: o.sortOrder,
      requestCount: p.offerUsage[o.serviceType.id] ?? 0,
      rating: { average: null, count: 0 },
    })),
    requestCount: p._count.serviceRequests,
    rating: { average: ratingAvg ? Number(ratingAvg.toFixed(2)) : null, count: ratingCount },
  };
}

export async function listPartners(): Promise<AdminPartnerView[]> {
  const { userId } = await requireAdminHubSession();
  await checkRateLimit(`hubAdmin:${userId}`, RATE_LIMITS.ADMIN_ACTION);
  const partners = await db.partnerProfile.findMany({
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      name: true,
      description: true,
      bio: true,
      keywords: true,
      portfolio: true,
      logoUrl: true,
      websiteUrl: true,
      contactName: true,
      contactEmail: true,
      contactMethods: true,
      apiEndpointUrl: true,
      apiSharedSecret: true,
      categoriesServed: true,
      slaText: true,
      averageTurnaroundDays: true,
      integrationMode: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
      offers: {
        orderBy: { sortOrder: "asc" },
        select: {
          id: true,
          cost: true,
          description: true,
          deliveryNote: true,
          isActive: true,
          sortOrder: true,
          serviceType: { select: { id: true, name: true, isActive: true } },
        },
      },
      ratings: { select: { rating: true } },
      _count: { select: { serviceRequests: true } },
    },
  });

  const serviceRequestAggs = await db.serviceRequest.groupBy({
    by: ["partnerId", "serviceTypeId"],
    _count: { _all: true },
  });
  const offerUsage = new Map<string, number>();
  for (const r of serviceRequestAggs) {
    offerUsage.set(`${r.partnerId}:${r.serviceTypeId}`, r._count._all);
  }
  const perPartnerUsage = new Map<string, Record<string, number>>();
  for (const agg of serviceRequestAggs) {
    const map = perPartnerUsage.get(agg.partnerId) ?? {};
    map[agg.serviceTypeId] = agg._count._all;
    perPartnerUsage.set(agg.partnerId, map);
  }

  return partners.map((p) => toAdminPartnerView({ ...p, offerUsage: perPartnerUsage.get(p.id) ?? {} }));
}

function normalizePartnerInput(input: unknown) {
  const parsed = partnerProfileSchema.parse(input);
  const emptyToNull = (v: string | undefined | null) => (v == null || v.trim() === "" ? null : v.trim());
  return {
    ...parsed,
    websiteUrl: emptyToNull(parsed.websiteUrl) ?? undefined,
    contactEmail: emptyToNull(parsed.contactEmail) ?? undefined,
    apiEndpointUrl: emptyToNull(parsed.apiEndpointUrl) ?? undefined,
    // "" clears the stored secret; undefined keeps it unchanged on update.
    apiSharedSecret:
      parsed.apiSharedSecret === undefined
        ? undefined
        : parsed.apiSharedSecret.trim() === ""
          ? null
          : parsed.apiSharedSecret.trim(),
  };
}

export async function createPartner(input: unknown): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  try {
    const { userId } = await requireAdminHubSession();
    await checkRateLimit(`hubAdmin:${userId}`, RATE_LIMITS.ADMIN_ACTION);
    const data = normalizePartnerInput(input);
    const { apiSharedSecret: _secret, ...rest } = data;
    const partner = await db.partnerProfile.create({
      data: { ...rest, name: data.name },
    });
    await createAuditLog({
      actorUserId: userId,
      action: "hub.partner.create",
      targetType: "PartnerProfile",
      targetId: partner.id,
      details: { name: partner.name, integrationMode: partner.integrationMode },
    });
    return { ok: true, id: partner.id };
  } catch (error) {
    console.error("[partner-services] create partner failed:", error);
    return { ok: false, error: error instanceof Error ? error.message : "INTERNAL_ERROR" };
  }
}

export async function updatePartner(id: string, input: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { userId } = await requireAdminHubSession();
    await checkRateLimit(`hubAdmin:${userId}`, RATE_LIMITS.ADMIN_ACTION);
    const data = normalizePartnerInput(input);
    const existing = await db.partnerProfile.findUnique({ where: { id } });
    if (!existing) return { ok: false, error: "NOT_FOUND" };

    const { apiSharedSecret, ...rest } = data;
    const secret = apiSharedSecret === undefined ? existing.apiSharedSecret : apiSharedSecret;

    const updated = await db.partnerProfile.update({
      where: { id },
      data: { ...rest, apiSharedSecret: secret },
    });
    await createAuditLog({
      actorUserId: userId,
      action: "hub.partner.update",
      targetType: "PartnerProfile",
      targetId: id,
      details: { name: updated.name, integrationMode: updated.integrationMode, hasApiSecret: Boolean(secret) },
    });
    return { ok: true };
  } catch (error) {
    console.error("[partner-services] update partner failed:", error);
    return { ok: false, error: error instanceof Error ? error.message : "INTERNAL_ERROR" };
  }
}

export async function setPartnerActive(id: string, isActive: boolean): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { userId } = await requireAdminHubSession();
    await checkRateLimit(`hubAdmin:${userId}`, RATE_LIMITS.ADMIN_ACTION);
    const partner = await db.partnerProfile.update({
      where: { id },
      data: { isActive },
      select: { name: true },
    });
    await createAuditLog({
      actorUserId: userId,
      action: "hub.partner.active",
      targetType: "PartnerProfile",
      targetId: id,
      details: { name: partner.name, isActive },
    });
    return { ok: true };
  } catch (error) {
    console.error("[partner-services] partner active toggle failed:", error);
    return { ok: false, error: error instanceof Error ? error.message : "INTERNAL_ERROR" };
  }
}

export async function deletePartner(id: string): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { userId } = await requireAdminHubSession();
    await checkRateLimit(`hubAdmin:${userId}`, RATE_LIMITS.ADMIN_ACTION);
    const existing = await db.partnerProfile.findUnique({
      where: { id },
      select: { name: true, _count: { select: { serviceRequests: true } } },
    });
    if (!existing) return { ok: false, error: "NOT_FOUND" };
    if (existing._count.serviceRequests > 0) {
      return { ok: false, error: "PARTNER_HAS_REQUESTS" };
    }
    await db.partnerProfile.delete({ where: { id } });
    await createAuditLog({
      actorUserId: userId,
      action: "hub.partner.delete",
      targetType: "PartnerProfile",
      targetId: id,
      details: { name: existing.name },
    });
    return { ok: true };
  } catch (error) {
    console.error("[partner-services] delete partner failed:", error);
    return { ok: false, error: error instanceof Error ? error.message : "INTERNAL_ERROR" };
  }
}

// ─── Partner Logo Upload (existing storage abstraction) ─

export async function uploadPartnerLogo(
  id: string,
  input: { data: string; contentType: string },
): Promise<{ ok: true; logoUrl: string } | { ok: false; error: string }> {
  try {
    const { userId } = await requireAdminHubSession();
    await checkRateLimit(`hubAdmin:${userId}`, RATE_LIMITS.ADMIN_ACTION);
    const parsed = partnerLogoUploadSchema.parse(input);
    const rawBytes = Buffer.from(parsed.data, "base64").length;
    if (rawBytes > 5 * 1024 * 1024) {
      return { ok: false, error: "LOGO_TOO_LARGE" };
    }
    const ext = parsed.contentType.split("/")[1] ?? "png";
    const key = `partners/${id}-${Date.now()}.${ext}`;
    const { storage } = await import("@/lib/storage");
    await storage.upload(key, Buffer.from(parsed.data, "base64"), parsed.contentType);
    const logoUrl = `/api/storage/signed?key=${encodeURIComponent(key)}`;

    await db.partnerProfile.update({ where: { id }, data: { logoKey: key, logoUrl } });

    await createAuditLog({
      actorUserId: userId,
      action: "hub.partner.logo.upload",
      targetType: "PartnerProfile",
      targetId: id,
      details: { key },
    });
    return { ok: true, logoUrl };
  } catch (error) {
    console.error("[partner-services] logo upload failed:", error);
    return { ok: false, error: error instanceof Error ? error.message : "INTERNAL_ERROR" };
  }
}

// ─── ServiceType Catalog + Partner mapping ──────────────

export interface AdminServiceTypeView {
  id: string;
  name: string;
  description: string | null;
  pricingInfo: string | null;
  deliveryNote: string | null;
  isActive: boolean;
  partners: { id: string; name: string; isActive: boolean }[];
  requestCount: number;
}

export async function listServiceTypes(): Promise<AdminServiceTypeView[]> {
  const { userId } = await requireAdminHubSession();
  await checkRateLimit(`hubAdmin:${userId}`, RATE_LIMITS.ADMIN_ACTION);
  const services = await db.serviceType.findMany({
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      name: true,
      description: true,
      pricingInfo: true,
      deliveryNote: true,
      isActive: true,
      offers: { select: { isActive: true, partner: { select: { id: true, name: true } } } },
      _count: { select: { serviceRequests: true } },
    },
  });
  return services.map((s) => ({
    id: s.id,
    name: s.name,
    description: s.description,
    pricingInfo: s.pricingInfo,
    deliveryNote: s.deliveryNote,
    isActive: s.isActive,
    partners: s.offers.map((o) => ({ id: o.partner.id, name: o.partner.name, isActive: o.isActive })),
    requestCount: s._count.serviceRequests,
  }));
}

async function syncOffers(serviceTypeId: string, partnerIds: string[]) {
  const existing = await db.partnerServiceOffer.findMany({ where: { serviceTypeId } });
  const keep = new Set(partnerIds);
  for (const offer of existing) {
    if (!keep.has(offer.partnerId)) {
      await db.partnerServiceOffer.delete({ where: { id: offer.id } });
    }
  }
  for (const pid of partnerIds) {
    await db.partnerServiceOffer.upsert({
      where: { partnerId_serviceTypeId: { partnerId: pid, serviceTypeId } },
      update: { isActive: true },
      create: { partnerId: pid, serviceTypeId, isActive: true },
    });
  }
}

export async function createServiceType(input: unknown): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  try {
    const { userId } = await requireAdminHubSession();
    await checkRateLimit(`hubAdmin:${userId}`, RATE_LIMITS.ADMIN_ACTION);
    const data = serviceTypeSchema.parse(input);
    const { partnerIds, ...rest } = data;
    const service = await db.serviceType.create({ data: { ...rest } });
    await syncOffers(service.id, partnerIds);
    await createAuditLog({
      actorUserId: userId,
      action: "hub.serviceType.create",
      targetType: "ServiceType",
      targetId: service.id,
      details: { name: service.name, partnerIds },
    });
    return { ok: true, id: service.id };
  } catch (error) {
    console.error("[partner-services] create service type failed:", error);
    return { ok: false, error: error instanceof Error ? error.message : "INTERNAL_ERROR" };
  }
}

export async function updateServiceType(id: string, input: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { userId } = await requireAdminHubSession();
    await checkRateLimit(`hubAdmin:${userId}`, RATE_LIMITS.ADMIN_ACTION);
    const data = serviceTypeSchema.parse(input);
    const { partnerIds, ...rest } = data;
    const existing = await db.serviceType.findUnique({ where: { id } });
    if (!existing) return { ok: false, error: "NOT_FOUND" };
    await db.serviceType.update({ where: { id }, data: rest });
    await syncOffers(id, partnerIds);
    await createAuditLog({
      actorUserId: userId,
      action: "hub.serviceType.update",
      targetType: "ServiceType",
      targetId: id,
      details: { name: data.name, partnerIds },
    });
    return { ok: true };
  } catch (error) {
    console.error("[partner-services] update service type failed:", error);
    return { ok: false, error: error instanceof Error ? error.message : "INTERNAL_ERROR" };
  }
}

export async function setServiceTypeActive(id: string, isActive: boolean): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { userId } = await requireAdminHubSession();
    await checkRateLimit(`hubAdmin:${userId}`, RATE_LIMITS.ADMIN_ACTION);
    const service = await db.serviceType.update({
      where: { id },
      data: { isActive },
      select: { name: true },
    });
    await createAuditLog({
      actorUserId: userId,
      action: "hub.serviceType.active",
      targetType: "ServiceType",
      targetId: id,
      details: { name: service.name, isActive },
    });
    return { ok: true };
  } catch (error) {
    console.error("[partner-services] service type toggle failed:", error);
    return { ok: false, error: error instanceof Error ? error.message : "INTERNAL_ERROR" };
  }
}

export async function deleteServiceType(id: string): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { userId } = await requireAdminHubSession();
    await checkRateLimit(`hubAdmin:${userId}`, RATE_LIMITS.ADMIN_ACTION);
    const existing = await db.serviceType.findUnique({
      where: { id },
      select: { name: true, _count: { select: { serviceRequests: true } } },
    });
    if (!existing) return { ok: false, error: "NOT_FOUND" };
    if (existing._count.serviceRequests > 0) {
      return { ok: false, error: "SERVICE_HAS_REQUESTS" };
    }
    await db.serviceType.delete({ where: { id } });
    await createAuditLog({
      actorUserId: userId,
      action: "hub.serviceType.delete",
      targetType: "ServiceType",
      targetId: id,
      details: { name: existing.name },
    });
    return { ok: true };
  } catch (error) {
    console.error("[partner-services] delete service type failed:", error);
    return { ok: false, error: error instanceof Error ? error.message : "INTERNAL_ERROR" };
  }
}

// ─── Per-Partner Offers (MANUAL management of live services) ──

export interface PartnerOfferEditRow {
  serviceTypeId: string;
  serviceTypeName: string;
  serviceTypeActive: boolean;
  offerId: string | null;
  isActive: boolean;
  sortOrder: number;
  cost: number | null;
  description: string | null;
  deliveryNote: string | null;
  requestCount: number;
}

export interface PartnerOfferEditResponse {
  partner: { id: string; name: string };
  offers: PartnerOfferEditRow[];
}

export async function getPartnerOffersForEdit(
  partnerId: string,
): Promise<PartnerOfferEditResponse> {
  const { userId } = await requireAdminHubSession();
  await checkRateLimit(`hubAdmin:${userId}`, RATE_LIMITS.ADMIN_ACTION);

  const partner = await db.partnerProfile.findUnique({
    where: { id: partnerId },
    select: { id: true, name: true },
  });
  if (!partner) throw new Error("NOT_FOUND: Partner not found");

  const [serviceTypes, offers, usage] = await Promise.all([
    db.serviceType.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, isActive: true } }),
    db.partnerServiceOffer.findMany({
      where: { partnerId },
      select: { id: true, serviceTypeId: true, isActive: true, sortOrder: true, cost: true, description: true, deliveryNote: true },
    }),
    db.serviceRequest.groupBy({
      by: ["serviceTypeId"],
      where: { partnerId },
      _count: { _all: true },
    }),
  ]);

  const offerMap = new Map(offers.map((o) => [o.serviceTypeId, o]));
  const usageMap = new Map(usage.map((u) => [u.serviceTypeId, u._count._all]));

  return {
    partner,
    offers: serviceTypes.map((st) => {
      const o = offerMap.get(st.id);
      return {
        serviceTypeId: st.id,
        serviceTypeName: st.name,
        serviceTypeActive: st.isActive,
        offerId: o?.id ?? null,
        isActive: o?.isActive ?? false,
        sortOrder: o?.sortOrder ?? 0,
        cost: o?.cost != null ? Number(o.cost) : null,
        description: o?.description ?? null,
        deliveryNote: o?.deliveryNote ?? null,
        requestCount: usageMap.get(st.id) ?? 0,
      };
    }),
  };
}

export async function savePartnerOffers(
  partnerId: string,
  input: unknown,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { userId } = await requireAdminHubSession();
    await checkRateLimit(`hubAdmin:${userId}`, RATE_LIMITS.ADMIN_ACTION);

    const parsed = partnerOfferSchema.parse({ partnerId, offers: input });
    const partner = await db.partnerProfile.findUnique({
      where: { id: partnerId },
      select: { id: true },
    });
    if (!partner) return { ok: false, error: "NOT_FOUND" };

    const existing = await db.partnerServiceOffer.findMany({
      where: { partnerId },
      select: { id: true, serviceTypeId: true },
    });
    const existingMap = new Map(existing.map((o) => [o.serviceTypeId, o]));

    for (const off of parsed.offers) {
      const prev = existingMap.get(off.serviceTypeId);
      const data = {
        isActive: off.isActive,
        sortOrder: off.sortOrder,
        cost: off.cost ?? null,
        description: off.description || null,
        deliveryNote: off.deliveryNote || null,
      };
      if (prev) {
        await db.partnerServiceOffer.update({ where: { id: prev.id }, data });
      } else if (off.isActive) {
        await db.partnerServiceOffer.create({
          data: { partnerId, serviceTypeId: off.serviceTypeId, ...data },
        });
      }
    }

    await createAuditLog({
      actorUserId: userId,
      action: "hub.partner.offers.update",
      targetType: "PartnerProfile",
      targetId: partnerId,
      details: { offerCount: parsed.offers.filter((o) => o.isActive).length },
    });

    return { ok: true };
  } catch (error) {
    console.error("[partner-services] save offers failed:", error);
    return { ok: false, error: error instanceof Error ? error.message : "INTERNAL_ERROR" };
  }
}

// ─── Request Queue (incl. manual-handling-needed) ───────

export interface ServiceRequestAdminView {
  id: string;
  requestNumber: string;
  status: ServiceRequestStatus;
  integrationMode: PartnerIntegrationMode;
  handoffStatus: PartnerHandoffStatus;
  externalReferenceId: string | null;
  externalStatus: string | null;
  message: string | null;
  deepLink: string | null;
  createdAt: Date;
  updatedAt: Date;
  handledAt: Date | null;
  expectedDeliveryAt: Date | null;
  instructor: { id: string; name: string; email: string } | null;
  partner: { id: string; name: string } | null;
  serviceType: { id: string; name: string } | null;
  changeLog: { id: string; statusFrom: ServiceRequestStatus | null; statusTo: ServiceRequestStatus; note: string | null; createdAt: Date; changedByName: string | null }[];
}

export interface ServiceRequestQueueFilters {
  status?: ServiceRequestStatus | "ALL";
  partnerId?: string | "ALL";
  serviceTypeId?: string | "ALL";
}

export async function getServiceRequestQueue(
  filters: ServiceRequestQueueFilters = {},
): Promise<ServiceRequestAdminView[]> {
  const { userId } = await requireAdminHubSession();
  await checkRateLimit(`hubAdmin:${userId}`, RATE_LIMITS.ADMIN_ACTION);
  const where: Record<string, unknown> = {};
  if (filters.status && filters.status !== "ALL") where.status = filters.status;
  if (filters.partnerId && filters.partnerId !== "ALL") where.partnerId = filters.partnerId;
  if (filters.serviceTypeId && filters.serviceTypeId !== "ALL") {
    where.serviceTypeId = filters.serviceTypeId;
  }
  const rows = await db.serviceRequest.findMany({
    where,
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      status: true,
      integrationMode: true,
      handoffStatus: true,
      externalReferenceId: true,
      externalStatus: true,
      deepLinkTokenHash: true,
      deepLinkUrl: true,
      deepLinkExpiresAt: true,
      message: true,
      createdAt: true,
      updatedAt: true,
      handledAt: true,
      user: { select: { id: true, name: true, email: true } },
      partner: { select: { id: true, name: true, averageTurnaroundDays: true } },
      serviceType: { select: { id: true, name: true } },
      changeLog: {
        orderBy: { createdAt: "desc" },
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
    externalStatus: r.externalStatus,
    message: r.message,
    deepLink: r.deepLinkUrl ?? null,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
    handledAt: r.handledAt,
    expectedDeliveryAt: r.partner.averageTurnaroundDays
      ? new Date(r.createdAt.getTime() + r.partner.averageTurnaroundDays * 86_400_000)
      : null,
    instructor: r.user ? { id: r.user.id, name: r.user.name, email: r.user.email } : null,
    partner: r.partner ? { id: r.partner.id, name: r.partner.name } : null,
    serviceType: r.serviceType ? { id: r.serviceType.id, name: r.serviceType.name } : null,
    changeLog: r.changeLog.map((c) => ({
      id: c.id,
      statusFrom: c.statusFrom,
      statusTo: c.statusTo,
      note: c.note,
      createdAt: c.createdAt,
      changedByName: c.changedBy?.name ?? null,
    })),
  }));
}

async function buildIntegrationContext(partner: {
  name: string;
  websiteUrl: string | null;
  apiEndpointUrl: string | null;
  apiSharedSecret: string | null;
}, request: { id: string; createdAt: Date }): Promise<IntegrationContext> {
  return {
    partner: {
      name: partner.name,
      websiteUrl: partner.websiteUrl,
      apiEndpointUrl: partner.apiEndpointUrl,
      apiSharedSecret: partner.apiSharedSecret,
    },
    request,
  };
}

export async function markServiceRequestHandled(requestId: string, input: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { userId } = await requireAdminHubSession();
    await checkRateLimit(`hubAdmin:${userId}`, RATE_LIMITS.ADMIN_ACTION);
    const { note } = markHandledSchema.parse(input ?? {});
    const request = await db.serviceRequest.findUnique({ where: { id: requestId } });
    if (!request) return { ok: false, error: "NOT_FOUND" };
    if (request.integrationMode !== "MANUAL") return { ok: false, error: "NOT_MANUAL" };
    if (request.handoffStatus !== "PENDING") return { ok: false, error: "ALREADY_HANDLED" };
    // Manual hand-off only makes sense after the request has been routed to the partner.
    if (request.status !== "SENT_TO_PARTNER") return { ok: false, error: "NOT_ROUTED" };

    const integrationDetail = {
      ...((request.integrationDetail as Record<string, unknown>) ?? {}),
      handledNote: note ?? null,
      handledBy: userId,
      handledAt: new Date().toISOString(),
    };

    await db.serviceRequest.update({
      where: { id: requestId },
      data: {
        handoffStatus: "HANDED_OFF",
        handledById: userId,
        handledAt: new Date(),
        integrationDetail,
      },
    });
    await createAuditLog({
      actorUserId: userId,
      action: "hub.service.request.handled",
      targetType: "ServiceRequest",
      targetId: requestId,
      details: { mode: "MANUAL", note: note ?? null },
    });
    return { ok: true };
  } catch (error) {
    console.error("[partner-services] mark handled failed:", error);
    return { ok: false, error: error instanceof Error ? error.message : "INTERNAL_ERROR" };
  }
}

// ─── Lifecycle actions (validated via SERVICE_REQUEST_TRANSITIONS) ──

export async function reviewServiceRequest(requestId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { userId } = await requireAdminHubSession();
    await checkRateLimit(`hubAdmin:${userId}`, RATE_LIMITS.ADMIN_ACTION);
    await transitionServiceRequest({ requestId, to: "UNDER_REVIEW", changedById: userId });
    return { ok: true };
  } catch (error) {
    console.error("[partner-services] review failed:", error);
    return {
      ok: false,
      error: error instanceof ServiceRequestError ? error.message : "INTERNAL_ERROR",
    };
  }
}

export async function advanceServiceRequestStatus(
  requestId: string,
  input: unknown,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { userId } = await requireAdminHubSession();
    await checkRateLimit(`hubAdmin:${userId}`, RATE_LIMITS.ADMIN_ACTION);
    const { status: to, note } = requestStatusTransitionSchema.parse(input);
    if (to === "SENT_TO_PARTNER") return { ok: false, error: "ROUTE_REQUIRED" };
    await transitionServiceRequest({ requestId, to, note, changedById: userId });
    return { ok: true };
  } catch (error) {
    console.error("[partner-services] status transition failed:", error);
    return {
      ok: false,
      error: error instanceof ServiceRequestError ? error.message : "INTERNAL_ERROR",
    };
  }
}

export async function routeServiceRequestToPartnerAction(
  requestId: string,
): Promise<{ ok: true; deepLink: string | null } | { ok: false; error: string }> {
  try {
    const { userId } = await requireAdminHubSession();
    await checkRateLimit(`hubAdmin:${userId}`, RATE_LIMITS.ADMIN_ACTION);
    const result = await routeServiceRequestToPartner({ requestId, changedById: userId });
    if (!result.ok) return { ok: false, error: result.error ?? "HANDOFF_FAILED" };
    return { ok: true, deepLink: result.deepLink ?? null };
  } catch (error) {
    console.error("[partner-services] route failed:", error);
    return {
      ok: false,
      error: error instanceof ServiceRequestError ? error.message : "INTERNAL_ERROR",
    };
  }
}

export async function pollServiceRequestStatus(requestId: string): Promise<{ ok: true; externalStatus: string } | { ok: false; error: string }> {
  try {
    const { userId } = await requireAdminHubSession();
    await checkRateLimit(`hubAdmin:${userId}`, RATE_LIMITS.ADMIN_ACTION);
    const request = await db.serviceRequest.findUnique({
      where: { id: requestId },
      include: { partner: { select: { name: true, websiteUrl: true, apiEndpointUrl: true, apiSharedSecret: true, integrationMode: true } } },
    });
    if (!request) return { ok: false, error: "NOT_FOUND" };
    if (request.integrationMode !== "API" || !request.externalReferenceId) {
      return { ok: false, error: "NOT_POLLABLE" };
    }
    const integration = getPartnerIntegration(request.partner.integrationMode);
    const ctx = await buildIntegrationContext(request.partner, request);
    const update = await integration.poll?.(ctx, request.externalReferenceId);
    if (!update) return { ok: false, error: "POLL_FAILED" };

    await db.serviceRequest.update({ where: { id: requestId }, data: { externalStatus: update.externalStatus } });
    await createAuditLog({
      actorUserId: userId,
      action: "hub.service.request.poll",
      targetType: "ServiceRequest",
      targetId: requestId,
      details: { externalStatus: update.externalStatus },
    });
    return { ok: true, externalStatus: update.externalStatus };
  } catch (error) {
    console.error("[partner-services] poll status failed:", error);
    return { ok: false, error: error instanceof Error ? error.message : "INTERNAL_ERROR" };
  }
}

// ─── Integration test (admin; no request row is created) ─

export interface IntegrationTestResult {
  ok: boolean;
  mode: PartnerIntegrationMode;
  externalReferenceId?: string;
  externalStatus?: string;
  error?: string;
  note: string;
}

export async function testPartnerIntegration(partnerId: string): Promise<IntegrationTestResult> {
  const { userId } = await requireAdminHubSession();
  await checkRateLimit(`hubAdmin:${userId}`, RATE_LIMITS.ADMIN_ACTION);

  const partner = await db.partnerProfile.findUnique({
    where: { id: partnerId },
    select: {
      name: true,
      websiteUrl: true,
      apiEndpointUrl: true,
      apiSharedSecret: true,
      integrationMode: true,
    },
  });
  if (!partner) throw new Error("NOT_FOUND: Partner not found");

  const fakeRequest = { id: `test-${Date.now()}`, createdAt: new Date() };
  const integration = getPartnerIntegration(partner.integrationMode);
  const ctx = await buildIntegrationContext(partner, fakeRequest);
  const result = await integration.send(
    buildServiceRequestPayload({
      requestId: fakeRequest.id,
      instructorName: "Test Instructor",
      instructorEmail: "test@lnkademy.com",
      serviceName: "Test Service",
      partnerName: partner.name,
      message: "Dry-run hand-off produced by the admin integration tester.",
    }),
    ctx,
  );

  await createAuditLog({
    actorUserId: userId,
    action: "hub.partner.integration.test",
    targetType: "PartnerProfile",
    targetId: partnerId,
    details: { mode: partner.integrationMode, ok: result.ok, error: result.error ?? null },
  });

  return {
    ok: result.ok,
    mode: partner.integrationMode,
    externalReferenceId: result.externalReferenceId,
    externalStatus: result.externalStatus,
    error: result.error,
    note:
      partner.integrationMode === "API" && !partner.apiEndpointUrl
        ? "API partner has no endpoint configured — the hand-off will fail until one is added."
        : partner.integrationMode === "MANUAL"
          ? "Manual relay: requests are queued for the ops team; nothing leaves the platform."
          : "Deep link: a signed, short-lived link is minted per request.",
  };
}
