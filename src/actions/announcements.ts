"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { can, getUserWithRoles } from "@/lib/authorization";
import { createAuditLog } from "@/lib/services/audit";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import {
  createNotifications,
  resolveNotificationTargets,
  type NotificationType,
} from "@/lib/services/notification";
import type { Role } from "@/lib/permissions";
import { Prisma } from "@prisma/client";

async function requireAdminSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "announcement.manage"))
    throw new Error("FORBIDDEN: Admin role required");
  return { userId: session.user.id, user };
}

// ─── Part A: Send targeted in-app notification ────────────

export interface SendNotificationInput {
  title: string;
  body: string;
  link?: string;
  targetType: "all_users" | "role" | "specific_users";
  roles?: string[];
  userIds?: string[];
}

export async function previewNotificationTargets(
  input: SendNotificationInput
): Promise<{ recipientCount: number }> {
  await requireAdminSession();
  const targets = await resolveNotificationTargets(
    input.targetType as "all_users" | "role" | "specific_users",
    {
      roles: input.roles as Role[],
      userIds: input.userIds,
    }
  );
  return { recipientCount: targets.length };
}

export async function sendAdminNotification(input: SendNotificationInput) {
  const { userId } = await requireAdminSession();

  const { allowed } = await checkRateLimit(
    `send-notification:${userId}`,
    RATE_LIMITS.ADMIN_ACTION
  );
  if (!allowed)
    throw new Error("RATE_LIMITED: Too many requests. Please wait.");

  if (!input.title?.trim()) throw new Error("VALIDATION: Title is required");
  if (!input.body?.trim()) throw new Error("VALIDATION: Body is required");

  const targets = await resolveNotificationTargets(
    input.targetType as "all_users" | "role" | "specific_users",
    { roles: input.roles as Role[], userIds: input.userIds }
  );

  if (targets.length === 0)
    throw new Error("EMPTY_SEGMENT: No recipients match this audience.");

  const count = await createNotifications({
    type: "admin_announcement" as NotificationType,
    title: input.title.trim(),
    body: input.body.trim(),
    link: input.link?.trim() || undefined,
    userIds: targets,
  });

  await createAuditLog({
    actorUserId: userId,
    action: "notification.send.admin",
    targetType: "Notification",
    targetId: "batch",
    details: {
      targetType: input.targetType,
      title: input.title,
      recipientCount: count,
    },
  });

  return { status: "SENT", recipientCount: count };
}

// ─── Part B: Announcement CRUD ────────────────────────────

export interface AnnouncementInput {
  title: string;
  body: string;
  buttonLabel?: string;
  buttonLink?: string;
  startsAt: string;
  endsAt: string;
  audienceType: "all_users" | "role" | "specific_users";
  audienceRoles?: string[];
  audienceUserIds?: string[];
  enabled?: boolean;
}

export interface AnnouncementRow {
  id: string;
  title: string;
  body: string;
  buttonLabel: string | null;
  buttonLink: string | null;
  startsAt: Date;
  endsAt: Date;
  audienceType: string;
  audienceRoles: string[] | null;
  audienceUserIds: string[] | null;
  enabled: boolean;
  createdByUserId: string;
  createdByName: string | null;
  createdAt: Date;
}

export interface AnnouncementList {
  rows: AnnouncementRow[];
  total: number;
  page: number;
  pageSize: number;
}

export async function listAnnouncements(
  options: { page?: number; pageSize?: number } = {}
): Promise<AnnouncementList> {
  await requireAdminSession();
  const page = Math.max(1, options.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, options.pageSize ?? 20));

  const [rows, total] = await Promise.all([
    db.siteAnnouncement.findMany({
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        createdBy: { select: { name: true } },
      },
    }),
    db.siteAnnouncement.count(),
  ]);

  return {
    rows: rows.map((r) => ({
      id: r.id,
      title: r.title,
      body: r.body,
      buttonLabel: r.buttonLabel,
      buttonLink: r.buttonLink,
      startsAt: r.startsAt,
      endsAt: r.endsAt,
      audienceType: r.audienceType,
      audienceRoles: r.audienceRoles as string[] | null,
      audienceUserIds: r.audienceUserIds as string[] | null,
      enabled: r.enabled,
      createdByUserId: r.createdByUserId,
      createdByName: r.createdBy?.name ?? null,
      createdAt: r.createdAt,
    })),
    total,
    page,
    pageSize,
  };
}

export async function getAnnouncement(
  id: string
): Promise<AnnouncementRow | null> {
  await requireAdminSession();
  if (!id) return null;
  const row = await db.siteAnnouncement.findUnique({
    where: { id },
    include: { createdBy: { select: { name: true } } },
  });
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    buttonLabel: row.buttonLabel,
    buttonLink: row.buttonLink,
    startsAt: row.startsAt,
    endsAt: row.endsAt,
    audienceType: row.audienceType,
    audienceRoles: row.audienceRoles as string[] | null,
    audienceUserIds: row.audienceUserIds as string[] | null,
    enabled: row.enabled,
    createdByUserId: row.createdByUserId,
    createdByName: row.createdBy?.name ?? null,
    createdAt: row.createdAt,
  };
}

