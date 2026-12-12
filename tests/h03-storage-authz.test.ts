import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  headers: vi.fn(async () => new Headers()),
  getUserWithRoles: vi.fn(),
  can: vi.fn(),
  courseFindUnique: vi.fn(),
  lessonFindMany: vi.fn(),
  enrollmentFindUnique: vi.fn(),
  getObject: vi.fn(),
  validateSignedUrl: vi.fn(),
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
    lesson: { findMany: mocks.lessonFindMany },
    enrollment: { findUnique: mocks.enrollmentFindUnique },
  },
}));
vi.mock("@/lib/storage", () => ({
  storage: { getObject: mocks.getObject },
  validateSignedUrl: mocks.validateSignedUrl,
}));

import { GET } from "@/app/api/storage/signed/route";

const PREVIEW_KEY = "course-files/course-1/videos/preview.mp4";
const PAID_KEY = "course-files/course-1/attachments/paid.zip";

function requestFor(key: string, token?: string) {
  const url = new URL("http://localhost/api/storage/signed");
  url.searchParams.set("key", key);
  if (token) url.searchParams.set("token", token);
  return { url: url.toString() } as never;
}

async function statusOf(key: string) {
  const response = await GET(requestFor(key));
  return response.status;
}

beforeEach(() => {
  mocks.getSession.mockReset();
  mocks.getUserWithRoles.mockReset();
  mocks.can.mockReset();
  mocks.courseFindUnique.mockReset();
  mocks.lessonFindMany.mockReset();
  mocks.enrollmentFindUnique.mockReset();
  mocks.getObject.mockReset();
  mocks.validateSignedUrl.mockReset();

  mocks.getSession.mockResolvedValue(null);
  mocks.can.mockReturnValue(false);
  mocks.getObject.mockResolvedValue(Buffer.from("file-bytes"));
  mocks.courseFindUnique.mockResolvedValue({
    instructorId: "owner-1",
    status: "PUBLISHED",
    deletedAt: null,
  });
  mocks.lessonFindMany.mockResolvedValue([]);
  mocks.enrollmentFindUnique.mockResolvedValue(null);
});

describe("H-03 course-file storage authorization", () => {
  it("denies anonymous access to a non-preview course file", async () => {
    mocks.lessonFindMany.mockResolvedValue([
      { videoUrl: PREVIEW_KEY, attachments: [] },
    ]);

    expect(await statusOf(PAID_KEY)).toBe(403);
    expect(mocks.getObject).not.toHaveBeenCalled();
  });

  it("allows anonymous access to the exact asset of a preview lesson", async () => {
    mocks.lessonFindMany.mockResolvedValue([
      { videoUrl: PREVIEW_KEY, attachments: [] },
    ]);

    expect(await statusOf(PREVIEW_KEY)).toBe(200);
    expect(mocks.getObject).toHaveBeenCalledWith(PREVIEW_KEY);
  });

  it("allows a preview-lesson attachment only when the exact key is referenced", async () => {
    mocks.lessonFindMany.mockResolvedValue([
      {
        videoUrl: "course-files/course-1/videos/intro.mp4",
        attachments: [{ fileUrl: PREVIEW_KEY }],
      },
    ]);

    expect(await statusOf(PREVIEW_KEY)).toBe(200);
    expect(await statusOf(PAID_KEY)).toBe(403);
  });

  it("denies preview access when the course is not published", async () => {
    mocks.courseFindUnique.mockResolvedValue({
      instructorId: "owner-1",
      status: "DRAFT",
      deletedAt: null,
    });
    mocks.lessonFindMany.mockResolvedValue([
      { videoUrl: PREVIEW_KEY, attachments: [] },
    ]);

    expect(await statusOf(PREVIEW_KEY)).toBe(403);
  });
});

describe("H-03 course-file storage authorization — authenticated", () => {
  beforeEach(() => {
    mocks.getSession.mockResolvedValue({ user: { id: "student-1" } });
    mocks.getUserWithRoles.mockResolvedValue({ id: "student-1", roleAssignments: [] });
  });

  it("denies an authenticated user who is neither owner nor enrolled", async () => {
    expect(await statusOf(PAID_KEY)).toBe(403);
  });

  it("denies a PENDING enrollment", async () => {
    mocks.enrollmentFindUnique.mockResolvedValue({ status: "PENDING" });
    expect(await statusOf(PAID_KEY)).toBe(403);
  });

  it("allows ACTIVE and COMPLETED enrollments", async () => {
    mocks.enrollmentFindUnique.mockResolvedValue({ status: "ACTIVE" });
    expect(await statusOf(PAID_KEY)).toBe(200);

    mocks.enrollmentFindUnique.mockResolvedValue({ status: "COMPLETED" });
    expect(await statusOf(PAID_KEY)).toBe(200);
  });

  it("allows the course owner without an enrollment", async () => {
    mocks.getSession.mockResolvedValue({ user: { id: "owner-1" } });
    mocks.getUserWithRoles.mockResolvedValue({ id: "owner-1", roleAssignments: [] });

    expect(await statusOf(PAID_KEY)).toBe(200);
  });

  it("allows a GLOBAL ADMIN without an enrollment", async () => {
    mocks.can.mockReturnValue(true);
    expect(await statusOf(PAID_KEY)).toBe(200);
  });

  it("does not let an enrolled user read another course's files", async () => {
    mocks.enrollmentFindUnique.mockImplementation(
      (args: { where: { userId_courseId: { courseId: string } } }) =>
        args.where.userId_courseId.courseId === "course-1"
          ? Promise.resolve({ status: "ACTIVE" })
          : Promise.resolve(null),
    );

    expect(await statusOf("course-files/course-2/attachments/paid.zip")).toBe(403);
    expect(await statusOf("course-files/course-1/attachments/paid.zip")).toBe(200);
  });
});
