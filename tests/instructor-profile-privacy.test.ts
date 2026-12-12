import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_PROFILE_THEME } from "@/lib/validations/profile-layout";

const INSTRUCTOR_ID = "instructor-user";
const SESSION_USER_ID = "session-user";
const HIDDEN_MARKER = "HIDDEN_PRIVATE_SECTION_MARKER";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  headers: vi.fn(async () => new Headers()),
  notFound: vi.fn(),
  getUserWithRoles: vi.fn(),
  can: vi.fn(),
  revalidatePath: vi.fn(),
  userFindUnique: vi.fn(),
  userFindMany: vi.fn(),
  instructorProfileFindUnique: vi.fn(),
  roleAssignmentFindFirst: vi.fn(),
  courseFindMany: vi.fn(),
  courseAggregate: vi.fn(),
  enrollmentAggregate: vi.fn(),
  organizationFindFirst: vi.fn(),
  createAuditLog: vi.fn(),
  getInstructorBadgeStanding: vi.fn(),
}));

vi.mock("next/headers", () => ({ headers: mocks.headers }));
vi.mock("next/navigation", () => ({ notFound: mocks.notFound }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/lib/auth", () => ({
  auth: { api: { getSession: mocks.getSession } },
}));
vi.mock("@/lib/authorization", () => ({
  can: mocks.can,
  getUserWithRoles: mocks.getUserWithRoles,
}));
vi.mock("@/lib/db", () => ({
  db: {
    user: {
      findUnique: mocks.userFindUnique,
      findMany: mocks.userFindMany,
    },
    instructorProfile: {
      findUnique: mocks.instructorProfileFindUnique,
    },
    roleAssignment: {
      findFirst: mocks.roleAssignmentFindFirst,
    },
    course: {
      findMany: mocks.courseFindMany,
      aggregate: mocks.courseAggregate,
    },
    enrollment: {
      aggregate: mocks.enrollmentAggregate,
    },
    organization: {
      findFirst: mocks.organizationFindFirst,
    },
  },
}));
vi.mock("@/lib/services/audit", () => ({
  createAuditLog: mocks.createAuditLog,
}));
vi.mock("@/lib/services/badges", () => ({
  getInstructorBadgeStanding: mocks.getInstructorBadgeStanding,
}));
vi.mock("@/lib/storage", () => ({ storage: {} }));

import { getInstructorProfile } from "@/actions/profile";
import { getProfileLayout } from "@/actions/instructor-profile-layout";
import { getOrganizationBySlug, searchInstructors } from "@/actions/organizations";

function makeThemeConfig() {
  return {
    sections: [
      {
        id: "hero",
        type: "hero",
        title: "Hero",
        visible: true,
        data: { type: "hero", headline: "Public headline" },
      },
      {
        id: "hidden-notes",
        type: "custom_html",
        title: "Hidden notes",
        visible: false,
        data: { type: "custom_html", html: HIDDEN_MARKER, css: "" },
      },
    ],
    theme: { ...DEFAULT_PROFILE_THEME, privateNote: "top-level-secret" },
    navbar: {
      enabled: true,
      items: [
        { id: "public-link", label: "Public", sectionId: "hero" },
        { id: "hidden-link", label: "Hidden", sectionId: "hidden-notes" },
      ],
      privateNote: "navbar-secret",
    },
    privateNote: "root-secret",
  };
}

function makePublicUser() {
  return {
    id: INSTRUCTOR_ID,
    name: "Instructor One",
    username: "instructor-one",
    avatarUrl: null,
    createdAt: new Date("2020-01-01T00:00:00.000Z"),
    instructorProfile: {
      bio: "Public bio",
      experience: "Public experience",
      domains: ["Web"],
      socialLinks: { website: "https://example.test" },
      verified: true,
      themeConfig: makeThemeConfig(),
      courseOrder: null,
      organization: null,
    },
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.headers.mockResolvedValue(new Headers());
  mocks.getSession.mockResolvedValue(null);
  mocks.getUserWithRoles.mockResolvedValue(null);
  mocks.can.mockReturnValue(false);
  mocks.notFound.mockImplementation(() => {
    throw new Error("NOT_FOUND");
  });
  mocks.userFindUnique.mockResolvedValue(makePublicUser());
  mocks.userFindMany.mockResolvedValue([]);
  mocks.instructorProfileFindUnique.mockResolvedValue(null);
  mocks.roleAssignmentFindFirst.mockResolvedValue({ id: "role-1" });
  mocks.courseFindMany.mockResolvedValue([]);
  mocks.courseAggregate.mockResolvedValue({ _avg: { averageRating: null } });
  mocks.enrollmentAggregate.mockResolvedValue({ _count: 0 });
  mocks.organizationFindFirst.mockResolvedValue(null);
  mocks.getInstructorBadgeStanding.mockResolvedValue({});
});

