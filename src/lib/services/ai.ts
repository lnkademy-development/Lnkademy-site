import { db } from "@/lib/db";
import {
  getBooleanSetting,
  getNumberSetting,
  getStringSetting,
} from "@/lib/services/settings";
import { isFeatureEnabled } from "@/lib/services/feature-flags";

// ─── Platform Setting Keys ──────────────────────────────

export const AI_SETTING_KEYS = {
  /** Master switch — when false, ALL course AI features are disabled. */
  AI_ENABLED: "ai_enabled",
  /** Instructors may toggle AI assistant per-course. */
  AI_INSTRUCTOR_TOGGLE: "ai_instructor_toggle",
  /** Students see AI assistant UI in the player. */
  AI_STUDENT_VISIBLE: "ai_student_visible",
  /** Connected AI provider name (empty string = not connected). */
  AI_PROVIDER: "ai_provider",
  /** Daily message limit per user across all courses. */
  AI_DAILY_MSG_LIMIT: "ai_daily_msg_limit",
} as const;

// ─── Global Guards ───────────────────────────────────────

/** Master switch — when false, every AI function returns disabled. */
export async function isGloballyEnabled(): Promise<boolean> {
  const flagOn = await isFeatureEnabled("course_ai_assistant");
  const settingOn = await getBooleanSetting(AI_SETTING_KEYS.AI_ENABLED, true);
  return flagOn && settingOn;
}

/** Can instructors toggle AI per-course? */
export async function isInstructorAiAllowed(): Promise<boolean> {
  if (!(await isGloballyEnabled())) return false;
  return getBooleanSetting(AI_SETTING_KEYS.AI_INSTRUCTOR_TOGGLE, true);
}

/** Is the AI assistant UI visible to enrolled students? */
export async function isAiShownOnCourses(): Promise<boolean> {
  if (!(await isGloballyEnabled())) return false;
  return getBooleanSetting(AI_SETTING_KEYS.AI_STUDENT_VISIBLE, true);
}

/** Which AI provider is connected? Empty string = none. */
export async function getAiProvider(): Promise<string> {
  return getStringSetting(AI_SETTING_KEYS.AI_PROVIDER, "");
}

/** Daily message limit per user across all courses (default 20). */
export async function getDailyMessageLimit(): Promise<number> {
  return getNumberSetting(AI_SETTING_KEYS.AI_DAILY_MSG_LIMIT, 20);
}

// ─── Course-Level Checks ─────────────────────────────────

/**
 * Does this course qualify for AI? (global switch + minimum price)
 * Does NOT require aiAssistantEnabled — that's for the learning UI panel.
 */
export async function isCourseAiQualifying(courseId: string): Promise<boolean> {
  if (!(await isGloballyEnabled())) return false;

  const course = await db.course.findUnique({
    where: { id: courseId },
    select: { price: true },
  });
  const price = Number(course?.price ?? 0);
  if (price < 200) return false;
  return true;
}

/**
 * Does this course have AI fully enabled? (global + instructor toggle + qualifying)
 * Used by the learning area AI chat panel.
 */
export async function isCourseAiEnabled(courseId: string): Promise<boolean> {
  if (!(await isGloballyEnabled())) return false;
  if (!(await isInstructorAiAllowed())) return false;

  const course = await db.course.findUnique({
    where: { id: courseId },
    select: { aiAssistantEnabled: true, price: true },
  });
  if (!course?.aiAssistantEnabled) return false;
  const price = Number(course.price ?? 0);
  if (price < 200) return false;
  return true;
}

// ─── Entitlement Checks ──────────────────────────────────

/**
 * Does the user have an AI entitlement for this course? (permanent, no expiry)
 */
export async function getActiveAiEntitlement(userId: string, courseId: string) {
  return db.courseAiEntitlement.findFirst({
    where: { userId, courseId },
  });
}

/**
 * Simple boolean: does the user have an AI entitlement?
 */
export async function hasAiEntitlement(
  userId: string,
  courseId: string,
): Promise<boolean> {
  const entitlement = await getActiveAiEntitlement(userId, courseId);
  return entitlement !== null;
}

/**
 * Is the user eligible for AI on this course?
 * Owner (instructor) always has access. Students with a purchased entitlement always have access.
 * The aiAssistantEnabled flag only controls the UI panel visibility, not entitlement.
 */
export async function isUserAiEligible(
  userId: string,
  courseId: string,
): Promise<{ eligible: boolean; reason: string }> {
  if (!(await isGloballyEnabled())) {
    return { eligible: false, reason: "AI is disabled platform-wide" };
  }

  if (!(await isCourseAiQualifying(courseId))) {
    return { eligible: false, reason: "AI not available for this course" };
  }

  const provider = await getAiProvider();
  if (!provider) {
    return { eligible: false, reason: "AI provider not connected" };
  }

  const course = await db.course.findUnique({
    where: { id: courseId },
    select: { instructorId: true },
  });
  if (course?.instructorId === userId) {
    return { eligible: true, reason: "course_owner" };
  }

  const entitlement = await getActiveAiEntitlement(userId, courseId);
  if (!entitlement) {
    return { eligible: false, reason: "No active AI entitlement" };
  }

  return { eligible: true, reason: "active_entitlement" };
}

// ─── Daily Message Usage ─────────────────────────────────

