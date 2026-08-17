import { db } from "@/lib/db";
import { ResendTransport } from "@/lib/services/transports/resend-transport";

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
    console.log("[NOTIFICATION TRANSPORT — ConsoleLog]", {
      to: payload.to,
      subject: payload.subject,
      html: payload.html.slice(0, 200) + (payload.html.length > 200 ? "..." : ""),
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
    console.log("[notification] Transport: ConsoleLogTransport (no RESEND_API_KEY)");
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
  | "blog_featured";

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

  return db.notification.findMany({
    where: {
      userId,
      ...(unreadOnly ? { read: false } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: limit,
    skip: offset,
  });
}
