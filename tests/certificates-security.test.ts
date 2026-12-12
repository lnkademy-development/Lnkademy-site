import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  headers: vi.fn(async () => new Headers()),
  getUserWithRoles: vi.fn(),
  can: vi.fn(),
  hasRole: vi.fn(),
  checkRateLimit: vi.fn(),
  isRateLimiterAvailable: vi.fn(),
  certificatePdfBuffer: vi.fn(() => Buffer.from("%PDF-1.4 test")),
  storeCertificatePdf: vi.fn(),
  storageUpload: vi.fn(),
  storageGetObject: vi.fn(),
  validateSignedUrl: vi.fn(() => ({ key: "test", valid: true })),
  resolveCertificateTemplate: vi.fn(),
  generateVerificationCode: vi.fn(() => "ABC123ABC123"),
  certificateVerifyUrl: vi.fn(() => "https://example.test/verify/ABC123ABC123"),
  resolveStorageLogoDataUrl: vi.fn(),
  resolveUrlLogoDataUrl: vi.fn(),
  createAuditLog: vi.fn(),
  createNotification: vi.fn(),
  summarizeProgramCompletion: vi.fn(() => ({ completed: true })),
  certificateFindUnique: vi.fn(),
  certificateFindMany: vi.fn(),
  certificateCreate: vi.fn(),
  certificateUpdate: vi.fn(),
  diplomaCertificateFindUnique: vi.fn(),
  diplomaCertificateFindMany: vi.fn(),
  diplomaCertificateCreate: vi.fn(),
  diplomaCertificateUpdate: vi.fn(),
  hubCertificateFindUnique: vi.fn(),
  hubCertificateFindMany: vi.fn(),
  hubCertificateCreate: vi.fn(),
  hubCertificateUpdate: vi.fn(),
  courseFindUnique: vi.fn(),
  enrollmentFindUnique: vi.fn(),
  enrollmentFindFirst: vi.fn(),
  enrollmentCount: vi.fn(),
  enrollmentUpdateMany: vi.fn(),
  userFindUnique: vi.fn(),
  lessonFindMany: vi.fn(),
  lessonFindUnique: vi.fn(),
  lessonProgressCount: vi.fn(),
  projectSubmissionCount: vi.fn(),
  projectSubmissionFindMany: vi.fn(),
  projectSubmissionFindFirst: vi.fn(),
  projectSubmissionCreate: vi.fn(),
  moduleFindMany: vi.fn(),
  quizAttemptFindMany: vi.fn(),
  peerReviewFindMany: vi.fn(),
  diplomaFindUnique: vi.fn(),
  diplomaCourseFindMany: vi.fn(),
  learningProgramFindUnique: vi.fn(),
  instructorProfileFindUnique: vi.fn(),
  instructorHubProgressFindMany: vi.fn(),
  volunteerCertificateFindUnique: vi.fn(),
  transaction: vi.fn(),
  enqueueDiplomaCertificateIssuance: vi.fn(),
  processDiplomaIssuanceJob: vi.fn(),
}));

vi.mock("next/headers", () => ({ headers: mocks.headers }));
vi.mock("@/lib/auth", () => ({
  auth: { api: { getSession: mocks.getSession } },
}));
vi.mock("@/lib/authorization", () => ({
  can: mocks.can,
  hasRole: mocks.hasRole,
  getUserWithRoles: mocks.getUserWithRoles,
}));
vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: mocks.checkRateLimit,
  isRateLimiterAvailable: mocks.isRateLimiterAvailable,
  RATE_LIMITS: {
    ADMIN_ACTION: { points: 10, duration: 60 },
    WATCH_PING: { points: 10, duration: 60 },
    CERTIFICATE_VERIFY_CLIENT: { points: 60, duration: 300 },
    CERTIFICATE_VERIFY_CODE: { points: 12, duration: 300 },
  },
}));
vi.mock("@/lib/services/audit", () => ({ createAuditLog: mocks.createAuditLog }));
vi.mock("@/lib/services/notification", () => ({
  createNotification: mocks.createNotification,
}));
vi.mock("@/lib/services/learning-center", () => ({
  summarizeProgramCompletion: mocks.summarizeProgramCompletion,
}));
vi.mock("@/lib/certificates/pdf", () => ({
  certificatePdfBuffer: mocks.certificatePdfBuffer,
}));
vi.mock("@/lib/certificates/store-pdf", () => ({
  storeCertificatePdf: mocks.storeCertificatePdf,
}));
vi.mock("@/lib/certificates/templates", () => ({
  resolveCertificateTemplate: mocks.resolveCertificateTemplate,
  generateVerificationCode: mocks.generateVerificationCode,
  certificateVerifyUrl: mocks.certificateVerifyUrl,
}));
vi.mock("@/lib/certificates/logos", () => ({
  resolveStorageLogoDataUrl: mocks.resolveStorageLogoDataUrl,
  resolveUrlLogoDataUrl: mocks.resolveUrlLogoDataUrl,
}));
vi.mock("@/lib/storage", () => ({
  storage: {
    upload: mocks.storageUpload,
    getObject: mocks.storageGetObject,
  },
  validateSignedUrl: mocks.validateSignedUrl,
}));
vi.mock("@/lib/db", () => ({
  db: {
    certificate: {
      findUnique: mocks.certificateFindUnique,
      findMany: mocks.certificateFindMany,
      create: mocks.certificateCreate,
      update: mocks.certificateUpdate,
    },
    diplomaCertificate: {
      findUnique: mocks.diplomaCertificateFindUnique,
      findMany: mocks.diplomaCertificateFindMany,
      create: mocks.diplomaCertificateCreate,
      update: mocks.diplomaCertificateUpdate,
    },
    hubCertificate: {
      findUnique: mocks.hubCertificateFindUnique,
      findMany: mocks.hubCertificateFindMany,
      create: mocks.hubCertificateCreate,
      update: mocks.hubCertificateUpdate,
    },
    course: { findUnique: mocks.courseFindUnique },
    enrollment: {
      findUnique: mocks.enrollmentFindUnique,
      findFirst: mocks.enrollmentFindFirst,
      updateMany: mocks.enrollmentUpdateMany,
      count: mocks.enrollmentCount,
    },
    user: { findUnique: mocks.userFindUnique },
    lesson: { findMany: mocks.lessonFindMany, findUnique: mocks.lessonFindUnique },
    lessonProgress: { count: mocks.lessonProgressCount },
    projectSubmission: {
      count: mocks.projectSubmissionCount,
      findMany: mocks.projectSubmissionFindMany,
      findFirst: mocks.projectSubmissionFindFirst,
      create: mocks.projectSubmissionCreate,
    },
    module: { findMany: mocks.moduleFindMany },
    quizAttempt: { findMany: mocks.quizAttemptFindMany },
    peerReview: { findMany: mocks.peerReviewFindMany },
    diploma: { findUnique: mocks.diplomaFindUnique },
    diplomaCourse: { findMany: mocks.diplomaCourseFindMany },
    learningProgram: { findUnique: mocks.learningProgramFindUnique },
    instructorProfile: { findUnique: mocks.instructorProfileFindUnique },
    instructorHubProgress: { findMany: mocks.instructorHubProgressFindMany },
    volunteerCertificate: { findUnique: mocks.volunteerCertificateFindUnique },
    $transaction: mocks.transaction,
  },
}));

