import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  headers: vi.fn(async () => new Headers()),
  getUserWithRoles: vi.fn(),
  can: vi.fn(),
  isGloballyEnabled: vi.fn(),
  isCourseAiQualifying: vi.fn(),
  isCourseAiEnabled: vi.fn(),
  getAiPricingForCourse: vi.fn(),
  hasAiEntitlement: vi.fn(),
  createWalletEntryTx: vi.fn(),
  checkRateLimit: vi.fn(),
  courseFindUnique: vi.fn(),
  walletFindUnique: vi.fn(),
  pricingRuleFindUnique: vi.fn(),
  entitlementCreate: vi.fn(),
  transaction: vi.fn(),
  txEntitlementCreate: vi.fn(),
  txWalletUpdate: vi.fn(),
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
    course: { findUnique: mocks.courseFindUnique },
    wallet: { findUnique: mocks.walletFindUnique },
    aiPricingRule: { findUnique: mocks.pricingRuleFindUnique },
    courseAiEntitlement: { create: mocks.entitlementCreate },
    $transaction: mocks.transaction,
  },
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
vi.mock("@/lib/services/ai", () => ({
  isGloballyEnabled: mocks.isGloballyEnabled,
  isCourseAiQualifying: mocks.isCourseAiQualifying,
  isCourseAiEnabled: mocks.isCourseAiEnabled,
  getAiPricingForCourse: mocks.getAiPricingForCourse,
  hasAiEntitlement: mocks.hasAiEntitlement,
}));
vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: mocks.checkRateLimit,
  RATE_LIMITS: { ENROLL: { points: 5, duration: 60 } },
}));

import { purchaseAiEntitlement } from "@/actions/ai-entitlement";

const RULE = {
  id: "rule-1",
  isActive: true,
  label: "Standard",
  minHours: 1,
  maxHours: 20,
  price: "250",
};
const COURSE = {
  estimatedHours: 10,
  title: "Secure Course",
  instructorId: "owner-1",
  price: "500",
};

beforeEach(() => {
  for (const mock of Object.values(mocks)) {
    if (typeof mock === "function" && "mockReset" in mock) mock.mockReset();
  }

  mocks.getSession.mockResolvedValue({ user: { id: "student-1" } });
  mocks.getUserWithRoles.mockResolvedValue({ id: "student-1", roleAssignments: [] });
  mocks.can.mockReturnValue(true);
  mocks.isGloballyEnabled.mockResolvedValue(true);
  mocks.isCourseAiQualifying.mockResolvedValue(true);
  mocks.isCourseAiEnabled.mockResolvedValue(true);
  mocks.hasAiEntitlement.mockResolvedValue(false);
  mocks.checkRateLimit.mockResolvedValue({ allowed: true, retryAfterMs: 0 });
  mocks.pricingRuleFindUnique.mockResolvedValue(RULE);
  mocks.courseFindUnique.mockResolvedValue(COURSE);
  mocks.walletFindUnique.mockResolvedValue({ id: "wallet-1", balance: "1000" });
  mocks.createWalletEntryTx.mockResolvedValue({ id: "ledger-1" });
  mocks.transaction.mockImplementation(async (fn: (tx: unknown) => unknown) =>
    fn({
      courseAiEntitlement: { create: mocks.txEntitlementCreate },
      wallet: { update: mocks.txWalletUpdate },
    }),
  );
  mocks.txEntitlementCreate.mockResolvedValue({ id: "entitlement-1" });
  mocks.entitlementCreate.mockResolvedValue({ id: "entitlement-1" });
});

const INPUT = { courseId: "course-1", ruleId: "rule-1" };

describe("H-04 AI entitlement kill switches run before money moves", () => {
  it("rejects a non-qualifying course", async () => {
    mocks.isCourseAiQualifying.mockResolvedValue(false);
    await expect(purchaseAiEntitlement(INPUT)).rejects.toThrow(
      /FORBIDDEN: Course does not qualify/,
    );
    expect(mocks.createWalletEntryTx).not.toHaveBeenCalled();
  });

  it("rejects a course whose AI assistant is disabled", async () => {
    mocks.isCourseAiEnabled.mockResolvedValue(false);
    await expect(purchaseAiEntitlement(INPUT)).rejects.toThrow(
      /FORBIDDEN: AI assistant is disabled/,
    );
    expect(mocks.createWalletEntryTx).not.toHaveBeenCalled();
    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("rejects an existing entitlement without debiting", async () => {
    mocks.hasAiEntitlement.mockResolvedValue(true);
    await expect(purchaseAiEntitlement(INPUT)).rejects.toThrow(/CONFLICT/);
    expect(mocks.createWalletEntryTx).not.toHaveBeenCalled();
  });
});

describe("H-04 wallet debit and entitlement insert share one transaction", () => {
  it("debits the server-side price and creates the entitlement atomically", async () => {
    const result = await purchaseAiEntitlement(INPUT);

    expect(result).toEqual({ id: "entitlement-1" });
    expect(mocks.createWalletEntryTx).toHaveBeenCalledTimes(1);
    expect(mocks.createWalletEntryTx).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({
        walletId: "wallet-1",
        amount: -250,
        type: "AI_ENTITLEMENT",
        referenceType: "Course",
        referenceId: "course-1",
      }),
    );
    expect(mocks.txWalletUpdate).not.toHaveBeenCalled();
    expect(mocks.createAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ action: "ai_entitlement.purchase" }),
    );
  });

  it("maps a duplicate entitlement race (P2002) to CONFLICT and rolls back", async () => {
    mocks.txEntitlementCreate.mockRejectedValue({ code: "P2002" });

    await expect(purchaseAiEntitlement(INPUT)).rejects.toThrow(
      /CONFLICT: AI entitlement already active/,
    );
    expect(mocks.createAuditLog).not.toHaveBeenCalled();
    expect(mocks.createNotification).not.toHaveBeenCalled();
  });

  it("maps insufficient balance to a stable error", async () => {
    mocks.createWalletEntryTx.mockRejectedValue(
      new Error("Insufficient wallet balance"),
    );

    await expect(purchaseAiEntitlement(INPUT)).rejects.toThrow(
      /INSUFFICIENT_BALANCE/,
    );
    expect(mocks.txEntitlementCreate).not.toHaveBeenCalled();
  });
});

describe("H-04 free entitlement is idempotent under a race", () => {
  beforeEach(() => {
    mocks.pricingRuleFindUnique.mockResolvedValue({ ...RULE, price: "0" });
  });

  it("creates a free entitlement without a wallet debit", async () => {
    await purchaseAiEntitlement(INPUT);
    expect(mocks.createWalletEntryTx).not.toHaveBeenCalled();
    expect(mocks.entitlementCreate).toHaveBeenCalledTimes(1);
  });

  it("maps P2002 to CONFLICT", async () => {
    mocks.entitlementCreate.mockRejectedValue({ code: "P2002" });
    await expect(purchaseAiEntitlement(INPUT)).rejects.toThrow(/CONFLICT/);
  });
});
