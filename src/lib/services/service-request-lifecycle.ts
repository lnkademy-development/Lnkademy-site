import { db } from "@/lib/db";
import type {
  PartnerHandoffStatus,
  Prisma,
  ServiceRequestStatus,
  User,
} from "@prisma/client";
import {
  createNotification,
  getNotificationTransport,
  type NotificationType,
} from "@/lib/services/notification";
import { createAuditLog } from "@/lib/services/audit";
import {
  getPartnerIntegration,
  buildServiceRequestPayload,
  type IntegrationContext,
  type IntegrationHttpClient,
} from "@/lib/services/partner-integrations";
import {
  getRejection,
  SERVICE_REQUEST_TRANSITIONS,
} from "@/lib/services/service-request-state";

// ─── Errors ──────────────────────────────────────────────

export class ServiceRequestError extends Error {}

// ─── Notification helper (row + transport) ───────────────

/**
 * Creates the in-app Notification row AND fires the active NotificationTransport
 * (ConsoleLogTransport for now — the standing "real email provider is a
 * deliberate later step" decision). Transport failures never fail the request
 * lifecycle.
 */
async function notifyUser(input: {
  user: Pick<User, "id" | "email" | "name"> | null;
  type: NotificationType;
  title: string;
  body: string;
  link: string;
}): Promise<void> {
  if (!input.user) return;
  try {
    await createNotification({
      userId: input.user.id,
      type: input.type,
      title: input.title,
      body: input.body,
      link: input.link,
    });
  } catch (e) {
    console.error("[service-request-lifecycle] notification row failed:", e);
  }
  try {
    const transport = getNotificationTransport();
    await transport.send({
      to: input.user.email,
      subject: input.title,
      html: `<p>${input.body}</p><p><a href="${input.link}">View request</a></p>`,
    });
  } catch (e) {
    console.error("[service-request-lifecycle] notification transport failed:", e);
  }
}

function notifyAdmins(input: {
  type: NotificationType;
  title: string;
  body: string;
  link: string;
}): Promise<void> {
  return db.user
    .findMany({
      where: {
        roleAssignments: {
          some: { role: { in: ["ADMIN", "SUPER_ADMIN"] }, revokedAt: null },
        },
      },
      select: { id: true, email: true, name: true },
    })
    .then((admins) =>
      Promise.all(admins.map((admin) => notifyUser({ user: admin, ...input }))),
    )
    .then(() => undefined)
    .catch((e) => {
      console.error("[service-request-lifecycle] admin notify failed:", e);
    });
}

// ─── Creation (instructor submits → REQUESTED) ───────────

export interface CreateServiceRequestInput {
  userId: string;
  partnerId: string;
  serviceTypeId: string;
  message?: string | null;
  instructorName?: string | null;
  instructorEmail?: string | null;
}

export interface CreateServiceRequestResult {
  id: string;
  requestNumber: string;
  status: ServiceRequestStatus;
  integrationMode: string;
}

/**
 * Creates a real ServiceRequest in REQUESTED and (per the H6 lifecycle) does
 * NOT dispatch it yet — an admin must first move it UNDER_REVIEW and then route
 * it through the integration layer. Fires notifications to the instructor and
 * to all hub-capable admins, and writes the initial change-log entry.
 */
