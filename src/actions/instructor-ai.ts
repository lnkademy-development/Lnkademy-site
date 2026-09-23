"use server";

import { z } from "zod";
import { auth } from "@/lib/auth";
import { headers, cookies } from "next/headers";
import { can, getUserWithRoles } from "@/lib/authorization";
import { NEXT_LOCALE_COOKIE } from "@/lib/locale";
import {
  assertInstructorOwnsCourse,
  getInstructorChatHistory,
  handleInstructorAiMessage,
  type ChatHistoryResult,
  type InstructorChatPurpose,
  type InstructorChatResult,
} from "@/lib/services/instructor-ai";

const instructorChatSchema = z.object({
  courseId: z.string().min(1).max(100).nullable(),
  message: z.string().trim().min(1).max(4000),
  purpose: z.enum(["platform_help", "course_building"]),
});

/**
 * Instructor-facing AI chat. Authorization: authenticated user with the
 * `ai.assistant.use` permission; for course_building the referenced course
 * must be owned by the requester (Course.instructorId match) — enforced here
 * AND in the service, before any retrieval or AI call. platform_help expects a
 * null courseId (it is not tied to any course). Heavy logic lives in
 * handleInstructorAiMessage() for testability without a browser session.
 */
export async function sendInstructorChatMessage(
  courseId: string | null,
  message: string,
  purpose: InstructorChatPurpose
): Promise<InstructorChatResult> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");

  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");

  if (!can(user, "ai.assistant.use")) {
    throw new Error("FORBIDDEN: AI assistant access is not enabled for this account");
  }

  const parsed = instructorChatSchema.parse({ courseId, message, purpose });

  if (parsed.purpose === "course_building" && !parsed.courseId) {
    throw new Error("VALIDATION: courseId is required for course_building");
  }
  if (parsed.purpose === "platform_help") {
    // Not tied to a course — normalize to null (ignore any passed courseId).
    parsed.courseId = null;
  } else {
    // Real ownership / authorization gate, before any retrieval or AI call.
    await assertInstructorOwnsCourse(user.id, parsed.courseId!);
  }

  const cookieStore = await cookies();
  const cookieLocale = cookieStore.get(NEXT_LOCALE_COOKIE)?.value;
  const fallbackLocale: "en" | "ar" = cookieLocale === "ar" ? "ar" : "en";

  return handleInstructorAiMessage({
    userId: user.id,
    courseId: parsed.courseId,
    message: parsed.message,
    purpose: parsed.purpose,
    fallbackLocale,
  });
}

const instructorChatHistorySchema = z.object({
  courseId: z.string().min(1).max(100).nullable(),
  purpose: z.enum(["platform_help", "course_building"]),
});

/**
 * Read-only conversation history for the instructor chat UI. Same
 * authorization as sending: permission required; course_building additionally
 * requires the caller to own the course. platform_help is normalized to a null
 * courseId (its separate session). Returns existing messages; callers show the
 * welcome message when hasSession is false.
 */
export async function getInstructorChatHistoryAction(
  courseId: string | null,
  purpose: InstructorChatPurpose
): Promise<ChatHistoryResult> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");

  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");

  if (!can(user, "ai.assistant.use")) {
    throw new Error("FORBIDDEN: AI assistant access is not enabled for this account");
  }

  const parsed = instructorChatHistorySchema.parse({ courseId, purpose });

  let effectiveCourseId: string | null = null;
  if (parsed.purpose === "course_building") {
    if (!parsed.courseId) {
      throw new Error("VALIDATION: courseId is required for course_building");
    }
    await assertInstructorOwnsCourse(user.id, parsed.courseId);
    effectiveCourseId = parsed.courseId;
  }

  return getInstructorChatHistory(user.id, effectiveCourseId);
}