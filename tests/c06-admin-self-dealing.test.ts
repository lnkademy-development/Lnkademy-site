import { beforeEach, describe, expect, it, vi } from "vitest";

const ACTOR_ID = "actor-user";
const OTHER_ID = "target-user";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  headers: vi.fn(async () => new Headers()),
  userFindUnique: vi.fn(),
  roleAssignmentFindFirst: vi.fn(),
  roleAssignmentCreate: vi.fn(),
  roleApplicationFindUnique: vi.fn(),
  roleApplicationFindMany: vi.fn(),
  roleApplicationUpdate: vi.fn(),
  instructorProfileCreate: vi.fn(),
  instructorProfileFindUnique: vi.fn(),
  affiliateProfileFindUnique: vi.fn(),
  affiliateProfileCreate: vi.fn(),
  courseCount: vi.fn(),
  topUpRequestFindUnique: vi.fn(),
  topUpRequestUpdateMany: vi.fn(),
  payoutRequestFindUnique: vi.fn(),
  payoutRequestUpdateMany: vi.fn(),
  dbTransaction: vi.fn(),
  createWalletEntry: vi.fn(),
  createWalletEntryTx: vi.fn(),
  getWalletBalance: vi.fn(),
  getWithdrawableBalance: vi.fn(),
  getWithdrawablePoolSums: vi.fn(),
  assertSufficientWithdrawableBalance: vi.fn(),
  assertSufficientWithdrawableBalanceTx: vi.fn(),
  resolvePayoutSource: vi.fn(),
  createAuditLog: vi.fn(),
  createNotification: vi.fn(),
  checkRateLimit: vi.fn(),
  getOrCreateHubPolicy: vi.fn(),
  computeHubTrack: vi.fn(),
  isFeatureEnabled: vi.fn(),
  setFeatureFlag: vi.fn(),
  setSetting: vi.fn(),
  getAllSettings: vi.fn(),
  getSetting: vi.fn(),
  getNumberSetting: vi.fn(),
  getReferralAnomalyCount: vi.fn(),
  performSafeUserDeletion: vi.fn(),
  createCommissionRule: vi.fn(),
  generateAffiliateCode: vi.fn(),
  getAffiliateAttributionWindowDays: vi.fn(),
  getAffiliateProgramEnabled: vi.fn(),
  resolveAffiliateCommissionRate: vi.fn(),
  getInstructorIntakeFields: vi.fn(),
  computeBadgeMetricValue: vi.fn(),
  getInstructorBadgeStanding: vi.fn(),
  adminPageGrantFindMany: vi.fn(),
}));

