"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { can, getUserWithRoles } from "@/lib/authorization";
import { createAuditLog } from "@/lib/services/audit";
import { createNotification } from "@/lib/services/notification";
import { createWalletEntry } from "@/lib/services/wallet";
import {
  isGloballyEnabled,
  isAiUsable,
  isCourseAiQualifying,
  getAiPricingForCourse,
  hasAiEntitlement,
} from "@/lib/services/ai";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";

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

    // No provider means no tutor: do not offer what cannot answer.
    if (!(await isAiUsable())) return [];

    const course = await db.course.findUnique({
      where: { id: courseId },
      select: { price: true },
    });
    const price = Number(course?.price ?? 0);
    if (price < 200) return [];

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

  // Checked before anything is charged: with no provider connected the tutor
  // answers "coming soon", so the add-on must not be sellable.
  if (!(await isAiUsable())) {
    throw new Error("UNAVAILABLE: The AI tutor is not available yet, so it cannot be purchased.");
  }

  if (!(await isCourseAiQualifying(input.courseId))) {
    throw new Error("FORBIDDEN: Course does not qualify for AI (minimum 200 LE required)");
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
    const entitlement = await db.courseAiEntitlement.create({
      data: {
        userId,
        courseId: input.courseId,
      },
    });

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

  // Paid entitlement — wallet debit
  const wallet = await db.wallet.findUnique({ where: { userId } });
  if (!wallet) throw new Error("NOT_FOUND: Wallet not found");

  const result = await db.$transaction(async (tx) => {
    const currentWallet = await tx.wallet.findUnique({
      where: { id: wallet.id },
    });
    if (!currentWallet) throw new Error("NOT_FOUND: Wallet not found");

    const currentBalance = Number(currentWallet.balance);
    if (currentBalance < price) {
      throw new Error("INSUFFICIENT_BALANCE: Insufficient wallet balance");
    }

    const newBalance = currentBalance - price;

    const ledgerEntry = await tx.walletLedgerEntry.create({
      data: {
        walletId: wallet.id,
        amount: -price,
        balanceAfter: newBalance,
        type: "AI_ENTITLEMENT",
        referenceType: "Course",
        referenceId: input.courseId,
        description: `AI Assistant: ${rule.label} for "${course.title}"`,
        createdByUserId: userId,
        reason: `AI entitlement purchase: ${rule.label}`,
      },
    });

    await tx.wallet.update({
      where: { id: wallet.id },
      data: { balance: newBalance },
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