vi.mock("@/lib/queue", () => ({
  enqueueDiplomaCertificateIssuance: mocks.enqueueDiplomaCertificateIssuance,
}));

import {
  getCertificateByCode,
  issueCertificate,
  regenerateCertificatePdf,
} from "@/actions/certificate";
import {
  getDiplomaCertificateByCode,
  tryIssueDiplomaCertificate,
} from "@/actions/diploma-certificates";
import { getHubCertificateByCode } from "@/actions/hub-certificates";
import { getVolunteerCertificateByCode } from "@/actions/volunteer-certificates";
import { submitProject } from "@/actions/submission";
import { authorizeCertificatePdfKey } from "@/app/api/storage/signed/route";
import { POST as regeneratePdfsRoute } from "@/app/api/admin/regenerate-pdfs/route";
import { issueCourseCertificate } from "@/lib/certificates/issue-course-certificate";
import { issueDiplomaCertificate } from "@/lib/certificates/issue-diploma-certificate";
import { issueHubCertificate } from "@/lib/certificates/issue-hub-certificate";
import {
  isSafeCertificateLogoKey,
  normalizeVerificationCode,
} from "@/lib/certificates/security";
import {
  activeVerificationWhere,
  VERIFICATION_CODE_TTL_MS,
} from "@/lib/certificates/verification";
import { scheduleDiplomaIssuanceAfterCourse } from "@/lib/certificates/diploma-issuance-scheduler";
import { adminRegeneratePdfs } from "@/actions/admin-certificates";
import { regenerateCourseCertificatePdfsByIds } from "@/lib/certificates/regenerate-certificate-pdf";
import { regenerateDiplomaCertificatePdfsByIds } from "@/lib/certificates/regenerate-diploma-certificate-pdf";
import { can as realCan } from "@/lib/permissions";
import * as certificateActions from "@/actions/certificate";
import * as diplomaCertificateActions from "@/actions/diploma-certificates";
import * as courseRegeneration from "@/lib/certificates/regenerate-certificate-pdf";
import * as diplomaRegeneration from "@/lib/certificates/regenerate-diploma-certificate-pdf";

const now = new Date("2026-01-01T00:00:00.000Z");
const storageUser = (id: string) => ({ id, roleAssignments: [] });

function mockEligibleCourse(overrides: Record<string, unknown> = {}) {
  mocks.courseFindUnique.mockResolvedValue({
    id: "course-1",
    title: "Course One",
    level: "BEGINNER",
    status: "PUBLISHED",
    deletedAt: null,
    certificateAvailable: true,
    category: null,
    instructor: { name: "Instructor", instructorProfile: null },
    certificateLogoKey: null,
    certificateIncludeInstructorLogo: false,
    certificateIncludeOrganizationLogo: false,
    ...overrides,
  });
  mocks.enrollmentFindUnique.mockResolvedValue({ status: "ACTIVE" });
  mocks.userFindUnique.mockResolvedValue({ name: "Student One" });
  mocks.lessonFindMany.mockResolvedValue([
    { id: "lesson-1", type: "VIDEO", peerReview: null },
  ]);
  mocks.lessonProgressCount.mockResolvedValue(1);
  mocks.projectSubmissionCount.mockResolvedValue(0);
  mocks.moduleFindMany.mockResolvedValue([]);
  mocks.quizAttemptFindMany.mockResolvedValue([]);
  mocks.projectSubmissionFindMany.mockResolvedValue([]);
  mocks.peerReviewFindMany.mockResolvedValue([]);
  mocks.diplomaCourseFindMany.mockResolvedValue([]);
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.headers.mockResolvedValue(new Headers());
  mocks.getSession.mockResolvedValue(null);
  mocks.getUserWithRoles.mockResolvedValue(null);
  mocks.can.mockReturnValue(false);
  mocks.hasRole.mockReturnValue(false);
  mocks.checkRateLimit.mockResolvedValue({ allowed: true });
  mocks.isRateLimiterAvailable.mockResolvedValue(true);
  mocks.enqueueDiplomaCertificateIssuance.mockResolvedValue(undefined);
  mocks.resolveCertificateTemplate.mockResolvedValue({ id: "template-1" });
  mocks.resolveStorageLogoDataUrl.mockResolvedValue(null);
  mocks.resolveUrlLogoDataUrl.mockResolvedValue(null);
  mocks.storeCertificatePdf.mockResolvedValue(
    "/api/storage/signed?key=certificates/course/cert-1.pdf",
  );
  mocks.createAuditLog.mockResolvedValue(undefined);
  mocks.createNotification.mockResolvedValue(undefined);
  mocks.summarizeProgramCompletion.mockReturnValue({ completed: true });

  mocks.certificateFindUnique.mockResolvedValue(null);
  mocks.certificateFindMany.mockResolvedValue([]);
  mocks.certificateCreate.mockResolvedValue({
    id: "cert-1",
    verificationCode: "ABC123ABC123",
    issuedAt: now,
  });
  mocks.certificateUpdate.mockResolvedValue({ id: "cert-1" });
  mocks.enrollmentFindFirst.mockResolvedValue({ id: "enrollment-1" });
  mocks.enrollmentCount.mockResolvedValue(1);
  mocks.diplomaCertificateFindUnique.mockResolvedValue(null);
  mocks.diplomaCertificateFindMany.mockResolvedValue([]);
  mocks.diplomaCertificateCreate.mockResolvedValue({
    id: "diploma-cert-1",
    verificationCode: "ABC123ABC123",
    issuedAt: now,
  });
  mocks.diplomaCertificateUpdate.mockResolvedValue({ id: "diploma-cert-1" });
  mocks.hubCertificateFindUnique.mockResolvedValue(null);
  mocks.hubCertificateFindMany.mockResolvedValue([]);
  mocks.hubCertificateCreate.mockResolvedValue({
    id: "hub-cert-1",
    verificationCode: "ABC123ABC123",
    issuedAt: now,
  });
  mocks.hubCertificateUpdate.mockResolvedValue({ id: "hub-cert-1" });
  mocks.enrollmentUpdateMany.mockResolvedValue({ count: 1 });
  mocks.projectSubmissionCreate.mockResolvedValue({ id: "submission-1" });
  mocks.learningProgramFindUnique.mockResolvedValue({
    id: "program-1",
    slug: "program-one",
    title: "Program One",
    track: "BEGINNER",
    status: "PUBLISHED",
    modules: [],
  });
  mocks.instructorProfileFindUnique.mockResolvedValue({ hubTrack: "BEGINNER" });
  mocks.instructorHubProgressFindMany.mockResolvedValue([]);
  mocks.transaction.mockImplementation(async (operations: unknown[]) =>
    Promise.all(operations),
  );

  mockEligibleCourse();
});

