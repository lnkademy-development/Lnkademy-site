"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { storage } from "@/lib/storage";
import { can, getUserWithRoles, isSuperAdmin, type UserWithRoles } from "@/lib/authorization";
import {
  createWalletEntry,
  createWalletEntryTx,
  getWalletBalance,
  getWithdrawableBalance,
  getWithdrawablePoolSums,
} from "@/lib/services/wallet";
import { createAuditLog } from "@/lib/services/audit";
import { createNotification } from "@/lib/services/notification";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import {
  topUpRequestSchema,
  approveTopUpSchema,
  rejectTopUpSchema,
  adminCreditSchema,
  adminDebitSchema,
  bulkAdminCreditSchema,
  type TopUpRequestInput,
  type AdminCreditInput,
  type AdminDebitInput,
  type BulkAdminCreditInput,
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

  // The transfer number lives in PaymentMethodConfig, set by an admin. A method
  // with no number configured, or a deactivated one, must not accept a request:
  // the student would be sending money to nowhere.
  const method = await db.paymentMethodConfig.findUnique({
    where: { code: parsed.paymentMethod },
  });
  if (!method || !method.isActive || method.transferNumber.trim().length === 0) {
    throw new Error(
      "CONFLICT: This payment method is not available for top-ups yet. Choose another method."
    );
  }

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
      receiptUrl: parsed.receiptUrl || null,
      phoneNumber: parsed.phoneNumber,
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

  return { ...topUpRequest, amount: Number(topUpRequest.amount) };
}

// ─── Admin: Approve Top-Up Request ─────────────────────

export async function approveTopUpRequest(input: { topUpRequestId: string }) {
  const { userId: adminUserId } = await requireAdminSession();
  const parsed = approveTopUpSchema.parse(input);

  const topUpRequest = await db.topUpRequest.findUnique({
    where: { id: parsed.topUpRequestId },
    include: { wallet: true },
  });
  if (!topUpRequest) throw new Error("NOT_FOUND: Top-up request not found");
  if (!topUpRequest.receiptUrl) {
    throw new Error(
      "CONFLICT: This request has no proof of transfer attached, so it cannot be approved. Ask the student to submit the screenshot."
    );
  }

  // One transaction, and the status flip is conditional on the row still being
  // PENDING_APPROVAL. A second approval, or two approvals arriving together, finds
  // nothing to update and stops before any money moves. The ledger entry also
  // carries an idempotency key, so even a retry cannot credit twice.
  const ledgerEntry = await db.$transaction(async (tx) => {
    const claimed = await tx.topUpRequest.updateMany({
      where: { id: parsed.topUpRequestId, status: "PENDING_APPROVAL" },
      data: {
        status: "APPROVED",
        reviewedByUserId: adminUserId,
        reviewedAt: new Date(),
      },
    });

    if (claimed.count === 0) {
      const current = await tx.topUpRequest.findUnique({
        where: { id: parsed.topUpRequestId },
        select: { status: true },
      });
      throw new Error(
        `CONFLICT: Cannot approve ${current?.status ?? "unknown"} request — must be PENDING_APPROVAL`
      );
    }

    return createWalletEntryTx(tx, {
      walletId: topUpRequest.walletId,
      amount: Number(topUpRequest.amount),
      type: "TOP_UP",
      description: `Top-up approved — ${topUpRequest.paymentMethod} (ref: ${topUpRequest.transactionRef})`,
      referenceType: "TopUpRequest",
      referenceId: topUpRequest.id,
      createdByUserId: adminUserId,
      reason: `Approved by admin`,
      idempotencyKey: `topup:${topUpRequest.id}`,
    });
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

  return {
    topUpRequest: { ...topUpRequest, amount: Number(topUpRequest.amount) },
    ledgerEntry: { ...ledgerEntry, amount: Number(ledgerEntry.amount), balanceAfter: Number(ledgerEntry.balanceAfter) },
  };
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

  // Conditional for the same reason as approval: only one reviewer may decide.
  // No ledger entry is created on rejection.
  const rejected = await db.topUpRequest.updateMany({
    where: { id: parsed.topUpRequestId, status: "PENDING_APPROVAL" },
    data: {
      status: "REJECTED",
      reviewedByUserId: adminUserId,
      rejectionReason: parsed.reason,
      reviewedAt: new Date(),
    },
  });
  if (rejected.count === 0) {
    throw new Error(`CONFLICT: Cannot reject ${topUpRequest.status} request — must be PENDING_APPROVAL`);
  }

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

  return { ...topUpRequest, amount: Number(topUpRequest.amount) };
}

// ─── Admin: Direct Wallet Credit ───────────────────────

export async function adminDirectCredit(input: AdminCreditInput) {
  const { userId: adminUserId, user: adminUser } = await requireAdminSession();
  const parsed = adminCreditSchema.parse(input);

  // Self-funding is reserved for Super Admin only. Regular Admins may credit any
  // OTHER user's wallet but never their own (prevents an Admin from padding their
  // own balance). Super Admin self-funding is allowed and fully audit-logged.
  if (parsed.userId === adminUserId && !isSuperAdmin(adminUser)) {
    throw new Error("FORBIDDEN: Admins cannot credit their own wallet. Only Super Admin self-funding is allowed.");
  }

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
      isSelfFund: parsed.userId === adminUserId,
    },
  });

  return { ...ledgerEntry, amount: Number(ledgerEntry.amount), balanceAfter: Number(ledgerEntry.balanceAfter) };
}