export async function createServiceRequest(
  input: CreateServiceRequestInput,
): Promise<CreateServiceRequestResult> {
  const partner = await db.partnerProfile.findUnique({
    where: { id: input.partnerId },
    select: { id: true, integrationMode: true, name: true },
  });
  if (!partner) throw new ServiceRequestError("SERVICE_NOT_OFFERED");
  const offer = await db.partnerServiceOffer.findFirst({
    where: {
      partnerId: input.partnerId,
      serviceTypeId: input.serviceTypeId,
      isActive: true,
      partner: { isActive: true },
      serviceType: { isActive: true },
    },
    select: { serviceType: { select: { name: true } } },
  });
  if (!offer) throw new ServiceRequestError("SERVICE_NOT_OFFERED");

  const instructor = input.instructorEmail
    ? { id: input.userId, email: input.instructorEmail, name: input.instructorName ?? "Instructor" }
    : null;

  const request = await db.serviceRequest.create({
    data: {
      userId: input.userId,
      partnerId: input.partnerId,
      serviceTypeId: input.serviceTypeId,
      message: input.message ?? null,
      status: "REQUESTED",
      integrationMode: partner.integrationMode,
      handoffStatus: "PENDING",
    },
    select: { id: true, createdAt: true },
  });

  await db.serviceRequestChangeLog.create({
    data: {
      serviceRequestId: request.id,
      statusFrom: null,
      statusTo: "REQUESTED",
      note: input.message?.trim() || null,
      changedById: input.userId,
    },
  });

  const requestNumber = request.id.slice(0, 8).toUpperCase();

  await notifyUser({
    user: instructor,
    type: "service_request_submitted",
    title: "Service request submitted",
    body: `Your ${offer.serviceType.name} request (${requestNumber}) has been submitted for review.`,
    link: "/dashboard/instructor/hub/requests",
  });
  await notifyAdmins({
    type: "service_request_submitted",
    title: "New service request",
    body: `${input.instructorName ?? "An instructor"} submitted a ${offer.serviceType.name} request (${requestNumber}) with ${partner.name} — review needed.`,
    link: "/dashboard/admin/service-requests",
  });

  await createAuditLog({
    actorUserId: input.userId,
    action: "hub.service.request.create",
    targetType: "ServiceRequest",
    targetId: request.id,
    details: {
      serviceTypeId: input.serviceTypeId,
      partnerId: input.partnerId,
      mode: partner.integrationMode,
      status: "REQUESTED",
    },
  });

  return {
    id: request.id,
    requestNumber,
    status: "REQUESTED",
    integrationMode: partner.integrationMode,
  };
}

// ─── Transition (validated via the shared table) ─────────

const TRANSITION_NOTIFICATION: Record<ServiceRequestStatus, (ctx: {
  requestNumber: string;
  serviceName: string;
  partnerName: string;
  note?: string | null;
}) => { type: NotificationType; title: string; body: string }> = {
  REQUESTED: ({ requestNumber, serviceName }) => ({
    type: "service_request_submitted",
    title: "Service request submitted",
    body: `Your ${serviceName} request (${requestNumber}) has been submitted for review.`,
  }),
  UNDER_REVIEW: ({ requestNumber, serviceName }) => ({
    type: "service_request_under_review",
    title: "Service request under review",
    body: `Your ${serviceName} request (${requestNumber}) is now under review.`,
  }),
  SENT_TO_PARTNER: ({ requestNumber, serviceName, partnerName }) => ({
    type: "service_request_sent_to_partner",
    title: "Request sent to partner",
    body: `Your ${serviceName} request (${requestNumber}) has been sent to ${partnerName}.`,
  }),
  ACCEPTED: ({ requestNumber, serviceName, partnerName }) => ({
    type: "service_request_accepted",
    title: "Partner accepted your request",
    body: `${partnerName} accepted your ${serviceName} request (${requestNumber}).`,
  }),
  IN_PROGRESS: ({ requestNumber, serviceName, partnerName }) => ({
    type: "service_request_in_progress",
    title: "Work started",
    body: `${partnerName} started working on your ${serviceName} request (${requestNumber}).`,
  }),
  WAITING_FOR_CUSTOMER: ({ requestNumber, serviceName, partnerName, note }) => ({
    type: "service_request_waiting_for_customer",
    title: "Partner needs more info",
    body: `${partnerName} needs more information on your ${serviceName} request (${requestNumber}).${note ? ` ${note}` : ""}`,
  }),
  COMPLETED: ({ requestNumber, serviceName, partnerName }) => ({
    type: "service_request_completed",
    title: "Your request is ready",
    body: `${partnerName} delivered your ${serviceName} request (${requestNumber}).`,
  }),
  CLOSED: ({ requestNumber, serviceName }) => ({
    type: "service_request_closed",
    title: "Request closed",
    body: `Your ${serviceName} request (${requestNumber}) has been closed.`,
  }),
  REJECTED: ({ requestNumber, serviceName, note }) => ({
    type: "service_request_rejected",
    title: "Request rejected",
    body: `Your ${serviceName} request (${requestNumber}) was rejected.${note ? ` ${note}` : ""}`,
  }),
  CANCELLED: ({ requestNumber, serviceName, note }) => ({
    type: "service_request_cancelled",
    title: "Request cancelled",
    body: `Your ${serviceName} request (${requestNumber}) was cancelled.${note ? ` ${note}` : ""}`,
  }),
};