describe("SA-02 certificate issuance", () => {
  it("rejects anonymous issuance before any DB write", async () => {
    await expect(
      issueCertificate({ userId: "victim", courseId: "course-1" }),
    ).rejects.toThrow(/UNAUTHORIZED/);
    expect(mocks.certificateCreate).not.toHaveBeenCalled();
  });

  it("rejects a spoofed client userId", async () => {
    mocks.getSession.mockResolvedValue({ user: { id: "session-user" } });

    await expect(
      issueCertificate({ userId: "other-user", courseId: "course-1" }),
    ).rejects.toThrow(/FORBIDDEN/);
    expect(mocks.certificateCreate).not.toHaveBeenCalled();
  });

  it("denies issuance when the recipient has no enrollment", async () => {
    mocks.enrollmentFindUnique.mockResolvedValue(null);

    const result = await issueCourseCertificate({
      userId: "student-1",
      courseId: "course-1",
    });

    expect(result.issued).toBe(false);
    expect(mocks.certificateCreate).not.toHaveBeenCalled();
  });

  it("denies cancelled enrollments and unpublished courses", async () => {
    mocks.enrollmentFindUnique.mockResolvedValue({ status: "CANCELLED" });
    await expect(
      issueCourseCertificate({ userId: "student-1", courseId: "course-1" }),
    ).resolves.toMatchObject({ issued: false });

    mocks.enrollmentFindUnique.mockResolvedValue({ status: "ACTIVE" });
    mockEligibleCourse({ status: "DRAFT" });
    await expect(
      issueCourseCertificate({ userId: "student-1", courseId: "course-1" }),
    ).resolves.toMatchObject({ issued: false });
    expect(mocks.certificateCreate).not.toHaveBeenCalled();
  });

  it("denies issuance before completion requirements are satisfied", async () => {
    mocks.lessonProgressCount.mockResolvedValue(0);

    const result = await issueCourseCertificate({
      userId: "student-1",
      courseId: "course-1",
    });

    expect(result.issued).toBe(false);
    expect(mocks.certificateCreate).not.toHaveBeenCalled();
  });

  it("reuses the winning certificate when concurrent issuance hits P2002", async () => {
    const winner = {
      id: "winner-cert",
      verificationCode: "WINNER123456",
      issuedAt: now,
    };
    mocks.certificateFindUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(winner);
    mocks.certificateCreate.mockRejectedValueOnce({ code: "P2002" });

    const result = await issueCourseCertificate({
      userId: "student-1",
      courseId: "course-1",
    });

    expect(result).toEqual({ certificate: winner, issued: false });
    expect(mocks.transaction).not.toHaveBeenCalled();
    expect(mocks.certificateCreate).toHaveBeenCalledTimes(1);
  });

  it("issues to an eligible student and marks enrollment completed", async () => {
    const result = await issueCourseCertificate({
      userId: "student-1",
      courseId: "course-1",
    });

    expect(result.issued).toBe(true);
    expect(mocks.certificateCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: "student-1",
          courseId: "course-1",
        }),
      }),
    );
    expect(mocks.transaction).toHaveBeenCalledTimes(1);
    expect(mocks.enrollmentUpdateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: "COMPLETED" }),
      }),
    );
  });

  it("rejects a project submission whose lesson belongs to another course", async () => {
    mocks.getSession.mockResolvedValue({ user: { id: "student-1" } });
    mocks.getUserWithRoles.mockResolvedValue({ id: "student-1" });
    mocks.can.mockImplementation((_user, action) => action === "submission.create");
    mocks.courseFindUnique.mockResolvedValue({
      id: "course-1",
      status: "PUBLISHED",
      instructorId: "instructor-1",
      title: "Course One",
      slug: "course-one",
    });
    mocks.enrollmentFindUnique.mockResolvedValue({ status: "ACTIVE" });
    mocks.lessonFindUnique.mockResolvedValue({
      type: "PEER_REVIEW",
      module: { courseId: "other-course" },
    });

    await expect(
      submitProject({
        courseId: "course-1",
        lessonId: "foreign-lesson",
        title: "Project",
        description: "Description",
        submissionUrl: "https://example.test/project",
      }),
    ).rejects.toThrow(/Lesson does not belong/);
    expect(mocks.projectSubmissionCreate).not.toHaveBeenCalled();
  });
});

