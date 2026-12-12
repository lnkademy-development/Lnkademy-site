import { beforeEach, describe, expect, it, vi } from "vitest";

const USER_ID = "actor-user";
const TARGET_ID = "target-user";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  headers: vi.fn(async () => new Headers()),
  userFindUnique: vi.fn(),
  userFindMany: vi.fn(),
  userCount: vi.fn(),
  userUpdate: vi.fn(),
  roleAssignmentFindUnique: vi.fn(),
  roleAssignmentFindFirst: vi.fn(),
  roleAssignmentCreate: vi.fn(),
  roleAssignmentUpdate: vi.fn(),
  sessionDeleteMany: vi.fn(),
  userWarningCreate: vi.fn(),
  userWarningFindMany: vi.fn(),
  homepageLayoutFindUnique: vi.fn(),
  homepageLayoutUpsert: vi.fn(),
  organizationFindMany: vi.fn(),
  organizationCreate: vi.fn(),
  affiliateProfileFindUnique: vi.fn(),
  instructorProfileFindUnique: vi.fn(),
  instructorProfileCreate: vi.fn(),
  adminPageGrantFindMany: vi.fn(),
  revalidatePath: vi.fn(),
  createAuditLog: vi.fn(),
  createNotification: vi.fn(),
  checkRateLimit: vi.fn(),
  performSafeUserDeletion: vi.fn(),
  getAllSettings: vi.fn(),
  getSetting: vi.fn(),
  getNumberSetting: vi.fn(),
  setSetting: vi.fn(),
  getReferralAnomalyCount: vi.fn(),
  requireSessionActor: vi.fn(),
  computeEnrollmentProgressForUser: vi.fn(),
  getRecommendedCourses: vi.fn(),
  getInstructorBadgePointsMap: vi.fn(),
  titleKeyForPoints: vi.fn(),
  isFeatureEnabled: vi.fn(),
}));

vi.mock("next/headers", () => ({ headers: mocks.headers }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/lib/auth", () => ({
  auth: { api: { getSession: mocks.getSession } },
}));
vi.mock("@/lib/db", () => ({
  db: {
    user: {
      findUnique: mocks.userFindUnique,
      findMany: mocks.userFindMany,
      count: mocks.userCount,
      update: mocks.userUpdate,
    },
    roleAssignment: {
      findUnique: mocks.roleAssignmentFindUnique,
      findFirst: mocks.roleAssignmentFindFirst,
      create: mocks.roleAssignmentCreate,
      update: mocks.roleAssignmentUpdate,
    },
    session: { deleteMany: mocks.sessionDeleteMany },
    userWarning: {
      create: mocks.userWarningCreate,
      findMany: mocks.userWarningFindMany,
    },
    homepageLayoutConfig: {
      findUnique: mocks.homepageLayoutFindUnique,
      upsert: mocks.homepageLayoutUpsert,
    },
    organization: {
      findMany: mocks.organizationFindMany,
      create: mocks.organizationCreate,
    },
    affiliateProfile: { findUnique: mocks.affiliateProfileFindUnique },
    instructorProfile: {
      findUnique: mocks.instructorProfileFindUnique,
      create: mocks.instructorProfileCreate,
    },
    adminPageGrant: { findMany: mocks.adminPageGrantFindMany },
  },
}));
vi.mock("@/lib/services/audit", () => ({ createAuditLog: mocks.createAuditLog }));
vi.mock("@/lib/services/notification", () => ({ createNotification: mocks.createNotification }));
vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: mocks.checkRateLimit,
  RATE_LIMITS: {
    ADMIN_ACTION: "ADMIN_ACTION",
    SENSITIVE: "SENSITIVE",
    HOMEPAGE_LAYOUT: "HOMEPAGE_LAYOUT",
  },
}));
vi.mock("@/lib/services/user-deletion", () => ({
  performSafeUserDeletion: mocks.performSafeUserDeletion,
}));
vi.mock("@/lib/services/settings", () => ({
  getAllSettings: mocks.getAllSettings,
  getSetting: mocks.getSetting,
  getNumberSetting: mocks.getNumberSetting,
  setSetting: mocks.setSetting,
}));
vi.mock("@/lib/services/referral", () => ({
  getReferralAnomalyCount: mocks.getReferralAnomalyCount,
}));
vi.mock("@/lib/session", () => ({ requireSessionActor: mocks.requireSessionActor }));
vi.mock("@/lib/services/enrollment-progress", () => ({
  computeEnrollmentProgressForUser: mocks.computeEnrollmentProgressForUser,
}));
vi.mock("@/lib/services/recommendation", () => ({
  getRecommendedCourses: mocks.getRecommendedCourses,
}));
vi.mock("@/lib/services/badges", () => ({
  getInstructorBadgePointsMap: mocks.getInstructorBadgePointsMap,
  titleKeyForPoints: mocks.titleKeyForPoints,
}));
vi.mock("@/lib/services/feature-flags", () => ({ isFeatureEnabled: mocks.isFeatureEnabled }));

