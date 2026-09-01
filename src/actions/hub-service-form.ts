"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { getUserWithRoles, can, hasRole } from "@/lib/authorization";
import { createAuditLog } from "@/lib/services/audit";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { createWalletEntry } from "@/lib/services/wallet";
import {
  createServiceRequest,
  ServiceRequestError,
} from "@/lib/services/service-request-lifecycle";
import { z } from "zod";

// ─── Session ────────────────────────────────────────────

async function requireInstructorSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!hasRole(user, "INSTRUCTOR")) throw new Error("FORBIDDEN: Instructor role required");
  return { userId: session.user.id, user };
}

async function requireAdminSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "instructor.hub.manage")) throw new Error("FORBIDDEN: Admin role required");
  return { userId: session.user.id, user };
}

// ─── Types ──────────────────────────────────────────────

function normalizePortfolio(
  portfolio: unknown,
): Array<{ title: string; url?: string; description?: string }> | null {
  if (!Array.isArray(portfolio)) return null;
  const out: Array<{ title: string; url?: string; description?: string }> = [];
  for (const item of portfolio) {
    if (typeof item !== "object" || item === null) continue;
    const o = item as Record<string, unknown>;
    const title = typeof o.title === "string" ? o.title : "";
    if (!title) continue;
    out.push({
      title,
      url: typeof o.url === "string" ? o.url : undefined,
      description: typeof o.description === "string" ? o.description : undefined,
    });
  }
  return out;
}

export interface FormFieldView {
  id: string;
  label: string;
  fieldKey: string;
  fieldType: string;
  placeholder: string | null;
  options: string[];
  required: boolean;
  sortOrder: number;
}

export interface ServiceWithFormFields {
  id: string;
  name: string;
  description: string | null;
  pricingInfo: string | null;
  cost: number | null;
  deliveryNote: string | null;
  createdAt: Date;
  rating: { average: number | null; count: number };
  partners: {
    id: string;
    name: string;
    description: string | null;
    categories: string[];
    logoUrl: string | null;
    bio: string | null;
    websiteUrl: string | null;
    averageTurnaroundDays: number | null;
    slaText: string | null;
    portfolio: Array<{ title: string; url?: string; description?: string }> | null;
    // Per-partner (offer-level) pricing/delivery customization, overriding the
    // service's global cost when set.
    price: number | null;
    deliveryNote: string | null;
    rating: { average: number | null; count: number };
    offersCount: number;
  }[];
  formFields: FormFieldView[];
}

// ─── Admin: Form Field CRUD ─────────────────────────────

const formFieldSchema = z.object({
  label: z.string().min(1).max(200),
  fieldKey: z.string().min(1).max(100).regex(/^[a-zA-Z0-9_]+$/),
  fieldType: z.enum(["TEXT", "TEXTAREA", "SELECT", "NUMBER", "EMAIL", "PHONE"]),
  placeholder: z.string().max(200).optional().nullable(),
  options: z.array(z.string().max(100)).max(20),
  required: z.boolean(),
  sortOrder: z.number().int().min(0),
});

export async function getServiceTypeFormFields(
  serviceTypeId: string,
): Promise<FormFieldView[]> {
  await requireAdminSession();
  const fields = await db.serviceTypeFormField.findMany({
    where: { serviceTypeId, isActive: true },
    orderBy: { sortOrder: "asc" },
  });
  return fields.map((f) => ({
    id: f.id,
    label: f.label,
    fieldKey: f.fieldKey,
    fieldType: f.fieldType,
    placeholder: f.placeholder,
    options: f.options,
    required: f.required,
    sortOrder: f.sortOrder,
  }));
}

