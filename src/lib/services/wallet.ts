import { db } from "@/lib/db";

interface WalletOperationParams {
  walletId: string;
  amount: number;
  type: string;
  description: string;
  referenceType?: string;
  referenceId?: string;
  createdByUserId?: string;
  reason?: string;
}

export async function createWalletEntry(params: WalletOperationParams) {
  return db.$transaction(async (tx) => {
    const wallet = await tx.wallet.findUnique({
      where: { id: params.walletId },
    });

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
        type: params.type as "TOP_UP" | "ENROLLMENT_PURCHASE" | "ENROLLMENT_REFUND" | "ADMIN_ADJUSTMENT" | "INSTRUCTOR_EARNING" | "PAYOUT" | "SPONSORED_PLACEMENT" | "PROMO_DISCOUNT" | "AFFILIATE_COMMISSION",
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
  });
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
      ...(type ? { type: type as "TOP_UP" | "ENROLLMENT_PURCHASE" | "ENROLLMENT_REFUND" | "ADMIN_ADJUSTMENT" | "INSTRUCTOR_EARNING" | "PAYOUT" | "SPONSORED_PLACEMENT" | "PROMO_DISCOUNT" | "AFFILIATE_COMMISSION" } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: limit,
    skip: offset,
  });
}
