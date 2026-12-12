import { describe, expect, it, vi } from "vitest";
import type { Prisma } from "@prisma/client";

vi.mock("@/lib/db", () => ({ db: {} }));

import {
  WALLET_LEDGER_TYPES,
  WITHDRAWABLE_LEDGER_TYPES,
  assertSufficientWithdrawableBalanceTx,
  createWalletEntryTx,
} from "@/lib/services/wallet";

type GroupByResult = { walletId: string; _sum: { amount: number | null } };

function makeCapTx(options: {
  balance?: string;
  eligible?: number;
  payouts?: number;
} = {}) {
  const tx = {
    $queryRaw: vi.fn().mockResolvedValue([{ id: "wallet-1", balance: options.balance ?? "500" }]),
    walletLedgerEntry: {
      groupBy: vi
        .fn()
        .mockResolvedValueOnce([
          { walletId: "wallet-1", _sum: { amount: options.eligible ?? 300 } },
        ] satisfies GroupByResult[])
        .mockResolvedValueOnce([
          { walletId: "wallet-1", _sum: { amount: options.payouts ?? -100 } },
        ] satisfies GroupByResult[]),
      create: vi.fn(),
    },
    wallet: { update: vi.fn() },
  };
  return tx;
}

describe("assertSufficientWithdrawableBalanceTx", () => {
  it("locks the wallet and computes the cap from the transaction client", async () => {
    const tx = makeCapTx({ balance: "500", eligible: 300, payouts: -100 });

    const cap = await assertSufficientWithdrawableBalanceTx(
      tx as unknown as Prisma.TransactionClient,
      "wallet-1",
      200
    );

    // pool = 300 - 100 = 200; balance 500 -> min = 200
    expect(cap).toBe(200);
    expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
    expect(tx.walletLedgerEntry.groupBy).toHaveBeenCalledTimes(2);

    const whereClauses = tx.walletLedgerEntry.groupBy.mock.calls.map(
      (call) => (call[0] as { where: { type: unknown } }).where.type
    );
    expect(whereClauses).toContain("PAYOUT");
  });

  it("caps the withdrawable amount at the locked wallet balance", async () => {
    const tx = makeCapTx({ balance: "50", eligible: 300, payouts: 0 });

    await expect(
      assertSufficientWithdrawableBalanceTx(
        tx as unknown as Prisma.TransactionClient,
        "wallet-1",
        51
      )
    ).rejects.toThrow(/INSUFFICIENT_BALANCE/);
  });

  it("rejects an amount above the self-funded pool even when the balance is higher", async () => {
    const tx = makeCapTx({ balance: "500", eligible: 100, payouts: 0 });

    await expect(
      assertSufficientWithdrawableBalanceTx(
        tx as unknown as Prisma.TransactionClient,
        "wallet-1",
        101
      )
    ).rejects.toThrow(/INSUFFICIENT_BALANCE/);
  });

  it("rejects when the wallet does not exist", async () => {
    const tx = makeCapTx();
    tx.$queryRaw.mockResolvedValueOnce([]);

    await expect(
      assertSufficientWithdrawableBalanceTx(
        tx as unknown as Prisma.TransactionClient,
        "wallet-1",
        100
      )
    ).rejects.toThrow("Wallet not found");
  });
});

describe("createWalletEntryTx wallet invariants", () => {
  it("includes ADVERTISING as a ledger type but keeps it out of the withdrawable pool", () => {
    expect(WALLET_LEDGER_TYPES).toContain("ADVERTISING");
    expect(WITHDRAWABLE_LEDGER_TYPES).not.toContain("ADVERTISING");
  });

  it("writes the ledger amount and balanceAfter from the locked balance", async () => {
    const created = { id: "ledger-1" };
    const tx = {
      $queryRaw: vi.fn().mockResolvedValue([{ id: "wallet-1", balance: "100" }]),
      walletLedgerEntry: { create: vi.fn().mockResolvedValue(created) },
      wallet: { update: vi.fn().mockResolvedValue({}) },
    };

    const entry = await createWalletEntryTx(tx as unknown as Prisma.TransactionClient, {
      walletId: "wallet-1",
      amount: 50,
      type: "TOP_UP",
      description: "test credit",
    });

    expect(entry).toBe(created);
    expect(tx.walletLedgerEntry.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        walletId: "wallet-1",
        amount: 50,
        balanceAfter: 150,
        type: "TOP_UP",
      }),
    });
    expect(tx.wallet.update).toHaveBeenCalledWith({
      where: { id: "wallet-1" },
      data: { balance: 150 },
    });

    // The balance must be read under a row lock before it is used.
    expect(tx.$queryRaw).toHaveBeenCalledTimes(1);
    const rawCall = tx.$queryRaw.mock.calls[0];
    const sql = (rawCall[0] as readonly string[]).join("?");
    expect(sql).toContain('FROM "Wallet"');
    expect(sql).toContain("FOR UPDATE");
    expect(rawCall[1]).toBe("wallet-1");
  });

  it("writes nothing when the locked wallet row does not exist", async () => {
    const tx = {
      $queryRaw: vi.fn().mockResolvedValue([]),
      walletLedgerEntry: { create: vi.fn() },
      wallet: { update: vi.fn() },
    };

    await expect(
      createWalletEntryTx(tx as unknown as Prisma.TransactionClient, {
        walletId: "missing-wallet",
        amount: 50,
        type: "TOP_UP",
        description: "test credit",
      })
    ).rejects.toThrow("Wallet not found");

    expect(tx.walletLedgerEntry.create).not.toHaveBeenCalled();
    expect(tx.wallet.update).not.toHaveBeenCalled();
  });

  it("rejects a debit that would make the balance negative and writes nothing", async () => {
    const tx = {
      $queryRaw: vi.fn().mockResolvedValue([{ id: "wallet-1", balance: "100" }]),
      walletLedgerEntry: { create: vi.fn() },
      wallet: { update: vi.fn() },
    };

    await expect(
      createWalletEntryTx(tx as unknown as Prisma.TransactionClient, {
        walletId: "wallet-1",
        amount: -150,
        type: "PAYOUT",
        description: "test debit",
      })
    ).rejects.toThrow("Insufficient wallet balance");

    expect(tx.walletLedgerEntry.create).not.toHaveBeenCalled();
    expect(tx.wallet.update).not.toHaveBeenCalled();
  });
});
