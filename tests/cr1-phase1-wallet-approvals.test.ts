import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Focused unit coverage for the Phase 1 CR-1 wallet approvals.
 *
 * IMPORTANT: `db.$transaction` is replaced with an in-memory emulator. It keeps
 * a working copy of state inside the callback and only promotes it to
 * "committed" state when the callback resolves. A thrown callback discards the
 * working copy. This models the *intent* of transaction rollback and lets tests
 * distinguish attempted writes from committed writes.
 *
 * It does NOT exercise PostgreSQL, `SELECT ... FOR UPDATE`, MVCC, or real
 * rollback. Real concurrency and rollback safety still require integration
 * tests against a live PostgreSQL instance.
 */

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  headers: vi.fn(async () => new Headers()),
  can: vi.fn(),
  isSuperAdmin: vi.fn(),
  getUserWithRoles: vi.fn(),
  dbTransaction: vi.fn(),
  advertisingPurchaseFindUnique: vi.fn(),
  advertisingPurchaseUpdateMany: vi.fn(),
  sponsoredPlacementCreate: vi.fn(),
  walletFindUnique: vi.fn(),
  promoCodePurchaseFindUnique: vi.fn(),
  promoCodePurchaseUpdateMany: vi.fn(),
  promoCodeFindUnique: vi.fn(),
  promoCodeCreate: vi.fn(),
  txWalletFindUnique: vi.fn(),
  txWalletUpdate: vi.fn(),
  txLedgerCreate: vi.fn(),
  createWalletEntryTx: vi.fn(),
  createAuditLog: vi.fn(),
  createNotification: vi.fn(),
  checkRateLimit: vi.fn(),
  isFeatureEnabled: vi.fn(),
  enqueueAdvertisingBlast: vi.fn(),
  getReferralAnomalyCount: vi.fn(),
  getAllSettings: vi.fn(),
  getSetting: vi.fn(),
  getNumberSetting: vi.fn(),
  setSetting: vi.fn(),
}));

vi.mock("next/headers", () => ({ headers: mocks.headers }));
vi.mock("@/lib/auth", () => ({
  auth: { api: { getSession: mocks.getSession } },
}));
vi.mock("@/lib/authorization", () => ({
  can: mocks.can,
  isSuperAdmin: mocks.isSuperAdmin,
  getUserWithRoles: mocks.getUserWithRoles,
}));
vi.mock("@/lib/db", () => ({
  db: {
    $transaction: mocks.dbTransaction,
    advertisingPurchase: { findUnique: mocks.advertisingPurchaseFindUnique },
    wallet: { findUnique: mocks.walletFindUnique },
    promoCodePurchase: { findUnique: mocks.promoCodePurchaseFindUnique },
    promoCode: { findUnique: mocks.promoCodeFindUnique },
  },
}));
vi.mock("@/lib/services/wallet", () => ({
  createWalletEntryTx: mocks.createWalletEntryTx,
}));
vi.mock("@/lib/services/audit", () => ({ createAuditLog: mocks.createAuditLog }));
vi.mock("@/lib/services/notification", () => ({
  createNotification: mocks.createNotification,
}));
vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: mocks.checkRateLimit,
  RATE_LIMITS: {
    ADMIN_ACTION: "ADMIN_ACTION",
    ADVERTISING_PURCHASE: "ADVERTISING_PURCHASE",
  },
}));
vi.mock("@/lib/services/feature-flags", () => ({
  isFeatureEnabled: mocks.isFeatureEnabled,
}));
vi.mock("@/lib/queue", () => ({
  enqueueAdvertisingBlast: mocks.enqueueAdvertisingBlast,
}));
vi.mock("@/lib/services/advertising-segments", () => ({
  serializeSegment: vi.fn(() => "{}"),
}));
vi.mock("@/lib/services/referral", () => ({
  getReferralAnomalyCount: mocks.getReferralAnomalyCount,
}));
vi.mock("@/lib/services/settings", () => ({
  getAllSettings: mocks.getAllSettings,
  getSetting: mocks.getSetting,
  getNumberSetting: mocks.getNumberSetting,
  setSetting: mocks.setSetting,
}));

import { approveAdvertisingPurchase } from "@/actions/advertising";
import { approvePromoPurchase } from "@/actions/admin";

const AD_PURCHASE = {
  id: "purchase-1",
  instructorId: "instructor-1",
  courseId: "course-1",
  planId: "plan-1",
  status: "PENDING_APPROVAL",
  plan: {
    id: "plan-1",
    name: "Top Ad",
    price: 200,
    durationDays: 7,
    adType: "TOP_PLACEMENT",
  },
  course: { title: "Test Course" },
  instructor: { id: "instructor-1", name: "Instructor" },
};