// ─── Admin: Direct Wallet Debit ────────────────────────

export async function adminDirectDebit(input: AdminDebitInput) {
  const { userId: adminUserId } = await requireAdminSession();
  const parsed = adminDebitSchema.parse(input);

  const { allowed } = await checkRateLimit(`adminDebit:${adminUserId}`, RATE_LIMITS.ADMIN_CREDIT);
  if (!allowed) throw new Error("RATE_LIMITED: Too many debit operations. Please wait.");

  // Find the target user's wallet
  const wallet = await db.wallet.findUnique({ where: { userId: parsed.userId } });
  if (!wallet) throw new Error("NOT_FOUND: Wallet not found for target user");

  const currentBalance = Number(wallet.balance);
  if (currentBalance <= 0) {
    throw new Error("INSUFFICIENT_BALANCE: User wallet has no balance to debit.");
  }

  // Draw-down policy: debit non-withdrawable (admin-granted) funds first,
  // then fall through to withdrawable (self-funded) only if the debit exceeds
  // the non-withdrawable portion.
  const pools = await getWithdrawablePoolSums([wallet.id]);
  const selfFunded = pools.get(wallet.id) ?? 0;
  const nonWithdrawable = Math.max(0, currentBalance - selfFunded);

  // Cap at user's current balance — never push negative
  const debitAmount = Math.min(parsed.amount, currentBalance);
  const fromNonWithdrawable = Math.min(debitAmount, nonWithdrawable);
  const fromWithdrawable = debitAmount - fromNonWithdrawable;

  if (debitAmount < parsed.amount) {
    throw new Error(
      `CAPPED: Requested ${parsed.amount} EGP but user only has ${currentBalance} EGP. Debited ${debitAmount} EGP.`
    );
  }

  const drawDownNote = fromWithdrawable > 0
    ? ` (${fromNonWithdrawable} non-withdrawable + ${fromWithdrawable} self-funded)`
    : "";

  // Debit wallet via transactional service (ADMIN_DEBIT is a negative amount)
  const ledgerEntry = await createWalletEntry({
    walletId: wallet.id,
    amount: -debitAmount,
    type: "ADMIN_DEBIT",
    description: `Admin direct debit: ${parsed.reason}${drawDownNote}`,
    createdByUserId: adminUserId,
    reason: parsed.reason,
  });

  // Audit log
  await createAuditLog({
    actorUserId: adminUserId,
    action: "wallet.debit.admin",
    targetType: "Wallet",
    targetId: wallet.id,
    details: {
      targetUserId: parsed.userId,
      amount: debitAmount,
      reason: parsed.reason,
      ledgerEntryId: ledgerEntry.id,
      drawDownNonWithdrawable: fromNonWithdrawable,
      drawDownWithdrawable: fromWithdrawable,
    },
  });

  // Notify the target user
  await createNotification({
    userId: parsed.userId,
    type: "wallet_debited",
    title: "Wallet Debited",
    body: `Your wallet has been debited by ${debitAmount.toLocaleString()} EGP. Reason: ${parsed.reason}. Your new balance is ${Number(ledgerEntry.balanceAfter).toLocaleString()} EGP.`,
    link: "/dashboard/wallet",
  });

  return { ...ledgerEntry, amount: Number(ledgerEntry.amount), balanceAfter: Number(ledgerEntry.balanceAfter) };
}