import { can, isSuperAdmin, type Role, type ScopeType } from "@/lib/permissions";
import {
  adminDeleteUser,
  banUser,
  grantUserRole,
  getUserDetail,
  listUserWarnings,
  listUsers,
  revokeUserRole,
  unbanUser,
  warnUser,
} from "@/actions/admin";
import { getHomepageLayout, saveHomepageLayout } from "@/actions/homepage";
import { createOrganization, getOrganizations } from "@/actions/organizations";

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

const ALLOWED_ACTORS = [
  { label: "GLOBAL ADMIN", assignments: [GLOBAL_ADMIN] },
  { label: "SUPER_ADMIN with GLOBAL assignment", assignments: [SUPER_ADMIN_GLOBAL] },
  { label: "SUPER_ADMIN with COURSE assignment", assignments: [SUPER_ADMIN_COURSE] },
  { label: "SUPER_ADMIN with COMMITTEE assignment", assignments: [SUPER_ADMIN_COMMITTEE] },
];

const SCOPED_ACTORS = [
  { label: "COURSE ADMIN", assignments: [COURSE_ADMIN] },
  { label: "COMMITTEE ADMIN", assignments: [COMMITTEE_ADMIN] },
];

function buildUser(
  assignments: Assignment[],
  overrides: Partial<{ bannedAt: Date | null; deletedAt: Date | null }> = {}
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
  overrides: Partial<{ bannedAt: Date | null; deletedAt: Date | null }> = {}
) {
  const actor = buildUser(assignments, overrides);
  mocks.getSession.mockResolvedValue({ user: { id: USER_ID } });
  mocks.userFindUnique.mockResolvedValue({
    ...actor,
    roleAssignments: actor.roleAssignments.filter(
      (assignment) => assignment.revokedAt === null
    ),
  });
  return actor;
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.headers.mockResolvedValue(new Headers());
  mocks.getSession.mockResolvedValue(null);
  mocks.userFindUnique.mockResolvedValue(null);
  mocks.userFindMany.mockResolvedValue([]);
  mocks.userCount.mockResolvedValue(0);
  mocks.userUpdate.mockResolvedValue({});
  mocks.roleAssignmentFindUnique.mockResolvedValue({
    id: "assignment-2",
    userId: TARGET_ID,
    role: "INSTRUCTOR",
    revokedAt: null,
  });
  mocks.roleAssignmentFindFirst.mockResolvedValue(null);
  mocks.roleAssignmentCreate.mockResolvedValue({
    id: "assignment-1",
    userId: TARGET_ID,
    role: "INSTRUCTOR",
    scopeType: "GLOBAL",
  });
  mocks.roleAssignmentUpdate.mockResolvedValue({});
  mocks.sessionDeleteMany.mockResolvedValue({ count: 1 });
  mocks.userWarningCreate.mockResolvedValue({ id: "warning-1" });
  mocks.userWarningFindMany.mockResolvedValue([]);
  mocks.homepageLayoutFindUnique.mockResolvedValue(null);
  mocks.homepageLayoutUpsert.mockResolvedValue({
    id: "layout-1",
    locale: "en",
    updatedAt: new Date(),
  });
  mocks.organizationFindMany.mockResolvedValue([]);
  mocks.organizationCreate.mockResolvedValue({ id: "org-1", name: "Org", slug: "org" });
  mocks.affiliateProfileFindUnique.mockResolvedValue(null);
  mocks.instructorProfileFindUnique.mockResolvedValue(null);
  mocks.instructorProfileCreate.mockResolvedValue({ id: "instructor-profile-1" });
  mocks.adminPageGrantFindMany.mockResolvedValue([]);
  mocks.revalidatePath.mockResolvedValue(undefined);
  mocks.createAuditLog.mockResolvedValue(undefined);
  mocks.createNotification.mockResolvedValue(undefined);
  mocks.checkRateLimit.mockResolvedValue({ allowed: true });
  mocks.performSafeUserDeletion.mockResolvedValue({ ok: true });
  mocks.getAllSettings.mockResolvedValue({});
  mocks.getSetting.mockResolvedValue(null);
  mocks.getNumberSetting.mockResolvedValue(0);
  mocks.setSetting.mockResolvedValue({ id: "setting-1" });
  mocks.getReferralAnomalyCount.mockResolvedValue(0);
  mocks.requireSessionActor.mockImplementation(async (userId: string) => userId);
  mocks.computeEnrollmentProgressForUser.mockReturnValue(new Map());
  mocks.getRecommendedCourses.mockResolvedValue([]);
  mocks.getInstructorBadgePointsMap.mockResolvedValue(new Map());
  mocks.titleKeyForPoints.mockReturnValue("default");
  mocks.isFeatureEnabled.mockResolvedValue(false);
});

