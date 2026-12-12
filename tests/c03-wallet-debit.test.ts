import { beforeEach, describe, expect, it, vi } from "vitest";

const USER_ID = "student-1";
const INSTRUCTOR_ID = "instructor-1";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  headers: vi.fn(async () => new Headers()),
  getUserWithRoles: vi.fn(),
  can: vi.fn(),
  isSuperAdmin: vi.fn(),
  requireSessionActor: vi.fn(),
  dbTransaction: vi.fn(),
  courseFindUnique: vi.fn(),
  diplomaFindFirst: vi.fn(),
  diplomaFindUnique: vi.fn(),
  enrollmentFindUnique: vi.fn(),
  enrollmentFindMany: vi.fn(),
  enrollmentCreate: vi.fn(),
  enrollmentCreateManyAndReturn: vi.fn(),
  enrollmentUpdateMany: vi.fn(),
  promoCodeFindUnique: vi.fn(),
  promoCodeUpdate: vi.fn(),
  courseUpdate: vi.fn(),
  instructorProfileUpdate: vi.fn(),
  walletFindUnique: vi.fn(),
  txWalletFindUnique: vi.fn(),
  createWalletEntry: vi.fn(),
  createWalletEntryTx: vi.fn(),
  settleCourseCommissionInTx: vi.fn(),
  resolveTransactionCommission: vi.fn(),
  getReferralInstructorId: vi.fn(),
  clearReferralCookie: vi.fn(),
  resolveAffiliateAttribution: vi.fn(),
  creditAffiliateCommission: vi.fn(),
  clearAffiliateCookie: vi.fn(),
  createAuditLog: vi.fn(),
  createNotification: vi.fn(),
  recomputeInstructorBadges: vi.fn(),
  getNumberSetting: vi.fn(),
  isFeatureEnabled: vi.fn(),
  enqueueRecommendationRecompute: vi.fn(),
  checkRateLimit: vi.fn(),
  generateSlug: vi.fn(),
  computeEnrollmentProgressForUser: vi.fn(),
}));

vi.mock("next/headers", () => ({ headers: mocks.headers }));
vi.mock("@/lib/auth", () => ({
  auth: { api: { getSession: mocks.getSession } },
}));
vi.mock("@/lib/authorization", () => ({
  can: mocks.can,
  getUserWithRoles: mocks.getUserWithRoles,
  isSuperAdmin: mocks.isSuperAdmin,
}));
vi.mock("@/lib/session", () => ({ requireSessionActor: mocks.requireSessionActor }));
vi.mock("@/lib/db", () => ({
  db: {
    $transaction: mocks.dbTransaction,
    course: { findUnique: mocks.courseFindUnique, update: mocks.courseUpdate },
    diploma: {
      findFirst: mocks.diplomaFindFirst,
      findUnique: mocks.diplomaFindUnique,
    },
    enrollment: {
      findUnique: mocks.enrollmentFindUnique,
      findMany: mocks.enrollmentFindMany,
      create: mocks.enrollmentCreate,
      createManyAndReturn: mocks.enrollmentCreateManyAndReturn,
      updateMany: mocks.enrollmentUpdateMany,
    },
    promoCode: {
      findUnique: mocks.promoCodeFindUnique,
      update: mocks.promoCodeUpdate,
    },
    instructorProfile: { update: mocks.instructorProfileUpdate },
    wallet: { findUnique: mocks.walletFindUnique },
  },
}));
vi.mock("@/lib/services/wallet", () => ({
  createWalletEntry: mocks.createWalletEntry,
  createWalletEntryTx: mocks.createWalletEntryTx,
  settleCourseCommissionInTx: mocks.settleCourseCommissionInTx,
}));
vi.mock("@/lib/services/commission", () => ({
  resolveTransactionCommission: mocks.resolveTransactionCommission,
}));
vi.mock("@/lib/services/referral", () => ({
  getReferralInstructorId: mocks.getReferralInstructorId,
  clearReferralCookie: mocks.clearReferralCookie,
}));
vi.mock("@/lib/services/affiliate", () => ({
  clearAffiliateCookie: mocks.clearAffiliateCookie,
  creditAffiliateCommission: mocks.creditAffiliateCommission,
  resolveAffiliateAttribution: mocks.resolveAffiliateAttribution,
}));
vi.mock("@/lib/services/audit", () => ({ createAuditLog: mocks.createAuditLog }));
vi.mock("@/lib/services/notification", () => ({ createNotification: mocks.createNotification }));
vi.mock("@/lib/services/badges", () => ({ recomputeInstructorBadges: mocks.recomputeInstructorBadges }));
vi.mock("@/lib/services/settings", () => ({ getNumberSetting: mocks.getNumberSetting }));
vi.mock("@/lib/services/feature-flags", () => ({
  isFeatureEnabled: mocks.isFeatureEnabled,
}));
vi.mock("@/lib/services/enrollment-progress", () => ({
  computeEnrollmentProgressForUser: mocks.computeEnrollmentProgressForUser,
}));
vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: mocks.checkRateLimit,
  RATE_LIMITS: { ENROLL: "ENROLL" },
}));
vi.mock("@/lib/queue", () => ({
  enqueueRecommendationRecompute: mocks.enqueueRecommendationRecompute,
}));
vi.mock("@/lib/slug", () => ({ generateSlug: mocks.generateSlug }));