const PROMO_PURCHASE = {
  id: "promo-purchase-1",
  instructorId: "instructor-1",
  courseId: "course-1",
  status: "PENDING_APPROVAL",
  packagePrice: 300,
  studentCount: 10,
  proposedCode: "SAVE10",
  validityTier: { months: 3 },
  course: { title: "Test Course" },
  instructor: { id: "instructor-1", name: "Instructor" },
};

type PurchaseStatus = "PENDING_APPROVAL" | "APPROVED";

type TxState = {
  advertisingPurchaseStatus: PurchaseStatus;
  promoPurchaseStatus: PurchaseStatus;
  walletBalance: number;
  placements: Array<{ id: string; costEntryId: string }>;
  promoCode: { code: string } | null;
};

const BASELINE_STATE: TxState = {
  advertisingPurchaseStatus: "PENDING_APPROVAL",
  promoPurchaseStatus: "PENDING_APPROVAL",
  walletBalance: 1000,
  placements: [],
  promoCode: null,
};

function cloneState(state: TxState): TxState {
  return {
    ...state,
    placements: state.placements.map((placement) => ({ ...placement })),
    promoCode: state.promoCode ? { ...state.promoCode } : null,
  };
}

/** State visible outside the transaction: changes only when a callback commits. */
let committedState: TxState;
/** State mutated inside the transaction; discarded if the callback throws. */
let workingState: TxState;
/** Every write the callback attempted, including ones later rolled back. */
let attemptedWrites: string[];
/** Writes that were still present when the callback resolved. */
let committedWrites: string[];
/** When set, the mocked helper rejects as if its wallet debit failed. */
let nextWalletDebitError: Error | null;
/** When set, PromoCode creation rejects with this error. */
let nextPromoCodeCreateError: unknown;

const tx = {
  advertisingPurchase: { updateMany: mocks.advertisingPurchaseUpdateMany },
  sponsoredPlacement: { create: mocks.sponsoredPlacementCreate },
  promoCodePurchase: { updateMany: mocks.promoCodePurchaseUpdateMany },
  promoCode: { create: mocks.promoCodeCreate },
  wallet: { findUnique: mocks.txWalletFindUnique, update: mocks.txWalletUpdate },
  walletLedgerEntry: { create: mocks.txLedgerCreate },
};

