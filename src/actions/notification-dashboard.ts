"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import {
  getNotifications,
  getUnreadCount as getUnreadCountService,
  markAsRead,
  markAllAsRead,
} from "@/lib/services/notification";

async function requireSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  return session.user.id;
}

export async function getMyNotifications(limit = 50) {
  const userId = await requireSession();
  return getNotifications(userId, { limit });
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