describe("admin.users.manage permission scope", () => {
  it.each([
    { label: "GLOBAL ADMIN", assignments: [GLOBAL_ADMIN], expected: true },
    { label: "COURSE ADMIN", assignments: [COURSE_ADMIN], expected: false },
    { label: "COMMITTEE ADMIN", assignments: [COMMITTEE_ADMIN], expected: false },
    {
      label: "revoked GLOBAL ADMIN",
      assignments: [{ role: "ADMIN", scopeType: "GLOBAL", revokedAt: new Date() }],
      expected: false,
    },
    { label: "STUDENT", assignments: [{ role: "STUDENT", scopeType: "GLOBAL" }], expected: false },
    {
      label: "INSTRUCTOR",
      assignments: [{ role: "INSTRUCTOR", scopeType: "GLOBAL" }],
      expected: false,
    },
  ])("$label", ({ assignments, expected }) => {
    const user = buildUser(assignments as Assignment[]);
    expect(can(user, "admin.users.manage")).toBe(expected);
  });

  it.each([
    {
      label: "omitted resourceScope",
      assignments: [COURSE_ADMIN],
      resourceScope: undefined,
      expected: false,
    },
    {
      label: "fabricated GLOBAL resourceScope",
      assignments: [COURSE_ADMIN],
      resourceScope: { type: "GLOBAL", id: "global" } as const,
      expected: false,
    },
    {
      label: "another COURSE resourceScope",
      assignments: [COURSE_ADMIN],
      resourceScope: { type: "COURSE", id: "course-2" } as const,
      expected: false,
    },
    {
      label: "COMMITTEE ADMIN with fabricated GLOBAL resourceScope",
      assignments: [COMMITTEE_ADMIN],
      resourceScope: { type: "GLOBAL", id: "global" } as const,
      expected: false,
    },
  ])("scope manipulation: $label", ({ assignments, resourceScope, expected }) => {
    const user = buildUser(assignments);
    expect(can(user, "admin.users.manage", resourceScope)).toBe(expected);
  });

  it("documents that generic can() does not bypass GLOBAL scope for a scoped SUPER_ADMIN", () => {
    const scopedSuperAdmin = buildUser([SUPER_ADMIN_COURSE]);
    expect(can(scopedSuperAdmin, "admin.users.manage")).toBe(false);
    expect(isSuperAdmin(scopedSuperAdmin)).toBe(true);
  });
});