beforeEach(() => {
  vi.clearAllMocks();

  committedState = cloneState(BASELINE_STATE);
  workingState = cloneState(BASELINE_STATE);
  attemptedWrites = [];
  committedWrites = [];
  nextWalletDebitError = null;
  nextPromoCodeCreateError = undefined;

  mocks.headers.mockResolvedValue(new Headers());
  mocks.getSession.mockResolvedValue({ user: { id: "admin-1" } });
  mocks.getUserWithRoles.mockResolvedValue({ id: "admin-1" });
  mocks.can.mockReturnValue(true);
  mocks.isSuperAdmin.mockReturnValue(true);
  mocks.checkRateLimit.mockResolvedValue({ allowed: true });
  mocks.isFeatureEnabled.mockResolvedValue(true);
  mocks.createAuditLog.mockResolvedValue(undefined);
  mocks.createNotification.mockResolvedValue(undefined);
  mocks.enqueueAdvertisingBlast.mockResolvedValue(undefined);
  mocks.getReferralAnomalyCount.mockResolvedValue(0);
  mocks.getAllSettings.mockResolvedValue({});
  mocks.getSetting.mockResolvedValue(null);
  mocks.getNumberSetting.mockResolvedValue(0);
  mocks.setSetting.mockResolvedValue({});

  mocks.advertisingPurchaseFindUnique.mockResolvedValue(AD_PURCHASE);
  mocks.promoCodePurchaseFindUnique.mockResolvedValue(PROMO_PURCHASE);
  mocks.walletFindUnique.mockResolvedValue({
    id: "wallet-1",
    userId: "instructor-1",
    balance: 1000,
  });
  mocks.promoCodeFindUnique.mockResolvedValue(null);

  // The mocked helper records an attempted debit. On success it updates the
  // working transaction state; on failure it throws before writing anything.
  mocks.createWalletEntryTx.mockImplementation(async (_tx: unknown, params: { amount: number }) => {
    attemptedWrites.push("wallet.debit");
    if (nextWalletDebitError) throw nextWalletDebitError;
    const nextBalance = workingState.walletBalance + params.amount;
    if (nextBalance < 0) throw new Error("Insufficient wallet balance");
    attemptedWrites.push("walletLedgerEntry.create");
    workingState.walletBalance = nextBalance;
    return { id: "ledger-1", amount: params.amount, balanceAfter: nextBalance };
  });

  mocks.advertisingPurchaseUpdateMany.mockImplementation(
    async ({ where, data }: { where: { status: PurchaseStatus }; data: { status: PurchaseStatus } }) => {
      attemptedWrites.push("advertising.claim");
      // Conditional claim: loses if the purchase is no longer pending.
      if (workingState.advertisingPurchaseStatus !== where.status) return { count: 0 };
      workingState.advertisingPurchaseStatus = data.status;
      return { count: 1 };
    }
  );

  mocks.sponsoredPlacementCreate.mockImplementation(
    async ({ data }: { data: { costEntryId: string } }) => {
      attemptedWrites.push("sponsoredPlacement.create");
      const placement = {
        id: `placement-${workingState.placements.length + 1}`,
        costEntryId: data.costEntryId,
      };
      workingState.placements.push(placement);
      return placement;
    }
  );

  mocks.promoCodePurchaseUpdateMany.mockImplementation(
    async ({ where, data }: { where: { status: PurchaseStatus }; data: { status: PurchaseStatus } }) => {
      attemptedWrites.push("promo.claim");
      // Conditional claim: loses if the purchase is no longer pending.
      if (workingState.promoPurchaseStatus !== where.status) return { count: 0 };
      workingState.promoPurchaseStatus = data.status;
      return { count: 1 };
    }
  );

  mocks.promoCodeCreate.mockImplementation(async ({ data }: { data: { code: string } }) => {
    attemptedWrites.push("promoCode.create");
    if (nextPromoCodeCreateError) throw nextPromoCodeCreateError;
    workingState.promoCode = { code: data.code };
    return { id: "code-1", ...data };
  });

  // Legacy direct-write paths. These must never be used by the approval flows.
  mocks.txWalletFindUnique.mockImplementation(async () => {
    attemptedWrites.push("legacy.wallet.findUnique");
    return { id: "wallet-1", balance: String(workingState.walletBalance) };
  });
  mocks.txWalletUpdate.mockImplementation(async ({ data }: { data: { balance: number } }) => {
    attemptedWrites.push("legacy.wallet.update");
    workingState.walletBalance = Number(data.balance);
    return {};
  });
  mocks.txLedgerCreate.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
    attemptedWrites.push("legacy.walletLedgerEntry.create");
    return { id: "ledger-direct", ...data };
  });

  mocks.dbTransaction.mockImplementation(
    async (fn: (transaction: unknown) => Promise<unknown>) => {
      attemptedWrites = [];
      workingState = cloneState(committedState);
      try {
        const result = await fn(tx);
        // The callback resolved, so promote the working copy to committed and
        // record which attempted writes survived.
        committedState = workingState;
        committedWrites = [...attemptedWrites];
        return result;
      } catch (error) {
        // The callback threw, so discard the working copy. `attemptedWrites`
        // remains available to show what was tried before the failure.
        workingState = cloneState(committedState);
        committedWrites = [];
        throw error;
      }
    }
  );
});