export async function saveServiceTypeFormFields(
  serviceTypeId: string,
  fields: Array<{
    id?: string;
    label: string;
    fieldKey: string;
    fieldType: string;
    placeholder?: string | null;
    options: string[];
    required: boolean;
    sortOrder: number;
  }>,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { userId } = await requireAdminSession();
    await checkRateLimit(`hubAdmin:${userId}`, RATE_LIMITS.ADMIN_ACTION);

    const serviceType = await db.serviceType.findUnique({ where: { id: serviceTypeId } });
    if (!serviceType) return { ok: false, error: "SERVICE_TYPE_NOT_FOUND" };

    // Validate all fields
    for (const f of fields) {
      formFieldSchema.parse(f);
    }

    // Get existing fields
    const existing = await db.serviceTypeFormField.findMany({
      where: { serviceTypeId },
      select: { id: true },
    });
    const existingIds = new Set(existing.map((f) => f.id));
    const incomingIds = new Set(fields.filter((f) => f.id).map((f) => f.id!));

    // Delete removed fields
    for (const id of existingIds) {
      if (!incomingIds.has(id)) {
        await db.serviceTypeFormField.delete({ where: { id } });
      }
    }

    // Upsert incoming fields
    for (const f of fields) {
      if (f.id) {
        await db.serviceTypeFormField.update({
          where: { id: f.id },
          data: {
            label: f.label,
            fieldKey: f.fieldKey,
            fieldType: f.fieldType as any,
            placeholder: f.placeholder ?? null,
            options: f.options,
            required: f.required,
            sortOrder: f.sortOrder,
          },
        });
      } else {
        await db.serviceTypeFormField.create({
          data: {
            serviceTypeId,
            label: f.label,
            fieldKey: f.fieldKey,
            fieldType: f.fieldType as any,
            placeholder: f.placeholder ?? null,
            options: f.options,
            required: f.required,
            sortOrder: f.sortOrder,
          },
        });
      }
    }

    await createAuditLog({
      actorUserId: userId,
      action: "hub.serviceType.formFields.update",
      targetType: "ServiceType",
      targetId: serviceTypeId,
      details: { fieldCount: fields.length },
    });

    return { ok: true };
  } catch (error) {
    console.error("[hub-service-form] save form fields failed:", error);
    return { ok: false, error: error instanceof Error ? error.message : "INTERNAL_ERROR" };
  }
}

export async function updateServiceTypeCost(
  serviceTypeId: string,
  cost: number | null,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { userId } = await requireAdminSession();
    await checkRateLimit(`hubAdmin:${userId}`, RATE_LIMITS.ADMIN_ACTION);
    await db.serviceType.update({
      where: { id: serviceTypeId },
      data: { cost: cost ?? null },
    });
    await createAuditLog({
      actorUserId: userId,
      action: "hub.serviceType.cost.update",
      targetType: "ServiceType",
      targetId: serviceTypeId,
      details: { cost },
    });
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "INTERNAL_ERROR" };
  }
}

// ─── Admin: Notes on Requests ───────────────────────────

export async function addServiceRequestNote(
  serviceRequestId: string,
  note: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { userId } = await requireAdminSession();
    await checkRateLimit(`hubAdmin:${userId}`, RATE_LIMITS.ADMIN_ACTION);
    if (!note.trim()) return { ok: false, error: "NOTE_REQUIRED" };

    const request = await db.serviceRequest.findUnique({ where: { id: serviceRequestId } });
    if (!request) return { ok: false, error: "NOT_FOUND" };

    await db.serviceRequestAdminNote.create({
      data: {
        serviceRequestId,
        note: note.trim(),
        authorId: userId,
      },
    });

    await createAuditLog({
      actorUserId: userId,
      action: "hub.service.request.note.add",
      targetType: "ServiceRequest",
      targetId: serviceRequestId,
      details: { notePreview: note.trim().slice(0, 100) },
    });

    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "INTERNAL_ERROR" };
  }
}

export async function getServiceRequestNotes(
  serviceRequestId: string,
): Promise<Array<{ id: string; note: string; authorName: string | null; createdAt: Date }>> {
  await requireAdminSession();
  const notes = await db.serviceRequestAdminNote.findMany({
    where: { serviceRequestId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      note: true,
      author: { select: { name: true } },
      createdAt: true,
    },
  });
  return notes.map((n) => ({
    id: n.id,
    note: n.note,
    authorName: n.author?.name ?? null,
    createdAt: n.createdAt,
  }));
}

// ─── Admin ↔ Instructor: request message thread ─────────

export interface ServiceRequestMessageView {
  id: string;
  senderRole: "INSTRUCTOR" | "ADMIN";
  body: string;
  authorName: string | null;
  createdAt: Date;
}

