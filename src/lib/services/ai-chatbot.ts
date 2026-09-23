import { getNumberSetting } from "@/lib/services/settings";

// ─── Platform Setting Keys (AI Chatbots) ────────────────
// Follows the exact AI_SETTING_KEYS pattern from src/lib/services/ai.ts:
// constant keys, typed reader helpers with hardcoded defaults, and the
// actual rows are seeded via PLATFORM_SETTINGS in prisma/seed.ts.
// No enforcement logic in this prompt — limits ship as defaults only.

export const AI_CHATBOT_SETTING_KEYS = {
  /** Max student-bot messages per user per course per day. */
  AI_STUDENT_DAILY_LIMIT: "ai_student_daily_limit",
  /** Max student-bot messages per user per course lifetime. */
  AI_STUDENT_LIFETIME_LIMIT: "ai_student_lifetime_limit",
  /** Max instructor-bot messages per user per course per day. */
  AI_INSTRUCTOR_DAILY_LIMIT: "ai_instructor_daily_limit",
  /** Max instructor-bot messages per user per day across all courses. */
  AI_INSTRUCTOR_GENERAL_DAILY_LIMIT: "ai_instructor_general_daily_limit",
  /** Max input tokens per outbound AI request message. */
  AI_MAX_INPUT_TOKENS_PER_MESSAGE: "ai_max_input_tokens_per_message",
  /** Max AI chatbot messages per user per minute. */
  AI_MAX_MESSAGES_PER_MINUTE: "ai_max_messages_per_minute",
  /** Max conversation history messages included as model context (last N). */
  AI_CHATBOT_MEMORY_MESSAGES: "ai_chatbot_memory_messages",
} as const;

export const AI_CHATBOT_DEFAULTS = {
  [AI_CHATBOT_SETTING_KEYS.AI_STUDENT_DAILY_LIMIT]: 30,
  [AI_CHATBOT_SETTING_KEYS.AI_STUDENT_LIFETIME_LIMIT]: 300,
  [AI_CHATBOT_SETTING_KEYS.AI_INSTRUCTOR_DAILY_LIMIT]: 50,
  [AI_CHATBOT_SETTING_KEYS.AI_INSTRUCTOR_GENERAL_DAILY_LIMIT]: 30,
  [AI_CHATBOT_SETTING_KEYS.AI_MAX_INPUT_TOKENS_PER_MESSAGE]: 4000,
  [AI_CHATBOT_SETTING_KEYS.AI_MAX_MESSAGES_PER_MINUTE]: 8,
  [AI_CHATBOT_SETTING_KEYS.AI_CHATBOT_MEMORY_MESSAGES]: 10,
} as const;

export type AiChatbotSettingKey = keyof typeof AI_CHATBOT_DEFAULTS;

/**
 * Read any chatbot limit setting, falling back to its seeded default.
 */
export function getAiChatbotLimit(
  key: AiChatbotSettingKey,
  fallback?: number
): Promise<number> {
  return getNumberSetting(key, fallback ?? AI_CHATBOT_DEFAULTS[key]);
}

/** Max student-bot messages per user per course per day. */
export async function getAiStudentDailyLimit(): Promise<number> {
  return getAiChatbotLimit(AI_CHATBOT_SETTING_KEYS.AI_STUDENT_DAILY_LIMIT);
}

/** Max student-bot messages per user per course lifetime. */
export async function getAiStudentLifetimeLimit(): Promise<number> {
  return getAiChatbotLimit(AI_CHATBOT_SETTING_KEYS.AI_STUDENT_LIFETIME_LIMIT);
}

/** Max instructor-bot messages per user per course per day. */
export async function getAiInstructorDailyLimit(): Promise<number> {
  return getAiChatbotLimit(AI_CHATBOT_SETTING_KEYS.AI_INSTRUCTOR_DAILY_LIMIT);
}

/** Max instructor-bot messages per user per day across all courses. */
export async function getAiInstructorGeneralDailyLimit(): Promise<number> {
  return getAiChatbotLimit(
    AI_CHATBOT_SETTING_KEYS.AI_INSTRUCTOR_GENERAL_DAILY_LIMIT
  );
}

/** Max input tokens per outbound AI request message. */
export async function getAiMaxInputTokensPerMessage(): Promise<number> {
  return getAiChatbotLimit(
    AI_CHATBOT_SETTING_KEYS.AI_MAX_INPUT_TOKENS_PER_MESSAGE
  );
}

/** Max AI chatbot messages per user per minute. */
export async function getAiMaxMessagesPerMinute(): Promise<number> {
  return getAiChatbotLimit(
    AI_CHATBOT_SETTING_KEYS.AI_MAX_MESSAGES_PER_MINUTE
  );
}

/** Max conversation history messages included as model context (last N). */
export async function getAiChatbotMemoryMessages(): Promise<number> {
  return getAiChatbotLimit(
    AI_CHATBOT_SETTING_KEYS.AI_CHATBOT_MEMORY_MESSAGES
  );
}