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
  idempotencyKey?: string;
}

export async function createWalletEntryTx(tx: Prisma.TransactionClient, params: WalletOperationParams) {
  const amount = Number(params.amount);

  // The balance is moved with an atomic increment/decrement, never by reading it
  // and writing a computed value back. A read-then-write loses one of two
  // concurrent movements, and on a debit it lets two purchases pass the same
  // balance check and overdraw the wallet.
  let balanceAfter: number;

  if (amount < 0) {
    const debit = Math.abs(amount);
    // Conditional decrement: the row is only touched when it still holds enough.
    const result = await tx.wallet.updateMany({
      where: { id: params.walletId, balance: { gte: debit } },
      data: { balance: { decrement: debit } },
    });

    if (result.count === 0) {
      const exists = await tx.wallet.findUnique({
        where: { id: params.walletId },
        select: { id: true },
      });
      if (!exists) throw new Error("Wallet not found");
      throw new Error("Insufficient wallet balance");
    }

    const wallet = await tx.wallet.findUniqueOrThrow({
      where: { id: params.walletId },
      select: { balance: true },
    });
    balanceAfter = Number(wallet.balance);
  } else {
    const wallet = await tx.wallet.update({
      where: { id: params.walletId },
      data: { balance: { increment: amount } },
      select: { balance: true },
    });
    balanceAfter = Number(wallet.balance);
  }

  return tx.walletLedgerEntry.create({
    data: {
      walletId: params.walletId,
      amount,
      balanceAfter,
      type: params.type,
      referenceType: params.referenceType ?? null,
      referenceId: params.referenceId ?? null,
      description: params.description,
      createdByUserId: params.createdByUserId ?? null,
      reason: params.reason ?? null,
      idempotencyKey: params.idempotencyKey ?? null,
    },
  });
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
