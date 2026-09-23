"use server";

import { z } from "zod";
import { auth } from "@/lib/auth";
import { headers, cookies } from "next/headers";
import { can, getUserWithRoles } from "@/lib/authorization";
import { db } from "@/lib/db";
import { NEXT_LOCALE_COOKIE } from "@/lib/locale";
import {
  getStudentChatHistory,
  handleStudentAiMessage,
  type ChatHistoryResult,
  type SendStudentChatResult,
} from "@/lib/services/student-ai";

const sendStudentChatSchema = z.object({
  courseId: z.string().min(1).max(100),
  message: z.string().trim().min(1).max(4000),
});

/**
 * Student-facing course AI chat. Authorization: authenticated user with the
 * `ai.assistant.use` permission and an ACTIVE enrollment in the course.
 * The heavy logic lives in handleStudentAiMessage() so it stays testable
 * without a browser session.
 */
export async function sendStudentChatMessage(
  courseId: string,
  message: string
): Promise<SendStudentChatResult> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");

  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");

  if (!can(user, "ai.assistant.use")) {
    throw new Error("FORBIDDEN: AI assistant access is not enabled for this account");
  }

  const parsed = sendStudentChatSchema.parse({ courseId, message });

  const enrollment = await db.enrollment.findFirst({
    where: {
      userId: user.id,
      courseId: parsed.courseId,
      status: "ACTIVE",
    },
    select: { id: true },
  });
  if (!enrollment) {
    throw new Error("FORBIDDEN: An active enrollment in this course is required");
  }

  const cookieStore = await cookies();
  const cookieLocale = cookieStore.get(NEXT_LOCALE_COOKIE)?.value;
  const fallbackLocale: "en" | "ar" = cookieLocale === "ar" ? "ar" : "en";

  return handleStudentAiMessage({
    userId: user.id,
    courseId: parsed.courseId,
    message: parsed.message,
    fallbackLocale,
  });
}

const studentChatHistorySchema = z.object({
  courseId: z.string().min(1).max(100),
});

/**
 * Read-only conversation history for the student chat UI. Same authorization
 * as sending (permission + ACTIVE enrollment) so the widget can't read
 * another course's chat. Returns existing messages; callers show the welcome
 * message when hasSession is false.
 */
export async function getStudentChatHistoryAction(
  courseId: string
): Promise<ChatHistoryResult> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");

  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");

  if (!can(user, "ai.assistant.use")) {
    throw new Error("FORBIDDEN: AI assistant access is not enabled for this account");
  }

  const parsed = studentChatHistorySchema.parse({ courseId });

  const enrollment = await db.enrollment.findFirst({
    where: {
      userId: user.id,
      courseId: parsed.courseId,
      status: "ACTIVE",
    },
    select: { id: true },
  });
  if (!enrollment) {
    throw new Error("FORBIDDEN: An active enrollment in this course is required");
  }

  return getStudentChatHistory(user.id, parsed.courseId);
}