describe("admin.ts shared authorization boundary", () => {
  it.each(ALLOWED_ACTORS)("$label can list users", async ({ assignments }) => {
    setActor(assignments);

    await expect(listUsers()).resolves.toMatchObject({ users: [], total: 0 });
    expect(mocks.userFindMany).toHaveBeenCalled();
  });

  it("keeps the other user-management actions callable by a GLOBAL ADMIN", async () => {
    setActor([GLOBAL_ADMIN]);

    await expect(getUserDetail(TARGET_ID)).resolves.toMatchObject({ id: USER_ID });
    await expect(
      grantUserRole({ userId: TARGET_ID, role: "INSTRUCTOR", scopeType: "GLOBAL" })
    ).resolves.toMatchObject({ id: "assignment-1" });
    await expect(
      revokeUserRole({ roleAssignmentId: "assignment-2" })
    ).resolves.toBeUndefined();
    await expect(banUser({ userId: TARGET_ID, reason: "test ban" })).resolves.toBeUndefined();
    await expect(warnUser({ userId: TARGET_ID, message: "test warning" })).resolves.toBeUndefined();
    await expect(listUserWarnings(TARGET_ID)).resolves.toEqual([]);
    await expect(
      adminDeleteUser({ userId: TARGET_ID, confirmEmail: "actor@example.test" })
    ).resolves.toEqual({ ok: true });
  });

  it.each(SCOPED_ACTORS)("$label is denied by all nine user-management actions", async ({ assignments }) => {
    setActor(assignments);

    const actions = [
      () => listUsers(),
      () => getUserDetail(TARGET_ID),
      () => grantUserRole({ userId: TARGET_ID, role: "INSTRUCTOR", scopeType: "GLOBAL" }),
      () => revokeUserRole({ roleAssignmentId: "assignment-2" }),
      () => banUser({ userId: TARGET_ID, reason: "test ban" }),
      () => unbanUser({ userId: TARGET_ID }),
      () => warnUser({ userId: TARGET_ID, message: "test warning" }),
      () => listUserWarnings(TARGET_ID),
      () => adminDeleteUser({ userId: TARGET_ID, confirmEmail: "actor@example.test" }),
    ];

    for (const action of actions) {
      await expect(action()).rejects.toThrow(/FORBIDDEN/);
    }

    expect(mocks.userFindMany).not.toHaveBeenCalled();
    expect(mocks.roleAssignmentCreate).not.toHaveBeenCalled();
    expect(mocks.roleAssignmentUpdate).not.toHaveBeenCalled();
    expect(mocks.userUpdate).not.toHaveBeenCalled();
    expect(mocks.sessionDeleteMany).not.toHaveBeenCalled();
    expect(mocks.userWarningCreate).not.toHaveBeenCalled();
    expect(mocks.performSafeUserDeletion).not.toHaveBeenCalled();
  });
});

describe("homepage.ts and organizations.ts shared boundary", () => {
  it.each(ALLOWED_ACTORS)("$label can use admin homepage and organization actions", async ({ assignments }) => {
    setActor(assignments);

    await expect(getHomepageLayout("en")).resolves.toBeNull();
    await expect(saveHomepageLayout([], "en")).resolves.toMatchObject({ id: "layout-1" });
    await expect(getOrganizations()).resolves.toEqual([]);
    await expect(createOrganization({ name: "Org", slug: "org", isActive: true, sortOrder: 0 })).resolves.toMatchObject({
      id: "org-1",
    });
  });

  it.each(SCOPED_ACTORS)("$label is denied by homepage and organization actions", async ({ assignments }) => {
    setActor(assignments);

    await expect(getHomepageLayout("en")).rejects.toThrow(/FORBIDDEN/);
    await expect(saveHomepageLayout([], "en")).rejects.toThrow(/FORBIDDEN/);
    await expect(getOrganizations()).rejects.toThrow(/FORBIDDEN/);
    await expect(createOrganization({ name: "Org", slug: "org", isActive: true, sortOrder: 0 })).rejects.toThrow(/FORBIDDEN/);

    expect(mocks.homepageLayoutFindUnique).not.toHaveBeenCalled();
    expect(mocks.homepageLayoutUpsert).not.toHaveBeenCalled();
    expect(mocks.organizationFindMany).not.toHaveBeenCalled();
    expect(mocks.organizationCreate).not.toHaveBeenCalled();
  });

  it.each(SCOPED_ACTORS)("$label remains denied even with an AdminPageGrant", async ({ assignments }) => {
    setActor(assignments);
    mocks.adminPageGrantFindMany.mockResolvedValue([{ page: "/dashboard/admin/users" }]);

    await expect(listUsers()).rejects.toThrow(/FORBIDDEN/);
    expect(mocks.adminPageGrantFindMany).not.toHaveBeenCalled();
  });
});

describe("AdminPageGrant is not a Server Action boundary", () => {
  it.each([
    { label: "without a page grant", grants: [] },
    { label: "with a page grant", grants: [{ page: "/dashboard/admin/users" }] },
  ])("GLOBAL ADMIN is allowed $label", async ({ grants }) => {
    setActor([GLOBAL_ADMIN]);
    mocks.adminPageGrantFindMany.mockResolvedValue(grants);

    await expect(listUsers()).resolves.toMatchObject({ users: [] });
    expect(mocks.adminPageGrantFindMany).not.toHaveBeenCalled();
  });

  it("SUPER_ADMIN is allowed without a page grant", async () => {
    setActor([SUPER_ADMIN_COURSE]);

    await expect(listUsers()).resolves.toMatchObject({ users: [] });
    expect(mocks.adminPageGrantFindMany).not.toHaveBeenCalled();
  });
});