describe("SA-03 certificate PDF regeneration and exports", () => {
  it("rejects unauthenticated regeneration", async () => {
    await expect(regenerateCertificatePdf("cert-1")).rejects.toThrow(/UNAUTHORIZED/);
    expect(mocks.certificateFindUnique).not.toHaveBeenCalled();
  });

  it("rejects a student without the certificate permission", async () => {
    mocks.getSession.mockResolvedValue({ user: { id: "student-1" } });
    mocks.getUserWithRoles.mockResolvedValue({ id: "student-1" });
    mocks.can.mockReturnValue(false);

    await expect(regenerateCertificatePdf("cert-1")).rejects.toThrow(/FORBIDDEN/);
    expect(mocks.certificateFindUnique).not.toHaveBeenCalled();
  });

  it("allows an admin with the certificate permission", async () => {
    mocks.getSession.mockResolvedValue({ user: { id: "admin-1" } });
    mocks.getUserWithRoles.mockResolvedValue({ id: "admin-1" });
    mocks.can.mockReturnValue(true);
    mocks.certificateFindUnique.mockResolvedValue({
      id: "cert-1",
      verificationCode: "ABC123ABC123",
      issuedAt: now,
      organizationName: null,
      organizationLogoUrl: null,
      certificateTemplateId: null,
      user: { name: "Student One" },
      course: {
        title: "Course One",
        level: "BEGINNER",
        category: null,
        certificateLogoKey: null,
        certificateIncludeInstructorLogo: false,
        certificateIncludeOrganizationLogo: false,
        instructor: { name: "Instructor", instructorProfile: null },
      },
    });

    await expect(regenerateCertificatePdf("cert-1")).resolves.toEqual({
      pdfUrl: "/api/storage/signed?key=certificates/course/cert-1.pdf",
    });
    expect(mocks.storeCertificatePdf).toHaveBeenCalledOnce();
    expect(mocks.certificateUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "cert-1" } }),
    );
  });

  it("rejects manipulated certificate ids before lookup", async () => {
    mocks.getSession.mockResolvedValue({ user: { id: "admin-1" } });
    mocks.getUserWithRoles.mockResolvedValue({ id: "admin-1" });
    mocks.can.mockReturnValue(true);

    await expect(regenerateCertificatePdf("../../secret")).rejects.toThrow(
      /BAD_REQUEST/,
    );
    expect(mocks.certificateFindUnique).not.toHaveBeenCalled();
  });

  it("lets owners download stored PDFs but denies other students", async () => {
    mocks.can.mockReturnValue(false);
    mocks.certificateFindUnique.mockResolvedValue({ userId: "student-1" });

    await expect(
      authorizeCertificatePdfKey(
        "certificates/course/cert-1.pdf",
        "student-1",
        storageUser("student-1"),
      ),
    ).resolves.toBe(true);

    await expect(
      authorizeCertificatePdfKey(
        "certificates/course/cert-1.pdf",
        "student-2",
        storageUser("student-2"),
      ),
    ).resolves.toBe(false);
  });

  it("allows admins to download stored certificate PDFs", async () => {
    mocks.can.mockReturnValue(true);
    await expect(
      authorizeCertificatePdfKey(
        "certificates/diploma/diploma-cert-1.pdf",
        "admin-1",
        storageUser("admin-1"),
      ),
    ).resolves.toBe(true);
    expect(mocks.diplomaCertificateFindUnique).not.toHaveBeenCalled();
  });

  it("rejects unsafe certificate logo keys before any storage read", () => {
    expect(isSafeCertificateLogoKey("../../secrets/key.pem")).toBe(false);
    expect(
      isSafeCertificateLogoKey(
        "certificates/logos/instructors/instructor-1/course/course-1.png",
      ),
    ).toBe(true);
  });
});

describe("SA-04 diploma and Hub certificates", () => {
  it("rejects anonymous and spoofed diploma issuance", async () => {
    await expect(
      tryIssueDiplomaCertificate("victim-user", "diploma-1"),
    ).rejects.toThrow(/UNAUTHORIZED/);

    mocks.getSession.mockResolvedValue({ user: { id: "session-user" } });
    await expect(
      tryIssueDiplomaCertificate("other-user", "diploma-1"),
    ).rejects.toThrow(/FORBIDDEN/);
    expect(mocks.diplomaCertificateCreate).not.toHaveBeenCalled();
  });

  it("denies diploma issuance when certificateAvailable is false", async () => {
    mocks.diplomaFindUnique.mockResolvedValue({
      id: "diploma-1",
      slug: "diploma-one",
      title: "Diploma One",
      status: "PUBLISHED",
      certificateAvailable: false,
      instructor: { name: "Instructor", instructorProfile: null },
      courses: [{ courseId: "course-1", course: { title: "Course One" } }],
      certificateLogoKey: null,
      certificateIncludeInstructorLogo: false,
      certificateIncludeOrganizationLogo: false,
    });
    mocks.enrollmentFindUnique.mockResolvedValue({ id: "enrollment-1" });

    const result = await issueDiplomaCertificate("student-1", "diploma-1");

    expect(result.issued).toBe(false);
    expect(mocks.diplomaCertificateCreate).not.toHaveBeenCalled();
  });

  it("requires the instructor role for Hub certificate issuance", async () => {
    mocks.getUserWithRoles.mockResolvedValue({ id: "student-1" });
    mocks.hasRole.mockReturnValue(false);
    mocks.can.mockReturnValue(false);

    await expect(
      issueHubCertificate("student-1", "program-1"),
    ).rejects.toThrow(/FORBIDDEN/);
    expect(mocks.hubCertificateCreate).not.toHaveBeenCalled();
  });

  it("handles Hub certificate P2002 races without duplicate issuance", async () => {
    mocks.getUserWithRoles.mockResolvedValue({ id: "instructor-1" });
    mocks.hasRole.mockReturnValue(true);
    const winner = { id: "hub-cert-winner" };
    mocks.hubCertificateFindUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(winner);
    mocks.hubCertificateCreate.mockRejectedValueOnce({ code: "P2002" });

    await expect(
      issueHubCertificate("instructor-1", "program-1"),
    ).resolves.toEqual({ issued: false, certificateId: "hub-cert-winner" });
    expect(mocks.storageUpload).not.toHaveBeenCalled();
  });

  it("enforces ownership for stored Hub certificate PDFs", async () => {
    mocks.can.mockReturnValue(false);
    mocks.hubCertificateFindUnique.mockResolvedValue({ userId: "instructor-1" });

    await expect(
      authorizeCertificatePdfKey(
        "certificates/hub/hub-cert-1.pdf",
        "instructor-1",
        storageUser("instructor-1"),
      ),
    ).resolves.toBe(true);
    await expect(
      authorizeCertificatePdfKey(
        "certificates/hub/hub-cert-1.pdf",
        "student-2",
        storageUser("student-2"),
      ),
    ).resolves.toBe(false);
  });

  it("keeps public verification unauthenticated and fields minimal", async () => {
    mocks.certificateFindUnique.mockResolvedValue({ verificationCode: "ABC123ABC123" });
    mocks.diplomaCertificateFindUnique.mockResolvedValue({
      verificationCode: "ABC123ABC123",
    });
    mocks.hubCertificateFindUnique.mockResolvedValue({
      verificationCode: "ABC123ABC123",
    });

    await expect(getCertificateByCode("abc123abc123")).resolves.toEqual({
      verificationCode: "ABC123ABC123",
    });
    await expect(getDiplomaCertificateByCode("abc123abc123")).resolves.toEqual({
      verificationCode: "ABC123ABC123",
    });
    await expect(getHubCertificateByCode("abc123abc123")).resolves.toEqual({
      verificationCode: "ABC123ABC123",
    });
    expect(mocks.getSession).not.toHaveBeenCalled();

    for (const findMock of [
      mocks.certificateFindUnique,
      mocks.diplomaCertificateFindUnique,
      mocks.hubCertificateFindUnique,
    ]) {
      const select = findMock.mock.calls[0][0].select;
      expect(select).not.toHaveProperty("id");
      expect(select).not.toHaveProperty("pdfUrl");
      expect(select).not.toHaveProperty("certificateTemplateId");
      expect(select.user?.select).not.toHaveProperty("username");
    }
  });

  it("rejects invalid verification codes without any DB lookup", async () => {
    expect(normalizeVerificationCode(null)).toBeNull();
    expect(normalizeVerificationCode("bad code!")).toBeNull();

    await expect(getCertificateByCode("bad code!")).resolves.toBeNull();
    await expect(getDiplomaCertificateByCode("bad code!")).resolves.toBeNull();
    await expect(getHubCertificateByCode("bad code!")).resolves.toBeNull();
    await expect(getVolunteerCertificateByCode("bad code!")).resolves.toBeNull();
    expect(mocks.certificateFindUnique).not.toHaveBeenCalled();
    expect(mocks.diplomaCertificateFindUnique).not.toHaveBeenCalled();
    expect(mocks.hubCertificateFindUnique).not.toHaveBeenCalled();
    expect(mocks.volunteerCertificateFindUnique).not.toHaveBeenCalled();
  });
});

