import { beforeEach, describe, expect, it, vi } from "vitest";

const USER_ID = "actor-user";
const BLOG_PAGE = "/dashboard/admin/blog";

const mocks = vi.hoisted(() => {
  const tx = {
    blogArticle: { create: vi.fn() },
    blogArticleTag: { createMany: vi.fn() },
  };

  return {
    getSession: vi.fn(),
    headers: vi.fn(async () => new Headers()),
    userFindUnique: vi.fn(),
    userFindMany: vi.fn(),
    adminPageGrantFindMany: vi.fn(),
    blogArticleFindMany: vi.fn(),
    blogArticleCount: vi.fn(),
    blogArticleFindUnique: vi.fn(),
    dbTransaction: vi.fn(),
    tx,
    createAuditLog: vi.fn(),
    createNotification: vi.fn(),
    checkRateLimit: vi.fn(),
    getRoutePrefixes: vi.fn(),
    normalizeFormPath: vi.fn(),
  };
});

vi.mock("next/headers", () => ({ headers: mocks.headers }));
vi.mock("@/lib/auth", () => ({
  auth: { api: { getSession: mocks.getSession } },
}));
vi.mock("@/lib/db", () => ({
  db: {
    $transaction: mocks.dbTransaction,
    user: {
      findUnique: mocks.userFindUnique,
      findMany: mocks.userFindMany,
    },
    adminPageGrant: {
      findMany: mocks.adminPageGrantFindMany,
    },
    blogArticle: {
      findMany: mocks.blogArticleFindMany,
      count: mocks.blogArticleCount,
      findUnique: mocks.blogArticleFindUnique,
    },
    blogArticleTag: {
      createMany: mocks.tx.blogArticleTag.createMany,
    },
  },
}));
vi.mock("@/lib/services/audit", () => ({
  createAuditLog: mocks.createAuditLog,
}));
vi.mock("@/lib/services/notification", () => ({
  createNotification: mocks.createNotification,
}));
vi.mock("@/lib/rate-limit", () => ({
  checkRateLimit: mocks.checkRateLimit,
  RATE_LIMITS: { ADMIN_ACTION: "ADMIN_ACTION" },
}));
vi.mock("@/lib/dynamic-form-paths", () => ({
  getRoutePrefixes: mocks.getRoutePrefixes,
  normalizeFormPath: mocks.normalizeFormPath,
}));

import { can, isSuperAdmin, type Role, type ScopeType, type UserWithRoles } from "@/lib/permissions";
import { createBlogArticle, listBlogArticles } from "@/actions/blog";
import type { BlogArticleInput } from "@/lib/validations/blog";

type Assignment = {
  role: Role;
  scopeType: ScopeType;
  scopeId?: string | null;
  revokedAt?: Date | null;
};

type AccessCase = {
  name: string;
  assignments: Assignment[];
  allowed: boolean;
  sessionUserId?: string | null;
  error?: RegExp;
};

const GLOBAL_ADMIN: Assignment = { role: "ADMIN", scopeType: "GLOBAL" };
const COURSE_ADMIN: Assignment = { role: "ADMIN", scopeType: "COURSE", scopeId: "course-1" };
const COMMITTEE_ADMIN: Assignment = {
  role: "ADMIN",
  scopeType: "COMMITTEE",
  scopeId: "committee-1",
};

const validArticleInput = {
  slug: "test-article",
  title: "Test article",
  summary: "",
  content: [],
  categoryId: null,
  tagIds: [],
  authorId: null,
  taskId: null,
  status: "DRAFT",
  featured: false,
  seoTitle: null,
  seoDescription: null,
} satisfies BlogArticleInput;

function buildUser(
  assignments: Assignment[],
  overrides: Partial<{ bannedAt: Date | null; deletedAt: Date | null }> = {}
) {
  return {
    id: USER_ID,
    roleAssignments: assignments.map((assignment) => ({
      role: assignment.role,
      scopeType: assignment.scopeType,
      scopeId: assignment.scopeId ?? null,
      revokedAt: assignment.revokedAt ?? null,
    })),
    bannedAt: null,
    deletedAt: null,
    ...overrides,
  };
}

function setSession(userId: string | null) {
  mocks.getSession.mockResolvedValue(userId ? { user: { id: userId } } : null);
}