// Grants thread access to an admin OR the owning instructor.
async function requireRequestThreadAccess(serviceRequestId: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");

  const request = await db.serviceRequest.findUnique({
    where: { id: serviceRequestId },
    select: { userId: true },
  });
  if (!request) throw new Error("NOT_FOUND");

  const isAdmin = Boolean(can(user, "instructor.hub.manage"));
  const isOwner = request.userId === session.user.id;
  if (!isAdmin && !isOwner) throw new Error("FORBIDDEN: No access to this request");

  const senderRole = isAdmin ? "ADMIN" : "INSTRUCTOR";
  return { userId: session.user.id, user, senderRole } as {
    userId: string;
    user: typeof user;
    senderRole: "ADMIN" | "INSTRUCTOR";
  };
}

export async function listServiceRequestMessages(
  serviceRequestId: string,
): Promise<ServiceRequestMessageView[]> {
  const { userId } = await requireRequestThreadAccess(serviceRequestId);
  await checkRateLimit(`hubMessages:${userId}`, RATE_LIMITS.HUB_ASSISTANT);
  const messages = await db.serviceRequestMessage.findMany({
    where: { serviceRequestId },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      senderRole: true,
      body: true,
      author: { select: { name: true } },
      createdAt: true,
    },
  });
  return messages.map((m) => ({
    id: m.id,
    senderRole: m.senderRole as "INSTRUCTOR" | "ADMIN",
    body: m.body,
    authorName: m.author?.name ?? null,
    createdAt: m.createdAt,
  }));
}

export async function sendServiceRequestMessage(
  serviceRequestId: string,
  body: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { userId, senderRole } = await requireRequestThreadAccess(serviceRequestId);
    await checkRateLimit(`hubMessages:${userId}`, RATE_LIMITS.HUB_ASSISTANT);
    if (!body.trim()) return { ok: false, error: "NOTE_REQUIRED" };

    await db.serviceRequestMessage.create({
      data: {
        serviceRequestId,
        senderRole,
        body: body.trim(),
        authorId: userId,
      },
    });

    await createAuditLog({
      actorUserId: userId,
      action: "hub.service.request.message.send",
      targetType: "ServiceRequest",
      targetId: serviceRequestId,
      details: { senderRole, preview: body.trim().slice(0, 100) },
    });

    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "INTERNAL_ERROR" };
  }
}

// ─── Instructor: Services with form fields + cost ───────

