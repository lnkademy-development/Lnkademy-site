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
  partners: { id: string; name: string }[];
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

// ─── Instructor: Services with form fields + cost ───────

export async function getHubServicesWithFormFields(): Promise<ServiceWithFormFields[]> {
  const { userId } = await requireInstructorSession();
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
      cost: true,
      deliveryNote: true,
      offers: {
        where: { isActive: true, partner: { isActive: true } },
        orderBy: { sortOrder: "asc" },
        select: { partner: { select: { id: true, name: true } } },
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
  });

  return services.map((s) => ({
    id: s.id,
    name: s.name,
    description: s.description,
    pricingInfo: s.pricingInfo,
    cost: s.cost ? Number(s.cost) : null,
    deliveryNote: s.deliveryNote,
    partners: s.offers.map((o) => o.partner),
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
  }));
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

    // Validate required fields
    for (const field of serviceType.formFields) {
      if (field.required) {
        const val = parsed.fieldValues?.[field.fieldKey];
        if (!val || val.trim() === "") {
          return { ok: false, error: `FIELD_REQUIRED: ${field.fieldKey}` };
        }
      }
    }

    const cost = serviceType.cost ? Number(serviceType.cost) : null;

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