vi.mock("next/headers", () => ({ headers: mocks.headers }));
vi.mock("@/lib/auth", () => ({
  auth: { api: { getSession: mocks.getSession } },
}));
vi.mock("@/lib/db", () => ({
  db: {
    $transaction: mocks.dbTransaction,
    user: { findUnique: mocks.userFindUnique },
    roleAssignment: {
      findFirst: mocks.roleAssignmentFindFirst,
      create: mocks.roleAssignmentCreate,
    },
    roleApplication: {
      findUnique: mocks.roleApplicationFindUnique,
      findMany: mocks.roleApplicationFindMany,
      update: mocks.roleApplicationUpdate,
    },
    instructorProfile: {
      create: mocks.instructorProfileCreate,
      findUnique: mocks.instructorProfileFindUnique,
    },
    affiliateProfile: {
      findUnique: mocks.affiliateProfileFindUnique,
      create: mocks.affiliateProfileCreate,
    },
    course: { count: mocks.courseCount },
    topUpRequest: {
      findUnique: mocks.topUpRequestFindUnique,
      updateMany: mocks.topUpRequestUpdateMany,
    },
    payoutRequest: {
      findUnique: mocks.payoutRequestFindUnique,
      updateMany: mocks.payoutRequestUpdateMany,
    },
    adminPageGrant: { findMany: mocks.adminPageGrantFindMany },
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
}));
vi.mock("@/lib/services/audit", () => ({ createAuditLog: mocks.createAuditLog }));
vi.mock("@/lib/services/notification", () => ({
  createNotification: mocks.createNotification,
}));
vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: mocks.checkRateLimit,
  RATE_LIMITS: {
    ADMIN_ACTION: "ADMIN_ACTION",
    TOP_UP: "TOP_UP",
    PAYOUT: "PAYOUT",
  },
}));
vi.mock("@/lib/services/settings", () => ({
  setSetting: mocks.setSetting,
  getAllSettings: mocks.getAllSettings,
  getSetting: mocks.getSetting,
  getNumberSetting: mocks.getNumberSetting,
}));
vi.mock("@/lib/services/referral", () => ({
  getReferralAnomalyCount: mocks.getReferralAnomalyCount,
}));
vi.mock("@/lib/services/user-deletion", () => ({
  performSafeUserDeletion: mocks.performSafeUserDeletion,
}));
vi.mock("@/lib/services/commission", () => ({
  createCommissionRule: mocks.createCommissionRule,
}));
vi.mock("@/lib/services/affiliate", () => ({
  AFFILIATE_ATTRIBUTION_WINDOW_DAYS_KEY: "affiliate_attribution_window_days",
  generateAffiliateCode: mocks.generateAffiliateCode,
  getAffiliateAttributionWindowDays: mocks.getAffiliateAttributionWindowDays,
  getAffiliateProgramEnabled: mocks.getAffiliateProgramEnabled,
  resolveAffiliateCommissionRate: mocks.resolveAffiliateCommissionRate,
}));
vi.mock("@/lib/services/feature-flags", () => ({
  isFeatureEnabled: mocks.isFeatureEnabled,
  setFeatureFlag: mocks.setFeatureFlag,
}));
vi.mock("@/lib/services/instructor-intake", () => ({
  INSTRUCTOR_INTAKE_SETTING_KEY: "instructor_intake",
  getInstructorIntakeFields: mocks.getInstructorIntakeFields,
}));
vi.mock("@/lib/services/instructor-hub", () => ({
  computeHubTrack: mocks.computeHubTrack,
  getOrCreateHubPolicy: mocks.getOrCreateHubPolicy,
}));
vi.mock("@/lib/services/badges", () => ({
  BADGE_TITLE_TIERS: [],
  computeBadgeMetricValue: mocks.computeBadgeMetricValue,
  getInstructorBadgeStanding: mocks.getInstructorBadgeStanding,
}));

import {
  can,
  canAdminPage,
  isSuperAdmin,
  type Role,
  type ScopeType,
} from "@/lib/permissions";
import { approveTopUpRequest } from "@/actions/wallet";
import { approvePayoutRequest } from "@/actions/payout";
import { grantUserRole } from "@/actions/admin";
import {
  getInstructorApplications,
  reviewInstructorApplication,
} from "@/actions/instructor";
import {
  getAffiliateApplications,
  reviewAffiliateApplication,
} from "@/actions/affiliate";

