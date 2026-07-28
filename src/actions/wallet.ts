"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { can, getUserWithRoles, type UserWithRoles } from "@/lib/authorization";
import { createWalletEntry, getWalletBalance } from "@/lib/services/wallet";
import { createAuditLog } from "@/lib/services/audit";
import { createNotification } from "@/lib/services/notification";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import {
  topUpRequestSchema,
  approveTopUpSchema,
  rejectTopUpSchema,
  adminCreditSchema,
  type TopUpRequestInput,
  type AdminCreditInput,
} from "@/lib/validations/wallet";
import type { Prisma } from "@prisma/client";

// ─── Session Helpers ───────────────────────────────────

async function requireStudentSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "wallet.topup.request")) throw new Error("FORBIDDEN: Student role required");
  return { userId: session.user.id, user };
}

async function requireAdminSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "wallet.topup.approve")) throw new Error("FORBIDDEN: Admin role required");
  return { userId: session.user.id, user };
}

// ─── Student: Submit Top-Up Request ────────────────────

export async function submitTopUpRequest(input: TopUpRequestInput) {
  const { userId } = await requireStudentSession();
  const parsed = topUpRequestSchema.parse(input);

  const { allowed } = await checkRateLimit(`topUp:${userId}`, RATE_LIMITS.TOP_UP);
  if (!allowed) throw new Error("RATE_LIMITED: Too many top-up requests. Please wait.");

  // Find the student's wallet
  const wallet = await db.wallet.findUnique({ where: { userId } });
  if (!wallet) throw new Error("NOT_FOUND: Wallet not found for user");

  // Create the top-up request in PENDING_APPROVAL
  const topUpRequest = await db.topUpRequest.create({
    data: {
      userId,
      walletId: wallet.id,
      amount: parsed.amount,
      paymentMethod: parsed.paymentMethod,
      transactionRef: parsed.transactionRef,
      receiptUrl: parsed.receiptUrl,
      status: "PENDING_APPROVAL",
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "wallet.topup.request",
    targetType: "TopUpRequest",
    targetId: topUpRequest.id,
    details: {
      amount: parsed.amount,
      paymentMethod: parsed.paymentMethod,
      transactionRef: parsed.transactionRef,
    },
  });

  return topUpRequest;
}

// ─── Admin: Approve Top-Up Request ─────────────────────

export async function approveTopUpRequest(input: { topUpRequestId: string }) {
  const { userId: adminUserId } = await requireAdminSession();
  const parsed = approveTopUpSchema.parse(input);

  // Fetch the top-up request
  const topUpRequest = await db.topUpRequest.findUnique({
    where: { id: parsed.topUpRequestId },
    include: { wallet: true },
  });
  if (!topUpRequest) throw new Error("NOT_FOUND: Top-up request not found");
  if (topUpRequest.status !== "PENDING_APPROVAL") {
    throw new Error(`CONFLICT: Cannot approve ${topUpRequest.status} request — must be PENDING_APPROVAL`);
  }

  // Credit wallet via transactional service (creates ledger entry + updates balance atomically)
  const ledgerEntry = await createWalletEntry({
    walletId: topUpRequest.walletId,
    amount: Number(topUpRequest.amount),
    type: "TOP_UP",
    description: `Top-up approved — ${topUpRequest.paymentMethod} (ref: ${topUpRequest.transactionRef})`,
    referenceType: "TopUpRequest",
    referenceId: topUpRequest.id,
    createdByUserId: adminUserId,
    reason: `Approved by admin`,
  });

  // Update top-up request status
  await db.topUpRequest.update({
    where: { id: parsed.topUpRequestId },
    data: {
      status: "APPROVED",
      reviewedByUserId: adminUserId,
      reviewedAt: new Date(),
    },
  });

  // Audit log
  await createAuditLog({
    actorUserId: adminUserId,
    action: "wallet.topup.approve",
    targetType: "TopUpRequest",
    targetId: parsed.topUpRequestId,
    details: {
      amount: Number(topUpRequest.amount),
      userId: topUpRequest.userId,
      ledgerEntryId: ledgerEntry.id,
    },
  });

  // Notification to the student
  await createNotification({
    userId: topUpRequest.userId,
    type: "topup_approved",
    title: "Top-Up Approved",
    body: `Your top-up request for ${Number(topUpRequest.amount)} EGP has been approved. The amount has been credited to your wallet.`,
    link: "/dashboard/wallet",
  });

  return { topUpRequest, ledgerEntry };
}

// ─── Admin: Reject Top-Up Request ──────────────────────

export async function rejectTopUpRequest(input: { topUpRequestId: string; reason: string }) {
  const { userId: adminUserId } = await requireAdminSession();
  const parsed = rejectTopUpSchema.parse(input);

  // Fetch the top-up request
  const topUpRequest = await db.topUpRequest.findUnique({
    where: { id: parsed.topUpRequestId },
  });
  if (!topUpRequest) throw new Error("NOT_FOUND: Top-up request not found");
  if (topUpRequest.status !== "PENDING_APPROVAL") {
    throw new Error(`CONFLICT: Cannot reject ${topUpRequest.status} request — must be PENDING_APPROVAL`);
  }

  // Update status — ZERO ledger entries created
  await db.topUpRequest.update({
    where: { id: parsed.topUpRequestId },
    data: {
      status: "REJECTED",
      reviewedByUserId: adminUserId,
      rejectionReason: parsed.reason,
      reviewedAt: new Date(),
    },
  });

  // Audit log
  await createAuditLog({
    actorUserId: adminUserId,
    action: "wallet.topup.reject",
    targetType: "TopUpRequest",
    targetId: parsed.topUpRequestId,
    details: {
      amount: Number(topUpRequest.amount),
      userId: topUpRequest.userId,
      reason: parsed.reason,
    },
  });

  // Notification to the student
  await createNotification({
    userId: topUpRequest.userId,
    type: "topup_rejected",
    title: "Top-Up Rejected",
    body: `Your top-up request for ${Number(topUpRequest.amount)} EGP has been rejected. Reason: ${parsed.reason}`,
    link: "/dashboard/wallet",
  });

  return topUpRequest;
}

// ─── Admin: Direct Wallet Credit ───────────────────────

export async function adminDirectCredit(input: AdminCreditInput) {
  const { userId: adminUserId } = await requireAdminSession();
  const parsed = adminCreditSchema.parse(input);

  const { allowed } = await checkRateLimit(`adminCredit:${adminUserId}`, RATE_LIMITS.ADMIN_CREDIT);
  if (!allowed) throw new Error("RATE_LIMITED: Too many credit operations. Please wait.");

  // Find the target user's wallet
  const wallet = await db.wallet.findUnique({ where: { userId: parsed.userId } });
  if (!wallet) throw new Error("NOT_FOUND: Wallet not found for target user");

  // Credit wallet via transactional service
  const ledgerEntry = await createWalletEntry({
    walletId: wallet.id,
    amount: parsed.amount,
    type: "ADMIN_ADJUSTMENT",
    description: `Admin direct credit: ${parsed.reason}`,
    createdByUserId: adminUserId,
    reason: parsed.reason,
  });

  // Audit log
  await createAuditLog({
    actorUserId: adminUserId,
    action: "wallet.credit.admin",
    targetType: "Wallet",
    targetId: wallet.id,
    details: {
      targetUserId: parsed.userId,
      amount: parsed.amount,
      reason: parsed.reason,
      ledgerEntryId: ledgerEntry.id,
    },
  });

  return ledgerEntry;
}

// ─── Admin: Read Pending Top-Up Requests ───────────────

export async function getPendingTopUpRequests() {
  await requireAdminSession();

  return db.topUpRequest.findMany({
    where: { status: "PENDING_APPROVAL" },
    orderBy: { createdAt: "asc" },
    include: {
      user: { select: { id: true, name: true, email: true, username: true } },
    },
  });
}

// ─── Student: Read Own Top-Up Requests ─────────────────

export async function getTopUpRequestsByUser() {
  const { userId } = await requireStudentSession();

  const requests = await db.topUpRequest.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
  });

  return requests.map((r) => ({
    ...r,
    amount: Number(r.amount),
  }));
}