export async function getHubServicesWithFormFields(
  search?: string,
): Promise<ServiceWithFormFields[]> {
  const { userId } = await requireInstructorSession();
  await checkRateLimit(`hubServices:${userId}`, RATE_LIMITS.HUB_ASSISTANT);

  const searchTerm = search?.trim() ?? "";
  const [services, partnerRatings, serviceRatings, serviceRequests] = await Promise.all([
    db.serviceType.findMany({
      where: {
        isActive: true,
        offers: { some: { isActive: true, partner: { isActive: true } } },
        ...(searchTerm
          ? {
              OR: [
                { name: { contains: searchTerm, mode: "insensitive" } },
                { description: { contains: searchTerm, mode: "insensitive" } },
                { pricingInfo: { contains: searchTerm, mode: "insensitive" } },
                {
                  offers: {
                    some: {
                      partner: {
                        name: { contains: searchTerm, mode: "insensitive" },
                      },
                    },
                  },
                },
              ],
            }
          : {}),
      },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        description: true,
        pricingInfo: true,
        cost: true,
        deliveryNote: true,
        createdAt: true,
        offers: {
          where: { isActive: true, partner: { isActive: true } },
          orderBy: { sortOrder: "asc" },
          select: {
            cost: true,
            deliveryNote: true,
            description: true,
            partner: {
              select: {
                id: true,
                name: true,
                description: true,
                categoriesServed: true,
                logoUrl: true,
                bio: true,
                portfolio: true,
                websiteUrl: true,
                averageTurnaroundDays: true,
                slaText: true,
              },
            },
          },
        },
        formFields: {
          where: { isActive: true },
          orderBy: { sortOrder: "asc" },
          select: {
            id: true,
            label: true,
            fieldKey: true,
            fieldType: true,
            placeholder: true,
            options: true,
            required: true,
            sortOrder: true,
          },
        },
      },
    }),
    db.serviceRating.groupBy({
      by: ["partnerId"],
      _avg: { rating: true },
      _count: { rating: true },
    }),
    db.serviceRating.groupBy({
      by: ["serviceTypeId"],
      _avg: { rating: true },
      _count: { rating: true },
    }),
    db.serviceRequest.groupBy({
      by: ["partnerId", "serviceTypeId"],
      _count: { _all: true },
    }),
  ]);

  const partnerAvg = new Map(partnerRatings.map((r) => [r.partnerId, r]));
  const serviceAvg = new Map(serviceRatings.map((r) => [r.serviceTypeId, r]));
  const offerUsage = new Map<string, number>();
  for (const r of serviceRequests) {
    offerUsage.set(`${r.partnerId}:${r.serviceTypeId}`, r._count._all);
  }

  return services.map((s) => {
    const serviceAgg = serviceAvg.get(s.id);
    const partners = s.offers.map((o) => {
      const p = o.partner;
      const agg = partnerAvg.get(p.id);
      return {
        id: p.id,
        name: p.name,
        description: p.description,
        categories: p.categoriesServed,
        logoUrl: p.logoUrl ?? null,
        bio: p.bio ?? null,
        websiteUrl: p.websiteUrl ?? null,
        averageTurnaroundDays: p.averageTurnaroundDays,
        slaText: p.slaText ?? null,
        portfolio: normalizePortfolio(p.portfolio),
        price: o.cost != null ? Number(o.cost) : s.cost != null ? Number(s.cost) : null,
        deliveryNote: o.deliveryNote ?? null,
        rating: {
          average: agg ? Number(agg._avg.rating?.toFixed(2)) : null,
          count: agg ? agg._count.rating : 0,
        },
        offersCount: offerUsage.get(`${p.id}:${s.id}`) ?? 0,
      };
    });
    // Rank partners for this service: real rating desc, then request history, then name.
    partners.sort(
      (a, b) =>
        (b.rating.count > 0 ? 1 : 0) - (a.rating.count > 0 ? 1 : 0) ||
        (b.rating.average ?? 0) - (a.rating.average ?? 0) ||
        b.offersCount - a.offersCount ||
        a.name.localeCompare(b.name),
    );

    return {
      id: s.id,
      name: s.name,
      description: s.description,
      pricingInfo: s.pricingInfo,
      cost: s.cost ? Number(s.cost) : null,
      deliveryNote: s.deliveryNote,
      createdAt: s.createdAt,
      rating: {
        average: serviceAgg ? Number(serviceAvg.get(s.id)!._avg.rating?.toFixed(2)) : null,
        count: serviceAgg ? serviceAvg.get(s.id)!._count.rating : 0,
      },
      partners,
      formFields: s.formFields.map((f) => ({
        id: f.id,
        label: f.label,
        fieldKey: f.fieldKey,
        fieldType: f.fieldType,
        placeholder: f.placeholder,
        options: f.options,
        required: f.required,
        sortOrder: f.sortOrder,
      })),
    };
  });
}

// ─── Instructor: Request with form fields + wallet charge ─

const requestWithFieldsSchema = z.object({
  serviceTypeId: z.string().min(1),
  partnerId: z.string().min(1),
  message: z.string().trim().max(2000).optional(),
  fieldValues: z.record(z.string(), z.string()).optional(),
});

export type RequestWithFieldsResult =
  | { ok: true; requestId: string; requestNumber: string; costCharged: number | null }
  | { ok: false; error: string };

