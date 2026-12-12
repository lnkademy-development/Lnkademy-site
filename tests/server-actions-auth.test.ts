import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  headers: vi.fn(async () => new Headers()),
  getUserWithRoles: vi.fn(),
  can: vi.fn(),
  checkRateLimit: vi.fn(),
  isRateLimiterAvailable: vi.fn(),
  certificateFindUnique: vi.fn(),
  certificateFindMany: vi.fn(),
  issueCourseCertificate: vi.fn(),
  resolveCertificateTemplate: vi.fn(),
  certificateVerifyUrl: vi.fn(),
  resolveStorageLogoDataUrl: vi.fn(),
  resolveUrlLogoDataUrl: vi.fn(),
  storeCertificatePdf: vi.fn(),
}));

vi.mock("next/headers", () => ({ headers: mocks.headers }));
vi.mock("@/lib/auth", () => ({
  auth: { api: { getSession: mocks.getSession } },
}));
vi.mock("@/lib/authorization", () => ({
  can: mocks.can,
  getUserWithRoles: mocks.getUserWithRoles,
}));
vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: mocks.checkRateLimit,
  isRateLimiterAvailable: mocks.isRateLimiterAvailable,
  RATE_LIMITS: {
    ADMIN_ACTION: { points: 10, duration: 60 },
    CERTIFICATE_VERIFY_CLIENT: { points: 60, duration: 300 },
    CERTIFICATE_VERIFY_CODE: { points: 12, duration: 300 },
  },
}));
vi.mock("@/lib/db", () => ({
  db: {
    certificate: {
      findUnique: mocks.certificateFindUnique,
      findMany: mocks.certificateFindMany,
    },
  },
}));
vi.mock("@/lib/certificates/issue-course-certificate", () => ({
  issueCourseCertificate: mocks.issueCourseCertificate,
}));
vi.mock("@/lib/certificates/store-pdf", () => ({
  storeCertificatePdf: mocks.storeCertificatePdf,
}));
vi.mock("@/lib/certificates/templates", () => ({
  resolveCertificateTemplate: mocks.resolveCertificateTemplate,
  certificateVerifyUrl: mocks.certificateVerifyUrl,
}));
vi.mock("@/lib/certificates/logos", () => ({
  resolveStorageLogoDataUrl: mocks.resolveStorageLogoDataUrl,
  resolveUrlLogoDataUrl: mocks.resolveUrlLogoDataUrl,
}));

import { requireSessionActor, requireSessionUser } from "@/lib/session";
import { requireCertificateAdminSession } from "@/lib/certificates/auth";
import { requireDevActionAccess } from "@/lib/dev-access";
import { getCertificateByCode, issueCertificate } from "@/actions/certificate";
import * as authActions from "@/actions/auth";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.headers.mockResolvedValue(new Headers());
  mocks.getSession.mockResolvedValue(null);
  mocks.getUserWithRoles.mockResolvedValue(null);
  mocks.can.mockReturnValue(false);
  mocks.checkRateLimit.mockResolvedValue({ allowed: true });
  mocks.isRateLimiterAvailable.mockResolvedValue(true);
  mocks.certificateFindUnique.mockResolvedValue(null);
  mocks.certificateFindMany.mockResolvedValue([]);
  mocks.issueCourseCertificate.mockResolvedValue({ certificate: null, issued: false });
  mocks.resolveCertificateTemplate.mockResolvedValue({ id: "template-1" });
  mocks.certificateVerifyUrl.mockReturnValue("https://example.test/verify/CODE");
  mocks.resolveStorageLogoDataUrl.mockResolvedValue(null);
  mocks.resolveUrlLogoDataUrl.mockResolvedValue(null);
  mocks.storeCertificatePdf.mockResolvedValue("/api/storage/signed?key=test");
});

describe("session-derived identity", () => {
  it("rejects anonymous actor calls", async () => {
    await expect(requireSessionActor("victim-user")).rejects.toThrow(/UNAUTHORIZED/);
  });

  it("rejects a client-supplied actor that does not match the session", async () => {
    mocks.getSession.mockResolvedValue({ user: { id: "session-user" } });

    await expect(requireSessionActor("attacker-user")).rejects.toThrow(/FORBIDDEN/);
  });

  it("returns the session id, never the supplied value", async () => {
    mocks.getSession.mockResolvedValue({ user: { id: "session-user" } });

    await expect(requireSessionActor("session-user")).resolves.toBe("session-user");
    await expect(requireSessionUser()).resolves.toEqual({ userId: "session-user" });
  });
});