function setUser(
  assignments: Assignment[],
  overrides: Partial<{ bannedAt: Date | null; deletedAt: Date | null }> = {}
) {
  // getUserWithRoles asks Prisma for active rows only; mirror that filter here.
  const user = buildUser(assignments, overrides);
  mocks.userFindUnique.mockResolvedValue({
    ...user,
    roleAssignments: user.roleAssignments.filter((assignment) => assignment.revokedAt === null),
  });
}

const accessCases: AccessCase[] = [
  {
    name: "SUPER_ADMIN with GLOBAL assignment is allowed",
    assignments: [{ role: "SUPER_ADMIN", scopeType: "GLOBAL" }],
    allowed: true,
  },
  {
    name: "SUPER_ADMIN remains allowed with a scoped assignment",
    assignments: [{ role: "SUPER_ADMIN", scopeType: "COURSE", scopeId: "course-1" }],
    allowed: true,
  },
  {
    name: "GLOBAL ADMIN is allowed",
    assignments: [GLOBAL_ADMIN],
    allowed: true,
  },
  {
    name: "COURSE-scoped ADMIN is denied",
    assignments: [COURSE_ADMIN],
    allowed: false,
    error: /FORBIDDEN/,
  },
  {
    name: "COMMITTEE-scoped ADMIN is denied",
    assignments: [COMMITTEE_ADMIN],
    allowed: false,
    error: /FORBIDDEN/,
  },
  {
    name: "revoked GLOBAL ADMIN is denied",
    assignments: [{ role: "ADMIN", scopeType: "GLOBAL", revokedAt: new Date() }],
    allowed: false,
    error: /FORBIDDEN/,
  },
  {
    name: "STUDENT is denied",
    assignments: [{ role: "STUDENT", scopeType: "GLOBAL" }],
    allowed: false,
    error: /FORBIDDEN/,
  },
  {
    name: "INSTRUCTOR is denied",
    assignments: [{ role: "INSTRUCTOR", scopeType: "GLOBAL" }],
    allowed: false,
    error: /FORBIDDEN/,
  },
  {
    name: "VOLUNTEER is denied",
    assignments: [{ role: "VOLUNTEER", scopeType: "GLOBAL" }],
    allowed: false,
    error: /FORBIDDEN/,
  },
  {
    name: "committee role without GLOBAL ADMIN is denied",
    assignments: [{ role: "COMMITTEE_HEAD", scopeType: "COMMITTEE", scopeId: "committee-1" }],
    allowed: false,
    error: /FORBIDDEN/,
  },
  {
    name: "unauthenticated caller is denied",
    assignments: [],
    sessionUserId: null,
    allowed: false,
    error: /UNAUTHORIZED/,
  },
];

beforeEach(() => {
  vi.clearAllMocks();

  mocks.headers.mockResolvedValue(new Headers());
  mocks.getSession.mockResolvedValue(null);
  mocks.userFindUnique.mockResolvedValue(null);
  mocks.adminPageGrantFindMany.mockResolvedValue([]);
  mocks.blogArticleFindMany.mockResolvedValue([]);
  mocks.blogArticleCount.mockResolvedValue(0);
  mocks.blogArticleFindUnique.mockResolvedValue(null);
  mocks.tx.blogArticle.create.mockResolvedValue({ id: "article-1", slug: "test-article" });
  mocks.tx.blogArticleTag.createMany.mockResolvedValue(undefined);
  mocks.createAuditLog.mockResolvedValue(undefined);
  mocks.createNotification.mockResolvedValue(undefined);
  mocks.checkRateLimit.mockResolvedValue({ allowed: true });
  mocks.getRoutePrefixes.mockResolvedValue([]);
  mocks.normalizeFormPath.mockImplementation((value: string) => value);
  mocks.dbTransaction.mockImplementation(
    async (callback: (transaction: typeof mocks.tx) => unknown) => callback(mocks.tx)
  );
});