type Assignment = {
  role: Role;
  scopeType: ScopeType;
  scopeId?: string | null;
  revokedAt?: Date | null;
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

function buildUser(assignments: Assignment[]) {
  return {
    id: ACTOR_ID,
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
  };
}

function setActor(assignments: Assignment[], sessionUserId: string | null = ACTOR_ID) {
  mocks.getSession.mockResolvedValue(sessionUserId ? { user: { id: sessionUserId } } : null);
  mocks.userFindUnique.mockResolvedValue({
    ...buildUser(assignments),
    roleAssignments: buildUser(assignments).roleAssignments.filter(
      (assignment) => assignment.revokedAt === null
    ),
  });
}

function primeTopUp(ownerId: string) {
  mocks.topUpRequestFindUnique.mockResolvedValue({
    id: "topup-1",
    userId: ownerId,
    walletId: "wallet-1",
    wallet: { id: "wallet-1" },
    amount: 100,
    status: "PENDING_APPROVAL",
    paymentMethod: "INSTAPAY",
    transactionRef: "txn-1",
  });
}

function primePayout(ownerId: string) {
  mocks.payoutRequestFindUnique.mockResolvedValue({
    id: "payout-1",
    userId: ownerId,
    walletId: "wallet-1",
    amount: 100,
    status: "PENDING_APPROVAL",
  });
}

function primeApplication(ownerId: string) {
  mocks.roleApplicationFindUnique.mockResolvedValue({
    id: "application-1",
    userId: ownerId,
    targetRole: "INSTRUCTOR",
    status: "APPLIED",
    payload: {},
    user: { id: ownerId, name: "Applicant", email: "applicant@example.test" },
  });
}

beforeEach(() => {
  vi.clearAllMocks();

  mocks.headers.mockResolvedValue(new Headers());
  mocks.getSession.mockResolvedValue(null);
  mocks.userFindUnique.mockResolvedValue(null);
  mocks.roleAssignmentFindFirst.mockResolvedValue(null);
  mocks.roleAssignmentCreate.mockResolvedValue({
    id: "assignment-1",
    userId: OTHER_ID,
    role: "INSTRUCTOR",
    scopeType: "GLOBAL",
  });
  mocks.roleApplicationFindUnique.mockResolvedValue(null);
  mocks.roleApplicationFindMany.mockResolvedValue([]);
  mocks.roleApplicationUpdate.mockResolvedValue({ id: "application-1" });
  mocks.instructorProfileCreate.mockResolvedValue({ id: "instructor-profile-1" });
  mocks.instructorProfileFindUnique.mockResolvedValue(null);
  mocks.affiliateProfileFindUnique.mockResolvedValue(null);
  mocks.affiliateProfileCreate.mockResolvedValue({ id: "affiliate-profile-1" });
  mocks.courseCount.mockResolvedValue(0);
  mocks.topUpRequestFindUnique.mockResolvedValue(null);
  mocks.topUpRequestUpdateMany.mockResolvedValue({ count: 1 });
  mocks.payoutRequestFindUnique.mockResolvedValue(null);
  mocks.payoutRequestUpdateMany.mockResolvedValue({ count: 1 });
  mocks.dbTransaction.mockImplementation(
    async (fn: (tx: unknown) => Promise<unknown>) =>
      fn({
        topUpRequest: { updateMany: mocks.topUpRequestUpdateMany },
        payoutRequest: { updateMany: mocks.payoutRequestUpdateMany },
      })
  );
  mocks.createWalletEntry.mockResolvedValue({ id: "ledger-1", amount: 100, balanceAfter: 100 });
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
  mocks.createAuditLog.mockResolvedValue(undefined);
  mocks.createNotification.mockResolvedValue(undefined);
  mocks.checkRateLimit.mockResolvedValue({ allowed: true });
  mocks.getOrCreateHubPolicy.mockResolvedValue({ id: "policy-1" });
  mocks.computeHubTrack.mockReturnValue({ track: "BEGINNER", reason: "default" });
  mocks.isFeatureEnabled.mockResolvedValue(true);
  mocks.setFeatureFlag.mockResolvedValue(undefined);
  mocks.setSetting.mockResolvedValue({ id: "setting-1" });
  mocks.getAllSettings.mockResolvedValue({});
  mocks.getSetting.mockResolvedValue(null);
  mocks.getNumberSetting.mockResolvedValue(500);
  mocks.getReferralAnomalyCount.mockResolvedValue(0);
  mocks.performSafeUserDeletion.mockResolvedValue({ ok: true });
  mocks.createCommissionRule.mockResolvedValue({ id: "rule-1" });
  mocks.generateAffiliateCode.mockReturnValue("AFF123");
  mocks.getAffiliateAttributionWindowDays.mockResolvedValue(30);
  mocks.getAffiliateProgramEnabled.mockResolvedValue(true);
  mocks.resolveAffiliateCommissionRate.mockResolvedValue(0.1);
  mocks.getInstructorIntakeFields.mockResolvedValue([]);
  mocks.computeBadgeMetricValue.mockReturnValue(0);
  mocks.getInstructorBadgeStanding.mockResolvedValue({});
  mocks.adminPageGrantFindMany.mockResolvedValue([]);
});

describe("C-06 top-up self-approval", () => {
  it.each([
    { label: "GLOBAL ADMIN", assignments: [GLOBAL_ADMIN] },
    { label: "SUPER_ADMIN with GLOBAL assignment", assignments: [SUPER_ADMIN_GLOBAL] },
    { label: "SUPER_ADMIN with COURSE assignment", assignments: [SUPER_ADMIN_COURSE] },
  ])("rejects $label approving their own top-up before any financial work", async ({ assignments }) => {
    setActor(assignments);
    primeTopUp(ACTOR_ID);

    await expect(approveTopUpRequest({ topUpRequestId: "topup-1" })).rejects.toThrow(
      /FORBIDDEN: Cannot approve your own top-up request/
    );

    expect(mocks.dbTransaction).not.toHaveBeenCalled();
    expect(mocks.topUpRequestUpdateMany).not.toHaveBeenCalled();
    expect(mocks.createWalletEntryTx).not.toHaveBeenCalled();
    expect(mocks.createAuditLog).not.toHaveBeenCalled();
    expect(mocks.createNotification).not.toHaveBeenCalled();
  });

  it("still lets a different authorized GLOBAL ADMIN approve a top-up with claim-first ordering", async () => {
    setActor([GLOBAL_ADMIN]);
    primeTopUp(OTHER_ID);

    const result = await approveTopUpRequest({ topUpRequestId: "topup-1" });

    expect(result.ledgerEntry.id).toBe("ledger-1");
    expect(mocks.dbTransaction).toHaveBeenCalledTimes(1);
    expect(mocks.topUpRequestUpdateMany).toHaveBeenCalledWith({
      where: { id: "topup-1", status: "PENDING_APPROVAL" },
      data: expect.objectContaining({ status: "APPROVED" }),
    });
    expect(mocks.createWalletEntryTx).toHaveBeenCalledTimes(1);

    const claimOrder = mocks.topUpRequestUpdateMany.mock.invocationCallOrder[0];
    const creditOrder = mocks.createWalletEntryTx.mock.invocationCallOrder[0];
    expect(claimOrder).toBeLessThan(creditOrder);

    expect(mocks.createAuditLog).toHaveBeenCalledTimes(1);
    expect(mocks.createNotification).toHaveBeenCalledTimes(1);
  });
});

describe("C-06 payout self-approval", () => {
  it.each([
    { label: "GLOBAL ADMIN", assignments: [GLOBAL_ADMIN] },
    { label: "SUPER_ADMIN with GLOBAL assignment", assignments: [SUPER_ADMIN_GLOBAL] },
    { label: "SUPER_ADMIN with COURSE assignment", assignments: [SUPER_ADMIN_COURSE] },
  ])("rejects $label approving their own payout before any financial work", async ({ assignments }) => {
    setActor(assignments);
    primePayout(ACTOR_ID);

    await expect(approvePayoutRequest({ payoutRequestId: "payout-1" })).rejects.toThrow(
      /FORBIDDEN: Cannot approve your own payout request/
    );

    expect(mocks.dbTransaction).not.toHaveBeenCalled();
    expect(mocks.payoutRequestUpdateMany).not.toHaveBeenCalled();
    expect(mocks.assertSufficientWithdrawableBalanceTx).not.toHaveBeenCalled();
    expect(mocks.createWalletEntryTx).not.toHaveBeenCalled();
    expect(mocks.createAuditLog).not.toHaveBeenCalled();
    expect(mocks.createNotification).not.toHaveBeenCalled();
  });

  it("still lets a different authorized GLOBAL ADMIN approve a payout with claim-first ordering", async () => {
    setActor([GLOBAL_ADMIN]);
    primePayout(OTHER_ID);

    const result = await approvePayoutRequest({ payoutRequestId: "payout-1" });

    expect(result.debitEntry.id).toBe("ledger-1");
    expect(mocks.dbTransaction).toHaveBeenCalledTimes(1);
    expect(mocks.payoutRequestUpdateMany).toHaveBeenCalledWith({
      where: { id: "payout-1", status: "PENDING_APPROVAL" },
      data: expect.objectContaining({ status: "APPROVED" }),
    });
    expect(mocks.assertSufficientWithdrawableBalanceTx).toHaveBeenCalledTimes(1);
    expect(mocks.createWalletEntryTx).toHaveBeenCalledTimes(1);

    const claimOrder = mocks.payoutRequestUpdateMany.mock.invocationCallOrder[0];
    const capOrder = mocks.assertSufficientWithdrawableBalanceTx.mock.invocationCallOrder[0];
    const debitOrder = mocks.createWalletEntryTx.mock.invocationCallOrder[0];
    expect(claimOrder).toBeLessThan(capOrder);
    expect(capOrder).toBeLessThan(debitOrder);

    expect(mocks.createAuditLog).toHaveBeenCalledTimes(1);
    expect(mocks.createNotification).toHaveBeenCalledTimes(1);
  });
});

describe("C-06 self role grant", () => {
  const GRANTABLE_ROLES: Role[] = [
    "STUDENT",
    "INSTRUCTOR",
    "INSTRUCTOR_ASSOCIATE",
    "AFFILIATE",
    "VOLUNTEER",
    "COMMITTEE_HEAD",
    "COMMITTEE_VICE_HEAD",
    "HEAD_OF_VOLUNTEERS",
    "ADMIN",
    "SUPER_ADMIN",
  ];

  it.each(GRANTABLE_ROLES)("rejects granting %s to the acting admin", async (role) => {
    setActor([GLOBAL_ADMIN]);

    await expect(
      grantUserRole({ userId: ACTOR_ID, role, scopeType: "GLOBAL" })
    ).rejects.toThrow(/FORBIDDEN: Cannot grant a role to your own account/);

    expect(mocks.roleAssignmentFindFirst).not.toHaveBeenCalled();
    expect(mocks.roleAssignmentCreate).not.toHaveBeenCalled();
    expect(mocks.createAuditLog).not.toHaveBeenCalled();
    expect(mocks.createNotification).not.toHaveBeenCalled();
  });

  it("still lets a GLOBAL ADMIN grant a role to a different user", async () => {
    setActor([GLOBAL_ADMIN]);

    await expect(
      grantUserRole({ userId: OTHER_ID, role: "INSTRUCTOR", scopeType: "GLOBAL" })
    ).resolves.toMatchObject({ id: "assignment-1" });

    expect(mocks.roleAssignmentCreate).toHaveBeenCalledTimes(1);
    expect(mocks.createAuditLog).toHaveBeenCalledTimes(1);
  });
});

describe("C-06 application self-review", () => {
  it.each([
    { label: "GLOBAL ADMIN", assignments: [GLOBAL_ADMIN] },
    { label: "SUPER_ADMIN with COURSE assignment", assignments: [SUPER_ADMIN_COURSE] },
  ])("rejects $label approving their own instructor application before writes", async ({ assignments }) => {
    setActor(assignments);
    primeApplication(ACTOR_ID);

    await expect(
      reviewInstructorApplication({ applicationId: "application-1", decision: "APPROVED" })
    ).rejects.toThrow(/FORBIDDEN: Cannot review your own application/);

    expect(mocks.roleApplicationUpdate).not.toHaveBeenCalled();
    expect(mocks.roleAssignmentCreate).not.toHaveBeenCalled();
    expect(mocks.instructorProfileCreate).not.toHaveBeenCalled();
    expect(mocks.createAuditLog).not.toHaveBeenCalled();
    expect(mocks.createNotification).not.toHaveBeenCalled();
  });

  it.each([
    { label: "GLOBAL ADMIN", assignments: [GLOBAL_ADMIN] },
    { label: "SUPER_ADMIN with COURSE assignment", assignments: [SUPER_ADMIN_COURSE] },
  ])("rejects $label approving their own affiliate application before writes", async ({ assignments }) => {
    setActor(assignments);
    primeApplication(ACTOR_ID);

    await expect(
      reviewAffiliateApplication({ applicationId: "application-1", decision: "APPROVED" })
    ).rejects.toThrow(/FORBIDDEN: Cannot review your own application/);

    expect(mocks.roleApplicationUpdate).not.toHaveBeenCalled();
    expect(mocks.roleAssignmentCreate).not.toHaveBeenCalled();
    expect(mocks.affiliateProfileCreate).not.toHaveBeenCalled();
    expect(mocks.createAuditLog).not.toHaveBeenCalled();
    expect(mocks.createNotification).not.toHaveBeenCalled();
  });

  it("lets a different GLOBAL ADMIN approve an instructor application", async () => {
    setActor([GLOBAL_ADMIN]);
    primeApplication(OTHER_ID);

    await expect(
      reviewInstructorApplication({ applicationId: "application-1", decision: "APPROVED" })
    ).resolves.toMatchObject({ id: "application-1" });

    expect(mocks.roleApplicationUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "application-1" },
        data: expect.objectContaining({ status: "APPROVED", reviewedByUserId: ACTOR_ID }),
      })
    );
    expect(mocks.roleAssignmentCreate).toHaveBeenCalledTimes(1);
    expect(mocks.instructorProfileCreate).toHaveBeenCalledTimes(1);
    expect(mocks.createAuditLog).toHaveBeenCalledTimes(1);
  });

  it("lets a different GLOBAL ADMIN approve an affiliate application", async () => {
    setActor([GLOBAL_ADMIN]);
    primeApplication(OTHER_ID);

    await expect(
      reviewAffiliateApplication({ applicationId: "application-1", decision: "APPROVED" })
    ).resolves.toMatchObject({ id: "application-1" });

    expect(mocks.roleAssignmentCreate).toHaveBeenCalledTimes(1);
    expect(mocks.affiliateProfileCreate).toHaveBeenCalledTimes(1);
    expect(mocks.createAuditLog).toHaveBeenCalledTimes(1);
  });
});