describe("SA-07-02 instructor profile privacy", () => {
  it("returns only visible layout fields from an unauthenticated direct Server Action call", async () => {
    const result = await getInstructorProfile(INSTRUCTOR_ID);

    expect(result.profile.bio).toBe("Public bio");
    expect(result.layout.sections.map((section) => section.id)).toEqual(["hero"]);
    expect(result.layout.navbar.items.map((item) => item.sectionId)).toEqual(["hero"]);
    expect(result.layout.theme).toEqual(DEFAULT_PROFILE_THEME);
    expect(result).not.toHaveProperty("themeConfig");

    const serialized = JSON.stringify(result);
    expect(serialized).not.toContain(HIDDEN_MARKER);
    expect(serialized).not.toContain("top-level-secret");
    expect(serialized).not.toContain("root-secret");
    expect(serialized).not.toContain("navbar-secret");
  });

  it("rejects unauthenticated direct calls to the layout action", async () => {
    await expect(getProfileLayout(INSTRUCTOR_ID)).rejects.toThrow(/UNAUTHORIZED/);
    expect(mocks.instructorProfileFindUnique).not.toHaveBeenCalled();
  });

  it("denies an authenticated non-owner even when the caller has an instructor role", async () => {
    mocks.getSession.mockResolvedValue({ user: { id: SESSION_USER_ID } });
    mocks.getUserWithRoles.mockResolvedValue({ id: SESSION_USER_ID });
    mocks.can.mockReturnValue(true);

    await expect(getProfileLayout(INSTRUCTOR_ID)).rejects.toThrow(/FORBIDDEN/);
    expect(mocks.instructorProfileFindUnique).not.toHaveBeenCalled();
  });

  it("allows an instructor owner to retrieve their own full layout, including hidden sections", async () => {
    mocks.getSession.mockResolvedValue({ user: { id: INSTRUCTOR_ID } });
    mocks.getUserWithRoles.mockResolvedValue({ id: INSTRUCTOR_ID });
    mocks.can.mockReturnValue(true);
    mocks.instructorProfileFindUnique.mockResolvedValue({
      userId: INSTRUCTOR_ID,
      themeConfig: makeThemeConfig(),
    });

    const result = await getProfileLayout(INSTRUCTOR_ID);

    expect(result.userId).toBe(INSTRUCTOR_ID);
    expect(result.sections.map((section) => section.id)).toContain("hidden-notes");
    expect(result.navbar.items.map((item) => item.sectionId)).toContain("hidden-notes");
  });

  it("omits internal InstructorProfile IDs from public organization card payloads", async () => {
    mocks.organizationFindFirst.mockResolvedValue({
      id: "org-1",
      name: "Example Org",
      slug: "example-org",
      description: "Public description",
      logoUrl: null,
      websiteUrl: null,
      instructors: [
        {
          user: {
            id: INSTRUCTOR_ID,
            name: "Instructor One",
            avatarUrl: null,
            username: "instructor-one",
          },
          bio: "Public bio",
          domains: ["Web"],
          verified: true,
          totalStudents: 10,
          publishedCourses: 2,
          averageRating: 4.5,
        },
      ],
    });

    const result = await getOrganizationBySlug("example-org");
    const instructor = result?.instructors[0];
    const query = mocks.organizationFindFirst.mock.calls[0][0];
    const instructorSelect = query.select.instructors.select;

    expect(instructor).toBeDefined();
    expect(instructor).not.toHaveProperty("id");
    expect(instructor).not.toHaveProperty("userId");
    expect(instructor?.user.id).toBe(INSTRUCTOR_ID);
    expect(instructorSelect).not.toHaveProperty("id");
    expect(instructorSelect).not.toHaveProperty("userId");
    expect(instructorSelect.user.select).toHaveProperty("id", true);
    expect(mocks.organizationFindFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { slug: "example-org", isActive: true },
      })
    );
  });

  it("keeps admin-only instructor search gated", async () => {
    await expect(searchInstructors("instructor")).rejects.toThrow(/UNAUTHORIZED/);
    expect(mocks.userFindMany).not.toHaveBeenCalled();
  });

  it("preserves authorized admin access to private instructor email in the admin search path", async () => {
    const adminResult = {
      id: INSTRUCTOR_ID,
      name: "Instructor One",
      email: "instructor@example.test",
      instructorProfile: { organizationId: null, organization: null },
    };
    mocks.getSession.mockResolvedValue({ user: { id: "admin-user" } });
    mocks.getUserWithRoles.mockResolvedValue({ id: "admin-user" });
    mocks.can.mockReturnValue(true);
    mocks.userFindMany.mockResolvedValue([adminResult]);

    await expect(searchInstructors("instructor")).resolves.toEqual([adminResult]);
    expect(mocks.can).toHaveBeenCalledWith(
      { id: "admin-user" },
      "admin.users.manage"
    );
  });
});
