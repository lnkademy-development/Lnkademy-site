import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  headers: vi.fn(async () => new Headers()),
  notFound: vi.fn(),
  userFindUnique: vi.fn(),
  userUpdate: vi.fn(),
  instructorProfileFindUnique: vi.fn(),
  instructorProfileUpdate: vi.fn(),
  publicProfileFindUnique: vi.fn(),
  publicProfileUpdate: vi.fn(),
  publicProfileCreate: vi.fn(),
  createAuditLog: vi.fn(),
  getInstructorBadgeStanding: vi.fn(),
}));

vi.mock("next/headers", () => ({ headers: mocks.headers }));
vi.mock("next/navigation", () => ({ notFound: mocks.notFound }));
vi.mock("@/lib/auth", () => ({
  auth: { api: { getSession: mocks.getSession } },
}));
vi.mock("@/lib/db", () => ({
  db: {
    user: {
      findUnique: mocks.userFindUnique,
      update: mocks.userUpdate,
    },
    instructorProfile: {
      findUnique: mocks.instructorProfileFindUnique,
      update: mocks.instructorProfileUpdate,
    },
    publicProfile: {
      findUnique: mocks.publicProfileFindUnique,
      update: mocks.publicProfileUpdate,
      create: mocks.publicProfileCreate,
    },
  },
}));
vi.mock("@/lib/services/audit", () => ({
  createAuditLog: mocks.createAuditLog,
}));
vi.mock("@/lib/services/badges", () => ({
  getInstructorBadgeStanding: mocks.getInstructorBadgeStanding,
}));

import { updateMyProfile } from "@/actions/profile";

const SESSION_USER_ID = "session-user";
const VICTIM_USER_ID = "victim-user";

type UpdateProfileCall = Parameters<typeof updateMyProfile>[0];

function callWithLegacyId(payload: Record<string, unknown>) {
  return updateMyProfile(payload as unknown as UpdateProfileCall);
}

function expectNoDatabaseAccess() {
  expect(mocks.userFindUnique).not.toHaveBeenCalled();
  expect(mocks.userUpdate).not.toHaveBeenCalled();
  expect(mocks.instructorProfileFindUnique).not.toHaveBeenCalled();
  expect(mocks.instructorProfileUpdate).not.toHaveBeenCalled();
  expect(mocks.publicProfileFindUnique).not.toHaveBeenCalled();
  expect(mocks.publicProfileUpdate).not.toHaveBeenCalled();
  expect(mocks.publicProfileCreate).not.toHaveBeenCalled();
  expect(mocks.createAuditLog).not.toHaveBeenCalled();
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.headers.mockResolvedValue(new Headers());
  mocks.getSession.mockResolvedValue(null);
  mocks.userFindUnique.mockResolvedValue({ id: SESSION_USER_ID, name: "Session User" });
  mocks.userUpdate.mockResolvedValue({});
  mocks.instructorProfileFindUnique.mockResolvedValue(null);
  mocks.instructorProfileUpdate.mockResolvedValue({});
  mocks.publicProfileFindUnique.mockResolvedValue(null);
  mocks.publicProfileUpdate.mockResolvedValue({});
  mocks.publicProfileCreate.mockResolvedValue({});
  mocks.createAuditLog.mockResolvedValue(undefined);
});