describe("C-06 application-review permission scope", () => {
  const REVIEW_PERMISSIONS = [
    "instructor.application.review",
    "affiliate.application.review",
  ] as const;

  it.each(REVIEW_PERMISSIONS)("%s requires GLOBAL scope", (permission) => {
    expect(can(buildUser([GLOBAL_ADMIN]), permission)).toBe(true);
    expect(can(buildUser([SUPER_ADMIN_GLOBAL]), permission)).toBe(true);
    expect(can(buildUser([SUPER_ADMIN_COURSE]), permission)).toBe(false);
    expect(can(buildUser([SUPER_ADMIN_COMMITTEE]), permission)).toBe(false);
    expect(can(buildUser([COURSE_ADMIN]), permission)).toBe(false);
    expect(can(buildUser([COMMITTEE_ADMIN]), permission)).toBe(false);
  });

  it.each(REVIEW_PERMISSIONS)(
    "%s cannot be satisfied by a caller-supplied resourceScope",
    (permission) => {
      for (const scopeType of ["GLOBAL", "COURSE", "COMMITTEE"] as const) {
        expect(
          can(buildUser([COURSE_ADMIN]), permission, { type: scopeType, id: "course-1" })
        ).toBe(false);
        expect(
          can(buildUser([COMMITTEE_ADMIN]), permission, { type: scopeType, id: "committee-1" })
        ).toBe(false);
      }
    }
  );

  it.each([
    { label: "COURSE ADMIN", assignments: [COURSE_ADMIN] },
    { label: "COMMITTEE ADMIN", assignments: [COMMITTEE_ADMIN] },
  ])("$label is denied both application queues and reviews", async ({ assignments }) => {
    setActor(assignments);

    await expect(getInstructorApplications()).rejects.toThrow(/FORBIDDEN/);
    await expect(getAffiliateApplications()).rejects.toThrow(/FORBIDDEN/);
    await expect(
      reviewInstructorApplication({ applicationId: "application-1", decision: "APPROVED" })
    ).rejects.toThrow(/FORBIDDEN/);
    await expect(
      reviewAffiliateApplication({ applicationId: "application-1", decision: "APPROVED" })
    ).rejects.toThrow(/FORBIDDEN/);

    expect(mocks.roleApplicationFindMany).not.toHaveBeenCalled();
    expect(mocks.roleApplicationFindUnique).not.toHaveBeenCalled();
    expect(mocks.roleApplicationUpdate).not.toHaveBeenCalled();
    expect(mocks.roleAssignmentCreate).not.toHaveBeenCalled();
    expect(mocks.instructorProfileCreate).not.toHaveBeenCalled();
    expect(mocks.affiliateProfileCreate).not.toHaveBeenCalled();
  });

  it.each([
    { label: "SUPER_ADMIN with GLOBAL assignment", assignments: [SUPER_ADMIN_GLOBAL] },
    { label: "SUPER_ADMIN with COURSE assignment", assignments: [SUPER_ADMIN_COURSE] },
    { label: "SUPER_ADMIN with COMMITTEE assignment", assignments: [SUPER_ADMIN_COMMITTEE] },
  ])("$label retains global review access at the action boundary", async ({ assignments }) => {
    setActor(assignments);
    primeApplication(OTHER_ID);

    await expect(getInstructorApplications()).resolves.toEqual([]);
    await expect(getAffiliateApplications()).resolves.toEqual([]);
    await expect(
      reviewInstructorApplication({ applicationId: "application-1", decision: "APPROVED" })
    ).resolves.toBeDefined();
  });

  it("AdminPageGrant does not bypass server authorization for scoped admins", async () => {
    setActor([COURSE_ADMIN]);
    mocks.adminPageGrantFindMany.mockResolvedValue([
      { page: "/dashboard/admin/instructor-applications" },
      { page: "/dashboard/admin/affiliates" },
    ]);

    // Page navigation can be granted, but the Server Action boundary still denies.
    expect(
      canAdminPage(buildUser([COURSE_ADMIN]), "/dashboard/admin/instructor-applications", [
        "/dashboard/admin/instructor-applications",
      ])
    ).toBe(true);
    expect(can(buildUser([COURSE_ADMIN]), "instructor.application.review")).toBe(false);

    await expect(getInstructorApplications()).rejects.toThrow(/FORBIDDEN/);
    await expect(getAffiliateApplications()).rejects.toThrow(/FORBIDDEN/);

    expect(mocks.roleApplicationFindMany).not.toHaveBeenCalled();
    expect(mocks.adminPageGrantFindMany).not.toHaveBeenCalled();
  });
});

