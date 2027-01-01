"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { can, getUserWithRoles } from "@/lib/authorization";
import { createWalletEntryTx, assertSufficientWithdrawableBalance, resolvePayoutSource } from "@/lib/services/wallet";
import { createAuditLog } from "@/lib/services/audit";
import { createNotification } from "@/lib/services/notification";
import { getNumberSetting } from "@/lib/services/settings";
import {
  payoutReviewSchema,
  requestPayoutSchema,
  payoutProcessingSchema,
  payoutCompletedSchema,
  payoutFailedSchema,
  type PayoutReviewInput,
  type PayoutProcessingInput,
  type PayoutCompletedInput,
  type PayoutFailedInput,
} from "@/lib/validations/wallet";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";

// ─── Session Helpers ───────────────────────────────────

async function requireEarnerSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "payout.request")) throw new Error("FORBIDDEN: Instructor or Affiliate role required");
  return { userId: session.user.id, user };
}

async function requireAdminSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "payout.approve")) throw new Error("FORBIDDEN: Admin role required");
  return { userId: session.user.id, user };
}

// ─── Instructor: Request Payout ────────────────────────

export async function requestPayout(input: { amount: number; paymentMethod: string; paymentDetails: string }) {
  const { userId } = await requireEarnerSession();
  const parsed = requestPayoutSchema.parse(input);

  const { allowed } = await checkRateLimit(`payout:${userId}`, RATE_LIMITS.PAYOUT);
  if (!allowed) throw new Error("RATE_LIMITED: Too many payout requests. Please wait.");

  const minAmount = await getNumberSetting("min_payout_amount_egp", 500);
  if (parsed.amount < minAmount) {
    throw new Error(`CONFLICT: Minimum payout amount is ${minAmount} EGP`);
  }

  const wallet = await db.wallet.findUnique({ where: { userId } });
  if (!wallet) throw new Error("NOT_FOUND: Wallet not found");

  // A pending payout has not debited the ledger yet, so withdrawable is
  // unchanged. Allow only one open request at a time to prevent a user from
  // over-subscribing their withdrawable cap with parallel requests (which would
  // leave a stuck, un-approvable payout).
  const pendingPayout = await db.payoutRequest.findFirst({
    where: { userId, status: "PENDING_APPROVAL" },
  });
  if (pendingPayout) {
    throw new Error(
      `CONFLICT: You already have a pending payout request for ${Number(pendingPayout.amount)} EGP. Wait for it to be reviewed before requesting another.`
    );
  }

  await assertSufficientWithdrawableBalance(wallet.id, parsed.amount);

  const slaDays = await getNumberSetting("payout_sla_days", 7);
  const dueBy = new Date();
  dueBy.setDate(dueBy.getDate() + slaDays);

  const payoutRequest = await db.payoutRequest.create({
    data: {
      userId,
      walletId: wallet.id,
      amount: parsed.amount,
      paymentMethod: parsed.paymentMethod,
      paymentDetails: parsed.paymentDetails,
      status: "PENDING_APPROVAL",
      source: await resolvePayoutSource(wallet.id),
      dueBy,
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "payout.request",
    targetType: "PayoutRequest",
    targetId: payoutRequest.id,
    details: { amount: parsed.amount, paymentMethod: parsed.paymentMethod, source: payoutRequest.source, dueBy: dueBy.toISOString() },
  });

  await createNotification({
    userId,
    type: "payout_requested",
    title: "Payout Requested",
    body: `Your payout request for ${parsed.amount} EGP has been submitted. You will be notified once it is reviewed.`,
    link: "/dashboard/wallet",
  });

  return { ...payoutRequest, amount: Number(payoutRequest.amount) };
}

// ─── Admin: Approve Payout Request ─────────────────────

export async function approvePayoutRequest(input: PayoutReviewInput) {
  const { userId: adminUserId } = await requireAdminSession();
  const parsed = payoutReviewSchema.parse(input);

  const payoutRequest = await db.payoutRequest.findUnique({
    where: { id: parsed.payoutRequestId },
  });
  if (!payoutRequest) throw new Error("NOT_FOUND: Payout request not found");
  if (payoutRequest.status !== "PENDING_APPROVAL") {
    throw new Error(`CONFLICT: Cannot approve ${payoutRequest.status} request`);
  }

  // Re-validate the withdrawable cap at approval time. The request was checked
  // when created, but the pool can shrink before approval (spending, an earlier
  // payout), and the wallet debits the pooled balance — so an admin must never
  // approve a payout that would cash out admin-granted funds.
  await assertSufficientWithdrawableBalance(payoutRequest.walletId, Number(payoutRequest.amount));

  // One transaction: claim the row conditionally, then debit. A second approval,
  // or two arriving together, finds nothing to claim and no money moves. The
  // ledger entry carries an idempotency key as a second line of defence.
  const debitEntry = await db.$transaction(async (tx) => {
    const claimed = await tx.payoutRequest.updateMany({
      where: { id: parsed.payoutRequestId, status: "PENDING_APPROVAL" },
      data: {
        status: "APPROVED",
        reviewedByUserId: adminUserId,
        reviewedAt: new Date(),
      },
    });

    if (claimed.count === 0) {
      const current = await tx.payoutRequest.findUnique({
        where: { id: parsed.payoutRequestId },
        select: { status: true },
      });
      throw new Error(`CONFLICT: Cannot approve ${current?.status ?? "unknown"} request`);
    }

    return createWalletEntryTx(tx, {
      walletId: payoutRequest.walletId,
      amount: -Number(payoutRequest.amount),
      type: "PAYOUT",
      description: `Payout processed for request`,
      referenceType: "PayoutRequest",
      referenceId: payoutRequest.id,
      createdByUserId: adminUserId,
      reason: `Payout approved by admin`,
      idempotencyKey: `payout:${payoutRequest.id}`,
    });
  });

  await createAuditLog({
    actorUserId: adminUserId,
    action: "payout.approve",
    targetType: "PayoutRequest",
    targetId: parsed.payoutRequestId,
    details: { amount: Number(payoutRequest.amount), userId: payoutRequest.userId, debitEntryId: debitEntry.id },
  });

  await createNotification({
    userId: payoutRequest.userId,
    type: "payout_approved",
    title: "Payout Approved",
    body: `Your payout request for ${Number(payoutRequest.amount)} EGP has been approved. The amount has been debited from your wallet.`,
    link: "/dashboard/wallet",
  });

  return {
    payoutRequest: { ...payoutRequest, amount: Number(payoutRequest.amount) },
    debitEntry: { ...debitEntry, amount: Number(debitEntry.amount), balanceAfter: Number(debitEntry.balanceAfter) },
  };
}

// ─── Admin: Payout Lifecycle ───────────────────────────
// Approval debits the wallet before any money moves in the real world, so these
// three actions record what actually happened to the transfer. Without them a
// failed transfer leaves a debit with no matching payment and nowhere to say so.

export async function markPayoutProcessing(input: PayoutProcessingInput) {
  const { userId: adminUserId } = await requireAdminSession();
  const parsed = payoutProcessingSchema.parse(input);

  const request = await db.payoutRequest.findUnique({ where: { id: parsed.payoutRequestId } });
  if (!request) throw new Error("NOT_FOUND: Payout request not found");

  const claimed = await db.payoutRequest.updateMany({
    where: { id: parsed.payoutRequestId, status: "APPROVED" },
    data: {
      status: "PROCESSING",
      ...(parsed.transferReference ? { transferReference: parsed.transferReference } : {}),
    },
  });
  if (claimed.count === 0) {
    throw new Error(`CONFLICT: Cannot move a ${request.status} request to PROCESSING`);
  }

  await createAuditLog({
    actorUserId: adminUserId,
    action: "payout.processing",
    targetType: "PayoutRequest",
    targetId: parsed.payoutRequestId,
    details: { amount: Number(request.amount), userId: request.userId, transferReference: parsed.transferReference ?? null },
  });

  await createNotification({
    userId: request.userId,
    type: "payout_processing",
    title: "Payout In Progress",
    body: `Your payout request for ${Number(request.amount)} EGP is being transferred.`,
    link: "/dashboard/wallet",
  });

  return { id: parsed.payoutRequestId, status: "PROCESSING" as const };
}

export async function markPayoutCompleted(input: PayoutCompletedInput) {
  const { userId: adminUserId } = await requireAdminSession();
  const parsed = payoutCompletedSchema.parse(input);

  const request = await db.payoutRequest.findUnique({ where: { id: parsed.payoutRequestId } });
  if (!request) throw new Error("NOT_FOUND: Payout request not found");

  const claimed = await db.payoutRequest.updateMany({
    where: { id: parsed.payoutRequestId, status: { in: ["APPROVED", "PROCESSING"] } },
    data: {
      status: "COMPLETED",
      transferReference: parsed.transferReference,
      completedAt: new Date(),
    },
  });
  if (claimed.count === 0) {
    throw new Error(`CONFLICT: Cannot complete a ${request.status} request`);
  }

  await createAuditLog({
    actorUserId: adminUserId,
    action: "payout.completed",
    targetType: "PayoutRequest",
    targetId: parsed.payoutRequestId,
    details: { amount: Number(request.amount), userId: request.userId, transferReference: parsed.transferReference },
  });

  await createNotification({
    userId: request.userId,
    type: "payout_completed",
    title: "Payout Sent",
    body: `Your payout of ${Number(request.amount)} EGP has been transferred. Reference: ${parsed.transferReference}.`,
    link: "/dashboard/wallet",
  });

  return { id: parsed.payoutRequestId, status: "COMPLETED" as const };
}

export async function markPayoutFailed(input: PayoutFailedInput) {
  const { userId: adminUserId } = await requireAdminSession();
  const parsed = payoutFailedSchema.parse(input);

  const request = await db.payoutRequest.findUnique({ where: { id: parsed.payoutRequestId } });
  if (!request) throw new Error("NOT_FOUND: Payout request not found");

  // The debit already happened at approval. Recording a failure puts the money back
  // in the same transaction, so the wallet and the record can never disagree.
  await db.$transaction(async (tx) => {
    const claimed = await tx.payoutRequest.updateMany({
      where: { id: parsed.payoutRequestId, status: { in: ["APPROVED", "PROCESSING"] } },
      data: {
        status: "REJECTED",
        failureReason: parsed.reason,
        reviewedByUserId: adminUserId,
        reviewedAt: new Date(),
      },
    });

    if (claimed.count === 0) {
      throw new Error(`CONFLICT: Cannot mark a ${request.status} request as failed`);
    }

    await createWalletEntryTx(tx, {
      walletId: request.walletId,
      amount: Number(request.amount),
      type: "PAYOUT",
      description: "Payout reversed: transfer failed",
      referenceType: "PayoutRequest",
      referenceId: request.id,
      createdByUserId: adminUserId,
      reason: parsed.reason,
      idempotencyKey: `payout-reversal:${request.id}`,
    });
  });

  await createAuditLog({
    actorUserId: adminUserId,
    action: "payout.failed",
    targetType: "PayoutRequest",
    targetId: parsed.payoutRequestId,
    details: { amount: Number(request.amount), userId: request.userId, reason: parsed.reason },
  });

  await createNotification({
    userId: request.userId,
    type: "payout_failed",
    title: "Payout Failed",
    body: `Your payout of ${Number(request.amount)} EGP could not be transferred and the amount is back in your wallet. Reason: ${parsed.reason}`,
    link: "/dashboard/wallet",
  });

  return { id: parsed.payoutRequestId, status: "REJECTED" as const };
}

// ─── Admin: Reject Payout Request ──────────────────────

export async function rejectPayoutRequest(input: PayoutReviewInput) {
  const { userId: adminUserId } = await requireAdminSession();
  const parsed = payoutReviewSchema.parse(input);

  if (!parsed.reason) throw new Error("VALIDATION: Rejection reason is required");

  const payoutRequest = await db.payoutRequest.findUnique({
    where: { id: parsed.payoutRequestId },
  });
  if (!payoutRequest) throw new Error("NOT_FOUND: Payout request not found");
  if (payoutRequest.status !== "PENDING_APPROVAL") {
    throw new Error(`CONFLICT: Cannot reject ${payoutRequest.status} request`);
  }

  const rejected = await db.payoutRequest.updateMany({
    where: { id: parsed.payoutRequestId, status: "PENDING_APPROVAL" },
    data: {
      status: "REJECTED",
      reviewedByUserId: adminUserId,
      rejectionReason: parsed.reason,
      reviewedAt: new Date(),
    },
  });
  if (rejected.count === 0) {
    throw new Error(`CONFLICT: Cannot reject ${payoutRequest.status} request`);
  }

  await createAuditLog({
    actorUserId: adminUserId,
    action: "payout.reject",
    targetType: "PayoutRequest",
    targetId: parsed.payoutRequestId,
    details: { amount: Number(payoutRequest.amount), userId: payoutRequest.userId, reason: parsed.reason },
  });

  await createNotification({
    userId: payoutRequest.userId,
    type: "payout_rejected",
    title: "Payout Rejected",
    body: `Your payout request for ${Number(payoutRequest.amount)} EGP has been rejected. Reason: ${parsed.reason}`,
    link: "/dashboard/wallet",
  });

  return { ...payoutRequest, amount: Number(payoutRequest.amount) };
}

// ─── Admin: List Pending Payout Requests ───────────────

export async function getPendingPayoutRequests() {
  await requireAdminSession();
  const requests = await db.payoutRequest.findMany({
    where: { status: "PENDING_APPROVAL" },
    orderBy: { createdAt: "asc" },
    include: { user: { select: { id: true, name: true, email: true, username: true } } },
  });
  return requests.map((r) => ({ ...r, amount: Number(r.amount) }));
}

// ─── Instructor: Get Own Payout Requests ───────────────

export async function getMyPayoutRequests() {
  const { userId } = await requireEarnerSession();
  const requests = await db.payoutRequest.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
  });
  return requests.map((r) => ({ ...r, amount: Number(r.amount) }));
}
