import { db } from "@/lib/db";
import { clampLimit, clampOffset } from "@/lib/pagination";
import { ResendTransport } from "@/lib/services/transports/resend-transport";
import { Role } from "@/lib/permissions";

// ─── Transport Abstraction (Q6) ─────────────────────────

export interface NotificationTransportPayload {
  to: string;
  subject: string;
  html: string;
}

export interface NotificationTransport {
  send(payload: NotificationTransportPayload): Promise<void>;
}

export class ConsoleLogTransport implements NotificationTransport {
  async send(payload: NotificationTransportPayload): Promise<void> {
    // Deliberately loud: nothing left this process. Every link in this message
    // (verification, password reset) exists only in the server log.
    // The links are the point: in development the verification and
    // password-reset flows are driven from this log, so print them whole rather
    // than as a truncated HTML blob.
    const links = [...new Set([...payload.html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]))];
    console.log("[EMAIL NOT SENT — DEVELOPMENT TRANSPORT] logged, not delivered", {
      to: payload.to,
      subject: payload.subject,
      links,
      html: payload.html.slice(0, 160) + (payload.html.length > 160 ? "..." : ""),
    });
  }
}

let activeTransport: NotificationTransport | null = null;

export function setNotificationTransport(transport: NotificationTransport): void {
  activeTransport = transport;
}

function resolveTransport(): NotificationTransport {
  if (activeTransport) return activeTransport;

  const transportPref = process.env.NOTIFICATION_TRANSPORT?.toLowerCase();
  const hasResendKey = Boolean(process.env.RESEND_API_KEY);
  const isProduction = process.env.NODE_ENV === "production";

  // In production there is no silent fallback. A console transport means every
  // verification and password-reset email is written to a log file and dropped,
  // which looks like "the site is up" while nobody can finish signing up.
  if (isProduction) {
    if (transportPref === "console") {
      throw new Error(
        "EMAIL_NOT_CONFIGURED: NOTIFICATION_TRANSPORT=console is the development transport. " +
          "In production it drops every verification and password-reset email. Set RESEND_API_KEY and EMAIL_FROM, or unset NOTIFICATION_TRANSPORT.",
      );
    }
    if (!hasResendKey) {
      throw new Error(
        "EMAIL_NOT_CONFIGURED: RESEND_API_KEY is not set. Every verification and password-reset email would be dropped.",
      );
    }
    if (!process.env.EMAIL_FROM?.trim()) {
      throw new Error(
        "EMAIL_NOT_CONFIGURED: EMAIL_FROM is not set. Resend's default sender (onboarding@resend.dev) only delivers to the Resend account owner, " +
          "so real students would never receive anything. Set EMAIL_FROM to a verified sender on your domain.",
      );
    }
    activeTransport = new ResendTransport();
    console.log("[notification] Transport: ResendTransport");
    return activeTransport;
  }

  const useResend =
    transportPref === "resend" ||
    (transportPref === undefined && hasResendKey);

  if (useResend) {
    try {
      activeTransport = new ResendTransport();
      console.log("[notification] Transport: ResendTransport (RESEND_API_KEY detected)");
    } catch (e) {
      console.error("[notification] Failed to initialize ResendTransport, falling back to console:", e instanceof Error ? e.message : e);
      activeTransport = new ConsoleLogTransport();
    }
  } else {
    activeTransport = new ConsoleLogTransport();
    console.log("[notification] Transport: DEVELOPMENT console logging (nothing is delivered). Set RESEND_API_KEY to send real email.");
  }

  return activeTransport!;
}

export function getNotificationTransport(): NotificationTransport {
  return resolveTransport();
}

// ─── Notification CRUD ───────────────────────────────────

