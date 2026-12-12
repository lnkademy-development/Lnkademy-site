import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  headers: vi.fn(async () => new Headers()),
  getUserWithRoles: vi.fn(),
  can: vi.fn(),
  checkRateLimit: vi.fn(),
  userFindUnique: vi.fn(),
  userFindMany: vi.fn(),
  userCreate: vi.fn(),
  accountCreate: vi.fn(),
  roleAssignmentCreate: vi.fn(),
  adminPageGrantCreateMany: vi.fn(),
  createNotification: vi.fn(),
  createAuditLog: vi.fn(),
  sendVerificationEmail: vi.fn(),
}));

vi.mock("next/headers", () => ({ headers: mocks.headers }));
vi.mock("@/lib/auth", () => ({
  auth: {
    api: {
      getSession: mocks.getSession,
      sendVerificationEmail: mocks.sendVerificationEmail,
    },
  },
}));
vi.mock("@/lib/db", () => ({
  db: {
    user: { findUnique: mocks.userFindUnique, findMany: mocks.userFindMany, create: mocks.userCreate },
    account: { create: mocks.accountCreate },
    roleAssignment: { create: mocks.roleAssignmentCreate },
    adminPageGrant: { createMany: mocks.adminPageGrantCreateMany },
  },
}));
vi.mock("@/lib/authorization", () => ({
  can: mocks.can,
  getUserWithRoles: mocks.getUserWithRoles,
  ADMIN_PAGES: [{ href: "/dashboard/admin/users" }],
  ADMIN_DEFAULT_PAGES: ["/dashboard/admin/users"],
}));
vi.mock("@/lib/services/audit", () => ({ createAuditLog: mocks.createAuditLog }));
vi.mock("@/lib/services/notification", () => ({
  createNotification: mocks.createNotification,
}));
vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: mocks.checkRateLimit,
  RATE_LIMITS: { ADMIN_ACTION: { points: 10, duration: 60 } },
}));
vi.mock("@better-auth/utils/password", () => ({
  hashPassword: vi.fn(async () => "hashed-password"),
}));

import { inviteAdmin, listDemoAccounts } from "@/actions/super-admin";

function arrangeAllowedSession() {
  mocks.headers.mockResolvedValue(new Headers());
  mocks.getSession.mockResolvedValue({ user: { id: "super-1" } });
  mocks.getUserWithRoles.mockResolvedValue({ id: "super-1" });
  mocks.can.mockReturnValue(true);
  mocks.checkRateLimit.mockResolvedValue({ allowed: true });
}

beforeEach(() => {
  vi.clearAllMocks();
  arrangeAllowedSession();
  let created = 0;
  mocks.userFindUnique.mockResolvedValue(null);
  mocks.userFindMany.mockResolvedValue([]);
  mocks.userCreate.mockImplementation(async () => ({ id: `new-admin-${++created}` }));
  mocks.accountCreate.mockResolvedValue({});
  mocks.roleAssignmentCreate.mockResolvedValue({});
  mocks.adminPageGrantCreateMany.mockResolvedValue({});
  mocks.createNotification.mockResolvedValue(undefined);
  mocks.createAuditLog.mockResolvedValue(undefined);
  mocks.sendVerificationEmail.mockResolvedValue({});
});

describe("inviteAdmin security properties", () => {
  it("generates high-entropy temporary passwords", async () => {
    const first = await inviteAdmin({
      name: "First Admin",
      email: "first-admin@example.com",
      pages: [],
    });
    const second = await inviteAdmin({
      name: "Second Admin",
      email: "second-admin@example.com",
      pages: [],
    });

    expect(first.tempPassword.length).toBeGreaterThanOrEqual(32);
    expect(first.tempPassword).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(first.tempPassword).not.toMatch(/^[0-9A-F]{8}$/);
    expect(first.tempPassword).not.toBe(second.tempPassword);
  });

  it("does not pre-verify the invited administrator and sends a verification email", async () => {
    await inviteAdmin({
      name: "New Admin",
      email: "new-admin@example.com",
      pages: [],
    });

    expect(mocks.userCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ emailVerified: false }),
      })
    );
    expect(mocks.sendVerificationEmail).toHaveBeenCalledTimes(1);
    expect(mocks.sendVerificationEmail.mock.calls[0][0]).toEqual({
      body: expect.objectContaining({ email: "new-admin@example.com" }),
    });
  });

  it("never persists the temporary password in the in-app notification", async () => {
    const result = await inviteAdmin({
      name: "New Admin",
      email: "new-admin@example.com",
      pages: [],
    });

    expect(mocks.createNotification).toHaveBeenCalledTimes(1);
    const notification = mocks.createNotification.mock.calls[0][0] as { body: string };
    expect(notification.body).not.toContain(result.tempPassword);
    expect(notification.body).toMatch(/verify/i);
  });

  it("retains rate limiting", async () => {
    mocks.checkRateLimit.mockResolvedValue({ allowed: false });

    await expect(
      inviteAdmin({ name: "New Admin", email: "new-admin@example.com", pages: [] })
    ).rejects.toThrow(/RATE_LIMITED/);
    expect(mocks.userCreate).not.toHaveBeenCalled();
  });

  it("retains SUPER_ADMIN authorization", async () => {
    mocks.can.mockReturnValue(false);

    await expect(
      inviteAdmin({ name: "New Admin", email: "new-admin@example.com", pages: [] })
    ).rejects.toThrow(/FORBIDDEN/);
    expect(mocks.userCreate).not.toHaveBeenCalled();
  });

  it("rejects an existing account", async () => {
    mocks.userFindUnique.mockResolvedValue({ id: "existing-user" });

    await expect(
      inviteAdmin({ name: "New Admin", email: "existing@example.com", pages: [] })
    ).rejects.toThrow(/CONFLICT/);
    expect(mocks.userCreate).not.toHaveBeenCalled();
  });

  it("does not fail the invite when the verification email transport errors", async () => {
    mocks.sendVerificationEmail.mockRejectedValue(new Error("transport unavailable"));

    await expect(
      inviteAdmin({ name: "New Admin", email: "new-admin@example.com", pages: [] })
    ).resolves.toEqual(
      expect.objectContaining({ email: "new-admin@example.com" })
    );
    expect(mocks.userCreate).toHaveBeenCalledTimes(1);
  });
});

describe("listDemoAccounts", () => {
  it("returns metadata without password material", async () => {
    mocks.userFindMany.mockResolvedValue([
      {
        id: "demo-1",
        email: "admin@lnkademy.com",
        name: "Super Admin",
        roleAssignments: [{ role: "SUPER_ADMIN", scopeType: "GLOBAL", scopeId: null }],
      },
    ]);

    const accounts = await listDemoAccounts();
    expect(accounts).toHaveLength(1);
    expect(accounts[0]).toEqual({
      id: "demo-1",
      email: "admin@lnkademy.com",
      name: "Super Admin",
      roles: ["SUPER_ADMIN"],
      scopeTypes: ["GLOBAL"],
    });
    expect(accounts[0]).not.toHaveProperty("password");
  });

  it("still requires SUPER_ADMIN authorization", async () => {
    mocks.can.mockReturnValue(false);
    await expect(listDemoAccounts()).rejects.toThrow(/FORBIDDEN/);
    expect(mocks.userFindMany).not.toHaveBeenCalled();
  });
});
