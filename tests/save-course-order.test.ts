import { beforeEach, describe, expect, it, vi } from "vitest";

const INSTRUCTOR_ID = "instructor-a";
const PROFILE_ID = "instructor-profile-a";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  headers: vi.fn(async () => new Headers()),
  notFound: vi.fn(),
  instructorProfileFindUnique: vi.fn(),
  instructorProfileUpdate: vi.fn(),
  roleAssignmentFindFirst: vi.fn(),
  courseFindMany: vi.fn(),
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
    instructorProfile: {
      findUnique: mocks.instructorProfileFindUnique,
      update: mocks.instructorProfileUpdate,
    },
    roleAssignment: {
      findFirst: mocks.roleAssignmentFindFirst,
    },
    course: {
      findMany: mocks.courseFindMany,
    },
  },
}));
vi.mock("@/lib/services/audit", () => ({
  createAuditLog: mocks.createAuditLog,
}));
vi.mock("@/lib/services/badges", () => ({
  getInstructorBadgeStanding: mocks.getInstructorBadgeStanding,
}));

import { saveCourseOrder } from "@/actions/profile";
import { MAX_COURSE_ORDER_ITEMS } from "@/lib/validations/profile";

function expectNoWrite() {
  expect(mocks.instructorProfileUpdate).not.toHaveBeenCalled();
  expect(mocks.createAuditLog).not.toHaveBeenCalled();
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.headers.mockResolvedValue(new Headers());
  mocks.getSession.mockResolvedValue(null);
  mocks.notFound.mockImplementation(() => {
    throw new Error("NOT_FOUND");
  });
  mocks.instructorProfileFindUnique.mockResolvedValue({ id: PROFILE_ID });
  mocks.instructorProfileUpdate.mockResolvedValue({});
  mocks.roleAssignmentFindFirst.mockResolvedValue({ id: "role-a" });
  mocks.courseFindMany.mockResolvedValue([]);
  mocks.createAuditLog.mockResolvedValue(undefined);
});

