import { db } from "@/lib/db";
import type { PayoutSource, Prisma } from "@prisma/client";

export const PLATFORM_REVENUE_EMAIL = "platform@lnkademy.com";

export type WalletLedgerTypeName =
  | "TOP_UP"
  | "ENROLLMENT_PURCHASE"
  | "ENROLLMENT_REFUND"
  | "AI_ENTITLEMENT"
  | "ADMIN_ADJUSTMENT"
  | "ADMIN_DEBIT"
  | "INSTRUCTOR_EARNING"
  | "PAYOUT"
  | "SPONSORED_PLACEMENT"
  | "PROMO_DISCOUNT"
  | "ADVERTISING"
  | "AFFILIATE_COMMISSION"
  | "PLATFORM_COMMISSION"
  | "HUB_SERVICE"
  | "ANALYTICS_REPORT"
  | "ANALYTICS_DEEP_ANALYSIS";

export const WALLET_LEDGER_TYPES: WalletLedgerTypeName[] = [
  "TOP_UP",
  "ENROLLMENT_PURCHASE",
  "ENROLLMENT_REFUND",
  "AI_ENTITLEMENT",
  "ADMIN_ADJUSTMENT",
  "ADMIN_DEBIT",
  "INSTRUCTOR_EARNING",
  "PAYOUT",
  "SPONSORED_PLACEMENT",
  "PROMO_DISCOUNT",
  "ADVERTISING",
  "AFFILIATE_COMMISSION",
  "PLATFORM_COMMISSION",
  "HUB_SERVICE",
  "ANALYTICS_REPORT",
  "ANALYTICS_DEEP_ANALYSIS",
];

/**
 * Entry types that represent funds the user deposited or earned themselves.
 * These are eligible toward the withdrawable (cash-out) cap. Admin-granted
 * credits (ADMIN_ADJUSTMENT) and platform commission are excluded.
 */
export const WITHDRAWABLE_LEDGER_TYPES: WalletLedgerTypeName[] = [
  "TOP_UP",
  "INSTRUCTOR_EARNING",
  "AFFILIATE_COMMISSION",
];

export interface WalletOperationParams {
  walletId: string;
  amount: number;
  type: WalletLedgerTypeName;
  description: string;
  referenceType?: string;
  referenceId?: string;
  createdByUserId?: string;
  reason?: string;
}

export async function createWalletEntryTx(tx: Prisma.TransactionClient, params: WalletOperationParams) {
  const wallets = await tx.$queryRaw<{ id: string; balance: string }[]>`
    SELECT id, balance FROM "Wallet" WHERE id = ${params.walletId} FOR UPDATE
  `;
  const wallet = wallets[0];

  if (!wallet) {
    throw new Error("Wallet not found");
  }

  const currentBalance = Number(wallet.balance);
  const newBalance = currentBalance + params.amount;

  if (newBalance < 0) {
    throw new Error("Insufficient wallet balance");
  }

  const entry = await tx.walletLedgerEntry.create({
    data: {
      walletId: params.walletId,
      amount: params.amount,
      balanceAfter: newBalance,
      type: params.type,
      referenceType: params.referenceType ?? null,
      referenceId: params.referenceId ?? null,
      description: params.description,
      createdByUserId: params.createdByUserId ?? null,
      reason: params.reason ?? null,
    },
  });

  await tx.wallet.update({
    where: { id: params.walletId },
    data: { balance: newBalance },
  });

  return entry;
}

export async function createWalletEntry(params: WalletOperationParams) {
  return db.$transaction((tx) => createWalletEntryTx(tx, params));
}

export async function getWalletBalance(walletId: string): Promise<number> {
  const wallet = await db.wallet.findUnique({
    where: { id: walletId },
    select: { balance: true },
  });

  if (!wallet) {
    throw new Error("Wallet not found");
  }

  return Number(wallet.balance);
}

/**
 * Sums each wallet's self-funded pool across many wallets in one pass. The pool
 * is the ledger's self-funded/earned credits (WITHDRAWABLE_LEDGER_TYPES) MINUS
 * payouts already cashed out (PAYOUT debits are negative). Admin-granted funds
 * (ADMIN_ADJUSTMENT), platform commission and spending are excluded — a payout
 * can never cash out funds the user did not deposit or earn.
 */
export async function getWithdrawablePoolSums(walletIds: string[]): Promise<Map<string, number>> {
  if (walletIds.length === 0) return new Map();

  const [eligible, payouts] = await Promise.all([
    db.walletLedgerEntry.groupBy({
      by: ["walletId"],
      where: { walletId: { in: walletIds }, type: { in: WITHDRAWABLE_LEDGER_TYPES } },
      _sum: { amount: true },
    }),
    db.walletLedgerEntry.groupBy({
      by: ["walletId"],
      where: { walletId: { in: walletIds }, type: "PAYOUT" },
      _sum: { amount: true },
    }),
  ]);

  const pools = new Map<string, number>();
  for (const row of eligible) {
    pools.set(row.walletId, Number(row._sum.amount ?? 0));
  }
  for (const row of payouts) {
    pools.set(row.walletId, (pools.get(row.walletId) ?? 0) + Number(row._sum.amount ?? 0));
  }
  return pools;
}