describe("verification code expiry and rate limiting", () => {
  const verificationGetters = [
    getCertificateByCode,
    getDiplomaCertificateByCode,
    getHubCertificateByCode,
    getVolunteerCertificateByCode,
  ] as const;

  function installExpiryAwareLookups(issuedAt: Date) {
    const record = { verificationCode: "ABC123ABC123", issuedAt };
    const lookup = vi.fn(async ({ where }: { where: { issuedAt: { gte: Date; lte: Date } } }) => {
      const inWindow = where.issuedAt.gte <= issuedAt && issuedAt <= where.issuedAt.lte;
      return inWindow ? record : null;
    });
    mocks.certificateFindUnique.mockImplementation(lookup);
    mocks.diplomaCertificateFindUnique.mockImplementation(lookup);
    mocks.hubCertificateFindUnique.mockImplementation(lookup);
    mocks.volunteerCertificateFindUnique.mockImplementation(lookup);
    return record;
  }

  it("accepts valid codes across course, diploma, Hub and volunteer flows", async () => {
    const record = installExpiryAwareLookups(new Date());

    for (const getCertificate of verificationGetters) {
      await expect(getCertificate(" abc123abc123 ")).resolves.toMatchObject(record);
    }
  });

  it("returns generic null for expired codes across all four flows", async () => {
    installExpiryAwareLookups(new Date(Date.now() - VERIFICATION_CODE_TTL_MS - 1000));

    for (const getCertificate of verificationGetters) {
      await expect(getCertificate("ABC123ABC123")).resolves.toBeNull();
    }

    const where = mocks.certificateFindUnique.mock.calls[0][0].where;
    expect(where.verificationCode).toBe("ABC123ABC123");
    expect(where.issuedAt.gte.getTime()).toBeGreaterThan(0);
    expect(where.issuedAt.lte.getTime()).toBeGreaterThan(where.issuedAt.gte.getTime());
    expect(activeVerificationWhere("ABC123ABC123", new Date()).issuedAt.gte).toBeInstanceOf(Date);
  });

  it("stops repeated attempts before any certificate lookup", async () => {
    mocks.checkRateLimit
      .mockResolvedValueOnce({ allowed: true })
      .mockResolvedValueOnce({ allowed: false });

    await expect(getCertificateByCode("ABC123ABC123")).resolves.toBeNull();
    expect(mocks.certificateFindUnique).not.toHaveBeenCalled();
    expect(mocks.checkRateLimit).toHaveBeenCalledTimes(2);
  });

  it("never exposes internal or private fields for expired and rate-limited codes", async () => {
    installExpiryAwareLookups(new Date(Date.now() - VERIFICATION_CODE_TTL_MS - 1000));
    for (const getCertificate of verificationGetters) {
      await expect(getCertificate("ABC123ABC123")).resolves.toBeNull();
    }

    for (const findMock of [
      mocks.certificateFindUnique,
      mocks.diplomaCertificateFindUnique,
      mocks.hubCertificateFindUnique,
      mocks.volunteerCertificateFindUnique,
    ]) {
      const select = findMock.mock.calls[0][0].select;
      expect(select).not.toHaveProperty("id");
      expect(select).not.toHaveProperty("pdfUrl");
      expect(select).not.toHaveProperty("userId");
      expect(select.user?.select).not.toHaveProperty("email");
    }
  });
});