/**
 * Get the number of AI messages the user has sent today (across all courses).
 */
export async function getDailyMessagesUsedToday(userId: string): Promise<number> {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const usage = await db.aiDailyUsage.findUnique({
    where: { userId_date: { userId, date: today } },
  });
  return usage?.messageCount ?? 0;
}

/**
 * Increment the daily message counter for a user. Returns the new count.
 */
export async function incrementDailyMessageCount(userId: string): Promise<number> {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const usage = await db.aiDailyUsage.upsert({
    where: { userId_date: { userId, date: today } },
    create: { userId, date: today, messageCount: 1 },
    update: { messageCount: { increment: 1 } },
  });
  return usage.messageCount;
}

/**
 * Check if user has hit their daily message limit.
 */
export async function hasHitDailyLimit(userId: string): Promise<{ hit: boolean; used: number; limit: number }> {
  const [used, limit] = await Promise.all([
    getDailyMessagesUsedToday(userId),
    getDailyMessageLimit(),
  ]);
  return { hit: used >= limit, used, limit };
}

// ─── Pricing ─────────────────────────────────────────────

export interface AiPriceOption {
  ruleId: string;
  label: string;
  price: number;
  minHours: number;
  maxHours: number | null;
}

/**
 * Get available AI pricing options for a course, based on its estimatedHours.
 * Returns empty array if no rules match.
 */
export async function getAiPricingForCourse(
  courseId: string,
): Promise<AiPriceOption[]> {
  if (!(await isGloballyEnabled())) return [];

  const course = await db.course.findUnique({
    where: { id: courseId },
    select: { estimatedHours: true },
  });
  // If no estimated hours, default to 0 so rules with minHours=0 still match
  const hours = course?.estimatedHours ?? 0;

  const rules = await db.aiPricingRule.findMany({
    where: {
      isActive: true,
      minHours: { lte: hours },
      OR: [
        { maxHours: null },
        { maxHours: { gte: hours } },
      ],
    },
    orderBy: [{ sortOrder: "asc" }, { minHours: "asc" }],
  });

  return rules.map((r) => ({
    ruleId: r.id,
    label: r.label,
    price: Number(r.price),
    minHours: r.minHours,
    maxHours: r.maxHours,
  }));
}

// ─── Transcript ──────────────────────────────────────────

export interface CourseTranscriptInfo {
  id: string;
  courseId: string;
  language: string;
  transcript: string;
  segments: unknown;
  processingStatus: string;
  source: string;
}

/**
 * Get the transcript for a course (latest, matching language).
 * Returns null if no transcript exists or AI is disabled.
 */
export async function getTranscriptForCourse(
  courseId: string,
  language: string = "EN",
): Promise<CourseTranscriptInfo | null> {
  if (!(await isCourseAiEnabled(courseId))) return null;

  const t = await db.courseTranscript.findFirst({
    where: { courseId, language: language as "EN" | "AR" },
    orderBy: { updatedAt: "desc" },
  });
  if (!t) return null;

  return {
    id: t.id,
    courseId: t.courseId,
    language: t.language,
    transcript: t.transcript,
    segments: t.segments,
    processingStatus: t.processingStatus,
    source: t.source,
  };
}

// ─── AI Chat ─────────────────────────────────────────────

export interface AiChatMessage {
  role: "user" | "assistant";
  content: string;
}

/**
 * Send a message to the AI tutor for a given course.
 * Checks eligibility and daily message limit before processing.
 */
export async function chatWithCourseAi(
  userId: string,
  courseId: string,
  messages: AiChatMessage[],
): Promise<{ reply: string; usageTokens: number; dailyUsed: number; dailyLimit: number }> {
  // Enforce every kill switch server-side, not just in the UI: global switch,
  // platform instructor toggle, the course's aiAssistantEnabled flag, and the
  // minimum price. A client cannot bypass a disabled course by calling the
  // Server Action directly.
  if (!(await isCourseAiEnabled(courseId))) {
    throw new Error("FORBIDDEN: AI assistant is disabled for this course");
  }

  const eligibility = await isUserAiEligible(userId, courseId);
  if (!eligibility.eligible) {
    throw new Error(`FORBIDDEN: ${eligibility.reason}`);
  }

  if (
    eligibility.reason !== "course_owner" &&
    !(await isAiShownOnCourses())
  ) {
    throw new Error("FORBIDDEN: AI assistant is not visible to students");
  }

  const limitCheck = await hasHitDailyLimit(userId);
  if (limitCheck.hit) {
    throw new Error(
      `DAILY_LIMIT: You've reached your daily AI limit (${limitCheck.limit} messages). Try again tomorrow.`
    );
  }

  const provider = await getAiProvider();
  if (!provider) {
    const newCount = await incrementDailyMessageCount(userId);
    return {
      reply:
        "AI tutor is not yet available. The platform administrator needs to connect an AI provider in Settings.",
      usageTokens: 0,
      dailyUsed: newCount,
      dailyLimit: limitCheck.limit,
    };
  }

  // TODO: Wire real AI provider here
  const newCount = await incrementDailyMessageCount(userId);
  return {
    reply:
      "AI tutor is configured but not yet connected to a live provider. This feature is coming soon.",
    usageTokens: 0,
    dailyUsed: newCount,
    dailyLimit: limitCheck.limit,
  };
}