describe("certificate Server Action boundary", () => {
  it("rejects anonymous certificate issuance before calling the trusted core", async () => {
    await expect(
      issueCertificate({ userId: "victim-user", courseId: "course-1" })
    ).rejects.toThrow(/UNAUTHORIZED/);
    expect(mocks.issueCourseCertificate).not.toHaveBeenCalled();
  });

  it("rejects certificate issuance for a spoofed user id", async () => {
    mocks.getSession.mockResolvedValue({ user: { id: "session-user" } });

    await expect(
      issueCertificate({ userId: "other-user", courseId: "course-1" })
    ).rejects.toThrow(/FORBIDDEN/);
    expect(mocks.issueCourseCertificate).not.toHaveBeenCalled();
  });

  it("passes only the session-derived id to the trusted issuance core", async () => {
    mocks.getSession.mockResolvedValue({ user: { id: "session-user" } });
    const expected = { certificate: null, issued: false };
    mocks.issueCourseCertificate.mockResolvedValue(expected);

    await expect(
      issueCertificate({ userId: "session-user", courseId: "course-1" })
    ).resolves.toEqual(expected);
    expect(mocks.issueCourseCertificate).toHaveBeenCalledWith({
      userId: "session-user",
      courseId: "course-1",
    });
  });

  it("keeps public verification-by-code callable without a session", async () => {
    const publicRecord = {
      verificationCode: "ABC123ABC123",
      issuedAt: new Date(),
    };
    mocks.certificateFindUnique.mockResolvedValue(publicRecord);

    await expect(getCertificateByCode("abc123abc123")).resolves.toEqual(publicRecord);
    expect(mocks.certificateFindUnique).toHaveBeenCalledWith({
      where: {
        verificationCode: "ABC123ABC123",
        issuedAt: expect.objectContaining({ gte: expect.any(Date), lte: expect.any(Date) }),
      },
      select: expect.any(Object),
    });
    expect(mocks.getSession).not.toHaveBeenCalled();
  });
});

describe("RBAC boundaries", () => {
  it("denies certificate regeneration without the admin permission", async () => {
    mocks.getSession.mockResolvedValue({ user: { id: "student-user" } });
    mocks.getUserWithRoles.mockResolvedValue({ id: "student-user" });
    mocks.can.mockReturnValue(false);

    await expect(requireCertificateAdminSession()).rejects.toThrow(/FORBIDDEN/);
  });

  it("allows certificate regeneration with the admin permission", async () => {
    const admin = { id: "admin-user" };
    mocks.getSession.mockResolvedValue({ user: { id: "admin-user" } });
    mocks.getUserWithRoles.mockResolvedValue(admin);
    mocks.can.mockReturnValue(true);

    await expect(requireCertificateAdminSession()).resolves.toEqual({
      userId: "admin-user",
      user: admin,
    });
    expect(mocks.can).toHaveBeenCalledWith(admin, "certificate.pdf.regenerate");
  });
});

describe("development action boundary", () => {
  it("blocks development actions entirely in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    try {
      await expect(requireDevActionAccess("test-suite")).rejects.toThrow(/DEV_ONLY/);
      expect(mocks.getSession).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("requires a real session and permission in development", async () => {
    mocks.getSession.mockResolvedValue(null);
    await expect(requireDevActionAccess("test-suite")).rejects.toThrow(/UNAUTHORIZED/);

    mocks.getSession.mockResolvedValue({ user: { id: "dev-user" } });
    mocks.getUserWithRoles.mockResolvedValue({ id: "dev-user" });
    mocks.can.mockReturnValue(false);
    await expect(requireDevActionAccess("test-suite")).rejects.toThrow(/FORBIDDEN/);

    mocks.can.mockReturnValue(true);
    await expect(requireDevActionAccess("test-suite")).resolves.toMatchObject({
      userId: "dev-user",
    });
    expect(mocks.checkRateLimit).toHaveBeenCalledWith(
      "devAction:dev-user:test-suite",
      expect.any(Object)
    );
  });
});

describe("SA-05 registration boundary", () => {
  it("does not expose completeSignUp as a Server Action", () => {
    expect("completeSignUp" in authActions).toBe(false);
  });
});
