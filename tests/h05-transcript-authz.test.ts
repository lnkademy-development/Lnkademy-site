import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  headers: vi.fn(async () => new Headers()),
  getUserWithRoles: vi.fn(),
  can: vi.fn(),
  isCourseAiEnabled: vi.fn(),
  isUserAiEligible: vi.fn(),
  courseFindUnique: vi.fn(),
  enrollmentFindUnique: vi.fn(),
  transcriptFindFirst: vi.fn(),
  checkRateLimit: vi.fn(),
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
    enrollment: { findUnique: mocks.enrollmentFindUnique },
    courseTranscript: { findFirst: mocks.transcriptFindFirst },
  },
}));
vi.mock("@/lib/services/ai", () => ({
  isCourseAiEnabled: mocks.isCourseAiEnabled,
  isUserAiEligible: mocks.isUserAiEligible,
}));
vi.mock("@/lib/services/audit", () => ({ createAuditLog: vi.fn() }));
vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: mocks.checkRateLimit,
  RATE_LIMITS: { ADMIN_ACTION: { points: 10, duration: 60 } },
}));

import { getCourseTranscript } from "@/actions/ai-transcript";

const ENROLLMENT = (status: string) => ({ status });
const TRANSCRIPT = {
  id: "transcript-1",
  courseId: "course-1",
  language: "EN",
  transcript: "hello",
  segments: null,
  processingStatus: "COMPLETED",
  source: "MANUAL",
};

beforeEach(() => {
  mocks.getSession.mockReset();
  mocks.getUserWithRoles.mockReset();
  mocks.can.mockReset();
  mocks.isCourseAiEnabled.mockReset();
  mocks.isUserAiEligible.mockReset();
  mocks.courseFindUnique.mockReset();
  mocks.enrollmentFindUnique.mockReset();
  mocks.transcriptFindFirst.mockReset();

  mocks.getSession.mockResolvedValue({ user: { id: "student-1" } });
  mocks.getUserWithRoles.mockResolvedValue({ id: "student-1", roleAssignments: [] });
  mocks.can.mockReturnValue(false);
  mocks.isCourseAiEnabled.mockResolvedValue(true);
  mocks.isUserAiEligible.mockResolvedValue({
    eligible: true,
    reason: "active_entitlement",
  });
  mocks.courseFindUnique.mockResolvedValue({
    instructorId: "owner-1",
    language: "EN",
  });
  mocks.enrollmentFindUnique.mockResolvedValue(null);
  mocks.transcriptFindFirst.mockResolvedValue(TRANSCRIPT);
});

describe("H-05 course transcript requires enrollment", () => {
  it("denies an eligible user who is not enrolled", async () => {
    await expect(getCourseTranscript("course-1")).rejects.toThrow(
      /FORBIDDEN: Not enrolled/,
    );
    expect(mocks.transcriptFindFirst).not.toHaveBeenCalled();
  });

  it("denies PENDING and CANCELLED enrollments", async () => {
    mocks.enrollmentFindUnique.mockResolvedValue(ENROLLMENT("PENDING"));
    await expect(getCourseTranscript("course-1")).rejects.toThrow(
      /FORBIDDEN: Not enrolled/,
    );

    mocks.enrollmentFindUnique.mockResolvedValue(ENROLLMENT("CANCELLED"));
    await expect(getCourseTranscript("course-1")).rejects.toThrow(
      /FORBIDDEN: Not enrolled/,
    );
  });

  it("allows ACTIVE and COMPLETED enrollments with AI eligibility", async () => {
    mocks.enrollmentFindUnique.mockResolvedValue(ENROLLMENT("ACTIVE"));
    await expect(getCourseTranscript("course-1")).resolves.toEqual(TRANSCRIPT);

    mocks.enrollmentFindUnique.mockResolvedValue(ENROLLMENT("COMPLETED"));
    await expect(getCourseTranscript("course-1")).resolves.toEqual(TRANSCRIPT);
  });

  it("requires AI eligibility in addition to enrollment", async () => {
    mocks.enrollmentFindUnique.mockResolvedValue(ENROLLMENT("ACTIVE"));
    mocks.isUserAiEligible.mockResolvedValue({
      eligible: false,
      reason: "No active AI entitlement",
    });

    await expect(getCourseTranscript("course-1")).rejects.toThrow(
      /FORBIDDEN: AI not available/,
    );
  });

  it("keeps owner and admin access without an enrollment", async () => {
    mocks.getSession.mockResolvedValue({ user: { id: "owner-1" } });
    mocks.getUserWithRoles.mockResolvedValue({ id: "owner-1", roleAssignments: [] });
    await expect(getCourseTranscript("course-1")).resolves.toEqual(TRANSCRIPT);
    expect(mocks.enrollmentFindUnique).not.toHaveBeenCalled();

    mocks.getSession.mockResolvedValue({ user: { id: "admin-1" } });
    mocks.getUserWithRoles.mockResolvedValue({ id: "admin-1", roleAssignments: [] });
    mocks.can.mockReturnValue(true);
    await expect(getCourseTranscript("course-1")).resolves.toEqual(TRANSCRIPT);
  });

  it("returns null before authorization when AI is disabled for the course", async () => {
    mocks.isCourseAiEnabled.mockResolvedValue(false);
    await expect(getCourseTranscript("course-1")).resolves.toBeNull();
    expect(mocks.enrollmentFindUnique).not.toHaveBeenCalled();
  });

  it("denies unauthenticated callers", async () => {
    mocks.getSession.mockResolvedValue(null);
    await expect(getCourseTranscript("course-1")).rejects.toThrow(/UNAUTHORIZED/);
  });
});
