"use server";

import { auth } from "@/lib/auth";
import { clampLimit } from "@/lib/pagination";
import { headers } from "next/headers";
import {
  getNotifications,
  getUnreadCount as getUnreadCountService,
  markAsRead,
  markAllAsRead,
  getNotificationTransport,
} from "@/lib/services/notification";

async function requireSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  return session.user.id;
}

export async function getMyNotifications(limit = 50) {
  const userId = await requireSession();
  return getNotifications(userId, { limit: clampLimit(limit, 50) });
}

export async function getUnreadCount() {
  const userId = await requireSession();
  return getUnreadCountService(userId);
}

export async function markNotificationRead(notificationId: string) {
  const userId = await requireSession();
  await markAsRead(notificationId, userId);
}

export async function markAllNotificationsRead() {
  const userId = await requireSession();
  await markAllAsRead(userId);
}

/**
 * Send a test email through the active notification transport.
 * Use this to verify Resend is configured and delivering.
 */
export async function sendTestNotification(toEmail: string) {
  const userId = await requireSession();
  const transport = getNotificationTransport();
  const transportName = transport.constructor.name;
  await transport.send({
    to: toEmail,
    subject: "LNKADEMY — Transport Test",
    html: `<div style="font-family:sans-serif;max-width:600px;margin:0 auto;padding:24px;">
      <h2 style="color:#111;">LNKADEMY Email Transport Test</h2>
      <p style="color:#4b5563;font-size:15px;line-height:1.7;">
        This is a test email sent via <strong>${transportName}</strong>.
        If you received this, the notification transport is working correctly.
      </p>
      <p style="color:#9ca3af;font-size:12px;">Sent at ${new Date().toISOString()}</p>
    </div>`,
  });
  return { sent: true, transport: transportName, to: toEmail };
}