export type NotificationType =
  | "topup_approved"
  | "topup_rejected"
  | "enrollment_approved"
  | "enrollment_rejected"
  | "enrollment_completed"
  | "enrollment_refunded"
  | "instructor_application_approved"
  | "instructor_application_rejected"
  | "instructor_earning"
  | "course_published"
  | "course_rejected"
  | "diploma_published"
  | "diploma_certificate_issued"
  | "task_assigned"
  | "certificate_issued"
  | "payout_approved"
  | "payout_processing"
  | "payout_completed"
  | "payout_failed"
  | "payout_rejected"
  | "payout_completed"
  | "payout_requested"
  | "sponsored_placement_purchased"
  | "role_granted"
  | "role_revoked"
  | "peer_review_assigned"
  | "peer_review_submitted"
  | "peer_review_reported"
  | "project_submission_received"
  | "application_submitted"
  | "application_approved"
  | "application_rejected"
  | "assistant_appointed"
  | "task_completed"
  | "points_awarded"
  | "points_deducted"
  | "committee_joined"
  | "committee_member_added"
  | "committee_member_removed"
  | "promo_purchase_approved"
  | "promo_purchase_rejected"
  | "advertising_purchase_approved"
  | "advertising_purchase_rejected"
  | "advertising_expired"
  | "advertising_blast_sent"
  | "affiliate_commission"
  | "badge_earned"
  | "study_reminder"
  | "quiz_graded"
  | "service_request_submitted"
  | "service_request_under_review"
  | "service_request_sent_to_partner"
  | "service_request_accepted"
  | "service_request_in_progress"
  | "service_request_waiting_for_customer"
  | "service_request_completed"
  | "service_request_closed"
  | "service_request_rejected"
  | "service_request_cancelled"
  | "blog_published"
  | "blog_featured"
  | "wallet_debited"
  | "admin_announcement"
  | "site_announcement"
  | "analytics_report_purchased"
  | "analytics_request_submitted"
  | "analytics_report_delivered"
  | "support_request_submitted"
  | "support_request_status_changed"
  | "course_updated"
  | "account_banned"
  | "account_unbanned"
  | "account_warning"
  | "ai_entitlement_activated"
  | "ai_entitlement_purchased";

// ─── Batch Notification Creation ──────────────────────────

interface BatchCreateNotificationParams {
  type: NotificationType;
  title: string;
  body: string;
  link?: string;
  userIds: string[];
}

/**
 * Create the same notification for many users in one call.
 * Uses `createMany` for efficiency (no individual queries).
 */
export async function createNotifications(
  params: BatchCreateNotificationParams
): Promise<number> {
  if (params.userIds.length === 0) return 0;

  const result = await db.notification.createMany({
    data: params.userIds.map((userId) => ({
      userId,
      type: params.type,
      title: params.title,
      body: params.body,
      link: params.link ?? null,
      read: false,
    })),
  });

  return result.count;
}

// ─── Target Resolution ────────────────────────────────────

export type NotificationTargetType =
  | "all_users"
  | "role"
  | "specific_users";

/**
 * Resolve target user IDs from an audience specification.
 * - all_users: every active user
 * - role: users with at least one matching active RoleAssignment
 * - specific_users: the provided userIds verbatim
 */
export async function resolveNotificationTargets(
  targetType: NotificationTargetType,
  options: { roles?: Role[]; userIds?: string[] } = {}
): Promise<string[]> {
  switch (targetType) {
    case "all_users": {
      const users = await db.user.findMany({
        select: { id: true },
      });
      return users.map((u) => u.id);
    }

    case "role": {
      if (!options.roles || options.roles.length === 0) return [];
      const assignments = await db.roleAssignment.findMany({
        where: {
          role: { in: options.roles },
          revokedAt: null,
        },
        select: { userId: true },
      });
      return [...new Set(assignments.map((ra) => ra.userId))];
    }

    case "specific_users": {
      return options.userIds ?? [];
    }

    default:
      return [];
  }
}

interface CreateNotificationParams {
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  link?: string;
}

export async function createNotification(params: CreateNotificationParams): Promise<void> {
  await db.notification.create({
    data: {
      userId: params.userId,
      type: params.type,
      title: params.title,
      body: params.body,
      link: params.link ?? null,
      read: false,
    },
  });
}

export async function getUnreadCount(userId: string): Promise<number> {
  return db.notification.count({
    where: {
      userId,
      read: false,
    },
  });
}

export async function markAsRead(notificationId: string, userId: string): Promise<void> {
  await db.notification.updateMany({
    where: {
      id: notificationId,
      userId,
    },
    data: {
      read: true,
    },
  });
}

export async function markAllAsRead(userId: string): Promise<void> {
  await db.notification.updateMany({
    where: {
      userId,
      read: false,
    },
    data: {
      read: true,
    },
  });
}

export async function getNotifications(
  userId: string,
  options: { limit?: number; offset?: number; unreadOnly?: boolean } = {}
) {
  const { limit = 50, offset = 0, unreadOnly = false } = options;
  // The caller chooses the size, so cap it here: a list nobody scrolls that far
  // should never pull an unbounded table into memory.
  const take = clampLimit(limit, 50);
  const skip = clampOffset(offset);

  return db.notification.findMany({
    where: {
      userId,
      ...(unreadOnly ? { read: false } : {}),
    },
    orderBy: { createdAt: "desc" },
    take,
    skip,
  });
}