describe("admin bulk PDF regeneration API", () => {
  function postBatch(body: unknown, headerOverrides: Record<string, string> = {}) {
    const requestHeaders = new Headers({
      "content-type": "application/json",
      origin: "https://app.test",
      ...headerOverrides,
    });
    return regeneratePdfsRoute(
      new Request("https://app.test/api/admin/regenerate-pdfs", {
        method: "POST",
        headers: requestHeaders,
        body: JSON.stringify(body),
      }),
    );
  }

  function authenticateAdmin(allowed = true) {
    mocks.getSession.mockResolvedValue({ user: { id: "admin-1" } });
    mocks.getUserWithRoles.mockResolvedValue({ id: "admin-1" });
    mocks.can.mockImplementation((_user, action) => allowed && action === "certificate.pdf.regenerate");
  }

  function courseRecord(id: string) {
    return {
      id,
      verificationCode: "ABC123ABC123",
      issuedAt: now,
      organizationName: null,
      organizationLogoUrl: null,
      certificateTemplateId: null,
      user: { name: "Student One" },
      course: {
        title: "Course One",
        level: "BEGINNER",
        category: null,
        certificateLogoKey: null,
        certificateIncludeInstructorLogo: false,
        certificateIncludeOrganizationLogo: false,
        instructor: { name: "Instructor", instructorProfile: null },
      },
    };
  }

  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://app.test");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("rejects missing or cross-site Origin before authentication or DB work", async () => {
    const missingOrigin = await postBatch(
      { courseCertificateIds: ["cert-1"] },
      { origin: "" },
    );
    expect(missingOrigin.status).toBe(403);
    expect(await missingOrigin.json()).toEqual({ error: "FORBIDDEN_ORIGIN" });

    const crossSite = await postBatch(
      { courseCertificateIds: ["cert-1"] },
      { origin: "https://evil.test" },
    );
    expect(crossSite.status).toBe(403);
    expect(mocks.getSession).not.toHaveBeenCalled();
    expect(mocks.certificateFindUnique).not.toHaveBeenCalled();
  });

  it("rejects unauthenticated and under-privileged callers", async () => {
    const anonymous = await postBatch({ courseCertificateIds: ["cert-1"] });
    expect(anonymous.status).toBe(401);

    mocks.getSession.mockResolvedValue({ user: { id: "student-1" } });
    mocks.getUserWithRoles.mockResolvedValue({ id: "student-1" });
    mocks.can.mockReturnValue(false);
    const student = await postBatch({ courseCertificateIds: ["cert-1"] });
    expect(student.status).toBe(403);
    expect(mocks.certificateFindUnique).not.toHaveBeenCalled();

    authenticateAdmin(false);
    const noPermission = await postBatch({ courseCertificateIds: ["cert-1"] });
    expect(noPermission.status).toBe(403);
  });

  it("enforces strict batch size, safe IDs and duplicate handling", async () => {
    authenticateAdmin();

    const oversized = await postBatch({
      courseCertificateIds: Array.from({ length: 26 }, (_, index) => `cert-${index}`),
    });
    expect(oversized.status).toBe(400);
    expect(await oversized.json()).toEqual({ error: "BATCH_TOO_LARGE" });

    const duplicate = await postBatch({
      courseCertificateIds: ["cert-1", "cert-1"],
    });
    expect(duplicate.status).toBe(400);
    expect(await duplicate.json()).toEqual({ error: "DUPLICATE_ID" });

    const unsafeId = await postBatch({ courseCertificateIds: ["../cert-1"] });
    expect(unsafeId.status).toBe(400);
    expect(await unsafeId.json()).toEqual({ error: "INVALID_REQUEST" });
    expect(mocks.certificateFindUnique).not.toHaveBeenCalled();
  });

  it("allows a valid authorized batch and returns bounded results", async () => {
    authenticateAdmin();
    mocks.certificateFindUnique.mockResolvedValue(courseRecord("cert-1"));
    mocks.diplomaCertificateFindUnique.mockResolvedValue({
      id: "diploma-cert-1",
      verificationCode: "ABC123ABC123",
      issuedAt: now,
      organizationName: null,
      organizationLogoUrl: null,
      certificateTemplateId: null,
      user: { name: "Student One" },
      diploma: {
        title: "Diploma One",
        certificateLogoKey: null,
        certificateIncludeInstructorLogo: false,
        certificateIncludeOrganizationLogo: false,
        instructor: { name: "Instructor", instructorProfile: null },
        courses: [],
      },
    });

    const response = await postBatch({
      courseCertificateIds: ["cert-1"],
      diplomaCertificateIds: ["diploma-cert-1"],
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      courseCertificates: {
        total: 1,
        regenerated: 1,
        failed: 0,
        results: [{ id: "cert-1", status: "regenerated" }],
      },
      diplomaCertificates: {
        total: 1,
        regenerated: 1,
        failed: 0,
        results: [{ id: "diploma-cert-1", status: "regenerated" }],
      },
    });
    expect(mocks.storeCertificatePdf).toHaveBeenCalledTimes(1);
    expect(mocks.storageUpload).toHaveBeenCalledTimes(1);
  });

  it("reports partial failures generically without stopping the batch", async () => {
    authenticateAdmin();
    mocks.certificateFindUnique.mockImplementation(async ({ where }: { where: { id: string } }) =>
      where.id === "cert-1" ? courseRecord("cert-1") : null,
    );

    const response = await postBatch({
      courseCertificateIds: ["cert-1", "cert-missing"],
    });
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.courseCertificates.total).toBe(2);
    expect(body.courseCertificates.regenerated).toBe(1);
    expect(body.courseCertificates.failed).toBe(1);
    expect(body.courseCertificates.results).toEqual([
      { id: "cert-1", status: "regenerated" },
      { id: "cert-missing", status: "failed" },
    ]);
    expect(JSON.stringify(body)).not.toContain("NOT_FOUND");
    expect(JSON.stringify(body)).not.toContain("Certificate not found");
  });
});

describe("reliable diploma issuance", () => {
  function mockEligibleDiploma() {
    mocks.diplomaFindUnique.mockResolvedValue({
      id: "diploma-1",
      slug: "diploma-one",
      title: "Diploma One",
      status: "PUBLISHED",
      certificateAvailable: true,
      instructor: { name: "Instructor", instructorProfile: null },
      courses: [{ courseId: "course-1", course: { title: "Course One" } }],
      certificateLogoKey: null,
      certificateIncludeInstructorLogo: false,
      certificateIncludeOrganizationLogo: false,
    });
    mocks.enrollmentFindFirst.mockResolvedValue({ id: "enrollment-1" });
    mocks.enrollmentCount.mockResolvedValue(1);
  }

  beforeEach(() => {
    mocks.diplomaCertificateCreate.mockResolvedValue({
      id: "diploma-cert-1",
      verificationCode: "ABC123ABC123",
      issuedAt: now,
    });
    mocks.diplomaCourseFindMany.mockResolvedValue([{ diplomaId: "diploma-1" }]);
  });

  it("enqueues a durable job after course issuance instead of firing and forgetting", async () => {
    mocks.diplomaCourseFindMany.mockResolvedValue([{ diplomaId: "diploma-1" }]);

    const result = await issueCourseCertificate({
      userId: "student-1",
      courseId: "course-1",
    });

    expect(result.issued).toBe(true);
    expect(mocks.enqueueDiplomaCertificateIssuance).toHaveBeenCalledWith(
      "student-1",
      "diploma-1",
    );
  });

  it("retries safely through an inline fallback when the queue is unavailable", async () => {
    mockEligibleDiploma();
    mocks.enqueueDiplomaCertificateIssuance.mockRejectedValueOnce(new Error("redis down"));

    const result = await scheduleDiplomaIssuanceAfterCourse("student-1", ["diploma-1"]);

    expect(result).toEqual({ queued: 0, inline: 1, failed: 0 });
    expect(mocks.diplomaCertificateCreate).toHaveBeenCalledTimes(1);
    expect(mocks.storageUpload).toHaveBeenCalledTimes(1);
  });

  it("does not lose the course certificate when inline issuance also fails", async () => {
    mockEligibleDiploma();
    mocks.enqueueDiplomaCertificateIssuance.mockRejectedValueOnce(new Error("redis down"));
    mocks.diplomaCertificateCreate.mockRejectedValueOnce(new Error("pdf failed"));

    const result = await issueCourseCertificate({
      userId: "student-1",
      courseId: "course-1",
    });

    expect(result.issued).toBe(true);
    expect(mocks.createAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ action: "certificate.diploma.issuance.failed" }),
    );
    const details = mocks.createAuditLog.mock.calls.find(
      (call) => call[0].action === "certificate.diploma.issuance.failed",
    )?.[0].details;
    expect(JSON.stringify(details)).not.toContain("student-1");
    expect(JSON.stringify(details)).not.toContain("pdf failed");
  });

  it("does not create a duplicate diploma row for a repeated issuance event", async () => {
    mockEligibleDiploma();
    mocks.diplomaCertificateFindUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: "diploma-cert-1" });

    await expect(issueDiplomaCertificate("student-1", "diploma-1")).resolves.toEqual({
      issued: true,
      certificateId: "diploma-cert-1",
    });
    await expect(issueDiplomaCertificate("student-1", "diploma-1")).resolves.toEqual({
      issued: false,
      certificateId: "diploma-cert-1",
    });
    expect(mocks.diplomaCertificateCreate).toHaveBeenCalledTimes(1);
  });
});