describe("advertising approval (CR-1)", () => {
  it("debits through createWalletEntryTx with the ADVERTISING type", async () => {
    const result = await approveAdvertisingPurchase({
      advertisingPurchaseId: "purchase-1",
    });

    expect(result).toEqual({
      id: "purchase-1",
      price: 200,
      endDate: expect.any(Date),
    });
    expect(mocks.createWalletEntryTx).toHaveBeenCalledTimes(1);
    expect(mocks.createWalletEntryTx).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        walletId: "wallet-1",
        amount: -200,
        type: "ADVERTISING",
        referenceType: "AdvertisingPurchase",
        referenceId: "purchase-1",
        createdByUserId: "admin-1",
        reason: "Advertising purchase approval",
      })
    );
    expect(mocks.sponsoredPlacementCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({ costEntryId: "ledger-1" }),
    });

    expect(mocks.txWalletFindUnique).not.toHaveBeenCalled();
    expect(mocks.txWalletUpdate).not.toHaveBeenCalled();
    expect(mocks.txLedgerCreate).not.toHaveBeenCalled();

    // Successful transaction: claim + debit + placement all committed.
    expect(committedWrites).toEqual([
      "advertising.claim",
      "wallet.debit",
      "walletLedgerEntry.create",
      "sponsoredPlacement.create",
    ]);
    expect(committedState).toEqual({
      advertisingPurchaseStatus: "APPROVED",
      promoPurchaseStatus: "PENDING_APPROVAL",
      walletBalance: 800,
      placements: [{ id: "placement-1", costEntryId: "ledger-1" }],
      promoCode: null,
    });
  });

  it("claims the purchase before mutating the wallet", async () => {
    await approveAdvertisingPurchase({ advertisingPurchaseId: "purchase-1" });

    expect(mocks.advertisingPurchaseUpdateMany).toHaveBeenCalledWith({
      where: { id: "purchase-1", status: "PENDING_APPROVAL" },
      data: expect.objectContaining({
        status: "APPROVED",
        price: 200,
        startDate: expect.any(Date),
        endDate: expect.any(Date),
        reviewedByUserId: "admin-1",
        reviewedAt: expect.any(Date),
      }),
    });

    const claimOrder =
      mocks.advertisingPurchaseUpdateMany.mock.invocationCallOrder[0];
    const debitOrder = mocks.createWalletEntryTx.mock.invocationCallOrder[0];
    const placementOrder =
      mocks.sponsoredPlacementCreate.mock.invocationCallOrder[0];
    const transactionOrder = mocks.dbTransaction.mock.invocationCallOrder[0];
    const notificationOrder =
      mocks.createNotification.mock.invocationCallOrder[0];
    const auditOrder = mocks.createAuditLog.mock.invocationCallOrder[0];

    expect(claimOrder).toBeLessThan(debitOrder);
    expect(debitOrder).toBeLessThan(placementOrder);
    expect(transactionOrder).toBeLessThan(notificationOrder);
    expect(transactionOrder).toBeLessThan(auditOrder);
  });

  it("fails with CONFLICT and records no committed writes when the claim is lost", async () => {
    // Simulate another admin having already moved the purchase out of pending.
    committedState.advertisingPurchaseStatus = "APPROVED";
    const before = cloneState(committedState);

    await expect(
      approveAdvertisingPurchase({ advertisingPurchaseId: "purchase-1" })
    ).rejects.toThrow("CONFLICT: Purchase was already reviewed by another admin");

    // The claim was attempted, but no financial or business write followed.
    expect(attemptedWrites).toEqual(["advertising.claim"]);
    expect(mocks.createWalletEntryTx).not.toHaveBeenCalled();
    expect(mocks.sponsoredPlacementCreate).not.toHaveBeenCalled();
    expect(mocks.txWalletUpdate).not.toHaveBeenCalled();
    expect(committedWrites).toEqual([]);
    expect(committedState).toEqual(before);
  });

  it("fails with CONFLICT and records no committed placement when the wallet debit fails", async () => {
    nextWalletDebitError = new Error("Insufficient wallet balance");
    const before = cloneState(committedState);

    await expect(
      approveAdvertisingPurchase({ advertisingPurchaseId: "purchase-1" })
    ).rejects.toThrow("CONFLICT: Insufficient wallet balance");

    // Claim and debit were attempted; the placement was not.
    expect(attemptedWrites).toEqual(["advertising.claim", "wallet.debit"]);
    expect(mocks.sponsoredPlacementCreate).not.toHaveBeenCalled();
    expect(mocks.txWalletUpdate).not.toHaveBeenCalled();
    expect(mocks.txLedgerCreate).not.toHaveBeenCalled();
    expect(committedWrites).toEqual([]);
    // The failed transaction left no collection, debit, or status change behind.
    expect(committedState).toEqual(before);
    expect(committedState.placements).toEqual([]);
    expect(committedState.walletBalance).toBe(1000);
  });
});

