import { beforeEach, describe, expect, it, vi } from "vitest";

const USER_ID = "actor-user";
const TARGET_USER_ID = "target-user";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  headers: vi.fn(async () => new Headers()),
  userFindUnique: vi.fn(),
  userFindMany: vi.fn(),
  walletFindUnique: vi.fn(),
  topUpRequestFindUnique: vi.fn(),
  topUpRequestUpdate: vi.fn(),
  topUpRequestUpdateMany: vi.fn(),
  topUpRequestFindMany: vi.fn(),
  payoutRequestFindUnique: vi.fn(),
  payoutRequestUpdate: vi.fn(),
  payoutRequestUpdateMany: vi.fn(),
  payoutRequestFindMany: vi.fn(),
  payoutRequestFindFirst: vi.fn(),
  payoutRequestCreate: vi.fn(),
  enrollmentFindUnique: vi.fn(),
  enrollmentUpdate: vi.fn(),
  enrollmentUpdateMany: vi.fn(),
  commissionSettlementFindUnique: vi.fn(),
  courseUpdate: vi.fn(),
  courseFindUnique: vi.fn(),
  instructorProfileUpdate: vi.fn(),
  dbTransaction: vi.fn(),
  createWalletEntry: vi.fn(),
  createWalletEntryTx: vi.fn(),
  getWalletBalance: vi.fn(),
  getWithdrawableBalance: vi.fn(),
  getWithdrawablePoolSums: vi.fn(),
  assertSufficientWithdrawableBalance: vi.fn(),
  assertSufficientWithdrawableBalanceTx: vi.fn(),
  resolvePayoutSource: vi.fn(),
  settleCourseCommissionInTx: vi.fn(),
  createAuditLog: vi.fn(),
  createNotification: vi.fn(),
  checkRateLimit: vi.fn(),
  requireSessionActor: vi.fn(),
  computeEnrollmentProgressForUser: vi.fn(),
  resolveTransactionCommission: vi.fn(),
  getReferralInstructorId: vi.fn(),
  clearReferralCookie: vi.fn(),
  clearAffiliateCookie: vi.fn(),
  creditAffiliateCommission: vi.fn(),
  resolveAffiliateAttribution: vi.fn(),
  recomputeInstructorBadges: vi.fn(),
  getNumberSetting: vi.fn(),
  isFeatureEnabled: vi.fn(),
  enqueueRecommendationRecompute: vi.fn(),
}));