type CertRegenAssignment = {
  role: "ADMIN" | "SUPER_ADMIN" | "STUDENT" | "INSTRUCTOR";
  scopeType: "GLOBAL" | "COURSE" | "COMMITTEE";
  scopeId?: string | null;
  revokedAt?: Date | null;
};

const GLOBAL_ADMIN: CertRegenAssignment = { role: "ADMIN", scopeType: "GLOBAL" };
const COURSE_ADMIN: CertRegenAssignment = {
  role: "ADMIN",
  scopeType: "COURSE",
  scopeId: "course-1",
};
const COMMITTEE_ADMIN: CertRegenAssignment = {
  role: "ADMIN",
  scopeType: "COMMITTEE",
  scopeId: "committee-1",
};
const SUPER_ADMIN_GLOBAL: CertRegenAssignment = { role: "SUPER_ADMIN", scopeType: "GLOBAL" };
const SUPER_ADMIN_COURSE: CertRegenAssignment = {
  role: "SUPER_ADMIN",
  scopeType: "COURSE",
  scopeId: "course-1",
};
const SUPER_ADMIN_COMMITTEE: CertRegenAssignment = {
  role: "SUPER_ADMIN",
  scopeType: "COMMITTEE",
  scopeId: "committee-1",
};

function buildCertRegenUser(assignments: CertRegenAssignment[]) {
  return {
    id: "admin-1",
    roleAssignments: assignments.map((assignment) => ({
      role: assignment.role,
      scopeType: assignment.scopeType,
      scopeId: assignment.scopeId ?? null,
      revokedAt: assignment.revokedAt ?? null,
    })),
  };
}

function setRegenerationActor(assignments: CertRegenAssignment[]) {
  const user = buildCertRegenUser(assignments);
  mocks.getSession.mockResolvedValue({ user: { id: user.id } });
  mocks.getUserWithRoles.mockResolvedValue(user);
  mocks.can.mockImplementation((candidate, action) => {
    if (candidate !== user) return false;
    const active = user.roleAssignments.filter(
      (assignment) => assignment.revokedAt === null,
    );
    if (action === "certificate.pdf.regenerate") {
      return active.some(
        (assignment) =>
          (assignment.role === "ADMIN" || assignment.role === "SUPER_ADMIN") &&
          assignment.scopeType === "GLOBAL",
      );
    }
    if (action === "admin.audit.view") {
      return active.some((assignment) => assignment.role === "SUPER_ADMIN");
    }
    return false;
  });
  return user;
}

function courseRegenerationRecord(id = "cert-1") {
  return {
    id,
    verificationCode: "ABC123ABC123",
    issuedAt: now,
    organizationName: null,
    organizationLogoUrl: null,
    certificateTemplateId: null,
    user: { name: "Student One" },
    course: {
      title: "Course One",
      level: "BEGINNER",
      category: null,
      certificateLogoKey: null,
      certificateIncludeInstructorLogo: false,
      certificateIncludeOrganizationLogo: false,
      instructor: { name: "Instructor", instructorProfile: null },
    },
  };
}

function diplomaRegenerationRecord(id = "diploma-cert-1") {
  return {
    id,
    verificationCode: "ABC123ABC123",
    issuedAt: now,
    organizationName: null,
    organizationLogoUrl: null,
    certificateTemplateId: null,
    user: { name: "Student One" },
    diploma: {
      title: "Diploma One",
      certificateLogoKey: null,
      certificateIncludeInstructorLogo: false,
      certificateIncludeOrganizationLogo: false,
      instructor: { name: "Instructor", instructorProfile: null },
      courses: [],
    },
  };
}

function expectNoRegenerationWork() {
  expect(mocks.certificateFindUnique).not.toHaveBeenCalled();
  expect(mocks.certificateFindMany).not.toHaveBeenCalled();
  expect(mocks.certificateUpdate).not.toHaveBeenCalled();
  expect(mocks.diplomaCertificateFindUnique).not.toHaveBeenCalled();
  expect(mocks.diplomaCertificateFindMany).not.toHaveBeenCalled();
  expect(mocks.diplomaCertificateUpdate).not.toHaveBeenCalled();
  expect(mocks.storeCertificatePdf).not.toHaveBeenCalled();
  expect(mocks.storageUpload).not.toHaveBeenCalled();
}

describe("CERT-01 certificate regeneration permission scope", () => {
  it.each([
    { label: "GLOBAL ADMIN", assignments: [GLOBAL_ADMIN], expected: true },
    { label: "COURSE ADMIN", assignments: [COURSE_ADMIN], expected: false },
    { label: "COMMITTEE ADMIN", assignments: [COMMITTEE_ADMIN], expected: false },
    {
      label: "revoked GLOBAL ADMIN",
      assignments: [{ role: "ADMIN", scopeType: "GLOBAL", revokedAt: new Date() }],
      expected: false,
    },
    {
      label: "STUDENT",
      assignments: [{ role: "STUDENT", scopeType: "GLOBAL" }],
      expected: false,
    },
    {
      label: "INSTRUCTOR",
      assignments: [{ role: "INSTRUCTOR", scopeType: "GLOBAL" }],
      expected: false,
    },
    { label: "SUPER_ADMIN with GLOBAL assignment", assignments: [SUPER_ADMIN_GLOBAL], expected: true },
    {
      label: "SUPER_ADMIN with COURSE assignment",
      assignments: [SUPER_ADMIN_COURSE],
      expected: false,
    },
  ])("real can(): $label", ({ assignments, expected }) => {
    const user = buildCertRegenUser(
      assignments as CertRegenAssignment[],
    ) as unknown as Parameters<typeof realCan>[0];
    expect(realCan(user, "certificate.pdf.regenerate")).toBe(expected);
  });
});