/**
 * Derives the withdrawable (cash-out) balance from the ledger — never stored.
 * Formula: min(totalBalance, self-funded pool). The pool starts as the sum of
 * self-funded/earned entries and shrinks as payouts are approved (each PAYOUT
 * debit reduces what remains cash-out-able). Admin-granted funds
 * (ADMIN_ADJUSTMENT) and platform commission are excluded, so a payout can never
 * cash out funds the user did not deposit or earn — even after their own
 * deposits have been withdrawn.
 */
export async function getWithdrawableBalance(walletId: string): Promise<number> {
  const wallet = await db.wallet.findUnique({
    where: { id: walletId },
    select: { balance: true },
  });

  if (!wallet) {
    throw new Error("Wallet not found");
  }

  const pools = await getWithdrawablePoolSums([walletId]);
  const selfFunded = pools.get(walletId) ?? 0;

  return Math.max(0, Math.min(Number(wallet.balance), selfFunded));
}

/**
 * Guard used by payout requests: throws unless `amount` is within the
 * withdrawable cap (self-deposited/earned funds). Returns the cap.
 */
export async function assertSufficientWithdrawableBalance(walletId: string, amount: number): Promise<number> {
  const withdrawable = await getWithdrawableBalance(walletId);
  if (amount > withdrawable) {
    throw new Error(
      `INSUFFICIENT_BALANCE: Only ${withdrawable} EGP is withdrawable (self-deposited or earned funds). Admin-credited funds cannot be withdrawn.`
    );
  }
  return withdrawable;
}

/**
 * Transaction-aware variant of assertSufficientWithdrawableBalance.
 *
 * Locks the wallet row with SELECT ... FOR UPDATE, then recomputes the
 * withdrawable cap entirely through `tx`. It must run inside the same
 * transaction that debits the payout so concurrent approvals of different
 * requests for the same wallet serialize: the second approval observes the
 * first payout's committed debit and cannot exceed the remaining pool.
 */
export async function assertSufficientWithdrawableBalanceTx(
  tx: Prisma.TransactionClient,
  walletId: string,
  amount: number
): Promise<number> {
  // Lock first: the ledger reads below must not use a pre-lock snapshot.
  const wallets = await tx.$queryRaw<{ id: string; balance: string }[]>`
    SELECT id, balance FROM "Wallet" WHERE id = ${walletId} FOR UPDATE
  `;
  const wallet = wallets[0];

  if (!wallet) {
    throw new Error("Wallet not found");
  }

  // Keep these sequential. They must run on the transaction client so they
  // observe the transaction's own view and participate in the same lock scope.
  const eligible = await tx.walletLedgerEntry.groupBy({
    by: ["walletId"],
    where: { walletId, type: { in: WITHDRAWABLE_LEDGER_TYPES } },
    _sum: { amount: true },
  });
  const payouts = await tx.walletLedgerEntry.groupBy({
    by: ["walletId"],
    where: { walletId, type: "PAYOUT" },
    _sum: { amount: true },
  });

  const pool =
    Number(eligible[0]?._sum.amount ?? 0) + Number(payouts[0]?._sum.amount ?? 0);
  const withdrawable = Math.max(0, Math.min(Number(wallet.balance), pool));

  if (amount > withdrawable) {
    throw new Error(
      `INSUFFICIENT_BALANCE: Only ${withdrawable} EGP is withdrawable (self-deposited or earned funds). Admin-credited funds cannot be withdrawn.`
    );
  }
  return withdrawable;
}

/**
 * Determines what the withdrawable balance is composed of at request time so the
 * admin payout queue can show the earning SOURCE (course sales vs. affiliate
 * commission vs. mixed vs. plain wallet top-up). The payout debits the pooled
 * balance, so this is a snapshot taken when the request is created.
 */
export async function resolvePayoutSource(walletId: string): Promise<PayoutSource> {
  const presentTypes = await db.walletLedgerEntry.findMany({
    where: { walletId, type: { in: WITHDRAWABLE_LEDGER_TYPES } },
    select: { type: true },
    distinct: ["type"],
  });

  const present = new Set(presentTypes.map((t) => t.type));
  const hasInstructorEarnings = present.has("INSTRUCTOR_EARNING");
  const hasAffiliateCommission = present.has("AFFILIATE_COMMISSION");

  if (hasInstructorEarnings && hasAffiliateCommission) return "MIXED";
  if (hasAffiliateCommission) return "AFFILIATE_COMMISSION";
  if (hasInstructorEarnings) return "COURSE_SALES";
  return "WALLET_BALANCE";
}