export async function requestHubServiceWithFields(
  serviceTypeId: string,
  partnerId: string,
  message?: string,
  fieldValues?: Record<string, string>,
): Promise<RequestWithFieldsResult> {
  try {
    const { userId } = await requireInstructorSession();
    await checkRateLimit(`hubServiceRequest:${userId}`, RATE_LIMITS.HUB_ASSISTANT);

    const parsed = requestWithFieldsSchema.parse({
      serviceTypeId,
      partnerId,
      message,
      fieldValues,
    });

    // Get service type with form fields and cost
    const serviceType = await db.serviceType.findUnique({
      where: { id: parsed.serviceTypeId },
      select: {
        id: true,
        name: true,
        cost: true,
        isActive: true,
        formFields: {
          where: { isActive: true },
          select: { id: true, fieldKey: true, required: true },
        },
      },
    });
    if (!serviceType || !serviceType.isActive) {
      return { ok: false, error: "SERVICE_NOT_FOUND" };
    }

    // Requests can only be placed once the admin has configured at least one form field.
    if (serviceType.formFields.length === 0) {
      return { ok: false, error: "NO_FORM_CONFIGURED" };
    }

    // Resolve the specific partner offer (MANUAL per-partner pricing) and confirm
    // both the partner and the offer are live. Prefer the offer's own cost when set.
    const offer = await db.partnerServiceOffer.findUnique({
      where: {
        partnerId_serviceTypeId: {
          partnerId: parsed.partnerId,
          serviceTypeId: parsed.serviceTypeId,
        },
      },
      select: {
        isActive: true,
        cost: true,
        partner: { select: { isActive: true } },
      },
    });
    if (!offer || !offer.isActive || !offer.partner.isActive) {
      return { ok: false, error: "OFFER_NOT_AVAILABLE" };
    }

    // Override form-field descriptions with effective price for messaging below.
    const cost = offer.cost != null ? Number(offer.cost) : serviceType.cost ? Number(serviceType.cost) : null;

    // Validate required fields
    for (const field of serviceType.formFields) {
      if (field.required) {
        const val = parsed.fieldValues?.[field.fieldKey];
        if (!val || val.trim() === "") {
          return { ok: false, error: `FIELD_REQUIRED: ${field.fieldKey}` };
        }
      }
    }

    // Check wallet balance if cost > 0
    let walletEntryId: string | null = null;
    if (cost && cost > 0) {
      const wallet = await db.wallet.findUnique({
        where: { userId },
        select: { id: true, balance: true },
      });
      if (!wallet) {
        return { ok: false, error: "WALLET_NOT_FOUND" };
      }
      if (Number(wallet.balance) < cost) {
        return {
          ok: false,
          error: `INSUFFICIENT_BALANCE: Your wallet balance is ${Number(wallet.balance)} EGP but this service costs ${cost} EGP.`,
        };
      }

      // Create the service request first to get the ID
      const instructor = await db.user.findUnique({
        where: { id: userId },
        select: { name: true, email: true },
      });

      const request = await createServiceRequest({
        userId,
        partnerId: parsed.partnerId,
        serviceTypeId: parsed.serviceTypeId,
        message: parsed.message ?? null,
        instructorName: instructor?.name,
        instructorEmail: instructor?.email,
      });

      // Charge wallet
      const entry = await createWalletEntry({
        walletId: wallet.id,
        amount: -cost,
        type: "HUB_SERVICE",
        description: `Service request: ${serviceType.name} (${request.requestNumber})`,
        referenceType: "ServiceRequest",
        referenceId: request.id,
        createdByUserId: userId,
        reason: `Charged for service: ${serviceType.name}`,
      });

      // Link ledger entry to request
      await db.serviceRequest.update({
        where: { id: request.id },
        data: {
          costCharged: cost,
          walletLedgerEntryId: entry.id,
        },
      });

      walletEntryId = entry.id;

      // Save field values
      if (parsed.fieldValues && Object.keys(parsed.fieldValues).length > 0) {
        const fieldMap = new Map(serviceType.formFields.map((f) => [f.fieldKey, f.id]));
        const valueData = Object.entries(parsed.fieldValues)
          .filter(([, val]) => val.trim() !== "")
          .map(([key, val]) => ({
            serviceRequestId: request.id,
            formFieldId: fieldMap.get(key)!,
            value: val,
          }))
          .filter((v) => v.formFieldId);

        if (valueData.length > 0) {
          await db.serviceRequestFieldValue.createMany({ data: valueData });
        }
      }

      return { ok: true, requestId: request.id, requestNumber: request.requestNumber, costCharged: cost };
    }

    // No cost — use the original flow (no wallet charge)
    const instructor = await db.user.findUnique({
      where: { id: userId },
      select: { name: true, email: true },
    });

    const request = await createServiceRequest({
      userId,
      partnerId: parsed.partnerId,
      serviceTypeId: parsed.serviceTypeId,
      message: parsed.message ?? null,
      instructorName: instructor?.name,
      instructorEmail: instructor?.email,
    });

    // Save field values
    if (parsed.fieldValues && Object.keys(parsed.fieldValues).length > 0) {
      const fieldMap = new Map(serviceType.formFields.map((f) => [f.fieldKey, f.id]));
      const valueData = Object.entries(parsed.fieldValues)
        .filter(([, val]) => val.trim() !== "")
        .map(([key, val]) => ({
          serviceRequestId: request.id,
          formFieldId: fieldMap.get(key)!,
          value: val,
        }))
        .filter((v) => v.formFieldId);

      if (valueData.length > 0) {
        await db.serviceRequestFieldValue.createMany({ data: valueData });
      }
    }

    return { ok: true, requestId: request.id, requestNumber: request.requestNumber, costCharged: null };
  } catch (error) {
    console.error("[hub-service-form] request with fields failed:", error);
    return {
      ok: false,
      error: error instanceof ServiceRequestError
        ? error.message
        : error instanceof Error
          ? error.message
          : "INTERNAL_ERROR",
    };
  }
}