export interface TransitionInput {
  requestId: string;
  to: ServiceRequestStatus;
  note?: string | null;
  changedById: string;
}

export interface TransitionResult {
  requestId: string;
  from: ServiceRequestStatus;
  to: ServiceRequestStatus;
  changeLogId: string;
}

/**
 * Applies a validated state-machine transition inside a transaction, writes the
 * change-log entry (who/what/when), fires the instructor notification, and
 * records the audit trail. Only edges defined in SERVICE_REQUEST_TRANSITIONS
 * are legal — everything else throws ServiceRequestError("INVALID_TRANSITION").
 */
export async function transitionServiceRequest(
  input: TransitionInput,
): Promise<TransitionResult> {
  const outcome = await db.$transaction(async (tx) => {
    const request = await tx.serviceRequest.findUnique({
      where: { id: input.requestId },
      select: {
        id: true,
        status: true,
        userId: true,
        message: true,
        partner: { select: { name: true } },
        serviceType: { select: { name: true } },
        user: { select: { id: true, email: true, name: true } },
      },
    });
    if (!request) throw new ServiceRequestError("NOT_FOUND");

    const rejection = getRejection(request.status, input.to);
    if (rejection) throw new ServiceRequestError("INVALID_TRANSITION");
    if (input.to === "REJECTED" && !input.note?.trim()) {
      throw new ServiceRequestError("REJECTION_REQUIRES_NOTE");
    }

    await tx.serviceRequest.update({
      where: { id: input.requestId },
      data: { status: input.to },
    });
    const log = await tx.serviceRequestChangeLog.create({
      data: {
        serviceRequestId: input.requestId,
        statusFrom: request.status,
        statusTo: input.to,
        note: input.note?.trim() || null,
        changedById: input.changedById,
      },
    });

    return { request, logId: log.id };
  });

  const requestNumber = input.requestId.slice(0, 8).toUpperCase();
  const notification = TRANSITION_NOTIFICATION[input.to]({
    requestNumber,
    serviceName: outcome.request.serviceType.name,
    partnerName: outcome.request.partner.name,
    note: input.note,
  });

  await notifyUser({
    user: outcome.request.user,
    type: notification.type,
    title: notification.title,
    body: notification.body,
    link: "/dashboard/instructor/hub/requests",
  });

  await createAuditLog({
    actorUserId: input.changedById,
    action: "hub.service.request.transition",
    targetType: "ServiceRequest",
    targetId: input.requestId,
    details: {
      from: outcome.request.status,
      to: input.to,
      note: input.note?.trim() ?? null,
    },
  });

  return {
    requestId: input.requestId,
    from: outcome.request.status,
    to: input.to,
    changeLogId: outcome.logId,
  };
}

// ─── Dispatch (UNDER_REVIEW → SENT_TO_PARTNER via the integration layer) ──

export interface RouteServiceRequestResult {
  ok: boolean;
  deepLink?: string | null;
  error?: string;
}

/**
 * Routes a reviewed request to the partner through the shared integration layer
 * (`getPartnerIntegration(mode).send(...)`). On success the request moves to
 * SENT_TO_PARTNER and the hand-off result is persisted (API reference, deep-link
 * hash/expiry, or "queued for manual handling"). On failure the request STAYS in
 * UNDER_REVIEW with handoffStatus FAILED + integrationDetail.lastError so the
 * admin can retry. `httpClient` is injectable for tests (MockPartnerApi).
 */
