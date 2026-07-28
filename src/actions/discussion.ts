"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { can, getUserWithRoles } from "@/lib/authorization";
import { createAuditLog } from "@/lib/services/audit";
import { createMessageSchema, pinMessageSchema, deleteMessageSchema } from "@/lib/validations/discussion";

// ─── Helpers ───────────────────────────────────────────

async function requireDiscussionSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "discussion.message.create")) throw new Error("FORBIDDEN: Discussion access required");
  return { userId: session.user.id, user };
}

async function requireChannelAccess(channelId: string, userId: string) {
  const channel = await db.discussionChannel.findUnique({
    where: { id: channelId },
    select: { id: true, courseId: true },
  });
  if (!channel) throw new Error("NOT_FOUND: Channel not found");

  const enrollment = await db.enrollment.findUnique({
    where: { userId_courseId: { userId, courseId: channel.courseId } },
    select: { id: true, status: true },
  });

  const course = await db.course.findUnique({
    where: { id: channel.courseId },
    select: { instructorId: true },
  });

  const isEnrolled = enrollment?.status === "ACTIVE" || enrollment?.status === "COMPLETED";
  const isInstructor = course?.instructorId === userId;

  if (!isEnrolled && !isInstructor) {
    throw new Error("FORBIDDEN: Must be enrolled in the course");
  }

  return { channel, courseId: channel.courseId };
}

// ─── Get Channels for Course ───────────────────────────

export async function getChannels(courseId: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");

  return db.discussionChannel.findMany({
    where: { courseId },
    orderBy: { createdAt: "asc" },
    include: {
      _count: { select: { messages: true } },
    },
  });
}

// ─── Get Messages for Channel ──────────────────────────

export async function getMessages(channelId: string) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");

  await requireChannelAccess(channelId, session.user.id);

  return db.discussionMessage.findMany({
    where: { channelId, parentMessageId: null },
    orderBy: [
      { isPinned: "desc" },
      { createdAt: "asc" },
    ],
    include: {
      author: {
        select: { id: true, name: true, username: true, avatarUrl: true },
      },
      replies: {
        orderBy: { createdAt: "asc" },
        include: {
          author: {
            select: { id: true, name: true, username: true, avatarUrl: true },
          },
        },
      },
    },
  });
}

// ─── Create Message ────────────────────────────────────

export async function createMessage(input: { channelId: string; content: string; parentMessageId?: string }) {
  const { userId, user } = await requireDiscussionSession();
  const parsed = createMessageSchema.parse(input);

  const { channel } = await requireChannelAccess(parsed.channelId, userId);

  if (parsed.parentMessageId) {
    const parent = await db.discussionMessage.findUnique({
      where: { id: parsed.parentMessageId },
      select: { id: true, channelId: true },
    });
    if (!parent || parent.channelId !== parsed.channelId) {
      throw new Error("NOT_FOUND: Parent message not found in this channel");
    }
  }

  const message = await db.discussionMessage.create({
    data: {
      channelId: parsed.channelId,
      authorId: userId,
      content: parsed.content,
      parentMessageId: parsed.parentMessageId ?? null,
    },
    include: {
      author: {
        select: { id: true, name: true, username: true, avatarUrl: true },
      },
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "discussion.message.create",
    targetType: "DiscussionMessage",
    targetId: message.id,
    details: { channelId: parsed.channelId, courseId: channel.courseId },
  });

  return message;
}

// ─── Pin / Unpin Message ───────────────────────────────

export async function pinMessage(input: { messageId: string; isPinned: boolean }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "discussion.message.pin")) throw new Error("FORBIDDEN: Instructor/admin role required");

  const parsed = pinMessageSchema.parse(input);

  const message = await db.discussionMessage.findUnique({
    where: { id: parsed.messageId },
    select: { id: true, channelId: true, authorId: true },
  });
  if (!message) throw new Error("NOT_FOUND: Message not found");

  const channel = await db.discussionChannel.findUnique({
    where: { id: message.channelId },
    select: { courseId: true },
  });
  if (!channel) throw new Error("NOT_FOUND: Channel not found");

  const course = await db.course.findUnique({
    where: { id: channel.courseId },
    select: { instructorId: true },
  });

  const isOwner = message.authorId === session.user.id;
  const isInstructor = course?.instructorId === session.user.id;
  const isAdmin = can(user, "admin.settings.edit");

  if (!isOwner && !isInstructor && !isAdmin) {
    throw new Error("FORBIDDEN: Can only pin own messages or be instructor/admin");
  }

  const updated = await db.discussionMessage.update({
    where: { id: parsed.messageId },
    data: { isPinned: parsed.isPinned },
    include: {
      author: {
        select: { id: true, name: true, username: true, avatarUrl: true },
      },
    },
  });

  await createAuditLog({
    actorUserId: session.user.id,
    action: parsed.isPinned ? "discussion.message.pin" : "discussion.message.unpin",
    targetType: "DiscussionMessage",
    targetId: message.id,
    details: { courseId: channel.courseId },
  });

  return updated;
}

// ─── Delete Message ────────────────────────────────────

export async function deleteMessage(input: { messageId: string }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "discussion.message.delete")) throw new Error("FORBIDDEN: Instructor/admin role required");

  const parsed = deleteMessageSchema.parse(input);

  const message = await db.discussionMessage.findUnique({
    where: { id: parsed.messageId },
    select: { id: true, channelId: true, authorId: true },
  });
  if (!message) throw new Error("NOT_FOUND: Message not found");

  const channel = await db.discussionChannel.findUnique({
    where: { id: message.channelId },
    select: { courseId: true },
  });
  if (!channel) throw new Error("NOT_FOUND: Channel not found");

  const course = await db.course.findUnique({
    where: { id: channel.courseId },
    select: { instructorId: true },
  });

  const isOwner = message.authorId === session.user.id;
  const isInstructor = course?.instructorId === session.user.id;
  const isAdmin = can(user, "admin.settings.edit");

  if (!isOwner && !isInstructor && !isAdmin) {
    throw new Error("FORBIDDEN: Can only delete own messages or be instructor/admin");
  }

  await db.discussionMessage.delete({ where: { id: parsed.messageId } });

  await createAuditLog({
    actorUserId: session.user.id,
    action: "discussion.message.delete",
    targetType: "DiscussionMessage",
    targetId: message.id,
    details: { courseId: channel.courseId },
  });

  return { deleted: true };
}