describe("promo approval (CR-1)", () => {
  it("debits through createWalletEntryTx with the PROMO_DISCOUNT type", async () => {
    const result = await approvePromoPurchase({ promoPurchaseId: "promo-purchase-1" });

    expect(result).toBeUndefined();
    expect(mocks.createWalletEntryTx).toHaveBeenCalledTimes(1);
    expect(mocks.createWalletEntryTx).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        walletId: "wallet-1",
        amount: -300,
        type: "PROMO_DISCOUNT",
        referenceType: "PromoCodePurchase",
        referenceId: "promo-purchase-1",
        createdByUserId: "admin-1",
        reason: "Promo package purchase",
      })
    );
    expect(mocks.promoCodeCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        code: "SAVE10",
        courseId: "course-1",
        createdByUserId: "admin-1",
      }),
    });

    expect(mocks.txWalletFindUnique).not.toHaveBeenCalled();
    expect(mocks.txWalletUpdate).not.toHaveBeenCalled();
    expect(mocks.txLedgerCreate).not.toHaveBeenCalled();

    // Successful transaction: claim + debit + promo code all committed.
    expect(committedWrites).toEqual([
      "promo.claim",
      "wallet.debit",
      "walletLedgerEntry.create",
      "promoCode.create",
    ]);
    expect(committedState).toEqual({
      advertisingPurchaseStatus: "PENDING_APPROVAL",
      promoPurchaseStatus: "APPROVED",
      walletBalance: 700,
      placements: [],
      promoCode: { code: "SAVE10" },
    });
  });

  it("claims the purchase before mutating the wallet or creating the code", async () => {
    await approvePromoPurchase({ promoPurchaseId: "promo-purchase-1" });

    expect(mocks.promoCodePurchaseUpdateMany).toHaveBeenCalledWith({
      where: { id: "promo-purchase-1", status: "PENDING_APPROVAL" },
      data: expect.objectContaining({
        status: "APPROVED",
        activatedCode: "SAVE10",
        reviewedByUserId: "admin-1",
      }),
    });

    const claimOrder =
      mocks.promoCodePurchaseUpdateMany.mock.invocationCallOrder[0];
    const debitOrder = mocks.createWalletEntryTx.mock.invocationCallOrder[0];
    const codeOrder = mocks.promoCodeCreate.mock.invocationCallOrder[0];
    const transactionOrder = mocks.dbTransaction.mock.invocationCallOrder[0];
    const notificationOrder =
      mocks.createNotification.mock.invocationCallOrder[0];
    const auditOrder = mocks.createAuditLog.mock.invocationCallOrder[0];

    expect(claimOrder).toBeLessThan(debitOrder);
    expect(debitOrder).toBeLessThan(codeOrder);
    expect(transactionOrder).toBeLessThan(notificationOrder);
    expect(transactionOrder).toBeLessThan(auditOrder);
  });

  it("fails with CONFLICT and records no committed writes when the claim is lost", async () => {
    // Simulate another admin having already moved the purchase out of pending.
    committedState.promoPurchaseStatus = "APPROVED";
    const before = cloneState(committedState);

    await expect(
      approvePromoPurchase({ promoPurchaseId: "promo-purchase-1" })
    ).rejects.toThrow("CONFLICT: Purchase already reviewed");

    // The claim was attempted, but no debit or code creation followed.
    expect(attemptedWrites).toEqual(["promo.claim"]);
    expect(mocks.createWalletEntryTx).not.toHaveBeenCalled();
    expect(mocks.promoCodeCreate).not.toHaveBeenCalled();
    expect(mocks.txWalletUpdate).not.toHaveBeenCalled();
    expect(committedWrites).toEqual([]);
    expect(committedState).toEqual(before);
  });

  it("fails with CONFLICT and records no committed promo code when the wallet debit fails", async () => {
    nextWalletDebitError = new Error("Insufficient wallet balance");
    const before = cloneState(committedState);

    await expect(
      approvePromoPurchase({ promoPurchaseId: "promo-purchase-1" })
    ).rejects.toThrow("CONFLICT: Insufficient wallet balance");

    // Claim and debit were attempted; code creation was not.
    expect(attemptedWrites).toEqual(["promo.claim", "wallet.debit"]);
    expect(mocks.promoCodeCreate).not.toHaveBeenCalled();
    expect(mocks.txWalletUpdate).not.toHaveBeenCalled();
    expect(mocks.txLedgerCreate).not.toHaveBeenCalled();
    expect(committedWrites).toEqual([]);
    // The failed transaction left no debit, code, or status change behind.
    expect(committedState).toEqual(before);
    expect(committedState.promoCode).toBeNull();
    expect(committedState.walletBalance).toBe(1000);
  });

  it("records the P2002 failure and commits neither the promo claim nor the debit", async () => {
    nextPromoCodeCreateError = Object.assign(new Error("Unique constraint failed"), {
      code: "P2002",
    });
    const before = cloneState(committedState);

    await expect(
      approvePromoPurchase({ promoPurchaseId: "promo-purchase-1" })
    ).rejects.toThrow("CONFLICT: Promo code is already taken");

    // The claim, debit, and code creation were all attempted before P2002.
    expect(attemptedWrites).toEqual([
      "promo.claim",
      "wallet.debit",
      "walletLedgerEntry.create",
      "promoCode.create",
    ]);
    // Nothing committed: the emulator discarded the working copy on throw.
    expect(committedWrites).toEqual([]);
    expect(committedState).toEqual(before);
    expect(committedState.promoPurchaseStatus).toBe("PENDING_APPROVAL");
    expect(committedState.walletBalance).toBe(1000);
    expect(committedState.promoCode).toBeNull();
  });
});