vi.mock("next/headers", () => ({ headers: mocks.headers }));
vi.mock("@/lib/auth", () => ({
  auth: { api: { getSession: mocks.getSession } },
}));
vi.mock("@/lib/db", () => ({
  db: {
    $transaction: mocks.dbTransaction,
    user: {
      findUnique: mocks.userFindUnique,
      findMany: mocks.userFindMany,
    },
    wallet: { findUnique: mocks.walletFindUnique },
    topUpRequest: {
      findUnique: mocks.topUpRequestFindUnique,
      update: mocks.topUpRequestUpdate,
      updateMany: mocks.topUpRequestUpdateMany,
      findMany: mocks.topUpRequestFindMany,
    },
    payoutRequest: {
      findUnique: mocks.payoutRequestFindUnique,
      update: mocks.payoutRequestUpdate,
      updateMany: mocks.payoutRequestUpdateMany,
      findMany: mocks.payoutRequestFindMany,
      findFirst: mocks.payoutRequestFindFirst,
      create: mocks.payoutRequestCreate,
    },
    enrollment: {
      findUnique: mocks.enrollmentFindUnique,
      update: mocks.enrollmentUpdate,
      updateMany: mocks.enrollmentUpdateMany,
    },
    course: {
      update: mocks.courseUpdate,
      findUnique: mocks.courseFindUnique,
    },
    instructorProfile: { update: mocks.instructorProfileUpdate },
  },
}));
vi.mock("@/lib/services/wallet", () => ({
  createWalletEntry: mocks.createWalletEntry,
  createWalletEntryTx: mocks.createWalletEntryTx,
  getWalletBalance: mocks.getWalletBalance,
  getWithdrawableBalance: mocks.getWithdrawableBalance,
  getWithdrawablePoolSums: mocks.getWithdrawablePoolSums,
  assertSufficientWithdrawableBalance: mocks.assertSufficientWithdrawableBalance,
  assertSufficientWithdrawableBalanceTx: mocks.assertSufficientWithdrawableBalanceTx,
  resolvePayoutSource: mocks.resolvePayoutSource,
  settleCourseCommissionInTx: mocks.settleCourseCommissionInTx,
}));
vi.mock("@/lib/services/audit", () => ({ createAuditLog: mocks.createAuditLog }));
vi.mock("@/lib/services/notification", () => ({ createNotification: mocks.createNotification }));
vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: mocks.checkRateLimit,
  RATE_LIMITS: {
    TOP_UP: "TOP_UP",
    ADMIN_CREDIT: "ADMIN_CREDIT",
    PAYOUT: "PAYOUT",
    ENROLL: "ENROLL",
  },
}));
vi.mock("@/lib/session", () => ({ requireSessionActor: mocks.requireSessionActor }));
vi.mock("@/lib/services/enrollment-progress", () => ({
  computeEnrollmentProgressForUser: mocks.computeEnrollmentProgressForUser,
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
vi.mock("@/lib/services/badges", () => ({
  recomputeInstructorBadges: mocks.recomputeInstructorBadges,
}));
vi.mock("@/lib/services/settings", () => ({ getNumberSetting: mocks.getNumberSetting }));
vi.mock("@/lib/services/feature-flags", () => ({ isFeatureEnabled: mocks.isFeatureEnabled }));
vi.mock("@/lib/queue", () => ({
  enqueueRecommendationRecompute: mocks.enqueueRecommendationRecompute,
}));

import { can, isSuperAdmin, type Action, type Role, type ScopeType } from "@/lib/permissions";
import {
  adminDirectCredit,
  adminDirectDebit,
  approveTopUpRequest,
  bulkAdminCredit,
  getAnyWalletBalance,
  getPendingTopUpRequests,
  previewBulkAdminCredit,
  rejectTopUpRequest,
  searchUsersForFunding,
} from "@/actions/wallet";
import {
  approvePayoutRequest,
  getPendingPayoutRequests,
  rejectPayoutRequest,
} from "@/actions/payout";
import { refundEnrollment } from "@/actions/enrollment";

type Assignment = {
  role: Role;
  scopeType: ScopeType;
  scopeId?: string | null;
  revokedAt?: Date | null;
};

type ActorOverrides = Partial<{ bannedAt: Date | null; deletedAt: Date | null }>;

type AccessCase = {
  label: string;
  assignments: Assignment[];
  allowed: boolean;
  error?: RegExp;
  sessionUserId?: string | null;
  overrides?: ActorOverrides;
};

const GLOBAL_ADMIN: Assignment = { role: "ADMIN", scopeType: "GLOBAL" };
const COURSE_ADMIN: Assignment = {
  role: "ADMIN",
  scopeType: "COURSE",
  scopeId: "course-1",
};
const COMMITTEE_ADMIN: Assignment = {
  role: "ADMIN",
  scopeType: "COMMITTEE",
  scopeId: "committee-1",
};
const REVOKED_GLOBAL_ADMIN: Assignment = {
  role: "ADMIN",
  scopeType: "GLOBAL",
  revokedAt: new Date(),
};
const SUPER_ADMIN_GLOBAL: Assignment = { role: "SUPER_ADMIN", scopeType: "GLOBAL" };
const SUPER_ADMIN_COURSE: Assignment = {
  role: "SUPER_ADMIN",
  scopeType: "COURSE",
  scopeId: "course-1",
};
const SUPER_ADMIN_COMMITTEE: Assignment = {
  role: "SUPER_ADMIN",
  scopeType: "COMMITTEE",
  scopeId: "committee-1",
};
const STUDENT: Assignment = { role: "STUDENT", scopeType: "GLOBAL" };
const INSTRUCTOR: Assignment = {
  role: "INSTRUCTOR",
  scopeType: "COURSE",
  scopeId: "course-1",
};

const GLOBAL_PERMISSIONS: Action[] = [
  "wallet.topup.approve",
  "wallet.topup.reject",
  "wallet.credit.admin",
  "wallet.debit.admin",
  "wallet.view.any",
  "payout.approve",
  "payout.reject",
  "payout.process",
  "enrollment.approve",
  "enrollment.reject",
];

const FORGED_SCOPES: { type: ScopeType; id: string }[] = [
  { type: "GLOBAL", id: "global-1" },
  { type: "COURSE", id: "course-1" },
  { type: "COMMITTEE", id: "committee-1" },
];

const BOUNDARY_INVOKERS = {
  approveTopUpRequest: () => approveTopUpRequest({ topUpRequestId: "topup-1" }),
  rejectTopUpRequest: () =>
    rejectTopUpRequest({ topUpRequestId: "topup-1", reason: "test rejection" }),
  adminDirectCredit: () =>
    adminDirectCredit({ userId: TARGET_USER_ID, amount: 100, reason: "test credit" }),
  adminDirectDebit: () =>
    adminDirectDebit({ userId: TARGET_USER_ID, amount: 100, reason: "test debit" }),
  previewBulkAdminCredit: () =>
    previewBulkAdminCredit([{ userId: TARGET_USER_ID, amount: 100 }]),
  bulkAdminCredit: () =>
    bulkAdminCredit({
      recipients: [{ userId: TARGET_USER_ID, amount: 100 }],
      reason: "test bulk credit",
    }),
  searchUsersForFunding: () => searchUsersForFunding("target"),
  getPendingTopUpRequests: () => getPendingTopUpRequests(),
  getAnyWalletBalance: () => getAnyWalletBalance(TARGET_USER_ID),
  approvePayoutRequest: () => approvePayoutRequest({ payoutRequestId: "payout-1" }),
  rejectPayoutRequest: () =>
    rejectPayoutRequest({ payoutRequestId: "payout-1", reason: "test rejection" }),
  getPendingPayoutRequests: () => getPendingPayoutRequests(),
  refundEnrollment: () =>
    refundEnrollment({ enrollmentId: "enrollment-1", reason: "test refund" }),
};

type BoundaryName = keyof typeof BOUNDARY_INVOKERS;
const BOUNDARIES = Object.keys(BOUNDARY_INVOKERS) as BoundaryName[];

const SIDE_EFFECT_BOUNDARIES = new Set<BoundaryName>([
  "approveTopUpRequest",
  "adminDirectCredit",
  "adminDirectDebit",
  "bulkAdminCredit",
  "approvePayoutRequest",
  "refundEnrollment",
]);

const ACCESS_CASES: AccessCase[] = [
  { label: "SUPER_ADMIN with GLOBAL assignment", assignments: [SUPER_ADMIN_GLOBAL], allowed: true },
  { label: "SUPER_ADMIN with COURSE assignment", assignments: [SUPER_ADMIN_COURSE], allowed: true },
  {
    label: "SUPER_ADMIN with COMMITTEE assignment",
    assignments: [SUPER_ADMIN_COMMITTEE],
    allowed: true,
  },
  { label: "GLOBAL ADMIN", assignments: [GLOBAL_ADMIN], allowed: true },
  {
    label: "COURSE ADMIN",
    assignments: [COURSE_ADMIN],
    allowed: false,
    error: /FORBIDDEN/,
  },
  {
    label: "COMMITTEE ADMIN",
    assignments: [COMMITTEE_ADMIN],
    allowed: false,
    error: /FORBIDDEN/,
  },
  {
    label: "revoked GLOBAL ADMIN",
    assignments: [REVOKED_GLOBAL_ADMIN],
    allowed: false,
    error: /FORBIDDEN/,
  },
  { label: "STUDENT", assignments: [STUDENT], allowed: false, error: /FORBIDDEN/ },
  { label: "INSTRUCTOR", assignments: [INSTRUCTOR], allowed: false, error: /FORBIDDEN/ },
  {
    label: "banned GLOBAL ADMIN",
    assignments: [GLOBAL_ADMIN],
    overrides: { bannedAt: new Date() },
    allowed: false,
    error: /ACCOUNT_BANNED/,
  },
  {
    label: "deleted GLOBAL ADMIN",
    assignments: [GLOBAL_ADMIN],
    overrides: { deletedAt: new Date() },
    allowed: false,
    error: /ACCOUNT_DELETED/,
  },
  {
    label: "unauthenticated caller",
    assignments: [],
    sessionUserId: null,
    allowed: false,
    error: /UNAUTHORIZED/,
  },
];

function buildUser(
  assignments: Assignment[],
  overrides: ActorOverrides = {}
) {
  return {
    id: USER_ID,
    email: "actor@example.test",
    roleAssignments: assignments.map((assignment) => ({
      role: assignment.role,
      scopeType: assignment.scopeType,
      scopeId: assignment.scopeId ?? null,
      revokedAt: assignment.revokedAt ?? null,
    })),
    wallet: null,
    _count: { enrollments: 0, certificates: 0 },
    bannedAt: null,
    deletedAt: null,
    ...overrides,
  };
}

function setActor(
  assignments: Assignment[],
  overrides: ActorOverrides = {},
  sessionUserId: string | null = USER_ID
) {
  const actor = buildUser(assignments, overrides);
  mocks.getSession.mockResolvedValue(sessionUserId ? { user: { id: sessionUserId } } : null);
  mocks.userFindUnique.mockResolvedValue({
    ...actor,
    roleAssignments: actor.roleAssignments.filter(
      (assignment) => assignment.revokedAt === null
    ),
  });
  return actor;
}

function primeFinancialTargets() {
  mocks.walletFindUnique.mockResolvedValue({
    id: "wallet-1",
    userId: TARGET_USER_ID,
    balance: 100,
    currency: "EGP",
  });
  mocks.topUpRequestFindUnique.mockResolvedValue({
    id: "topup-1",
    userId: TARGET_USER_ID,
    walletId: "wallet-1",
    amount: 100,
    status: "PENDING_APPROVAL",
    paymentMethod: "INSTAPAY",
    transactionRef: "txn-1",
  });
  mocks.payoutRequestFindUnique.mockResolvedValue({
    id: "payout-1",
    userId: TARGET_USER_ID,
    walletId: "wallet-1",
    amount: 100,
    status: "PENDING_APPROVAL",
  });
  mocks.payoutRequestCreate.mockResolvedValue({
    id: "payout-1",
    amount: 100,
    status: "PENDING_APPROVAL",
  });
  mocks.enrollmentFindUnique.mockResolvedValue({
    id: "enrollment-1",
    userId: TARGET_USER_ID,
    courseId: "course-1",
    status: "ACTIVE",
    diplomaId: null,
    walletDebitEntry: { walletId: "wallet-1", amount: -100 },
  });
  mocks.courseFindUnique.mockResolvedValue({ instructorId: "instructor-user" });
}

function expectFinancialSideEffect(boundary: BoundaryName) {
  if (
    boundary === "bulkAdminCredit" ||
    boundary === "refundEnrollment" ||
    boundary === "approveTopUpRequest" ||
    boundary === "approvePayoutRequest"
  ) {
    expect(mocks.createWalletEntryTx).toHaveBeenCalledTimes(1);
    expect(mocks.dbTransaction).toHaveBeenCalledTimes(1);
    return;
  }

  expect(mocks.createWalletEntry).toHaveBeenCalledTimes(1);
}

function expectNoFinancialAccess() {
  const accessMocks = [
    mocks.userFindMany,
    mocks.walletFindUnique,
    mocks.topUpRequestFindUnique,
    mocks.topUpRequestUpdate,
    mocks.topUpRequestUpdateMany,
    mocks.topUpRequestFindMany,
    mocks.payoutRequestFindUnique,
    mocks.payoutRequestUpdate,
    mocks.payoutRequestUpdateMany,
    mocks.payoutRequestFindMany,
    mocks.enrollmentFindUnique,
    mocks.enrollmentUpdate,
    mocks.enrollmentUpdateMany,
    mocks.commissionSettlementFindUnique,
    mocks.courseUpdate,
    mocks.createWalletEntry,
    mocks.createWalletEntryTx,
    mocks.assertSufficientWithdrawableBalanceTx,
    mocks.createAuditLog,
    mocks.createNotification,
    mocks.dbTransaction,
  ];

  for (const mock of accessMocks) {
    expect(mock).not.toHaveBeenCalled();
  }
}

beforeEach(() => {
  vi.clearAllMocks();

  mocks.headers.mockResolvedValue(new Headers());
  mocks.getSession.mockResolvedValue(null);
  mocks.userFindUnique.mockResolvedValue(null);
  mocks.userFindMany.mockResolvedValue([]);
  mocks.walletFindUnique.mockResolvedValue(null);
  mocks.topUpRequestFindUnique.mockResolvedValue(null);
  mocks.topUpRequestUpdate.mockResolvedValue({});
  mocks.topUpRequestUpdateMany.mockResolvedValue({ count: 1 });
  mocks.topUpRequestFindMany.mockResolvedValue([]);
  mocks.payoutRequestFindUnique.mockResolvedValue(null);
  mocks.payoutRequestUpdate.mockResolvedValue({});
  mocks.payoutRequestUpdateMany.mockResolvedValue({ count: 1 });
  mocks.payoutRequestFindMany.mockResolvedValue([]);
  mocks.payoutRequestFindFirst.mockResolvedValue(null);
  mocks.payoutRequestCreate.mockResolvedValue({ id: "payout-1", amount: 100 });
  mocks.enrollmentFindUnique.mockResolvedValue(null);
  mocks.enrollmentUpdate.mockResolvedValue({});
  mocks.enrollmentUpdateMany.mockResolvedValue({ count: 1 });
  mocks.commissionSettlementFindUnique.mockResolvedValue(null);
  mocks.courseUpdate.mockResolvedValue({});
  mocks.courseFindUnique.mockResolvedValue(null);
  mocks.instructorProfileUpdate.mockResolvedValue({});
  mocks.dbTransaction.mockImplementation(
    async (fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        wallet: { findUnique: mocks.walletFindUnique, findFirst: mocks.payoutRequestFindFirst },
        topUpRequest: { updateMany: mocks.topUpRequestUpdateMany },
        payoutRequest: { updateMany: mocks.payoutRequestUpdateMany },
        enrollment: { updateMany: mocks.enrollmentUpdateMany },
        commissionSettlement: { findUnique: mocks.commissionSettlementFindUnique },
        course: { update: mocks.courseUpdate, findUnique: mocks.courseFindUnique },
        instructorProfile: { update: mocks.instructorProfileUpdate },
      })
  );
  mocks.createWalletEntry.mockResolvedValue({
    id: "ledger-1",
    amount: 100,
    balanceAfter: 100,
  });
  mocks.createWalletEntryTx.mockResolvedValue({
    id: "ledger-1",
    amount: 100,
    balanceAfter: 100,
  });
  mocks.getWalletBalance.mockResolvedValue(100);
  mocks.getWithdrawableBalance.mockResolvedValue(0);
  mocks.getWithdrawablePoolSums.mockResolvedValue(new Map());
  mocks.assertSufficientWithdrawableBalance.mockResolvedValue(undefined);
  mocks.assertSufficientWithdrawableBalanceTx.mockResolvedValue(undefined);
  mocks.resolvePayoutSource.mockResolvedValue("WITHDRAWABLE");
  mocks.settleCourseCommissionInTx.mockResolvedValue(undefined);
  mocks.createAuditLog.mockResolvedValue(undefined);
  mocks.createNotification.mockResolvedValue(undefined);
  mocks.checkRateLimit.mockResolvedValue({ allowed: true });
  mocks.requireSessionActor.mockImplementation(async (userId: string) => userId);
  mocks.computeEnrollmentProgressForUser.mockReturnValue(new Map());
  mocks.resolveTransactionCommission.mockResolvedValue(null);
  mocks.getReferralInstructorId.mockResolvedValue(null);
  mocks.clearReferralCookie.mockResolvedValue(undefined);
  mocks.clearAffiliateCookie.mockResolvedValue(undefined);
  mocks.creditAffiliateCommission.mockResolvedValue(undefined);
  mocks.resolveAffiliateAttribution.mockResolvedValue(null);
  mocks.recomputeInstructorBadges.mockResolvedValue(undefined);
  mocks.getNumberSetting.mockResolvedValue(500);
  mocks.isFeatureEnabled.mockResolvedValue(false);
  mocks.enqueueRecommendationRecompute.mockResolvedValue(undefined);
});

describe("RA-01R global financial permission definitions", () => {
  it.each(GLOBAL_PERMISSIONS)("%s requires GLOBAL scope", (permission) => {
    expect(can(buildUser([GLOBAL_ADMIN]), permission)).toBe(true);
    expect(can(buildUser([SUPER_ADMIN_GLOBAL]), permission)).toBe(true);
    expect(can(buildUser([SUPER_ADMIN_COURSE]), permission)).toBe(false);
    expect(can(buildUser([COURSE_ADMIN]), permission)).toBe(false);
    expect(can(buildUser([COMMITTEE_ADMIN]), permission)).toBe(false);
    expect(can(buildUser([REVOKED_GLOBAL_ADMIN]), permission)).toBe(false);
    expect(can(buildUser([STUDENT]), permission)).toBe(false);
    expect(can(buildUser([INSTRUCTOR]), permission)).toBe(false);
  });

  it.each(GLOBAL_PERMISSIONS)(
    "%s cannot be satisfied by a caller-supplied resourceScope",
    (permission) => {
      for (const resourceScope of FORGED_SCOPES) {
        expect(can(buildUser([COURSE_ADMIN]), permission, resourceScope)).toBe(false);
        expect(can(buildUser([COMMITTEE_ADMIN]), permission, resourceScope)).toBe(false);
      }
    }
  );

  it("keeps the SUPER_ADMIN bypass explicit at action boundaries", () => {
    expect(isSuperAdmin(buildUser([SUPER_ADMIN_GLOBAL]))).toBe(true);
    expect(isSuperAdmin(buildUser([SUPER_ADMIN_COURSE]))).toBe(true);
    expect(isSuperAdmin(buildUser([SUPER_ADMIN_COMMITTEE]))).toBe(true);
    expect(can(buildUser([SUPER_ADMIN_COURSE]), "wallet.topup.approve")).toBe(false);
  });

  it("preserves legitimate COURSE-scoped instructor permissions", () => {
    const courseInstructor = buildUser([INSTRUCTOR]);

    expect(
      can(courseInstructor, "instructor.assistant.appoint", {
        type: "COURSE",
        id: "course-1",
      })
    ).toBe(true);
    expect(
      can(courseInstructor, "course.edit", { type: "COURSE", id: "course-1" })
    ).toBe(true);
    expect(can(courseInstructor, "wallet.topup.approve")).toBe(false);
  });
});

describe("RA-01R financial Server Action boundaries", () => {
  it.each(BOUNDARIES)("%s enforces the full actor matrix", async (boundary) => {
    for (const testCase of ACCESS_CASES) {
      vi.clearAllMocks();
      primeFinancialTargets();
      setActor(testCase.assignments, testCase.overrides, testCase.sessionUserId);

      if (testCase.allowed) {
        if (boundary === "refundEnrollment") {
          await expect(BOUNDARY_INVOKERS[boundary]()).resolves.toBeUndefined();
        } else {
          await expect(BOUNDARY_INVOKERS[boundary]()).resolves.toBeDefined();
        }
        if (SIDE_EFFECT_BOUNDARIES.has(boundary)) {
          expectFinancialSideEffect(boundary);
        }
      } else {
        await expect(BOUNDARY_INVOKERS[boundary]()).rejects.toThrow(
          testCase.error ?? /FORBIDDEN/
        );
        expectNoFinancialAccess();
      }
    }
  });
});

describe("C-04/C-05 atomic top-up and payout approvals", () => {
  beforeEach(() => {
    // Reset the shared financial mocks so queued one-shot responses cannot
    // leak between tests, then restore the defaults used by the action paths.
    mocks.topUpRequestUpdateMany.mockReset().mockResolvedValue({ count: 1 });
    mocks.payoutRequestUpdateMany.mockReset().mockResolvedValue({ count: 1 });
    mocks.createWalletEntryTx.mockReset().mockResolvedValue({
      id: "ledger-1",
      amount: 100,
      balanceAfter: 100,
    });
    mocks.assertSufficientWithdrawableBalanceTx.mockReset().mockResolvedValue(undefined);

    primeFinancialTargets();
    setActor([GLOBAL_ADMIN]);
  });

  it("claims the top-up before crediting and commits the ledger exactly once", async () => {
    const result = await approveTopUpRequest({ topUpRequestId: "topup-1" });

    expect(result.ledgerEntry.id).toBe("ledger-1");
    expect(mocks.dbTransaction).toHaveBeenCalledTimes(1);
    expect(mocks.createWalletEntry).not.toHaveBeenCalled();
    expect(mocks.createWalletEntryTx).toHaveBeenCalledTimes(1);
    expect(mocks.topUpRequestUpdateMany).toHaveBeenCalledWith({
      where: { id: "topup-1", status: "PENDING_APPROVAL" },
      data: expect.objectContaining({ status: "APPROVED" }),
    });

    const claimOrder = mocks.topUpRequestUpdateMany.mock.invocationCallOrder[0];
    const ledgerOrder = mocks.createWalletEntryTx.mock.invocationCallOrder[0];
    expect(claimOrder).toBeLessThan(ledgerOrder);

    expect(mocks.createAuditLog).toHaveBeenCalledTimes(1);
    expect(mocks.createNotification).toHaveBeenCalledTimes(1);
  });

  it("rejects a second top-up approval without crediting again", async () => {
    mocks.topUpRequestUpdateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 });

    await expect(approveTopUpRequest({ topUpRequestId: "topup-1" })).resolves.toBeDefined();
    await expect(approveTopUpRequest({ topUpRequestId: "topup-1" })).rejects.toThrow(/CONFLICT/);

    expect(mocks.createWalletEntryTx).toHaveBeenCalledTimes(1);
    expect(mocks.createAuditLog).toHaveBeenCalledTimes(1);
    expect(mocks.createNotification).toHaveBeenCalledTimes(1);
  });

  it("does not credit when a concurrent reject has already claimed the top-up", async () => {
    mocks.topUpRequestUpdateMany.mockResolvedValueOnce({ count: 0 });

    await expect(approveTopUpRequest({ topUpRequestId: "topup-1" })).rejects.toThrow(/CONFLICT/);

    expect(mocks.createWalletEntryTx).not.toHaveBeenCalled();
    expect(mocks.createAuditLog).not.toHaveBeenCalled();
    expect(mocks.createNotification).not.toHaveBeenCalled();
  });

  it("does not let a concurrent reject move money after the top-up is approved", async () => {
    await approveTopUpRequest({ topUpRequestId: "topup-1" });

    mocks.topUpRequestUpdateMany.mockResolvedValueOnce({ count: 0 });
    await expect(
      rejectTopUpRequest({ topUpRequestId: "topup-1", reason: "late reject" })
    ).rejects.toThrow(/CONFLICT/);

    expect(mocks.createWalletEntryTx).toHaveBeenCalledTimes(1);
  });

  it("rejects re-approval of an already-approved top-up before any financial work", async () => {
    mocks.topUpRequestFindUnique.mockResolvedValueOnce({
      id: "topup-1",
      userId: TARGET_USER_ID,
      walletId: "wallet-1",
      amount: 100,
      status: "APPROVED",
      paymentMethod: "INSTAPAY",
      transactionRef: "txn-1",
    });

    await expect(approveTopUpRequest({ topUpRequestId: "topup-1" })).rejects.toThrow(/CONFLICT/);

    expect(mocks.dbTransaction).not.toHaveBeenCalled();
    expect(mocks.createWalletEntryTx).not.toHaveBeenCalled();
  });

  it("claims the payout, validates the cap through tx, and debits exactly once", async () => {
    const result = await approvePayoutRequest({ payoutRequestId: "payout-1" });

    expect(result.debitEntry.id).toBe("ledger-1");
    expect(mocks.dbTransaction).toHaveBeenCalledTimes(1);
    expect(mocks.createWalletEntry).not.toHaveBeenCalled();
    expect(mocks.createWalletEntryTx).toHaveBeenCalledTimes(1);
    expect(mocks.assertSufficientWithdrawableBalanceTx).toHaveBeenCalledTimes(1);

    const txArg = mocks.assertSufficientWithdrawableBalanceTx.mock.calls[0][0];
    expect(txArg).toBeDefined();
    expect(mocks.assertSufficientWithdrawableBalanceTx.mock.calls[0][1]).toBe("wallet-1");
    expect(mocks.assertSufficientWithdrawableBalanceTx.mock.calls[0][2]).toBe(100);

    const claimOrder = mocks.payoutRequestUpdateMany.mock.invocationCallOrder[0];
    const capOrder = mocks.assertSufficientWithdrawableBalanceTx.mock.invocationCallOrder[0];
    const debitOrder = mocks.createWalletEntryTx.mock.invocationCallOrder[0];
    expect(claimOrder).toBeLessThan(capOrder);
    expect(capOrder).toBeLessThan(debitOrder);

    expect(mocks.createAuditLog).toHaveBeenCalledTimes(1);
    expect(mocks.createNotification).toHaveBeenCalledTimes(1);
  });

  it("rejects a second payout approval without debiting again", async () => {
    mocks.payoutRequestUpdateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 });

    await expect(approvePayoutRequest({ payoutRequestId: "payout-1" })).resolves.toBeDefined();
    await expect(approvePayoutRequest({ payoutRequestId: "payout-1" })).rejects.toThrow(/CONFLICT/);

    expect(mocks.createWalletEntryTx).toHaveBeenCalledTimes(1);
    expect(mocks.assertSufficientWithdrawableBalanceTx).toHaveBeenCalledTimes(1);
    expect(mocks.createAuditLog).toHaveBeenCalledTimes(1);
    expect(mocks.createNotification).toHaveBeenCalledTimes(1);
  });

  it("does not debit when a concurrent reject has already claimed the payout", async () => {
    mocks.payoutRequestUpdateMany.mockResolvedValueOnce({ count: 0 });

    await expect(approvePayoutRequest({ payoutRequestId: "payout-1" })).rejects.toThrow(/CONFLICT/);

    expect(mocks.assertSufficientWithdrawableBalanceTx).not.toHaveBeenCalled();
    expect(mocks.createWalletEntryTx).not.toHaveBeenCalled();
    expect(mocks.createAuditLog).not.toHaveBeenCalled();
    expect(mocks.createNotification).not.toHaveBeenCalled();
  });

  it("does not let a concurrent reject move money after the payout is approved", async () => {
    await approvePayoutRequest({ payoutRequestId: "payout-1" });

    mocks.payoutRequestUpdateMany.mockResolvedValueOnce({ count: 0 });
    await expect(
      rejectPayoutRequest({ payoutRequestId: "payout-1", reason: "late reject" })
    ).rejects.toThrow(/CONFLICT/);

    expect(mocks.createWalletEntryTx).toHaveBeenCalledTimes(1);
  });

  it("rejects re-approval of an already-approved payout before any financial work", async () => {
    mocks.payoutRequestFindUnique.mockResolvedValueOnce({
      id: "payout-1",
      userId: TARGET_USER_ID,
      walletId: "wallet-1",
      amount: 100,
      status: "APPROVED",
    });

    await expect(approvePayoutRequest({ payoutRequestId: "payout-1" })).rejects.toThrow(/CONFLICT/);

    expect(mocks.dbTransaction).not.toHaveBeenCalled();
    expect(mocks.assertSufficientWithdrawableBalanceTx).not.toHaveBeenCalled();
    expect(mocks.createWalletEntryTx).not.toHaveBeenCalled();
  });

  it("propagates a top-up ledger failure and skips post-commit side effects", async () => {
    mocks.createWalletEntryTx.mockRejectedValueOnce(new Error("LEDGER_FAILED"));

    await expect(approveTopUpRequest({ topUpRequestId: "topup-1" })).rejects.toThrow(
      "LEDGER_FAILED"
    );

    expect(mocks.createAuditLog).not.toHaveBeenCalled();
    expect(mocks.createNotification).not.toHaveBeenCalled();
  });

  it("propagates a payout ledger failure and skips post-commit side effects", async () => {
    mocks.createWalletEntryTx.mockRejectedValueOnce(new Error("LEDGER_FAILED"));

    await expect(approvePayoutRequest({ payoutRequestId: "payout-1" })).rejects.toThrow(
      "LEDGER_FAILED"
    );

    expect(mocks.createAuditLog).not.toHaveBeenCalled();
    expect(mocks.createNotification).not.toHaveBeenCalled();
  });

  it("does not debit or notify when the in-transaction withdrawable check fails", async () => {
    mocks.assertSufficientWithdrawableBalanceTx.mockRejectedValueOnce(
      new Error("INSUFFICIENT_BALANCE: Only 0 EGP is withdrawable")
    );

    await expect(approvePayoutRequest({ payoutRequestId: "payout-1" })).rejects.toThrow(
      /INSUFFICIENT_BALANCE/
    );

    expect(mocks.createWalletEntryTx).not.toHaveBeenCalled();
    expect(mocks.createAuditLog).not.toHaveBeenCalled();
    expect(mocks.createNotification).not.toHaveBeenCalled();
  });

  it("records the committed top-up ledger entry in the post-commit audit log", async () => {
    await approveTopUpRequest({ topUpRequestId: "topup-1" });

    expect(mocks.createAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "wallet.topup.approve",
        details: expect.objectContaining({ ledgerEntryId: "ledger-1" }),
      })
    );
    expect(mocks.createNotification).toHaveBeenCalledWith(
      expect.objectContaining({ type: "topup_approved", userId: TARGET_USER_ID })
    );
  });

  it("records the committed payout ledger entry in the post-commit audit log", async () => {
    await approvePayoutRequest({ payoutRequestId: "payout-1" });

    expect(mocks.createAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "payout.approve",
        details: expect.objectContaining({ debitEntryId: "ledger-1" }),
      })
    );
    expect(mocks.createNotification).toHaveBeenCalledWith(
      expect.objectContaining({ type: "payout_approved", userId: TARGET_USER_ID })
    );
  });
});