describe("SA-06-02-01 blog.manage global scope", () => {
  it.each(accessCases)("$name", async ({ assignments, allowed, sessionUserId, error }) => {
    const actor = sessionUserId === undefined ? USER_ID : sessionUserId;
    setSession(actor);
    if (actor) setUser(assignments);

    const request = listBlogArticles();

    if (allowed) {
      await expect(request).resolves.toEqual({
        articles: [],
        total: 0,
        page: 1,
        pageSize: 20,
      });
      expect(mocks.blogArticleFindMany).toHaveBeenCalled();
    } else {
      await expect(request).rejects.toThrow(error ?? /FORBIDDEN/);
      expect(mocks.blogArticleFindMany).not.toHaveBeenCalled();
      expect(mocks.blogArticleCount).not.toHaveBeenCalled();
    }
  });

  it("does not grant blog.manage to a scoped ADMIN when an explicit resource scope is supplied", () => {
    const scopedUser = buildUser([COURSE_ADMIN]) as UserWithRoles;
    const globalAdminUser = buildUser([GLOBAL_ADMIN]) as UserWithRoles;

    expect(can(scopedUser, "blog.manage", { type: "COURSE", id: "course-1" })).toBe(false);
    expect(can(scopedUser, "blog.manage", { type: "GLOBAL", id: "global" })).toBe(false);
    expect(isSuperAdmin(scopedUser)).toBe(false);

    expect(can(globalAdminUser, "blog.manage")).toBe(true);
  });
});

describe("SA-06-02-05 blog Server Action authorization", () => {
  it("authorizes a GLOBAL ADMIN without an AdminPageGrant", async () => {
    setSession(USER_ID);
    setUser([GLOBAL_ADMIN]);
    mocks.adminPageGrantFindMany.mockResolvedValue([]);

    await expect(listBlogArticles()).resolves.toEqual({
      articles: [],
      total: 0,
      page: 1,
      pageSize: 20,
    });
    expect(mocks.adminPageGrantFindMany).not.toHaveBeenCalled();
  });

  it("authorizes a GLOBAL ADMIN with an AdminPageGrant", async () => {
    setSession(USER_ID);
    setUser([GLOBAL_ADMIN]);
    mocks.adminPageGrantFindMany.mockResolvedValue([{ page: BLOG_PAGE }]);

    await expect(listBlogArticles()).resolves.toEqual({
      articles: [],
      total: 0,
      page: 1,
      pageSize: 20,
    });
    expect(mocks.adminPageGrantFindMany).not.toHaveBeenCalled();
  });

  it("allows a GLOBAL ADMIN to invoke a blog mutation without a page grant", async () => {
    setSession(USER_ID);
    setUser([GLOBAL_ADMIN]);
    mocks.adminPageGrantFindMany.mockResolvedValue([]);

    await expect(createBlogArticle(validArticleInput)).resolves.toEqual({
      id: "article-1",
      slug: "test-article",
    });
    expect(mocks.tx.blogArticle.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          slug: "test-article",
          updatedByUserId: USER_ID,
        }),
      })
    );
    expect(mocks.adminPageGrantFindMany).not.toHaveBeenCalled();
  });

  it.each([
    { name: "COURSE-scoped ADMIN", assignment: COURSE_ADMIN },
    { name: "COMMITTEE-scoped ADMIN", assignment: COMMITTEE_ADMIN },
  ])("denies $name mutation even when the blog page is UI-visible", async ({ assignment }) => {
    setSession(USER_ID);
    setUser([assignment]);
    mocks.adminPageGrantFindMany.mockResolvedValue([{ page: BLOG_PAGE }]);

    await expect(createBlogArticle(validArticleInput)).rejects.toThrow(/FORBIDDEN/);
    expect(mocks.dbTransaction).not.toHaveBeenCalled();
    expect(mocks.tx.blogArticle.create).not.toHaveBeenCalled();
    expect(mocks.checkRateLimit).not.toHaveBeenCalled();
    expect(mocks.adminPageGrantFindMany).not.toHaveBeenCalled();
  });

  it.each([
    { name: "banned", overrides: { bannedAt: new Date() }, error: /ACCOUNT_BANNED/ },
    { name: "deleted", overrides: { deletedAt: new Date() }, error: /ACCOUNT_DELETED/ },
  ])("preserves existing $name user handling", async ({ overrides, error }) => {
    setSession(USER_ID);
    setUser([GLOBAL_ADMIN], overrides);

    await expect(listBlogArticles()).rejects.toThrow(error);
    expect(mocks.blogArticleFindMany).not.toHaveBeenCalled();
    expect(mocks.blogArticleCount).not.toHaveBeenCalled();
  });
});