// ─── Instructor: Get wallet balance ─────────────────────

export async function getInstructorWalletBalance(): Promise<{ balance: number; currency: string }> {
  const { userId } = await requireInstructorSession();
  const wallet = await db.wallet.findUnique({
    where: { userId },
    select: { balance: true, currency: true },
  });
  return {
    balance: wallet ? Number(wallet.balance) : 0,
    currency: wallet?.currency ?? "EGP",
  };
}

// ─── Instructor: Get field values for a request ─────────

export async function getServiceRequestFieldValues(
  serviceRequestId: string,
): Promise<Record<string, string>> {
  const { userId } = await requireInstructorSession();
  const request = await db.serviceRequest.findUnique({
    where: { id: serviceRequestId },
    select: { userId: true },
  });
  if (!request || request.userId !== userId) return {};

  const values = await db.serviceRequestFieldValue.findMany({
    where: { serviceRequestId },
    select: { formField: { select: { fieldKey: true } }, value: true },
  });

  const result: Record<string, string> = {};
  for (const v of values) {
    result[v.formField.fieldKey] = v.value;
  }
  return result;
}

// ─── Instructor: Rate a completed service ───────────────-

const serviceRatingSchema = z.object({
  serviceRequestId: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(1000).optional(),
});

export type ServiceRatingResult =
  | { ok: true; id: string }
  | { ok: false; error: string };

/**
 * Instructor rates the partner+service after a request reaches a terminal
 * "delivered" state (COMPLETED/CLOSED). Server-side authz: the request must
 * belong to the caller and be in a delivered state. The rating always targets
 * the request's own partner + service type (never client-supplied IDs), which
 * also backs real per-provider and per-service average ratings.
 */
export async function submitServiceRating(
  serviceRequestId: string,
  rating: number,
  comment?: string,
): Promise<ServiceRatingResult> {
  try {
    const { userId } = await requireInstructorSession();
    await checkRateLimit(`hubRating:${userId}`, RATE_LIMITS.HUB_ASSISTANT);
    const parsed = serviceRatingSchema.parse({ serviceRequestId, rating, comment });

    const request = await db.serviceRequest.findUnique({
      where: { id: parsed.serviceRequestId },
      select: {
        id: true,
        userId: true,
        partnerId: true,
        serviceTypeId: true,
        status: true,
      },
    });
    if (!request || request.userId !== userId) {
      return { ok: false, error: "NOT_FOUND" };
    }
    if (request.status !== "COMPLETED" && request.status !== "CLOSED") {
      return { ok: false, error: "NOT_DELIVERED" };
    }

    const record = await db.serviceRating.upsert({
      where: {
        partnerId_serviceTypeId_userId: {
          partnerId: request.partnerId,
          serviceTypeId: request.serviceTypeId,
          userId,
        },
      },
      update: { rating: parsed.rating, comment: parsed.comment ?? null },
      create: {
        partnerId: request.partnerId,
        serviceTypeId: request.serviceTypeId,
        userId,
        serviceRequestId: request.id,
        rating: parsed.rating,
        comment: parsed.comment ?? null,
      },
    });

    await createAuditLog({
      actorUserId: userId,
      action: "hub.service.rated",
      targetType: "ServiceRequest",
      targetId: request.id,
      details: { rating: parsed.rating },
    });

    return { ok: true, id: record.id };
  } catch (e) {
    if (e instanceof ServiceRequestError) return { ok: false, error: e.message };
    return { ok: false, error: "ERROR" };
  }
}