// ─── Admin: Bulk Direct Wallet Credit ──────────────────

export interface BulkPreviewRecipient {
  userId: string;
  amount: number;
  status: "VALID" | "INVALID";
  reason?: string;
  name?: string;
  email?: string;
  balance?: number;
  withdrawableBalance?: number;
}

export async function previewBulkAdminCredit(recipients: { userId: string; amount: number }[]) {
  const { userId: adminUserId, user: adminUser } = await requireAdminSession();

  const preview: BulkPreviewRecipient[] = [];

  const ids = [...new Set(recipients.map((r) => r.userId).filter(Boolean))];
  const users = await db.user.findMany({
    where: { id: { in: ids }, isSystem: false },
    select: {
      id: true,
      name: true,
      email: true,
      wallet: { select: { id: true, balance: true } },
    },
  });
  const userById = new Map(users.map((u) => [u.id, u]));

  const walletIds = users.map((u) => u.wallet?.id).filter((id): id is string => Boolean(id));
  const withdrawablePoolByWallet = await getWithdrawablePoolSums(walletIds);

  for (const r of recipients) {
    const u = userById.get(r.userId);
    if (!u) {
      preview.push({ userId: r.userId, amount: r.amount, status: "INVALID", reason: "User not found" });
      continue;
    }
    if (r.userId === adminUserId && !isSuperAdmin(adminUser)) {
      preview.push({
        userId: r.userId,
        amount: r.amount,
        status: "INVALID",
        reason: "Admin cannot self-credit (Super Admin only)",
      });
      continue;
    }
    if (!Number.isFinite(r.amount) || r.amount === 0) {
      preview.push({ userId: r.userId, amount: r.amount, status: "INVALID", reason: "Non-zero amount required" });
      continue;
    }
    const balance = u.wallet ? Number(u.wallet.balance) : 0;
    preview.push({
      userId: r.userId,
      amount: r.amount,
      status: "VALID",
      name: u.name,
      email: u.email,
      balance,
      withdrawableBalance: u.wallet
        ? Math.max(0, Math.min(balance, withdrawablePoolByWallet.get(u.wallet.id) ?? 0))
        : 0,
    });
  }

  const valid = preview.filter((p) => p.status === "VALID");
  return {
    recipients: preview,
    validCount: valid.length,
    invalidCount: preview.length - valid.length,
    totalAmount: valid.reduce((sum, p) => sum + p.amount, 0),
  };
}

export interface BulkCreditResult {
  userId: string;
  ok: boolean;
  ledgerEntryId?: string;
  error?: string;
}

export async function bulkAdminCredit(input: BulkAdminCreditInput) {
  const { userId: adminUserId, user: adminUser } = await requireAdminSession();
  const parsed = bulkAdminCreditSchema.parse(input);

  // Self-funding rule applies per recipient — Admins may never credit themselves.
  if (!isSuperAdmin(adminUser)) {
    const selfRecipients = parsed.recipients.some((r) => r.userId === adminUserId);
    if (selfRecipients) {
      throw new Error("FORBIDDEN: Admins cannot credit their own wallet. Only Super Admin self-funding is allowed.");
    }
  }

  // A bulk batch is ONE admin decision: consume the admin-credit budget once for
  // the whole batch (not per recipient). Every recipient still receives its own
  // wallet ledger entry + audit trail for full integrity.
  const { allowed } = await checkRateLimit(`adminCredit:${adminUserId}`, RATE_LIMITS.ADMIN_CREDIT);
  if (!allowed) throw new Error("RATE_LIMITED: Too many credit operations. Please wait.");

  const batchId = crypto.randomUUID();

  const results: BulkCreditResult[] = await db.$transaction(async (tx) => {
    const out: BulkCreditResult[] = [];
    for (const r of parsed.recipients) {
      try {
        const wallet = await tx.wallet.findUnique({ where: { userId: r.userId } });
        if (!wallet) {
          out.push({ userId: r.userId, ok: false, error: "NOT_FOUND: Wallet not found for target user" });
          continue;
        }
        const entry = await createWalletEntryTx(tx, {
          walletId: wallet.id,
          amount: r.amount,
          type: "ADMIN_ADJUSTMENT",
          description: `Bulk wallet credit: ${parsed.reason}`,
          referenceType: "BulkWalletCredit",
          referenceId: batchId,
          createdByUserId: adminUserId,
          reason: parsed.reason,
        });
        out.push({ userId: r.userId, ok: true, ledgerEntryId: entry.id });
      } catch (e) {
        out.push({ userId: r.userId, ok: false, error: e instanceof Error ? e.message : "Failed to credit wallet" });
      }
    }
    return out;
  });

  // Per-recipient audit trail (best-effort, matches the single-credit pattern)
  const amountByUserId = new Map(parsed.recipients.map((r) => [r.userId, r.amount]));
  for (const r of results) {
    if (!r.ok) continue;
    await createAuditLog({
      actorUserId: adminUserId,
      action: "wallet.credit.admin",
      targetType: "Wallet",
      targetId: r.userId,
      details: {
        targetUserId: r.userId,
        amount: amountByUserId.get(r.userId),
        reason: parsed.reason,
        ledgerEntryId: r.ledgerEntryId,
        isSelfFund: r.userId === adminUserId,
        batchId,
        bulk: true,
      },
    });
  }

  const succeeded = results.filter((r) => r.ok);
  return {
    batchId,
    results,
    succeeded: succeeded.length,
    failed: results.length - succeeded.length,
    totalCredited: succeeded.reduce((sum, r) => sum + (amountByUserId.get(r.userId) ?? 0), 0),
  };
}