describe("SA-07-01 profile update boundary", () => {
  it("rejects unauthenticated profile updates before touching the database", async () => {
    const result = await updateMyProfile({ name: "Valid Name" });

    expect(result).toEqual({ success: false, error: "Not authenticated" });
    expect(mocks.getSession).toHaveBeenCalled();
    expectNoDatabaseAccess();
  });

  it("allows an authenticated user to update their own student profile", async () => {
    mocks.getSession.mockResolvedValue({ user: { id: SESSION_USER_ID } });
    mocks.publicProfileFindUnique.mockResolvedValue({ userId: SESSION_USER_ID });

    const result = await updateMyProfile({
      profileType: "student",
      name: "Alice Student",
      bio: "Hello from Alice",
      visible: true,
    });

    expect(result).toEqual({ success: true });
    expect(mocks.userFindUnique).toHaveBeenCalledWith({
      where: { id: SESSION_USER_ID },
      select: { id: true, name: true },
    });
    expect(mocks.userUpdate).toHaveBeenCalledWith({
      where: { id: SESSION_USER_ID },
      data: { name: "Alice Student" },
    });
    expect(mocks.publicProfileFindUnique).toHaveBeenCalledWith({
      where: { userId: SESSION_USER_ID },
    });
    expect(mocks.publicProfileUpdate).toHaveBeenCalledWith({
      where: { userId: SESSION_USER_ID },
      data: { bio: "Hello from Alice", visible: true },
    });
    expect(mocks.publicProfileCreate).not.toHaveBeenCalled();
    expect(mocks.createAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        actorUserId: SESSION_USER_ID,
        targetId: SESSION_USER_ID,
        action: "profile.update",
      })
    );
  });

  it("rejects a cross-user targetUserId without reading or writing any profile", async () => {
    mocks.getSession.mockResolvedValue({ user: { id: SESSION_USER_ID } });

    const result = await callWithLegacyId({
      name: "Attacker Name",
      targetUserId: VICTIM_USER_ID,
    });

    expect(result).toEqual({
      success: false,
      error: "Not authorized to edit this profile",
    });
    expectNoDatabaseAccess();
  });

  it("rejects a cross-user userId without reading or writing any profile", async () => {
    mocks.getSession.mockResolvedValue({ user: { id: SESSION_USER_ID } });

    const result = await callWithLegacyId({
      name: "Attacker Name",
      userId: VICTIM_USER_ID,
    });

    expect(result).toEqual({
      success: false,
      error: "Not authorized to edit this profile",
    });
    expectNoDatabaseAccess();
  });

  it("scopes instructor-profile writes to the authenticated session user", async () => {
    mocks.getSession.mockResolvedValue({ user: { id: SESSION_USER_ID } });
    mocks.instructorProfileFindUnique.mockResolvedValue({ userId: SESSION_USER_ID });

    const result = await updateMyProfile({
      profileType: "instructor",
      bio: "Instructor bio",
      experience: "10 years",
      domains: ["Web"],
      socialLinks: { website: "https://example.test" },
    });

    expect(result).toEqual({ success: true });
    expect(mocks.userUpdate).not.toHaveBeenCalled();
    expect(mocks.instructorProfileFindUnique).toHaveBeenCalledWith({
      where: { userId: SESSION_USER_ID },
    });
    expect(mocks.instructorProfileUpdate).toHaveBeenCalledWith({
      where: { userId: SESSION_USER_ID },
      data: {
        bio: "Instructor bio",
        experience: "10 years",
        domains: ["Web"],
        socialLinks: { website: "https://example.test" },
      },
    });
    expect(mocks.publicProfileUpdate).not.toHaveBeenCalled();
    expect(mocks.publicProfileCreate).not.toHaveBeenCalled();
    expect(mocks.createAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ targetId: SESSION_USER_ID })
    );
  });

  it("rejects invalid profile data using the existing validation schema", async () => {
    mocks.getSession.mockResolvedValue({ user: { id: SESSION_USER_ID } });

    const result = await updateMyProfile({ name: "A" });

    expect(result).toEqual({
      success: false,
      error: "Name must be at least 2 characters",
    });
    expectNoDatabaseAccess();
  });

  it("rejects invalid social links using the existing validation schema", async () => {
    mocks.getSession.mockResolvedValue({ user: { id: SESSION_USER_ID } });

    const result = await updateMyProfile({
      socialLinks: { website: "not-a-url" },
    });

    expect(result).toEqual({ success: false, error: "Invalid URL" });
    expectNoDatabaseAccess();
  });
});
