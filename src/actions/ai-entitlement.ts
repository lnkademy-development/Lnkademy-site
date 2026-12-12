"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { can, getUserWithRoles } from "@/lib/authorization";
import { createAuditLog } from "@/lib/services/audit";
import { createNotification } from "@/lib/services/notification";
import { createWalletEntryTx } from "@/lib/services/wallet";
import {
  isGloballyEnabled,
  isCourseAiQualifying,
  isCourseAiEnabled,
  getAiPricingForCourse,
  hasAiEntitlement,
} from "@/lib/services/ai";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2002"
  );
}

// ─── Session Helper ──────────────────────────────────────

async function requireStudentSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "enrollment.create"))
    throw new Error("FORBIDDEN: Student role required");
  return { userId: session.user.id, user };
}

// ─── Get AI Add-On Options for a Course ───────────────────

export interface AiAddOnOption {
  ruleId: string;
  label: string;
  price: number;
}

/**
 * Returns available AI pricing options for a course.
 * Returns empty array if AI add-on is not available.
 */
export async function getAiAddOnOptions(
  courseId: string,
): Promise<AiAddOnOption[]> {
  try {
    const session = await auth.api.getSession({ headers: await headers() });
    if (!session?.user?.id) return [];

    if (!(await isGloballyEnabled())) return [];

    const course = await db.course.findUnique({
      where: { id: courseId },
      select: { price: true },
    });
    const price = Number(course?.price ?? 0);
    if (price < 200) return [];

    // Respect the per-course instructor toggle and the platform instructor
    // switch before offering the add-on at all.
    if (!(await isCourseAiEnabled(courseId))) return [];

    if (await hasAiEntitlement(session.user.id, courseId)) return [];

    return getAiPricingForCourse(courseId);
  } catch (e) {
    console.error("getAiAddOnOptions error:", e);
    return [];
  }
}

// ─── Purchase AI Add-On ───────────────────────────────────

export async function purchaseAiEntitlement(input: {
  courseId: string;
  ruleId: string;
}) {
  const { userId } = await requireStudentSession();

  if (!(await isCourseAiQualifying(input.courseId))) {
    throw new Error("FORBIDDEN: Course does not qualify for AI (minimum 200 LE required)");
  }

  // Server-side kill switch: global enable, platform instructor toggle, and
  // the course's own aiAssistantEnabled flag must all be on before money moves.
  if (!(await isCourseAiEnabled(input.courseId))) {
    throw new Error("FORBIDDEN: AI assistant is disabled for this course");
  }

  const { allowed } = await checkRateLimit(
    `ai-purchase:${userId}`,
    RATE_LIMITS.ENROLL,
  );
  if (!allowed)
    throw new Error("RATE_LIMITED: Too many requests. Please wait.");

  // Check existing entitlement
  if (await hasAiEntitlement(userId, input.courseId)) {
    throw new Error("CONFLICT: AI entitlement already active for this course");
  }

  // Validate pricing rule
  const rule = await db.aiPricingRule.findUnique({
    where: { id: input.ruleId },
  });
  if (!rule || !rule.isActive) {
    throw new Error("NOT_FOUND: Pricing rule not found or inactive");
  }

  // Validate rule matches course
  const course = await db.course.findUnique({
    where: { id: input.courseId },
    select: { estimatedHours: true, title: true, instructorId: true, price: true },
  });
  if (!course) throw new Error("NOT_FOUND: Course not found");

  // AI requires minimum 200 LE course price
  const coursePrice = Number(course.price ?? 0);
  if (coursePrice < 200) {
    throw new Error("FORBIDDEN: AI is only available for courses priced at least 200 LE");
  }

  const hours = course.estimatedHours ?? 0;
  if (hours < rule.minHours) {
    throw new Error("CONFLICT: Course too short for this AI tier");
  }
  if (rule.maxHours !== null && hours > rule.maxHours) {
    throw new Error("CONFLICT: Course too long for this AI tier");
  }

  const price = Number(rule.price);

  // Free entitlement (price = 0)
  if (price === 0) {
    let entitlement;
    try {
      entitlement = await db.courseAiEntitlement.create({
        data: {
          userId,
          courseId: input.courseId,
        },
      });
    } catch (error) {
      // Lost the unique (userId, courseId) race — the other request won.
      if (isUniqueConstraintError(error)) {
        throw new Error("CONFLICT: AI entitlement already active for this course");
      }
      throw error;
    }

    await createAuditLog({
      actorUserId: userId,
      action: "ai_entitlement.create",
      targetType: "CourseAiEntitlement",
      targetId: entitlement.id,
      details: {
        courseId: input.courseId,
        price: 0,
      },
    });

    await createNotification({
      userId,
      type: "ai_entitlement_activated",
      title: "AI Assistant Activated",
      body: `AI tutor for "${course.title}" is now active. No time limit — access is permanent.`,
      link: `/courses/${input.courseId}/learn/ai`,
    });

    return entitlement;
  }

  // Paid entitlement — wallet debit. The balance read/update and the
  // entitlement insert share one transaction and the wallet is locked via
  // createWalletEntryTx, so concurrent purchases cannot double-spend the same
  // balance. A duplicate entitlement insert rolls the debit back (P2002).
  const wallet = await db.wallet.findUnique({ where: { userId } });
  if (!wallet) throw new Error("NOT_FOUND: Wallet not found");

  let result: { entitlement: { id: string }; ledgerEntry: { id: string } };
  try {
    result = await db.$transaction(async (tx) => {
      const ledgerEntry = await createWalletEntryTx(tx, {
        walletId: wallet.id,
        amount: -price,
        type: "AI_ENTITLEMENT",
        referenceType: "Course",
        referenceId: input.courseId,
        description: `AI Assistant: ${rule.label} for "${course.title}"`,
        createdByUserId: userId,
        reason: `AI entitlement purchase: ${rule.label}`,
      });

      const entitlement = await tx.courseAiEntitlement.create({
        data: {
          userId,
          courseId: input.courseId,
          pricePaid: price,
          ledgerEntryId: ledgerEntry.id,
        },
      });

      return { entitlement, ledgerEntry };
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new Error("CONFLICT: AI entitlement already active for this course");
    }
    if (
      error instanceof Error &&
      /insufficient wallet balance/i.test(error.message)
    ) {
      throw new Error("INSUFFICIENT_BALANCE: Insufficient wallet balance");
    }
    throw error;
  }

  await createAuditLog({
    actorUserId: userId,
    action: "ai_entitlement.purchase",
    targetType: "CourseAiEntitlement",
    targetId: result.entitlement.id,
    details: {
      courseId: input.courseId,
      price,
      ruleId: input.ruleId,
      walletDebitEntryId: result.ledgerEntry.id,
    },
  });

  await createNotification({
    userId,
    type: "ai_entitlement_purchased",
    title: "AI Assistant Purchased",
    body: `AI tutor for "${course.title}" is now active (${rule.label}). No time limit — access is permanent.`,
    link: `/courses/${input.courseId}/learn/ai`,
  });

  return result.entitlement;
}

// ─── Get Own AI Entitlements ──────────────────────────────

export async function getMyAiEntitlements() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");

  const entitlements = await db.courseAiEntitlement.findMany({
    where: { userId: session.user.id },
    include: {
      course: {
        select: { id: true, title: true, slug: true, thumbnailUrl: true },
      },
    },
    orderBy: { purchasedAt: "desc" },
  });

  return entitlements.map((e) => ({
    id: e.id,
    courseId: e.courseId,
    course: e.course,
    purchasedAt: e.purchasedAt,
    pricePaid: Number(e.pricePaid ?? 0),
  }));
}
