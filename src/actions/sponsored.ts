"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { can, getUserWithRoles } from "@/lib/authorization";
import { createWalletEntry } from "@/lib/services/wallet";
import { createAuditLog } from "@/lib/services/audit";
import { createNotification } from "@/lib/services/notification";
import { getNumberSetting } from "@/lib/services/settings";
import {
  purchaseSponsoredPlacementSchema,
  updateSponsoredRateSchema,
  type PurchaseSponsoredPlacementInput,
  type UpdateSponsoredRateInput,
} from "@/lib/validations/wallet";

// ─── Session Helpers ───────────────────────────────────

async function requireInstructorSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "instructor.analytics.view")) throw new Error("FORBIDDEN: Instructor role required");
  return { userId: session.user.id, user };
}

async function requireAdminSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "admin.sponsored.edit")) throw new Error("FORBIDDEN: Admin role required");
  return { userId: session.user.id, user };
}

// ─── Instructor: Purchase Sponsored Placement ──────────

export async function purchaseSponsoredPlacement(input: PurchaseSponsoredPlacementInput) {
  const { userId } = await requireInstructorSession();
  const parsed = purchaseSponsoredPlacementSchema.parse(input);

  // Verify course ownership
  const course = await db.course.findUnique({ where: { id: parsed.courseId } });
  if (!course) throw new Error("NOT_FOUND: Course not found");
  if (course.instructorId !== userId) throw new Error("FORBIDDEN: You can only sponsor your own courses");

  // Fetch rate from rate card (PlatformSetting), NOT hardcoded
  const rateCard = await db.sponsoredPlacementRate.findUnique({
    where: { sectionKey: parsed.sectionKey },
  });
  if (!rateCard || !rateCard.isActive) {
    throw new Error("NOT_FOUND: Sponsored placement rate not found or inactive");
  }

  const pricePerDay = Number(rateCard.pricePerDay);
  const totalCost = pricePerDay * parsed.days;

  // Fetch instructor's wallet
  const wallet = await db.wallet.findUnique({ where: { userId } });
  if (!wallet) throw new Error("NOT_FOUND: Wallet not found");

  const walletId = wallet.id;

  // Atomic transaction: debit wallet + create placement
  const result = await db.$transaction(async (tx) => {
    const currentWallet = await tx.wallet.findUnique({ where: { id: walletId } });
    if (!currentWallet) throw new Error("NOT_FOUND: Wallet not found");

    const currentBalance = Number(currentWallet.balance);
    if (currentBalance < totalCost) {
      throw new Error("INSUFFICIENT_BALANCE: Insufficient wallet balance for sponsored placement");
    }

    const newBalance = currentBalance - totalCost;

    const ledgerEntry = await tx.walletLedgerEntry.create({
      data: {
        walletId,
        amount: -totalCost,
        balanceAfter: newBalance,
        type: "SPONSORED_PLACEMENT",
        referenceType: "Course",
        referenceId: parsed.courseId,
        description: `Sponsored placement: ${parsed.days} days in ${parsed.sectionKey}`,
        createdByUserId: userId,
        reason: `Sponsored placement purchase: ${parsed.sectionKey} x ${parsed.days} days`,
      },
    });

    await tx.wallet.update({
      where: { id: walletId },
      data: { balance: newBalance },
    });

    const now = new Date();
    const endDate = new Date(now);
    endDate.setDate(endDate.getDate() + parsed.days);

    const placement = await tx.sponsoredPlacement.create({
      data: {
        courseId: parsed.courseId,
        homepageSection: parsed.sectionKey,
        startDate: now,
        endDate,
        costEntryId: ledgerEntry.id,
      },
    });

    return { placement, ledgerEntry };
  });

  await createAuditLog({
    actorUserId: userId,
    action: "sponsored.purchase",
    targetType: "SponsoredPlacement",
    targetId: result.placement.id,
    details: {
      courseId: parsed.courseId,
      sectionKey: parsed.sectionKey,
      days: parsed.days,
      pricePerDay,
      totalCost,
      ledgerEntryId: result.ledgerEntry.id,
    },
  });

  await createNotification({
    userId,
    type: "sponsored_placement_purchased",
    title: "Sponsored Placement Purchased",
    body: `Your course "${course.title}" has been sponsored for ${parsed.days} days in "${parsed.sectionKey}" at ${pricePerDay} EGP/day. Total: ${totalCost} EGP.`,
    link: "/dashboard/instructor/advertising",
  });

  return result.placement;
}

// ─── Admin: Update Sponsored Placement Rate ────────────

export async function updateSponsoredRate(input: UpdateSponsoredRateInput) {
  const { userId } = await requireAdminSession();
  const parsed = updateSponsoredRateSchema.parse(input);

  const rateCard = await db.sponsoredPlacementRate.upsert({
    where: { sectionKey: parsed.sectionKey },
    update: {
      pricePerDay: parsed.pricePerDay,
      isActive: parsed.isActive,
      updatedByUserId: userId,
    },
    create: {
      sectionKey: parsed.sectionKey,
      pricePerDay: parsed.pricePerDay,
      isActive: parsed.isActive,
      updatedByUserId: userId,
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "sponsored.rate.update",
    targetType: "SponsoredPlacementRate",
    targetId: rateCard.id,
    details: { sectionKey: parsed.sectionKey, pricePerDay: parsed.pricePerDay, isActive: parsed.isActive },
  });

  return rateCard;
}

// ─── Admin: List Sponsored Placement Rates ─────────────

export async function listSponsoredRates() {
  await requireAdminSession();
  return db.sponsoredPlacementRate.findMany({ orderBy: { sectionKey: "asc" } });
}

// ─── Public: Get Active Sponsored Rates ────────────────

export async function getActiveSponsoredRates() {
  return db.sponsoredPlacementRate.findMany({
    where: { isActive: true },
    orderBy: { sectionKey: "asc" },
  });
}

// ─── Admin: List All Sponsored Placements ───────────────

export async function listSponsoredPlacements() {
  await requireAdminSession();
  return db.sponsoredPlacement.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      course: { select: { id: true, title: true, slug: true } },
      costEntry: { select: { id: true, amount: true, type: true } },
    },
  });
}
