import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  headers: vi.fn(async () => new Headers()),
  getUserWithRoles: vi.fn(),
  can: vi.fn(),
  getNumberSetting: vi.fn(),
  createWalletEntryTx: vi.fn(),
  getNumber: vi.fn(),
  courseFindMany: vi.fn(),
  diplomaFindMany: vi.fn(),
  walletFindUnique: vi.fn(),
  userFindMany: vi.fn(),
  requestFindUnique: vi.fn(),
  transaction: vi.fn(),
  txRequestCreate: vi.fn(),
  txClaimUpdateMany: vi.fn(),
  txLedgerFindUnique: vi.fn(),
  txWalletFindUnique: vi.fn(),
  createAuditLog: vi.fn(),
  createNotification: vi.fn(),
}));

vi.mock("next/headers", () => ({ headers: mocks.headers }));
vi.mock("@/lib/auth", () => ({
  auth: { api: { getSession: mocks.getSession } },
}));
vi.mock("@/lib/authorization", () => ({
  getUserWithRoles: mocks.getUserWithRoles,
  can: mocks.can,
}));
vi.mock("@/lib/db", () => ({
  db: {
    course: { findMany: mocks.courseFindMany },
    diploma: { findMany: mocks.diplomaFindMany },
    wallet: { findUnique: mocks.walletFindUnique },
    user: { findMany: mocks.userFindMany },
    analyticsRequest: {
      findUnique: mocks.requestFindUnique,
    },
    $transaction: mocks.transaction,
  },
}));
vi.mock("@/lib/services/settings", () => ({
  getNumberSetting: mocks.getNumberSetting,
}));
vi.mock("@/lib/services/wallet", () => ({
  createWalletEntryTx: mocks.createWalletEntryTx,
}));
vi.mock("@/lib/services/audit", () => ({
  createAuditLog: mocks.createAuditLog,
}));
vi.mock("@/lib/services/notification", () => ({
  createNotification: mocks.createNotification,
}));

import {
  cancelAnalyticsRequest,
  submitAnalyticsRequest,
} from "@/actions/analytics";

function buildTx() {
  return {
    analyticsRequest: {
      create: mocks.txRequestCreate,
      updateMany: mocks.txClaimUpdateMany,
    },
    walletLedgerEntry: { findUnique: mocks.txLedgerFindUnique },
    wallet: { findUnique: mocks.txWalletFindUnique },
  };
}

beforeEach(() => {
  for (const mock of Object.values(mocks)) {
    if (typeof mock === "function" && "mockReset" in mock) mock.mockReset();
  }

  mocks.getSession.mockResolvedValue({ user: { id: "instructor-1" } });
  mocks.getUserWithRoles.mockResolvedValue({
    id: "instructor-1",
    roleAssignments: [],
  });
  mocks.can.mockReturnValue(true);
  mocks.getNumberSetting.mockImplementation(async (key: string) =>
    key === "deep_analysis_course_price" ? 50 : 100,
  );
  mocks.courseFindMany.mockResolvedValue([
    { id: "course-1", title: "Course One" },
  ]);
  mocks.diplomaFindMany.mockResolvedValue([]);
  mocks.walletFindUnique.mockResolvedValue({ id: "wallet-1", balance: "1000" });
  mocks.userFindMany.mockResolvedValue([]);
  mocks.transaction.mockImplementation(async (fn: (tx: unknown) => unknown) =>
    fn(buildTx()),
  );
  mocks.txRequestCreate.mockResolvedValue({ id: "request-1" });
  mocks.createWalletEntryTx.mockResolvedValue({ id: "ledger-1" });
});