// ─── Read: Get Wallet Balance ──────────────────────────

export async function getMyWalletBalance() {
  const { userId } = await requireStudentSession();

  const wallet = await db.wallet.findUnique({ where: { userId } });
  if (!wallet) throw new Error("NOT_FOUND: Wallet not found");

  return {
    balance: Number(wallet.balance),
    currency: wallet.currency,
  };
}

// ─── Admin: Get Any User's Wallet ──────────────────────

export async function getAnyWalletBalance(userId: string) {
  const { userId: adminUserId } = await requireAdminSession();

  const wallet = await db.wallet.findUnique({ where: { userId } });
  if (!wallet) throw new Error("NOT_FOUND: Wallet not found");

  return {
    balance: Number(wallet.balance),
    currency: wallet.currency,
    userId,
  };
}

// ─── Student: Get Own Wallet Ledger ────────────────────

export async function getMyWalletLedger() {
  const { userId } = await requireStudentSession();

  const wallet = await db.wallet.findUnique({ where: { userId } });
  if (!wallet) throw new Error("NOT_FOUND: Wallet not found");

  const entries = await db.walletLedgerEntry.findMany({
    where: { walletId: wallet.id },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      amount: true,
      balanceAfter: true,
      type: true,
      description: true,
      createdAt: true,
    },
  });

  return entries.map((e) => ({
    ...e,
    amount: Number(e.amount),
    balanceAfter: Number(e.balanceAfter),
  }));
}