describe("CERT-01 bounded Server Action boundary", () => {
  const validBatch = {
    courseCertificateIds: ["cert-1"],
    diplomaCertificateIds: ["diploma-cert-1"],
  };

  it("denies an unauthenticated caller before any lookup", async () => {
    await expect(adminRegeneratePdfs(validBatch)).rejects.toThrow(/UNAUTHORIZED/);
    expectNoRegenerationWork();
  });

  it("denies an authenticated caller without the regeneration permission", async () => {
    setRegenerationActor([{ role: "STUDENT", scopeType: "GLOBAL" }]);

    await expect(adminRegeneratePdfs(validBatch)).rejects.toThrow(/FORBIDDEN/);
    expectNoRegenerationWork();
  });

  it.each([
    { label: "GLOBAL ADMIN", assignments: [GLOBAL_ADMIN] },
    { label: "SUPER_ADMIN with GLOBAL assignment", assignments: [SUPER_ADMIN_GLOBAL] },
    { label: "SUPER_ADMIN with COURSE assignment", assignments: [SUPER_ADMIN_COURSE] },
    { label: "SUPER_ADMIN with COMMITTEE assignment", assignments: [SUPER_ADMIN_COMMITTEE] },
  ])("$label can use a valid bounded batch", async ({ assignments }) => {
    setRegenerationActor(assignments);
    mocks.certificateFindUnique.mockResolvedValue(courseRegenerationRecord());
    mocks.diplomaCertificateFindUnique.mockResolvedValue(diplomaRegenerationRecord());

    const result = await adminRegeneratePdfs(validBatch);

    expect(result.courseCertificates).toMatchObject({
      total: 1,
      regenerated: 1,
      failed: 0,
    });
    expect(result.diplomaCertificates).toMatchObject({
      total: 1,
      regenerated: 1,
      failed: 0,
    });
    expect(mocks.certificateFindUnique).toHaveBeenCalledTimes(1);
    expect(mocks.diplomaCertificateFindUnique).toHaveBeenCalledTimes(1);
    expect(mocks.certificateFindMany).not.toHaveBeenCalled();
    expect(mocks.diplomaCertificateFindMany).not.toHaveBeenCalled();
  });

  it.each([
    { label: "COURSE ADMIN", assignments: [COURSE_ADMIN] },
    { label: "COMMITTEE ADMIN", assignments: [COMMITTEE_ADMIN] },
  ])("$label is denied", async ({ assignments }) => {
    setRegenerationActor(assignments);

    await expect(adminRegeneratePdfs(validBatch)).rejects.toThrow(/FORBIDDEN/);
    expectNoRegenerationWork();
  });

  it.each([
    {
      label: "empty ID arrays",
      input: { courseCertificateIds: [], diplomaCertificateIds: [] },
      error: /INVALID_REQUEST: Empty batch/,
    },
    { label: "omitted IDs", input: {}, error: /INVALID_REQUEST: Empty batch/ },
    {
      label: "26 combined IDs",
      input: {
        courseCertificateIds: Array.from({ length: 26 }, (_, index) => `cert-${index}`),
      },
      error: /BATCH_TOO_LARGE/,
    },
    {
      label: "duplicate IDs",
      input: {
        courseCertificateIds: ["cert-1"],
        diplomaCertificateIds: ["cert-1"],
      },
      error: /DUPLICATE_ID/,
    },
    {
      label: "malformed IDs",
      input: { courseCertificateIds: ["../cert-1"] },
      error: /INVALID_REQUEST/,
    },
  ])("rejects $label at the action boundary", async ({ input, error }) => {
    setRegenerationActor([GLOBAL_ADMIN]);

    await expect(adminRegeneratePdfs(input)).rejects.toThrow(error);
    expectNoRegenerationWork();
  });
});

describe("CERT-01 bounded regeneration service layer", () => {
  it("exposes no all-record regeneration entry point", () => {
    expect("regenerateAllCertificatePdfs" in certificateActions).toBe(false);
    expect("regenerateAllDiplomaCertificatePdfs" in diplomaCertificateActions).toBe(false);
    expect("regenerateAllCourseCertificatePdfs" in courseRegeneration).toBe(false);
    expect("regenerateAllDiplomaCertificatePdfsCore" in diplomaRegeneration).toBe(false);
  });

  it("independently rejects invalid course batches without querying", async () => {
    await expect(regenerateCourseCertificatePdfsByIds([])).resolves.toEqual({
      total: 0,
      regenerated: 0,
      failed: 0,
      results: [],
    });
    await expect(regenerateCourseCertificatePdfsByIds(undefined)).rejects.toThrow(
      /INVALID_REQUEST: Empty batch/,
    );
    await expect(
      regenerateCourseCertificatePdfsByIds(
        Array.from({ length: 26 }, (_, index) => `cert-${index}`),
      ),
    ).rejects.toThrow(/BATCH_TOO_LARGE/);
    await expect(regenerateCourseCertificatePdfsByIds(["cert-1", "cert-1"])).rejects.toThrow(
      /DUPLICATE_ID/,
    );
    await expect(regenerateCourseCertificatePdfsByIds(["../cert-1"])).rejects.toThrow(
      /INVALID_REQUEST/,
    );

    expectNoRegenerationWork();
  });

  it("independently rejects invalid diploma batches without querying", async () => {
    await expect(regenerateDiplomaCertificatePdfsByIds([])).resolves.toEqual({
      total: 0,
      regenerated: 0,
      failed: 0,
      results: [],
    });
    await expect(regenerateDiplomaCertificatePdfsByIds(undefined)).rejects.toThrow(
      /INVALID_REQUEST: Empty batch/,
    );
    await expect(
      regenerateDiplomaCertificatePdfsByIds(
        Array.from({ length: 26 }, (_, index) => `diploma-cert-${index}`),
      ),
    ).rejects.toThrow(/BATCH_TOO_LARGE/);
    await expect(
      regenerateDiplomaCertificatePdfsByIds(["diploma-cert-1", "diploma-cert-1"]),
    ).rejects.toThrow(/DUPLICATE_ID/);
    await expect(regenerateDiplomaCertificatePdfsByIds(["../diploma-cert-1"])).rejects.toThrow(
      /INVALID_REQUEST/,
    );

    expectNoRegenerationWork();
  });

  it("accepts exactly 25 explicit course IDs and queries only those IDs", async () => {
    const ids = Array.from({ length: 25 }, (_, index) => `cert-${index}`);
    mocks.certificateFindUnique.mockResolvedValue(null);

    const result = await regenerateCourseCertificatePdfsByIds(ids);

    expect(result).toMatchObject({ total: 25, regenerated: 0, failed: 25 });
    expect(mocks.certificateFindUnique).toHaveBeenCalledTimes(25);
    for (const id of ids) {
      expect(mocks.certificateFindUnique).toHaveBeenCalledWith({
        where: { id },
        select: expect.any(Object),
      });
    }
    expect(mocks.certificateFindMany).not.toHaveBeenCalled();
  });

  it("accepts exactly 25 explicit diploma IDs and queries only those IDs", async () => {
    const ids = Array.from({ length: 25 }, (_, index) => `diploma-cert-${index}`);
    mocks.diplomaCertificateFindUnique.mockResolvedValue(null);

    const result = await regenerateDiplomaCertificatePdfsByIds(ids);

    expect(result).toMatchObject({ total: 25, regenerated: 0, failed: 25 });
    expect(mocks.diplomaCertificateFindUnique).toHaveBeenCalledTimes(25);
    for (const id of ids) {
      expect(mocks.diplomaCertificateFindUnique).toHaveBeenCalledWith({
        where: { id },
        select: expect.any(Object),
      });
    }
    expect(mocks.diplomaCertificateFindMany).not.toHaveBeenCalled();
  });
});
