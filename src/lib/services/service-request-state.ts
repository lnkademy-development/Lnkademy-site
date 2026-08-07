import type { ServiceRequestStatus } from "@prisma/client";

// ─── ServiceRequest lifecycle state machine (H6) ─────────
//
// Single source of truth for the canonical request lifecycle:
//   REQUESTED → UNDER_REVIEW → SENT_TO_PARTNER → ACCEPTED → IN_PROGRESS
//   → WAITING_FOR_CUSTOMER → COMPLETED → CLOSED
// plus REJECTED / CANCELLED as explicit terminal states.
//
// This module is intentionally DB-free so both server actions and client
// components (admin/instructor UIs) can import the same table.
//
// "No skipping states arbitrarily": a transition is only legal when the target
// appears in SERVICE_REQUEST_TRANSITIONS[current]. E.g. REQUESTED → SENT_TO_PARTNER
// is invalid (the review step is mandatory), and ACCEPTED → COMPLETED is invalid
// (work must move through IN_PROGRESS first).

export const SERVICE_REQUEST_STATUSES: ServiceRequestStatus[] = [
  "REQUESTED",
  "UNDER_REVIEW",
  "SENT_TO_PARTNER",
  "ACCEPTED",
  "IN_PROGRESS",
  "WAITING_FOR_CUSTOMER",
  "COMPLETED",
  "CLOSED",
  "REJECTED",
  "CANCELLED",
];

/** Canonical happy-path chain, in order. */
export const SERVICE_REQUEST_STATUS_FLOW: ServiceRequestStatus[] = [
  "REQUESTED",
  "UNDER_REVIEW",
  "SENT_TO_PARTNER",
  "ACCEPTED",
  "IN_PROGRESS",
  "WAITING_FOR_CUSTOMER",
  "COMPLETED",
  "CLOSED",
];

export const SERVICE_REQUEST_TERMINAL_STATUSES: ServiceRequestStatus[] = [
  "REJECTED",
  "CANCELLED",
  "CLOSED",
];

/** Explicit, validated transition table — the only legal edges. */
export const SERVICE_REQUEST_TRANSITIONS: Record<ServiceRequestStatus, ServiceRequestStatus[]> = {
  // Created by the instructor; an admin must review before anything leaves the platform.
  REQUESTED: ["UNDER_REVIEW", "CANCELLED"],
  // Under admin review; admin dispatches to the partner through the integration layer,
  // rejects, or cancels.
  UNDER_REVIEW: ["SENT_TO_PARTNER", "REJECTED", "CANCELLED"],
  // Handed off (API push / manual relay / deep link). Partner accepts, asks for more
  // info before accepting, or the request is cancelled.
  SENT_TO_PARTNER: ["ACCEPTED", "WAITING_FOR_CUSTOMER", "CANCELLED"],
  // Partner accepted the work. Work starts, more info may be needed, or cancel.
  ACCEPTED: ["IN_PROGRESS", "WAITING_FOR_CUSTOMER", "CANCELLED"],
  // Partner is working. May need more info from the customer, or delivers.
  IN_PROGRESS: ["WAITING_FOR_CUSTOMER", "COMPLETED"],
  // Awaiting the customer. Info received → resume; partner may also deliver anyway.
  WAITING_FOR_CUSTOMER: ["IN_PROGRESS", "COMPLETED"],
  // Delivered. Finalization closes the request.
  COMPLETED: ["CLOSED"],
  // Terminal.
  REJECTED: [],
  CANCELLED: [],
  CLOSED: [],
};

/** Opaque reason a transition was rejected (i18n-safe; UI maps to a message). */
export type TransitionRejection =
  | "UNKNOWN_CURRENT"
  | "INVALID_TRANSITION"
  | "TERMINAL";

export function getRejection(
  from: ServiceRequestStatus | null,
  to: ServiceRequestStatus,
): TransitionRejection | null {
  if (from === null) return null;
  if (SERVICE_REQUEST_TERMINAL_STATUSES.includes(from)) return "TERMINAL";
  if (!SERVICE_REQUEST_TRANSITIONS[from]?.includes(to)) return "INVALID_TRANSITION";
  return null;
}

export function isValidServiceRequestTransition(
  from: ServiceRequestStatus | null,
  to: ServiceRequestStatus,
): boolean {
  return getRejection(from, to) === null;
}

/** All states a request could advance to from its current status. */
export function getAllowedTransitions(status: ServiceRequestStatus): ServiceRequestStatus[] {
  return SERVICE_REQUEST_TRANSITIONS[status] ?? [];
}
