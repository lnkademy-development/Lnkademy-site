import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  applyTestDatabaseEnvironment,
  getSafeTestDatabaseUrl,
  resetTestDatabase,
  uniqueTestId,
} from "./helpers/test-database";

type Db = (typeof import("@/lib/db"))["db"];
type WalletService = typeof import("@/lib/services/wallet");

const databaseUrl = getSafeTestDatabaseUrl();
const describeDb = databaseUrl ? describe : describe.skip;

describeDb("TS-02/TS-03 real PostgreSQL wallet concurrency", () => {
  let db!: Db;
  let wallet!: WalletService;
  let walletId: string;

  beforeAll(async () => {
    if (!databaseUrl) return;
    applyTestDatabaseEnvironment(databaseUrl);
    ({ db } = await import("@/lib/db"));
    wallet = await import("@/lib/services/wallet");
  });

  afterAll(async () => {
    await db?.$disconnect();
  });

  beforeEach(async () => {
    await resetTestDatabase(db);
    const user = await db.user.create({
      data: {
        email: `${uniqueTestId("wallet")}@example.test`,
        name: "Wallet Test User",
        username: uniqueTestId("wallet-user"),
        emailVerified: true,
      },
    });
    const created = await db.wallet.create({ data: { userId: user.id } });
    walletId = created.id;
  });

  async function seedBalance(amount: number): Promise<void> {
    await wallet.createWalletEntry({
      walletId,
      amount,
      type: "TOP_UP",
      referenceType: "IntegrationSeed",
      referenceId: uniqueTestId("seed"),
      description: "Integration test seed balance",
    });
  }

  it("serializes concurrent debits so a wallet can never be overspent", async () => {
    await seedBalance(100);

    const results = await Promise.allSettled(
      Array.from({ length: 20 }, () =>
        wallet.createWalletEntry({
          walletId,
          amount: -10,
          type: "ENROLLMENT_PURCHASE",
          description: "Concurrent debit",
        })
      )
    );

    const fulfilled = results.filter((result) => result.status === "fulfilled");
    const rejected = results.filter((result) => result.status === "rejected");
    expect(fulfilled).toHaveLength(10);
    expect(rejected).toHaveLength(10);
    for (const result of rejected) {
      expect(String((result as PromiseRejectedResult).reason)).toMatch(
        /Insufficient wallet balance/
      );
    }

    const stored = await db.wallet.findUniqueOrThrow({ where: { id: walletId } });
    expect(Number(stored.balance)).toBe(0);

    const entries = await db.walletLedgerEntry.findMany({
      where: { walletId },
      orderBy: { createdAt: "asc" },
    });
    expect(entries).toHaveLength(11); // seed + 10 successful debits
    expect(entries.reduce((sum, entry) => sum + Number(entry.amount), 0)).toBe(0);
    // The stored balance always equals Σ ledger.amount.
    expect(await wallet.verifyWalletBalance(walletId)).toBe(true);
  });

  it("rejects a duplicate top-up reference without crediting twice", async () => {
    await seedBalance(100);
    const referenceId = uniqueTestId("topup");
    const params = {
      walletId,
      amount: 25,
      type: "TOP_UP" as const,
      referenceType: "TopUpRequest",
      referenceId,
      description: "Top-up approval",
    };

    await wallet.createWalletEntry(params);
    await expect(wallet.createWalletEntry(params)).rejects.toMatchObject({
      code: "P2002",
    });

    const stored = await db.wallet.findUniqueOrThrow({ where: { id: walletId } });
    expect(Number(stored.balance)).toBe(125);
    const topUps = await db.walletLedgerEntry.count({
      where: { walletId, type: "TOP_UP", referenceId },
    });
    expect(topUps).toBe(1);
  });

  it("allows exactly one of two concurrent duplicate top-up approvals", async () => {
    await seedBalance(100);
    const referenceId = uniqueTestId("topup-race");
    const params = {
      walletId,
      amount: 40,
      type: "TOP_UP" as const,
      referenceType: "TopUpRequest",
      referenceId,
      description: "Concurrent top-up approval",
    };

    const results = await Promise.allSettled([
      wallet.createWalletEntry(params),
      wallet.createWalletEntry(params),
    ]);

    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const rejected = results.find((r) => r.status === "rejected");
    expect(rejected).toBeDefined();
    expect((rejected as PromiseRejectedResult).reason).toMatchObject({
      code: "P2002",
    });

    const stored = await db.wallet.findUniqueOrThrow({ where: { id: walletId } });
    expect(Number(stored.balance)).toBe(140);
    expect(
      await db.walletLedgerEntry.count({
        where: { walletId, type: "TOP_UP", referenceId },
      })
    ).toBe(1);
  });

  it("serializes concurrent payouts against the locked withdrawable pool", async () => {
    await seedBalance(100);

    const payout = (referenceId: string) =>
      db.$transaction(async (tx) => {
        await wallet.assertSufficientWithdrawableBalanceTx(tx, walletId, 80);
        return wallet.createWalletEntryTx(tx, {
          walletId,
          amount: -80,
          type: "PAYOUT",
          referenceType: "PayoutRequest",
          referenceId,
          description: "Concurrent payout",
        });
      });

    const results = await Promise.allSettled([
      payout(uniqueTestId("payout")),
      payout(uniqueTestId("payout")),
    ]);

    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const rejected = results.find((r) => r.status === "rejected");
    expect(String((rejected as PromiseRejectedResult).reason)).toMatch(
      /INSUFFICIENT_BALANCE/
    );

    const stored = await db.wallet.findUniqueOrThrow({ where: { id: walletId } });
    expect(Number(stored.balance)).toBe(20);
    expect(await wallet.getWithdrawableBalance(walletId)).toBe(20);
    expect(
      await db.walletLedgerEntry.count({ where: { walletId, type: "PAYOUT" } })
    ).toBe(1);
    expect(await wallet.verifyWalletBalance(walletId)).toBe(true);
  });
});