describe("C-06 preservation of RA-01R and C-04/C-05 boundaries", () => {
  it("keeps global financial permissions scoped and the SUPER_ADMIN bypass explicit", () => {
    expect(isSuperAdmin(buildUser([SUPER_ADMIN_COURSE]))).toBe(true);
    expect(can(buildUser([SUPER_ADMIN_COURSE]), "wallet.topup.approve")).toBe(false);
    expect(can(buildUser([SUPER_ADMIN_COURSE]), "payout.approve")).toBe(false);
    expect(can(buildUser([GLOBAL_ADMIN]), "wallet.topup.approve")).toBe(true);
    expect(can(buildUser([GLOBAL_ADMIN]), "payout.approve")).toBe(true);
    expect(can(buildUser([COURSE_ADMIN]), "wallet.topup.approve")).toBe(false);
    expect(can(buildUser([COMMITTEE_ADMIN]), "payout.approve")).toBe(false);
  });

  it("still rejects a second top-up claim after a successful approval", async () => {
    setActor([GLOBAL_ADMIN]);
    primeTopUp(OTHER_ID);
    mocks.topUpRequestUpdateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 });

    await expect(approveTopUpRequest({ topUpRequestId: "topup-1" })).resolves.toBeDefined();
    await expect(approveTopUpRequest({ topUpRequestId: "topup-1" })).rejects.toThrow(/CONFLICT/);

    expect(mocks.createWalletEntryTx).toHaveBeenCalledTimes(1);
    expect(mocks.createAuditLog).toHaveBeenCalledTimes(1);
  });

  it("still rejects a second payout claim after a successful approval", async () => {
    setActor([GLOBAL_ADMIN]);
    primePayout(OTHER_ID);
    mocks.payoutRequestUpdateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 });

    await expect(approvePayoutRequest({ payoutRequestId: "payout-1" })).resolves.toBeDefined();
    await expect(approvePayoutRequest({ payoutRequestId: "payout-1" })).rejects.toThrow(/CONFLICT/);

    expect(mocks.createWalletEntryTx).toHaveBeenCalledTimes(1);
    expect(mocks.assertSufficientWithdrawableBalanceTx).toHaveBeenCalledTimes(1);
    expect(mocks.createAuditLog).toHaveBeenCalledTimes(1);
  });
});