import { enrollCourse } from "@/actions/enrollment";
import { purchaseDiploma } from "@/actions/diploma";

type TxState = {
  balance: number;
  ledger: Record<string, unknown>[];
  enrollments: Record<string, unknown>[];
};

let walletState: TxState;
let activeTx: Record<string, any>;

function makeCourse(overrides: Record<string, unknown> = {}) {
  return {
    id: "course-1",
    title: "Test Course",
    slug: "test-course",
    price: 100,
    status: "PUBLISHED",
    instructorId: INSTRUCTOR_ID,
    ...overrides,
  };
}

function makeDiploma() {
  return {
    id: "diploma-1",
    title: "Test Diploma",
    slug: "test-diploma",
    price: 200,
    status: "PUBLISHED",
    pricingPolicy: "BUNDLE_OR_SEPARATE",
    instructorId: INSTRUCTOR_ID,
    courses: [
      {
        course: {
          id: "course-a",
          title: "Course A",
          instructorId: INSTRUCTOR_ID,
          status: "PUBLISHED",
          price: 80,
        },
      },
      {
        course: {
          id: "course-b",
          title: "Course B",
          instructorId: INSTRUCTOR_ID,
          status: "PUBLISHED",
          price: 120,
        },
      },
    ],
  };
}

function makePromo(overrides: Record<string, unknown> = {}) {
  return {
    id: "promo-1",
    code: "SAVE20",
    isActive: true,
    expiresAt: null,
    maxUses: null,
    currentUses: 0,
    courseId: null,
    discountType: "PERCENTAGE",
    discountValue: 20,
    ...overrides,
  };
}

function makeTx(state: TxState) {
  return {
    __state: state,
    promoCode: {
      findUnique: mocks.promoCodeFindUnique,
      update: mocks.promoCodeUpdate,
    },
    enrollment: {
      create: mocks.enrollmentCreate,
      findMany: mocks.enrollmentFindMany,
      createManyAndReturn: mocks.enrollmentCreateManyAndReturn,
      updateMany: mocks.enrollmentUpdateMany,
    },
    course: { update: mocks.courseUpdate },
    instructorProfile: { update: mocks.instructorProfileUpdate },
    wallet: { findUnique: mocks.txWalletFindUnique },
  };
}