describe("account-state enforcement", () => {
  it("denies a missing session", async () => {
    mocks.getSession.mockResolvedValue(null);

    await expect(listUsers()).rejects.toThrow(/UNAUTHORIZED/);
  });

  it.each([
    { label: "banned", overrides: { bannedAt: new Date() }, error: /ACCOUNT_BANNED/ },
    { label: "deleted", overrides: { deletedAt: new Date() }, error: /ACCOUNT_DELETED/ },
  ])("denies a $label account", async ({ overrides, error }) => {
    setActor([GLOBAL_ADMIN], overrides);

    await expect(listUsers()).rejects.toThrow(error);
    expect(mocks.userFindMany).not.toHaveBeenCalled();
  });

  it("denies a revoked GLOBAL ADMIN assignment", async () => {
    setActor([{ role: "ADMIN", scopeType: "GLOBAL", revokedAt: new Date() }]);

    await expect(listUsers()).rejects.toThrow(/FORBIDDEN/);
    expect(mocks.userFindMany).not.toHaveBeenCalled();
  });
});

describe("existing escalation safeguards remain intact", () => {
  it.each(["ADMIN", "SUPER_ADMIN"] as const)(
    "a scoped ADMIN cannot grant %s",
    async (role) => {
      setActor([COURSE_ADMIN]);

      await expect(
        grantUserRole({ userId: TARGET_ID, role, scopeType: "GLOBAL" })
      ).rejects.toThrow(/FORBIDDEN/);
      expect(mocks.roleAssignmentCreate).not.toHaveBeenCalled();
    }
  );

  it("a GLOBAL ADMIN still cannot grant SUPER_ADMIN", async () => {
    setActor([GLOBAL_ADMIN]);

    await expect(
      grantUserRole({ userId: TARGET_ID, role: "SUPER_ADMIN", scopeType: "GLOBAL" })
    ).rejects.toThrow(/Cannot grant a role at or above your own level/);
    expect(mocks.roleAssignmentCreate).not.toHaveBeenCalled();
  });

  it("a scoped ADMIN cannot revoke an ADMIN assignment", async () => {
    setActor([COURSE_ADMIN]);
    mocks.roleAssignmentFindUnique.mockResolvedValue({
      id: "assignment-2",
      userId: TARGET_ID,
      role: "ADMIN",
      revokedAt: null,
    });

    await expect(revokeUserRole({ roleAssignmentId: "assignment-2" })).rejects.toThrow(/FORBIDDEN/);
    expect(mocks.roleAssignmentUpdate).not.toHaveBeenCalled();
  });

  it("a GLOBAL ADMIN still cannot revoke SUPER_ADMIN", async () => {
    setActor([GLOBAL_ADMIN]);
    mocks.roleAssignmentFindUnique.mockResolvedValue({
      id: "assignment-2",
      userId: TARGET_ID,
      role: "SUPER_ADMIN",
      revokedAt: null,
    });

    await expect(revokeUserRole({ roleAssignmentId: "assignment-2" })).rejects.toThrow(
      /Cannot revoke a role at or above your own level/
    );
    expect(mocks.roleAssignmentUpdate).not.toHaveBeenCalled();
  });

  it("a GLOBAL ADMIN cannot moderate itself", async () => {
    setActor([GLOBAL_ADMIN]);

    await expect(banUser({ userId: USER_ID, reason: "test ban" })).rejects.toThrow(
      /cannot moderate your own account/
    );
    expect(mocks.userUpdate).not.toHaveBeenCalled();
  });

  it("a GLOBAL ADMIN cannot moderate a SUPER_ADMIN target", async () => {
    const actor = setActor([GLOBAL_ADMIN]);
    const target = buildUser([SUPER_ADMIN_GLOBAL]);
    target.id = TARGET_ID;
    mocks.userFindUnique.mockResolvedValueOnce(actor).mockResolvedValue(target);

    await expect(banUser({ userId: TARGET_ID, reason: "test ban" })).rejects.toThrow(
      /Only a Super Admin can moderate a Super Admin/
    );
    expect(mocks.userUpdate).not.toHaveBeenCalled();
  });
});