describe("H-07 analytics submit debits through the locked wallet helper", () => {
  it("rejects before the transaction when the balance is insufficient", async () => {
    mocks.walletFindUnique.mockResolvedValue({ id: "wallet-1", balance: "10" });

    await expect(
      submitAnalyticsRequest([{ id: "course-1", type: "course" }], "help"),
    ).rejects.toThrow(/INSUFFICIENT_BALANCE/);
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("maps an in-transaction insufficient balance to a stable error", async () => {
    mocks.createWalletEntryTx.mockRejectedValue(
      new Error("Insufficient wallet balance"),
    );

    await expect(
      submitAnalyticsRequest([{ id: "course-1", type: "course" }], "help"),
    ).rejects.toThrow(/INSUFFICIENT_BALANCE/);
    expect(mocks.txRequestCreate).not.toHaveBeenCalled();
  });

  it("debits -totalPrice and links the request to that ledger entry", async () => {
    const result = await submitAnalyticsRequest(
      [{ id: "course-1", type: "course" }],
      "help",
    );

    expect(result).toEqual({ success: true, requestId: "request-1" });
    expect(mocks.createWalletEntryTx).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        walletId: "wallet-1",
        amount: -50,
        type: "ANALYTICS_DEEP_ANALYSIS",
      }),
    );
    expect(mocks.txRequestCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          walletDebitEntryId: "ledger-1",
          totalPrice: 50,
        }),
      }),
    );
  });
});

describe("H-07 analytics cancel refunds exactly once", () => {
  const pendingRequest = {
    id: "request-1",
    instructorId: "instructor-1",
    status: "PENDING",
    walletDebitEntryId: "ledger-1",
  };

  beforeEach(() => {
    mocks.requestFindUnique.mockResolvedValue(pendingRequest);
    mocks.txClaimUpdateMany.mockResolvedValue({ count: 1 });
    mocks.txLedgerFindUnique.mockResolvedValue({ id: "ledger-1", amount: -50 });
    mocks.txWalletFindUnique.mockResolvedValue({ id: "wallet-1" });
    mocks.createWalletEntryTx.mockResolvedValue({ id: "refund-1" });
  });

  it("claims PENDING → CANCELLED and refunds the debit", async () => {
    await expect(cancelAnalyticsRequest("request-1")).resolves.toEqual({
      success: true,
    });

    expect(mocks.txClaimUpdateMany).toHaveBeenCalledWith({
      where: {
        id: "request-1",
        instructorId: "instructor-1",
        status: "PENDING",
      },
      data: { status: "CANCELLED" },
    });
    expect(mocks.createWalletEntryTx).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        walletId: "wallet-1",
        amount: 50,
        referenceType: "AnalyticsRequest",
        referenceId: "request-1",
      }),
    );
  });

  it("does not refund when the atomic claim loses a race", async () => {
    mocks.txClaimUpdateMany.mockResolvedValue({ count: 0 });

    await expect(cancelAnalyticsRequest("request-1")).rejects.toThrow(
      /CONFLICT/,
    );
    expect(mocks.createWalletEntryTx).not.toHaveBeenCalled();
  });

  it("refunds only once across repeated calls", async () => {
    mocks.txClaimUpdateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 });

    await expect(cancelAnalyticsRequest("request-1")).resolves.toEqual({
      success: true,
    });
    await expect(cancelAnalyticsRequest("request-1")).rejects.toThrow(
      /CONFLICT/,
    );

    expect(mocks.createWalletEntryTx).toHaveBeenCalledTimes(1);
  });

  it("rejects non-PENDING requests before opening a transaction", async () => {
    mocks.requestFindUnique.mockResolvedValue({
      ...pendingRequest,
      status: "DELIVERED",
    });

    await expect(cancelAnalyticsRequest("request-1")).rejects.toThrow(
      /CONFLICT/,
    );
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("rejects a request owned by another instructor", async () => {
    mocks.requestFindUnique.mockResolvedValue({
      ...pendingRequest,
      instructorId: "someone-else",
    });

    await expect(cancelAnalyticsRequest("request-1")).rejects.toThrow(
      /FORBIDDEN/,
    );
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("still cancels when no debit ledger entry is linked", async () => {
    mocks.requestFindUnique.mockResolvedValue({
      ...pendingRequest,
      walletDebitEntryId: null,
    });

    await expect(cancelAnalyticsRequest("request-1")).resolves.toEqual({
      success: true,
    });
    expect(mocks.createWalletEntryTx).not.toHaveBeenCalled();
  });
});