export async function routeServiceRequestToPartner(input: {
  requestId: string;
  changedById: string;
  httpClient?: IntegrationHttpClient;
}): Promise<RouteServiceRequestResult> {
  const request = await db.serviceRequest.findUnique({
    where: { id: input.requestId },
    select: {
      id: true,
      status: true,
      handoffStatus: true,
      message: true,
      integrationMode: true,
      createdAt: true,
      partner: {
        select: {
          id: true,
          name: true,
          websiteUrl: true,
          apiEndpointUrl: true,
          apiSharedSecret: true,
          integrationMode: true,
        },
      },
      serviceType: { select: { name: true } },
      user: { select: { id: true, email: true, name: true } },
    },
  });
  if (!request) throw new ServiceRequestError("NOT_FOUND");
  if (getRejection(request.status, "SENT_TO_PARTNER")) {
    throw new ServiceRequestError("INVALID_TRANSITION");
  }

  const ctx: IntegrationContext = {
    partner: {
      name: request.partner.name,
      websiteUrl: request.partner.websiteUrl,
      apiEndpointUrl: request.partner.apiEndpointUrl,
      apiSharedSecret: request.partner.apiSharedSecret,
    },
    request: { id: request.id, createdAt: request.createdAt },
  };

  const integration = getPartnerIntegration(request.integrationMode, {
    httpClient: input.httpClient,
  });
  const handoff = await integration.send(
    buildServiceRequestPayload({
      requestId: request.id,
      instructorName: request.user?.name ?? "Instructor",
      instructorEmail: request.user?.email ?? "",
      serviceName: request.serviceType?.name ?? "Service",
      partnerName: request.partner.name,
      message: request.message,
    }),
    ctx,
  );

  if (!handoff.ok) {
    await db.serviceRequest.update({
      where: { id: request.id },
      data: {
        handoffStatus: "FAILED",
        integrationDetail: { lastError: handoff.error ?? "UNKNOWN" },
      },
    });
    await createAuditLog({
      actorUserId: input.changedById,
      action: "hub.service.request.route",
      targetType: "ServiceRequest",
      targetId: request.id,
      details: { mode: request.integrationMode, ok: false, error: handoff.error ?? "UNKNOWN" },
    });
    return { ok: false, error: handoff.error ?? "HANDOFF_FAILED" };
  }

  let handoffStatus: PartnerHandoffStatus = "PENDING";
  const update: Prisma.ServiceRequestUncheckedUpdateInput = {
    status: "SENT_TO_PARTNER",
    externalStatus: handoff.externalStatus ?? null,
    handoffStatus: "PENDING",
  };
  if (request.integrationMode === "API") {
    handoffStatus = "HANDED_OFF";
    update.externalReferenceId = handoff.externalReferenceId ?? null;
  } else if (request.integrationMode === "DEEP_LINK") {
    update.deepLinkTokenHash = handoff.deepLinkTokenHash ?? null;
    update.deepLinkUrl = handoff.deepLink ?? null;
    update.deepLinkExpiresAt = handoff.deepLinkExpiresAt ?? null;
  }
  // MANUAL — queued for the ops team; stays PENDING until marked handled.
  update.handoffStatus = handoffStatus;

  await db.$transaction([
    db.serviceRequest.update({ where: { id: request.id }, data: update }),
    db.serviceRequestChangeLog.create({
      data: {
        serviceRequestId: request.id,
        statusFrom: request.status,
        statusTo: "SENT_TO_PARTNER",
        note: null,
        changedById: input.changedById,
      },
    }),
  ]);

  const requestNumber = request.id.slice(0, 8).toUpperCase();
  const notification = TRANSITION_NOTIFICATION["SENT_TO_PARTNER"]({
    requestNumber,
    serviceName: request.serviceType?.name ?? "Service",
    partnerName: request.partner.name,
  });
  await notifyUser({
    user: request.user,
    type: notification.type,
    title: notification.title,
    body: notification.body,
    link: "/dashboard/instructor/hub/requests",
  });

  await createAuditLog({
    actorUserId: input.changedById,
    action: "hub.service.request.route",
    targetType: "ServiceRequest",
    targetId: request.id,
    details: {
      mode: request.integrationMode,
      ok: true,
      handoffStatus,
      externalReferenceId: handoff.externalReferenceId ?? null,
    },
  });

  return { ok: true, deepLink: handoff.deepLink ?? null };
}

export { SERVICE_REQUEST_TRANSITIONS };