// ─── Admin: Search Users For Funding ───────────────────

export async function searchUsersForFunding(query: string) {
  await requireAdminSession();

  const q = query?.trim();
  if (!q) return [];

  return db.user.findMany({
    where: {
      isSystem: false,
      OR: [
        { id: { contains: q, mode: "insensitive" as const } },
        { name: { contains: q, mode: "insensitive" as const } },
        { email: { contains: q, mode: "insensitive" as const } },
        { username: { contains: q, mode: "insensitive" as const } },
      ],
    },
    select: { id: true, name: true, email: true, username: true },
    take: 10,
    orderBy: { createdAt: "desc" },
  });
}

// ─── Admin: Read Pending Top-Up Requests ───────────────

export async function getPendingTopUpRequests() {
  await requireAdminSession();

  const requests = await db.topUpRequest.findMany({
    where: { status: "PENDING_APPROVAL" },
    orderBy: { createdAt: "asc" },
    include: {
      user: { select: { id: true, name: true, email: true, username: true } },
    },
  });

  // receiptUrl holds the storage key of the uploaded screenshot. The admin needs a
  // short-lived signed link to open it, so resolve it here rather than storing a
  // URL that would expire.
  return Promise.all(
    requests.map(async (r) => ({
      ...r,
      amount: Number(r.amount),
      receiptUrl: r.receiptUrl
        ? /^https?:\/\//i.test(r.receiptUrl)
          ? r.receiptUrl
          : await storage.getSignedUrl(r.receiptUrl)
        : null,
    }))
  );
}

// ─── Student: Read Own Top-Up Requests ─────────────────

export async function getTopUpRequestsByUser() {
  const { userId } = await requireStudentSession();

  const requests = await db.topUpRequest.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
  });

  // receiptUrl holds the storage key the learner uploaded. Resolve it to the
  // same short-lived link the admin queue uses, so the learner can open the
  // proof of transfer they attached.
  return Promise.all(
    requests.map(async (r) => ({
      ...r,
      amount: Number(r.amount),
      receiptUrl: r.receiptUrl
        ? /^https?:\/\//i.test(r.receiptUrl)
          ? r.receiptUrl
          : await storage.getSignedUrl(r.receiptUrl)
        : null,
    }))
  );
}

// ─── Read: Get Wallet Balance ──────────────────────────

export async function getMyWalletBalance() {
  const { userId } = await requireStudentSession();

  const wallet = await db.wallet.findUnique({ where: { userId } });
  if (!wallet) throw new Error("NOT_FOUND: Wallet not found");

  return {
    balance: Number(wallet.balance),
    withdrawableBalance: await getWithdrawableBalance(wallet.id),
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
    withdrawableBalance: await getWithdrawableBalance(wallet.id),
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

// ─── Get Top-Up Info Text ──────────────────────────────

export async function getTopUpInfoText(): Promise<string> {
  const { getSettingValue } = await import("@/lib/services/settings");
  const text = await getSettingValue<string>("topup_info_text");
  return text ?? "";
}