export async function verifyWalletBalance(walletId: string): Promise<boolean> {
  const wallet = await db.wallet.findUnique({
    where: { id: walletId },
  });

  if (!wallet) {
    throw new Error("Wallet not found");
  }

  const ledgerSum = await db.walletLedgerEntry.aggregate({
    where: { walletId },
    _sum: { amount: true },
  });

  const computedBalance = Number(ledgerSum._sum.amount ?? 0);
  return Number(wallet.balance) === computedBalance;
}

export async function getWalletLedger(walletId: string, options: {
  limit?: number;
  offset?: number;
  type?: string;
} = {}) {
  const { limit = 50, offset = 0, type } = options;

  return db.walletLedgerEntry.findMany({
    where: {
      walletId,
      ...(type ? { type: type as WalletLedgerTypeName } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: limit,
    skip: offset,
  });
}

// ─── Platform Revenue Wallet ─────────────────────────────

export async function getPlatformWalletUserId(): Promise<string> {
  const platformUser = await db.user.findUnique({
    where: { email: PLATFORM_REVENUE_EMAIL },
    select: { id: true },
  });
  if (!platformUser) {
    throw new Error("Platform revenue wallet not configured");
  }
  return platformUser.id;
}

async function ensurePlatformWalletInTx(
  tx: Prisma.TransactionClient
): Promise<{ id: string; userId: string }> {
  const platformUser = await tx.user.findUnique({
    where: { email: PLATFORM_REVENUE_EMAIL },
    select: { id: true },
  });
  if (!platformUser) {
    throw new Error("Platform revenue wallet not configured");
  }

  let wallet = await tx.wallet.findUnique({ where: { userId: platformUser.id } });
  if (!wallet) {
    wallet = await tx.wallet.create({
      data: { userId: platformUser.id, balance: 0, currency: "EGP" },
    });
  }

  return { id: wallet.id, userId: platformUser.id };
}

// ─── Commission Settlement ───────────────────────────────

export interface CommissionSettlementParams {
  instructorWalletId: string;
  instructorUserId: string;
  enrollmentId: string;
  courseTitle: string;
  grossAmount: number;
  commissionRate: number;
  ruleId?: string;
  scope?: string;
  createdByUserId: string;
}

/**
 * Atomically settles an enrollment's instructor earning and platform commission
 * in a single transaction: credits the instructor's NET amount, credits the
 * platform revenue wallet the commission, and records a CommissionSettlement
 * linking both ledger entries. No code path can create one without the other.
 */
export async function settleCourseCommissionInTx(
  tx: Prisma.TransactionClient,
  params: CommissionSettlementParams
) {
  const netAmount = Math.round(params.grossAmount * (1 - params.commissionRate));
  const commissionAmount = params.grossAmount - netAmount;

  if (netAmount <= 0 && commissionAmount <= 0) {
    return null;
  }

  const instructorEntry = netAmount > 0
    ? await createWalletEntryTx(tx, {
        walletId: params.instructorWalletId,
        amount: netAmount,
        type: "INSTRUCTOR_EARNING",
        description: `Earning from enrollment in: ${params.courseTitle}`,
        referenceType: "Enrollment",
        referenceId: params.enrollmentId,
        createdByUserId: params.createdByUserId,
        reason: `Instructor net earning: ${((1 - params.commissionRate) * 100).toFixed(1)}% of ${params.grossAmount} EGP`,
      })
    : null;

  const platformEntry = commissionAmount > 0
    ? await (async () => {
        const platformWallet = await ensurePlatformWalletInTx(tx);
        return createWalletEntryTx(tx, {
          walletId: platformWallet.id,
          amount: commissionAmount,
          type: "PLATFORM_COMMISSION",
          description: `Platform commission from enrollment in: ${params.courseTitle}`,
          referenceType: "Enrollment",
          referenceId: params.enrollmentId,
          createdByUserId: params.createdByUserId,
          reason: `Platform commission: ${(params.commissionRate * 100).toFixed(1)}% of ${params.grossAmount} EGP`,
        });
      })()
    : null;

  const settlement = await tx.commissionSettlement.create({
    data: {
      enrollmentId: params.enrollmentId,
      instructorId: params.instructorUserId,
      grossAmount: params.grossAmount,
      commissionAmount,
      netAmount,
      ruleId: params.ruleId ?? null,
      scope: params.scope ?? null,
      instructorLedgerEntryId: instructorEntry?.id ?? null,
      platformLedgerEntryId: platformEntry?.id ?? null,
    },
  });

  return { settlement, instructorEntry, platformEntry, netAmount, commissionAmount };
}

export async function settleCourseCommission(params: CommissionSettlementParams) {
  return db.$transaction((tx) => settleCourseCommissionInTx(tx, params));
}