describe("SA-07-03 saveCourseOrder authorization", () => {
  it("rejects unauthenticated requests before any database access", async () => {
    const result = await saveCourseOrder(["course-1"]);

    expect(result).toEqual({ success: false, error: "Not authenticated" });
    expect(mocks.instructorProfileFindUnique).not.toHaveBeenCalled();
    expect(mocks.roleAssignmentFindFirst).not.toHaveBeenCalled();
    expect(mocks.courseFindMany).not.toHaveBeenCalled();
    expectNoWrite();
  });

  it("rejects a session without an active instructor role", async () => {
    mocks.getSession.mockResolvedValue({ user: { id: INSTRUCTOR_ID } });
    mocks.roleAssignmentFindFirst.mockResolvedValue(null);

    const result = await saveCourseOrder(["course-1"]);

    expect(result).toEqual({ success: false, error: "Instructor access required" });
    expect(mocks.courseFindMany).not.toHaveBeenCalled();
    expectNoWrite();
  });

  it("allows an authenticated instructor to reorder their own published courses", async () => {
    mocks.getSession.mockResolvedValue({ user: { id: INSTRUCTOR_ID } });
    mocks.courseFindMany.mockResolvedValue([{ id: "course-2" }, { id: "course-1" }]);

    const result = await saveCourseOrder(["course-2", "course-1"]);

    expect(result).toEqual({ success: true });
    expect(mocks.instructorProfileFindUnique).toHaveBeenCalledWith({
      where: { userId: INSTRUCTOR_ID },
      select: { id: true },
    });
    expect(mocks.roleAssignmentFindFirst).toHaveBeenCalledWith({
      where: { userId: INSTRUCTOR_ID, role: "INSTRUCTOR", revokedAt: null },
      select: { id: true },
    });
    expect(mocks.courseFindMany).toHaveBeenCalledWith({
      where: {
        instructorId: INSTRUCTOR_ID,
        status: "PUBLISHED",
        id: { in: ["course-2", "course-1"] },
      },
      select: { id: true },
    });
    expect(mocks.instructorProfileUpdate).toHaveBeenCalledWith({
      where: { id: PROFILE_ID },
      data: { courseOrder: ["course-2", "course-1"] },
    });
    expect(mocks.createAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({
        actorUserId: INSTRUCTOR_ID,
        action: "profile.courseOrder.update",
        targetId: PROFILE_ID,
        details: { courseOrder: ["course-2", "course-1"] },
      })
    );
  });

  it("rejects course IDs owned by another instructor", async () => {
    mocks.getSession.mockResolvedValue({ user: { id: INSTRUCTOR_ID } });
    mocks.courseFindMany.mockResolvedValue([]);

    const result = await saveCourseOrder(["foreign-course"]);

    expect(result).toEqual({ success: false, error: "Invalid course order" });
    expect(mocks.courseFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          instructorId: INSTRUCTOR_ID,
          id: { in: ["foreign-course"] },
        }),
      })
    );
    expectNoWrite();
  });

  it("rejects mixed owned and foreign IDs without a partial update", async () => {
    mocks.getSession.mockResolvedValue({ user: { id: INSTRUCTOR_ID } });
    mocks.courseFindMany.mockResolvedValue([{ id: "owned-course" }]);

    const result = await saveCourseOrder(["owned-course", "foreign-course"]);

    expect(result).toEqual({ success: false, error: "Invalid course order" });
    expect(mocks.instructorProfileUpdate).not.toHaveBeenCalled();
    expectNoWrite();
  });

  it("rejects nonexistent course IDs", async () => {
    mocks.getSession.mockResolvedValue({ user: { id: INSTRUCTOR_ID } });
    mocks.courseFindMany.mockResolvedValue([]);

    const result = await saveCourseOrder(["does-not-exist"]);

    expect(result).toEqual({ success: false, error: "Invalid course order" });
    expectNoWrite();
  });

  it("rejects duplicate course IDs before querying the database", async () => {
    mocks.getSession.mockResolvedValue({ user: { id: INSTRUCTOR_ID } });

    const result = await saveCourseOrder(["course-1", "course-1"]);

    expect(result).toEqual({
      success: false,
      error: "Duplicate course IDs are not allowed",
    });
    expect(mocks.courseFindMany).not.toHaveBeenCalled();
    expectNoWrite();
  });

  it.each([
    { value: [""], error: "Course ID is required" },
    { value: ["not/a/course"], error: "Invalid course ID" },
    { value: ["x".repeat(65)], error: "Invalid course ID" },
    { value: null, error: "Invalid input" },
  ])("rejects malformed course order payload $value", async ({ value, error }) => {
    mocks.getSession.mockResolvedValue({ user: { id: INSTRUCTOR_ID } });

    const result = await saveCourseOrder(value as unknown as string[]);

    expect(result.success).toBe(false);
    expect(result.error).toBeTruthy();
    expect(mocks.courseFindMany).not.toHaveBeenCalled();
    expectNoWrite();
  });

  it("rejects excessively large arrays", async () => {
    mocks.getSession.mockResolvedValue({ user: { id: INSTRUCTOR_ID } });
    const ids = Array.from(
      { length: MAX_COURSE_ORDER_ITEMS + 1 },
      (_, index) => `course-${index}`
    );

    const result = await saveCourseOrder(ids);

    expect(result).toEqual({
      success: false,
      error: `At most ${MAX_COURSE_ORDER_ITEMS} courses can be ordered`,
    });
    expect(mocks.courseFindMany).not.toHaveBeenCalled();
    expectNoWrite();
  });

  it("preserves the legitimate empty-order behavior", async () => {
    mocks.getSession.mockResolvedValue({ user: { id: INSTRUCTOR_ID } });

    const result = await saveCourseOrder([]);

    expect(result).toEqual({ success: true });
    expect(mocks.courseFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          instructorId: INSTRUCTOR_ID,
          id: { in: [] },
        }),
      })
    );
    expect(mocks.instructorProfileUpdate).toHaveBeenCalledWith({
      where: { id: PROFILE_ID },
      data: { courseOrder: [] },
    });
  });
});