function primeDefaults() {
  vi.resetAllMocks();

  mocks.headers.mockResolvedValue(new Headers());
  mocks.getSession.mockResolvedValue({ user: { id: USER_ID } });
  mocks.getUserWithRoles.mockResolvedValue({ id: USER_ID });
  mocks.can.mockReturnValue(true);
  mocks.isSuperAdmin.mockReturnValue(false);
  mocks.checkRateLimit.mockResolvedValue({ allowed: true });
  mocks.isFeatureEnabled.mockResolvedValue(true);
  mocks.getNumberSetting.mockResolvedValue(70);
  mocks.resolveTransactionCommission.mockResolvedValue({
    rate: 0.3,
    ruleId: "rule-1",
    scope: "GLOBAL",
  });
  mocks.settleCourseCommissionInTx.mockResolvedValue({
    netAmount: 70,
    commissionAmount: 30,
  });
  mocks.getReferralInstructorId.mockResolvedValue(null);
  mocks.clearReferralCookie.mockResolvedValue(undefined);
  mocks.clearAffiliateCookie.mockResolvedValue(undefined);
  mocks.resolveAffiliateAttribution.mockResolvedValue(null);
  mocks.creditAffiliateCommission.mockResolvedValue({ credited: false, amount: 0 });
  mocks.createAuditLog.mockResolvedValue(undefined);
  mocks.createNotification.mockResolvedValue(undefined);
  mocks.recomputeInstructorBadges.mockResolvedValue(undefined);
  mocks.enqueueRecommendationRecompute.mockResolvedValue(undefined);
  mocks.generateSlug.mockReturnValue("test-diploma");
  mocks.computeEnrollmentProgressForUser.mockResolvedValue(new Map());

  mocks.courseFindUnique.mockResolvedValue(makeCourse());
  mocks.diplomaFindFirst.mockResolvedValue(null);
  mocks.diplomaFindUnique.mockResolvedValue(makeDiploma());
  mocks.enrollmentFindUnique.mockResolvedValue(null);
  mocks.enrollmentFindMany.mockResolvedValue([]);
  mocks.enrollmentUpdateMany.mockResolvedValue({ count: 0 });
  mocks.promoCodeFindUnique.mockResolvedValue(makePromo());
  mocks.promoCodeUpdate.mockResolvedValue({});
  mocks.courseUpdate.mockResolvedValue({});
  mocks.instructorProfileUpdate.mockResolvedValue({});
  mocks.walletFindUnique.mockResolvedValue({ id: "wallet-1", balance: 500 });
  mocks.txWalletFindUnique.mockResolvedValue({ id: "instructor-wallet" });

  mocks.enrollmentCreate.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => {
    const enrollment = { id: "enrollment-1", ...data };
    activeTx.__state.enrollments.push(enrollment);
    return enrollment;
  });
  mocks.enrollmentCreateManyAndReturn.mockImplementation(
    async ({ data }: { data: Record<string, unknown>[] }) => {
      const rows = data.map((row, index) => ({ id: `enrollment-${index + 1}`, ...row }));
      activeTx.__state.enrollments.push(...rows);
      return rows;
    }
  );

  // Mirrors createWalletEntryTx's contract (lock + non-negative check + ledger +
  // absolute balance) against a per-transaction draft, so rollback can be
  // modeled: nothing is committed unless the transaction callback resolves.
  mocks.createWalletEntryTx.mockImplementation(
    async (tx: Record<string, any>, params: Record<string, any>) => {
      const state = tx.__state as TxState;
      const nextBalance = state.balance + params.amount;
      if (nextBalance < 0) throw new Error("Insufficient wallet balance");
      const entry = {
        id: `ledger-${state.ledger.length + 1}`,
        ...params,
        balanceAfter: nextBalance,
      };
      state.balance = nextBalance;
      state.ledger.push(entry);
      return entry;
    }
  );

  mocks.dbTransaction.mockImplementation(async (callback: (tx: unknown) => unknown) => {
    const draft: TxState = {
      balance: walletState.balance,
      ledger: [...walletState.ledger],
      enrollments: [...walletState.enrollments],
    };
    activeTx = makeTx(draft);
    const result = await callback(activeTx);
    // Commit only when the business callback resolved, like a real transaction.
    walletState = {
      balance: draft.balance,
      ledger: [...draft.ledger],
      enrollments: [...draft.enrollments],
    };
    return result;
  });
}

beforeEach(() => {
  walletState = { balance: 500, ledger: [], enrollments: [] };
  activeTx = {};
  primeDefaults();
});

describe("C-03-01 enrollCourse paid debit", () => {
  it("debits the exact course price through createWalletEntryTx inside the existing transaction", async () => {
    const enrollment = await enrollCourse({ courseId: "course-1" });

    expect(mocks.createWalletEntryTx).toHaveBeenCalledTimes(1);
    const [txArg, params] = mocks.createWalletEntryTx.mock.calls[0];
    expect(txArg).toBe(activeTx);
    expect(params).toMatchObject({
      walletId: "wallet-1",
      amount: -100,
      type: "ENROLLMENT_PURCHASE",
      referenceType: "Course",
      referenceId: "course-1",
      createdByUserId: USER_ID,
    });
    expect(mocks.createWalletEntry).not.toHaveBeenCalled();

    expect(walletState.balance).toBe(400);
    expect(walletState.ledger).toHaveLength(1);
    expect(walletState.ledger[0]).toMatchObject({ amount: -100, balanceAfter: 400 });

    expect(mocks.enrollmentCreate).toHaveBeenCalledTimes(1);
    expect(mocks.enrollmentCreate.mock.calls[0][0].data).toMatchObject({
      walletDebitEntryId: "ledger-1",
    });
    expect(enrollment).toMatchObject({ id: "enrollment-1" });
  });

  it("uses the promo-discounted price and still settles commission on the charged amount", async () => {
    await enrollCourse({ courseId: "course-1", promoCode: "SAVE20" });

    const params = mocks.createWalletEntryTx.mock.calls[0][1];
    expect(params.amount).toBe(-80);
    expect(params.description).toContain("promo: SAVE20");

    expect(mocks.promoCodeUpdate).toHaveBeenCalledWith({
      where: { id: "promo-1" },
      data: { currentUses: { increment: 1 } },
    });
    expect(mocks.settleCourseCommissionInTx).toHaveBeenCalledWith(
      activeTx,
      expect.objectContaining({ grossAmount: 80 })
    );
    expect(walletState.balance).toBe(420);
  });

  it("rejects an insufficient balance without changing wallet, ledger, or enrollment", async () => {
    walletState = { balance: 40, ledger: [], enrollments: [] };

    await expect(enrollCourse({ courseId: "course-1" })).rejects.toThrow(
      "INSUFFICIENT_BALANCE: Insufficient wallet balance"
    );

    expect(walletState).toEqual({ balance: 40, ledger: [], enrollments: [] });
    expect(mocks.enrollmentCreate).not.toHaveBeenCalled();
    expect(mocks.createAuditLog).not.toHaveBeenCalled();
    expect(mocks.createNotification).not.toHaveBeenCalled();
    expect(mocks.settleCourseCommissionInTx).not.toHaveBeenCalled();
  });

  it("rolls the debit back when the enrollment write fails later in the transaction", async () => {
    mocks.enrollmentCreate.mockRejectedValueOnce(new Error("DB_FAIL"));

    await expect(enrollCourse({ courseId: "course-1" })).rejects.toThrow("DB_FAIL");

    expect(walletState).toEqual({ balance: 500, ledger: [], enrollments: [] });
    expect(mocks.createAuditLog).not.toHaveBeenCalled();
    expect(mocks.createNotification).not.toHaveBeenCalled();
  });
});

