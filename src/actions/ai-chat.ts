"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import {
  chatWithCourseAi,
  hasHitDailyLimit,
  isUserAiEligible,
} from "@/lib/services/ai";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";

export async function sendAiChatMessage(input: {
  courseId: string;
  message: string;
  history: { role: "user" | "assistant"; content: string }[];
}): Promise<{
  reply: string;
  dailyUsed: number;
  dailyLimit: number;
}> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");

  const { allowed } = await checkRateLimit(
    `ai-chat:${session.user.id}`,
    RATE_LIMITS.AI_CHAT,
  );
  if (!allowed)
    throw new Error("RATE_LIMITED: Too many chat requests. Please wait.");

  const messages = [
    ...input.history,
    { role: "user" as const, content: input.message },
  ];

  const result = await chatWithCourseAi(
    session.user.id,
    input.courseId,
    messages,
  );

  return {
    reply: result.reply,
    dailyUsed: result.dailyUsed,
    dailyLimit: result.dailyLimit,
  };
}

export async function getAiChatStatus(courseId: string): Promise<{
  eligible: boolean;
  reason: string;
  dailyUsed: number;
  dailyLimit: number;
}> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) {
    return { eligible: false, reason: "not_logged_in", dailyUsed: 0, dailyLimit: 20 };
  }

  const eligibility = await isUserAiEligible(session.user.id, courseId);
  const limitCheck = await hasHitDailyLimit(session.user.id);

  return {
    eligible: eligibility.eligible,
    reason: eligibility.reason,
    dailyUsed: limitCheck.used,
    dailyLimit: limitCheck.limit,
  };
}
