import { describe, expect, it } from "vitest";
import {
  ADMIN_DEFAULT_PAGES,
  can,
  canAdminPage,
  type Role,
  type ScopeType,
} from "@/lib/permissions";

type Assignment = {
  role: Role;
  scopeType: ScopeType;
  scopeId?: string | null;
  revokedAt?: Date | null;
};

function buildUser(assignments: Assignment[]) {
  return {
    id: "user-1",
    roleAssignments: assignments.map((assignment) => ({
      role: assignment.role,
      scopeType: assignment.scopeType,
      scopeId: assignment.scopeId ?? null,
      revokedAt: assignment.revokedAt ?? null,
    })),
  };
}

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
const SUPER_ADMIN_COURSE: Assignment = {
  role: "SUPER_ADMIN",
  scopeType: "COURSE",
  scopeId: "course-1",
};
const INSTRUCTOR: Assignment = { role: "INSTRUCTOR", scopeType: "GLOBAL" };
const STUDENT: Assignment = { role: "STUDENT", scopeType: "GLOBAL" };

describe("H-01 scoped ADMIN cannot reach unscoped platform actions", () => {
  it.each([
    { label: "GLOBAL ADMIN", assignments: [GLOBAL_ADMIN], expected: true },
    { label: "COURSE ADMIN", assignments: [COURSE_ADMIN], expected: false },
    { label: "COMMITTEE ADMIN", assignments: [COMMITTEE_ADMIN], expected: false },
    { label: "SUPER_ADMIN (course-scoped)", assignments: [SUPER_ADMIN_COURSE], expected: true },
    { label: "INSTRUCTOR", assignments: [INSTRUCTOR], expected: false },
    { label: "STUDENT", assignments: [STUDENT], expected: false },
    {
      label: "revoked GLOBAL ADMIN",
      assignments: [{ ...GLOBAL_ADMIN, revokedAt: new Date() }],
      expected: false,
    },
  ])("$label → admin.settings.edit = $expected", ({ assignments, expected }) => {
    expect(can(buildUser(assignments), "admin.settings.edit")).toBe(expected);
  });

  it("ignores a fabricated GLOBAL resourceScope for an unscoped action", () => {
    expect(
      can(buildUser([COURSE_ADMIN]), "admin.settings.edit", {
        type: "GLOBAL",
        id: "global",
      }),
    ).toBe(false);
  });

  it("requires GLOBAL scope for actions that declare it", () => {
    expect(can(buildUser([GLOBAL_ADMIN]), "admin.users.manage")).toBe(true);
    expect(can(buildUser([COURSE_ADMIN]), "admin.users.manage")).toBe(false);
    expect(
      can(buildUser([COURSE_ADMIN]), "admin.users.manage", {
        type: "COURSE",
        id: "course-1",
      }),
    ).toBe(false);
  });
});

describe("H-01 COURSE-scoped actions stay scoped", () => {
  it("allows the matching course and denies every other course", () => {
    const user = buildUser([COURSE_ADMIN]);

    expect(
      can(user, "course.archive", { type: "COURSE", id: "course-1" }),
    ).toBe(true);
    expect(
      can(user, "course.archive", { type: "COURSE", id: "course-2" }),
    ).toBe(false);
    expect(
      can(user, "course.archive", { type: "COMMITTEE", id: "course-1" }),
    ).toBe(false);
    expect(can(user, "course.archive")).toBe(false);
  });

  it("keeps GLOBAL ADMIN able to act when no resourceScope is supplied", () => {
    expect(can(buildUser([GLOBAL_ADMIN]), "course.archive")).toBe(true);
  });
});

describe("H-01 preserves non-ADMIN roles and the implicit STUDENT baseline", () => {
  it("does not regress instructor-only actions", () => {
    expect(can(buildUser([INSTRUCTOR]), "course.create")).toBe(true);
    expect(can(buildUser([STUDENT]), "course.create")).toBe(false);
  });

  it("keeps student actions available to any active account", () => {
    expect(can(buildUser([INSTRUCTOR]), "enrollment.create")).toBe(true);
    expect(can(buildUser([STUDENT]), "enrollment.create")).toBe(true);
    expect(can(buildUser([STUDENT]), "admin.settings.edit")).toBe(false);
  });
});

describe("H-01 canAdminPage default pages are GLOBAL ADMIN only", () => {
  const defaultPage = ADMIN_DEFAULT_PAGES[0];

  it("grants default pages to GLOBAL ADMIN and SUPER_ADMIN only", () => {
    expect(canAdminPage(buildUser([GLOBAL_ADMIN]), defaultPage)).toBe(true);
    expect(canAdminPage(buildUser([SUPER_ADMIN_COURSE]), defaultPage)).toBe(true);
    expect(canAdminPage(buildUser([COURSE_ADMIN]), defaultPage)).toBe(false);
    expect(canAdminPage(buildUser([COMMITTEE_ADMIN]), defaultPage)).toBe(false);
    expect(canAdminPage(buildUser([INSTRUCTOR]), defaultPage)).toBe(false);
    expect(canAdminPage(null, defaultPage)).toBe(false);
  });

  it("still honors an explicit page grant for a scoped ADMIN", () => {
    expect(
      canAdminPage(buildUser([COURSE_ADMIN]), defaultPage, [defaultPage]),
    ).toBe(true);
  });

  it("does not grant non-default pages without a grant", () => {
    expect(
      canAdminPage(buildUser([GLOBAL_ADMIN]), "/dashboard/admin/settings"),
    ).toBe(false);
    expect(
      canAdminPage(buildUser([GLOBAL_ADMIN]), "/dashboard/admin/settings", [
        "/dashboard/admin/settings",
      ]),
    ).toBe(true);
  });
});