describe("C-03-02 purchaseDiploma paid debit", () => {
  it("debits the exact diploma price through createWalletEntryTx inside the existing transaction", async () => {
    const result = await purchaseDiploma({ diplomaId: "diploma-1" });

    expect(mocks.createWalletEntryTx).toHaveBeenCalledTimes(1);
    const [txArg, params] = mocks.createWalletEntryTx.mock.calls[0];
    expect(txArg).toBe(activeTx);
    expect(params).toMatchObject({
      walletId: "wallet-1",
      amount: -200,
      type: "ENROLLMENT_PURCHASE",
      referenceType: "Diploma",
      referenceId: "diploma-1",
      createdByUserId: USER_ID,
    });
    expect(mocks.createWalletEntry).not.toHaveBeenCalled();

    expect(walletState.balance).toBe(300);
    expect(walletState.ledger).toEqual([
      expect.objectContaining({ amount: -200, balanceAfter: 300 }),
    ]);

    expect(mocks.enrollmentCreateManyAndReturn).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({ charged: 200 });
    expect(result.enrollments).toHaveLength(2);
  });

  it("uses the promo-discounted price and still settles commission on the charged amount", async () => {
    await purchaseDiploma({ diplomaId: "diploma-1", promoCode: "SAVE20" });

    const params = mocks.createWalletEntryTx.mock.calls[0][1];
    expect(params.amount).toBe(-160);
    expect(params.description).toContain("promo: SAVE20");

    expect(mocks.promoCodeUpdate).toHaveBeenCalledWith({
      where: { id: "promo-1" },
      data: { currentUses: { increment: 1 } },
    });
    expect(mocks.settleCourseCommissionInTx).toHaveBeenCalledWith(
      activeTx,
      expect.objectContaining({ grossAmount: 160 })
    );
    expect(walletState.balance).toBe(340);
  });

  it("rejects an insufficient balance without changing wallet, ledger, or enrollments", async () => {
    walletState = { balance: 100, ledger: [], enrollments: [] };

    await expect(purchaseDiploma({ diplomaId: "diploma-1" })).rejects.toThrow(
      "INSUFFICIENT_BALANCE: Insufficient wallet balance"
    );

    expect(walletState).toEqual({ balance: 100, ledger: [], enrollments: [] });
    expect(mocks.enrollmentCreateManyAndReturn).not.toHaveBeenCalled();
    expect(mocks.createAuditLog).not.toHaveBeenCalled();
    expect(mocks.createNotification).not.toHaveBeenCalled();
    expect(mocks.settleCourseCommissionInTx).not.toHaveBeenCalled();
  });

  it("rolls the debit back when the enrollment write fails later in the transaction", async () => {
    mocks.enrollmentCreateManyAndReturn.mockRejectedValueOnce(new Error("DB_FAIL"));

    await expect(purchaseDiploma({ diplomaId: "diploma-1" })).rejects.toThrow("DB_FAIL");

    expect(walletState).toEqual({ balance: 500, ledger: [], enrollments: [] });
    expect(mocks.createAuditLog).not.toHaveBeenCalled();
    expect(mocks.createNotification).not.toHaveBeenCalled();
  });
});