export async function createAnnouncement(input: AnnouncementInput) {
  const { userId } = await requireAdminSession();

  const { allowed } = await checkRateLimit(
    `announcements:${userId}`,
    RATE_LIMITS.ADMIN_ACTION
  );
  if (!allowed)
    throw new Error("RATE_LIMITED: Too many requests. Please wait.");

  if (!input.title?.trim()) throw new Error("VALIDATION: Title is required");
  if (!input.body?.trim()) throw new Error("VALIDATION: Body is required");
  if (!input.startsAt) throw new Error("VALIDATION: Start date is required");
  if (!input.endsAt) throw new Error("VALIDATION: End date is required");

  const startsAt = new Date(input.startsAt);
  const endsAt = new Date(input.endsAt);
  if (endsAt <= startsAt)
    throw new Error("VALIDATION: End date must be after start date");

  const row = await db.siteAnnouncement.create({
    data: {
      title: input.title.trim(),
      body: input.body.trim(),
      buttonLabel: input.buttonLabel?.trim() || null,
      buttonLink: input.buttonLink?.trim() || null,
      startsAt,
      endsAt,
      audienceType: input.audienceType,
      audienceRoles: input.audienceRoles ? (input.audienceRoles as unknown as Prisma.InputJsonValue) : Prisma.DbNull,
      audienceUserIds: input.audienceUserIds ? (input.audienceUserIds as unknown as Prisma.InputJsonValue) : Prisma.DbNull,
      enabled: input.enabled ?? true,
      createdByUserId: userId,
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "announcement.create",
    targetType: "SiteAnnouncement",
    targetId: row.id,
    details: { title: input.title, audienceType: input.audienceType },
  });

  return { id: row.id, status: "CREATED" };
}

export async function updateAnnouncement(
  id: string,
  input: Partial<AnnouncementInput>
) {
  const { userId } = await requireAdminSession();

  const { allowed } = await checkRateLimit(
    `announcements:${userId}`,
    RATE_LIMITS.ADMIN_ACTION
  );
  if (!allowed)
    throw new Error("RATE_LIMITED: Too many requests. Please wait.");

  const existing = await db.siteAnnouncement.findUnique({ where: { id } });
  if (!existing) throw new Error("NOT_FOUND: Announcement not found");

  const data: Record<string, unknown> = {};
  if (input.title !== undefined) data.title = input.title.trim();
  if (input.body !== undefined) data.body = input.body.trim();
  if (input.buttonLabel !== undefined)
    data.buttonLabel = input.buttonLabel?.trim() || null;
  if (input.buttonLink !== undefined)
    data.buttonLink = input.buttonLink?.trim() || null;
  if (input.startsAt !== undefined) data.startsAt = new Date(input.startsAt);
  if (input.endsAt !== undefined) data.endsAt = new Date(input.endsAt);
  if (input.audienceType !== undefined) data.audienceType = input.audienceType;
  if (input.audienceRoles !== undefined)
    data.audienceRoles = input.audienceRoles ?? null;
  if (input.audienceUserIds !== undefined)
    data.audienceUserIds = input.audienceUserIds ?? null;
  if (input.enabled !== undefined) data.enabled = input.enabled;

  const row = await db.siteAnnouncement.update({ where: { id }, data });

  await createAuditLog({
    actorUserId: userId,
    action: "announcement.update",
    targetType: "SiteAnnouncement",
    targetId: row.id,
    details: { changes: Object.keys(data) },
  });

  return { id: row.id, status: "UPDATED" };
}

export async function toggleAnnouncement(id: string, enabled: boolean) {
  const { userId } = await requireAdminSession();
  const row = await db.siteAnnouncement.update({
    where: { id },
    data: { enabled },
  });
  await createAuditLog({
    actorUserId: userId,
    action: "announcement.toggle",
    targetType: "SiteAnnouncement",
    targetId: row.id,
    details: { enabled },
  });
  return { id: row.id, status: enabled ? "ENABLED" : "DISABLED" };
}

export async function deleteAnnouncement(id: string) {
  const { userId } = await requireAdminSession();
  const row = await db.siteAnnouncement.findUnique({ where: { id } });
  if (!row) throw new Error("NOT_FOUND: Announcement not found");

  await db.siteAnnouncement.delete({ where: { id } });

  await createAuditLog({
    actorUserId: userId,
    action: "announcement.delete",
    targetType: "SiteAnnouncement",
    targetId: id,
    details: { title: row.title },
  });

  return { status: "DELETED" };
}

// ─── Part C: Announcement bar settings ────────────────────

export interface AnnouncementBarSettings {
  enabled: boolean;
  text: string;
  link?: string;
  bgColor?: string;
  textColor?: string;
}

const BAR_KEY_PREFIX = "announcement_bar_";

export async function getAnnouncementBarSettings(): Promise<AnnouncementBarSettings> {
  const settings = await db.platformSetting.findMany({
    where: {
      key: { in: ["announcement_bar_enabled", "announcement_bar_text", "announcement_bar_link", "announcement_bar_bg_color", "announcement_bar_text_color"] },
    },
  });

  const get = (key: string) => settings.find((s) => s.key === key)?.value;

  return {
    enabled: get("announcement_bar_enabled") === "true",
    text: get("announcement_bar_text") ?? "",
    link: get("announcement_bar_link") ?? undefined,
    bgColor: get("announcement_bar_bg_color") ?? undefined,
    textColor: get("announcement_bar_text_color") ?? undefined,
  };
}

export async function setAnnouncementBarSettings(
  input: AnnouncementBarSettings
) {
  const { userId } = await requireAdminSession();

  const { allowed } = await checkRateLimit(
    `announcement-bar:${userId}`,
    RATE_LIMITS.ADMIN_ACTION
  );
  if (!allowed)
    throw new Error("RATE_LIMITED: Too many requests. Please wait.");

  const updates = [
    { key: "announcement_bar_enabled", value: String(input.enabled) },
    { key: "announcement_bar_text", value: input.text },
    { key: "announcement_bar_link", value: input.link ?? "" },
    { key: "announcement_bar_bg_color", value: input.bgColor ?? "" },
    { key: "announcement_bar_text_color", value: input.textColor ?? "" },
  ];

  for (const u of updates) {
    await db.platformSetting.upsert({
      where: { key: u.key },
      update: { value: u.value, updatedByUserId: userId },
      create: {
        key: u.key,
        value: u.value,
        valueType: "STRING",
        description: `Announcement bar setting: ${u.key}`,
        updatedByUserId: userId,
      },
    });
  }

  await createAuditLog({
    actorUserId: userId,
    action: "announcement.bar.update",
    targetType: "PlatformSetting",
    targetId: "announcement_bar",
    details: { enabled: input.enabled, text: input.text },
  });

  return { status: "UPDATED" };
}

// ─── Public: Get announcement bar settings (no auth required) ─

export interface PublicBarSettings {
  enabled: boolean;
  text: string;
  link?: string;
  bgColor?: string;
  textColor?: string;
}

export async function getPublicAnnouncementBarSettings(): Promise<PublicBarSettings> {
  try {
    const settings = await db.platformSetting.findMany({
      where: {
        key: {
          in: [
            "announcement_bar_enabled",
            "announcement_bar_text",
            "announcement_bar_link",
            "announcement_bar_bg_color",
            "announcement_bar_text_color",
          ],
        },
      },
    });
    const get = (key: string) => settings.find((s) => s.key === key)?.value;
    return {
      enabled: get("announcement_bar_enabled") === "true",
      text: get("announcement_bar_text") ?? "",
      link: get("announcement_bar_link") || undefined,
      bgColor: get("announcement_bar_bg_color") || undefined,
      textColor: get("announcement_bar_text_color") || undefined,
    };
  } catch {
    return { enabled: false, text: "" };
  }
}

// ─── Public: Get active announcements for current user ─────

export interface PublicAnnouncement {
  id: string;
  title: string;
  body: string;
  buttonLabel: string | null;
  buttonLink: string | null;
}

export async function getPublicActiveAnnouncements(): Promise<PublicAnnouncement[]> {
  try {
    const now = new Date();

    const announcements = await db.siteAnnouncement.findMany({
      where: {
        enabled: true,
        startsAt: { lte: now },
        endsAt: { gte: now },
      },
      orderBy: { createdAt: "desc" },
    });

    if (announcements.length === 0) return [];

    let session: { user?: { id?: string } } | null = null;
    try {
      session = await auth.api.getSession({ headers: await headers() });
    } catch {
      // unauthenticated — show all_users only
    }

    if (!session?.user?.id) {
      return announcements
        .filter((a) => a.audienceType === "all_users")
        .map((a) => ({
          id: a.id,
          title: a.title,
          body: a.body,
          buttonLabel: a.buttonLabel,
          buttonLink: a.buttonLink,
        }));
    }

    let user;
    try {
      user = await getUserWithRoles(session.user.id);
    } catch {
      user = null;
    }

    if (!user) {
      return announcements
        .filter((a) => a.audienceType === "all_users")
        .map((a) => ({
          id: a.id,
          title: a.title,
          body: a.body,
          buttonLabel: a.buttonLabel,
          buttonLink: a.buttonLink,
        }));
    }

    const activeRoleNames = user.roleAssignments
      .filter((ra) => ra.revokedAt === null)
      .map((ra) => ra.role);

    return announcements
      .filter((a) => {
        if (a.audienceType === "all_users") return true;
        if (a.audienceType === "role") {
          const roles = (a.audienceRoles as string[]) ?? [];
          return roles.some((r) => activeRoleNames.includes(r as Role));
        }
        if (a.audienceType === "specific_users") {
          const ids = (a.audienceUserIds as string[]) ?? [];
          const userId = session?.user?.id;
          return userId ? ids.includes(userId) : false;
        }
        return false;
      })
      .map((a) => ({
        id: a.id,
        title: a.title,
        body: a.body,
        buttonLabel: a.buttonLabel,
        buttonLink: a.buttonLink,
      }));
  } catch {
    return [];
  }
}
