"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { can, getUserWithRoles } from "@/lib/authorization";
import { createAuditLog } from "@/lib/services/audit";
import { createNotification } from "@/lib/services/notification";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import {
  blogArticleSchema,
  blogCategorySchema,
  blogTagSchema,
} from "@/lib/validations/blog";
import type {
  BlogArticleInput,
  BlogCategoryInput,
  BlogTagInput,
} from "@/lib/validations/blog";
import { normalizeFormPath, getRoutePrefixes } from "@/lib/dynamic-form-paths";
import type { SitePageBlock } from "@/lib/validations/site-pages";

// ─── Shared helpers ─────────────────────────────────────

async function requireBlogAdmin() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "blog.manage")) throw new Error("FORBIDDEN: Blog admin role required");
  return { userId: session.user.id, user };
}

function parseArticleBlocks(raw: unknown): SitePageBlock[] {
  if (!raw) return [];
  const parsed = blogArticleSchema.safeParse({
    slug: "tmp",
    title: "tmp",
    content: raw,
  });
  if (!parsed.success) return [];
  return parsed.data.content;
}

export async function checkBlogSlugAvailable(slug: string, excludeId?: string) {
  // Blog articles are served by the dynamic route /blog/[slug]. A slug only
  // conflicts when it shadows a STATIC route that sits at or under /blog/<slug>
  // (e.g. a future /blog/archive page) — matching the dynamic [slug] route is
  // the normal case, not a conflict.
  const slugPath = normalizeFormPath(`/blog/${slug}`);
  const prefixes = await getRoutePrefixes();
  const blogStaticPrefixes = prefixes.filter(
    (p) => p === "/blog" || p.startsWith("/blog/")
  );
  for (const prefix of blogStaticPrefixes) {
    if (prefix === "/blog") continue;
    if (prefix === slugPath || prefix.startsWith(slugPath + "/")) {
      throw new Error(
        `SLUG_TAKEN: A real application route already exists at "${prefix}". Choose a different slug.`
      );
    }
  }

  const existing = await db.blogArticle.findUnique({ where: { slug } });
  if (existing && existing.id !== excludeId) {
    throw new Error("SLUG_TAKEN: Another article already uses this slug");
  }
}

// ─── Public reads (no auth) ─────────────────────────────

export interface PublishedArticleSummary {
  id: string;
  slug: string;
  title: string;
  summary: string;
  coverImageUrl: string | null;
  featured: boolean;
  publishedAt: Date;
  authorName: string | null;
  category: { id: string; name: string; slug: string } | null;
  tags: { id: string; name: string; slug: string }[];
}

export interface PublishedArticleList {
  articles: PublishedArticleSummary[];
  total: number;
  page: number;
  pageSize: number;
  categorySlug: string | null;
  categories: { id: string; name: string; slug: string }[];
}

export async function getBlogCategories() {
  return db.blogCategory.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { _count: { select: { articles: true } } },
  });
}

export async function getBlogTags() {
  return db.blogTag.findMany({ orderBy: { name: "asc" } });
}

export async function getPublishedBlogArticles(
  options: { page?: number; pageSize?: number; categorySlug?: string } = {}
): Promise<PublishedArticleList> {
  const page = Math.max(1, options.page ?? 1);
  const pageSize = Math.min(24, Math.max(1, options.pageSize ?? 9));

  const category = options.categorySlug
    ? await db.blogCategory.findUnique({ where: { slug: options.categorySlug } })
    : null;

  const where = {
    status: "PUBLISHED" as const,
    publishedAt: { not: null as Date | null },
    ...(category ? { categoryId: category.id } : {}),
  };

  const [articles, total, categories] = await Promise.all([
    db.blogArticle.findMany({
      where,
      orderBy: [{ featured: "desc" }, { publishedAt: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        author: { select: { name: true } },
        category: { select: { id: true, name: true, slug: true } },
        tags: { include: { tag: { select: { id: true, name: true, slug: true } } } },
      },
    }),
    db.blogArticle.count({ where }),
    db.blogCategory.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true, slug: true },
    }),
  ]);

  return {
    articles: articles.map((a) => ({
      id: a.id,
      slug: a.slug,
      title: a.title,
      summary: a.summary,
      coverImageUrl: a.coverImageUrl,
      featured: a.featured,
      publishedAt: a.publishedAt as Date,
      authorName: a.author?.name ?? null,
      category: a.category,
      tags: a.tags.map((t) => t.tag),
    })),
    total,
    page,
    pageSize,
    categorySlug: options.categorySlug ?? null,
    categories,
  };
}

export interface PublishedArticleDetail extends PublishedArticleSummary {
  content: SitePageBlock[];
  seoTitle: string | null;
  seoDescription: string | null;
}

export async function getPublishedBlogArticleBySlug(
  slug: string
): Promise<PublishedArticleDetail | null> {
  if (!slug?.trim()) return null;
  const article = await db.blogArticle.findUnique({
    where: { slug },
    include: {
      author: { select: { name: true } },
      category: { select: { id: true, name: true, slug: true } },
      tags: { include: { tag: { select: { id: true, name: true, slug: true } } } },
    },
  });
  if (!article || article.status !== "PUBLISHED" || !article.publishedAt) return null;
  return {
    id: article.id,
    slug: article.slug,
    title: article.title,
    summary: article.summary,
    coverImageUrl: article.coverImageUrl,
    featured: article.featured,
    publishedAt: article.publishedAt,
    authorName: article.author?.name ?? null,
    category: article.category,
    tags: article.tags.map((t) => t.tag),
    content: parseArticleBlocks(article.content),
    seoTitle: article.seoTitle,
    seoDescription: article.seoDescription,
  };
}

// ─── Admin: Categories & Tags ───────────────────────────

export async function searchBlogAuthors(query: string, limit = 20) {
  await requireBlogAdmin();
  if (!query?.trim()) return [];
  const users = await db.user.findMany({
    where: {
      isSystem: false,
      OR: [
        { name: { contains: query.trim(), mode: "insensitive" as const } },
        { email: { contains: query.trim(), mode: "insensitive" as const } },
      ],
    },
    select: { id: true, name: true, email: true },
    take: limit,
    orderBy: { name: "asc" },
  });
  return users;
}

export async function createBlogCategory(input: BlogCategoryInput) {
  const { userId } = await requireBlogAdmin();
  const parsed = blogCategorySchema.parse(input);

  const existing = await db.blogCategory.findUnique({ where: { slug: parsed.slug } });
  if (existing) throw new Error("SLUG_TAKEN: A category with this slug already exists");

  const created = await db.blogCategory.create({ data: parsed });

  await createAuditLog({
    actorUserId: userId,
    action: "blog.category.create",
    targetType: "BlogCategory",
    targetId: created.id,
    details: { slug: created.slug, name: created.name },
  });

  return created;
}

export async function updateBlogCategory(id: string, input: BlogCategoryInput) {
  const { userId } = await requireBlogAdmin();
  const parsed = blogCategorySchema.parse(input);

  const existing = await db.blogCategory.findUnique({ where: { id } });
  if (!existing) throw new Error("NOT_FOUND: Category not found");

  const duplicate = await db.blogCategory.findUnique({ where: { slug: parsed.slug } });
  if (duplicate && duplicate.id !== id) {
    throw new Error("SLUG_TAKEN: A category with this slug already exists");
  }

  const updated = await db.blogCategory.update({ where: { id }, data: parsed });

  await createAuditLog({
    actorUserId: userId,
    action: "blog.category.update",
    targetType: "BlogCategory",
    targetId: id,
    details: { slug: updated.slug, name: updated.name },
  });

  return updated;
}

export async function deleteBlogCategory(id: string) {
  const { userId } = await requireBlogAdmin();
  const existing = await db.blogCategory.findUnique({ where: { id } });
  if (!existing) throw new Error("NOT_FOUND: Category not found");

  await db.blogCategory.delete({ where: { id } });

  await createAuditLog({
    actorUserId: userId,
    action: "blog.category.delete",
    targetType: "BlogCategory",
    targetId: id,
    details: { slug: existing.slug },
  });

  return { id };
}

export async function createBlogTag(input: BlogTagInput) {
  const { userId } = await requireBlogAdmin();
  const parsed = blogTagSchema.parse(input);

  const existing = await db.blogTag.findUnique({ where: { slug: parsed.slug } });
  if (existing) throw new Error("SLUG_TAKEN: A tag with this slug already exists");

  const created = await db.blogTag.create({ data: parsed });

  await createAuditLog({
    actorUserId: userId,
    action: "blog.tag.create",
    targetType: "BlogTag",
    targetId: created.id,
    details: { slug: created.slug, name: created.name },
  });

  return created;
}

export async function deleteBlogTag(id: string) {
  const { userId } = await requireBlogAdmin();
  const existing = await db.blogTag.findUnique({ where: { id } });
  if (!existing) throw new Error("NOT_FOUND: Tag not found");

  await db.blogTag.delete({ where: { id } });

  await createAuditLog({
    actorUserId: userId,
    action: "blog.tag.delete",
    targetType: "BlogTag",
    targetId: id,
    details: { slug: existing.slug },
  });

  return { id };
}

// ─── Admin: Articles ────────────────────────────────────

export interface BlogArticleAdminListItem {
  id: string;
  slug: string;
  title: string;
  status: string;
  featured: boolean;
  publishedAt: Date | null;
  authorName: string | null;
  categoryName: string | null;
  taskLinked: boolean;
  updatedAt: Date;
}

export async function listBlogArticles(
  options: { page?: number; pageSize?: number; status?: "DRAFT" | "PUBLISHED" } = {}
): Promise<{ articles: BlogArticleAdminListItem[]; total: number; page: number; pageSize: number }> {
  await requireBlogAdmin();
  const page = Math.max(1, options.page ?? 1);
  const pageSize = Math.min(50, Math.max(1, options.pageSize ?? 20));

  const where = options.status ? { status: options.status } : {};

  const [articles, total] = await Promise.all([
    db.blogArticle.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        author: { select: { name: true } },
        category: { select: { name: true } },
      },
    }),
    db.blogArticle.count({ where }),
  ]);

  return {
    articles: articles.map((a) => ({
      id: a.id,
      slug: a.slug,
      title: a.title,
      status: a.status,
      featured: a.featured,
      publishedAt: a.publishedAt,
      authorName: a.author?.name ?? null,
      categoryName: a.category?.name ?? null,
      taskLinked: a.taskId != null,
      updatedAt: a.updatedAt,
    })),
    total,
    page,
    pageSize,
  };
}

export async function getBlogArticle(id: string) {
  await requireBlogAdmin();
  if (!id) return null;
  const article = await db.blogArticle.findUnique({
    where: { id },
    include: {
      author: { select: { id: true, name: true, email: true } },
      category: { select: { id: true, name: true, slug: true } },
      tags: { include: { tag: { select: { id: true, name: true, slug: true } } } },
      task: { select: { id: true, title: true, pointValue: true, status: true } },
    },
  });
  if (!article) return null;
  return {
    ...article,
    content: parseArticleBlocks(article.content),
    tagIds: article.tags.map((t) => t.tag.id),
  };
}

async function notifyOnPublish(article: {
  id: string;
  slug: string;
  title: string;
  authorId: string | null;
  taskId: string | null;
}) {
  if (!article.authorId) return;
  await createNotification({
    userId: article.authorId,
    type: "blog_published",
    title: "Your article is live",
    body: `"${article.title}" has been published`,
    link: `/blog/${article.slug}`,
  });
}

export async function createBlogArticle(input: BlogArticleInput) {
  const { userId } = await requireBlogAdmin();
  const parsed = blogArticleSchema.parse(input);

  const { allowed } = await checkRateLimit(`blog:${userId}`, RATE_LIMITS.ADMIN_ACTION);
  if (!allowed) throw new Error("RATE_LIMITED: Too many requests. Please wait.");

  await checkBlogSlugAvailable(parsed.slug);

  const created = await db.$transaction(async (tx) => {
    const article = await tx.blogArticle.create({
      data: {
        slug: parsed.slug,
        title: parsed.title,
        summary: parsed.summary ?? "",
        coverImageUrl: parsed.coverImageUrl ?? null,
        content: parsed.content as unknown as object,
        categoryId: parsed.categoryId ?? null,
        authorId: parsed.authorId ?? null,
        taskId: parsed.taskId ?? null,
        status: parsed.status,
        featured: parsed.featured,
        seoTitle: parsed.seoTitle ?? null,
        seoDescription: parsed.seoDescription ?? null,
        publishedAt: parsed.status === "PUBLISHED" ? new Date() : null,
        updatedByUserId: userId,
      },
    });

    if (parsed.tagIds.length > 0) {
      await tx.blogArticleTag.createMany({
        data: parsed.tagIds.map((tagId) => ({ articleId: article.id, tagId })),
        skipDuplicates: true,
      });
    }

    return article;
  });

  await createAuditLog({
    actorUserId: userId,
    action: parsed.status === "PUBLISHED" ? "blog.article.publish" : "blog.article.create",
    targetType: "BlogArticle",
    targetId: created.id,
    details: { slug: created.slug, blockCount: parsed.content.length },
  });

  if (parsed.status === "PUBLISHED") await notifyOnPublish(created);

  return { id: created.id, slug: created.slug };
}

export async function updateBlogArticle(id: string, input: BlogArticleInput) {
  const { userId } = await requireBlogAdmin();
  const parsed = blogArticleSchema.parse(input);

  const existing = await db.blogArticle.findUnique({ where: { id } });
  if (!existing) throw new Error("NOT_FOUND: Article not found");

  const { allowed } = await checkRateLimit(`blog:${userId}`, RATE_LIMITS.ADMIN_ACTION);
  if (!allowed) throw new Error("RATE_LIMITED: Too many requests. Please wait.");

  await checkBlogSlugAvailable(parsed.slug, id);

  const updated = await db.$transaction(async (tx) => {
    const article = await tx.blogArticle.update({
      where: { id },
      data: {
        slug: parsed.slug,
        title: parsed.title,
        summary: parsed.summary ?? "",
        coverImageUrl: parsed.coverImageUrl ?? null,
        content: parsed.content as unknown as object,
        categoryId: parsed.categoryId ?? null,
        authorId: parsed.authorId ?? null,
        taskId: parsed.taskId ?? null,
        status: parsed.status,
        featured: parsed.featured,
        seoTitle: parsed.seoTitle ?? null,
        seoDescription: parsed.seoDescription ?? null,
        publishedAt:
          parsed.status === "PUBLISHED" && !existing.publishedAt ? new Date() : existing.publishedAt,
        updatedByUserId: userId,
      },
    });

    await tx.blogArticleTag.deleteMany({ where: { articleId: id } });
    if (parsed.tagIds.length > 0) {
      await tx.blogArticleTag.createMany({
        data: parsed.tagIds.map((tagId) => ({ articleId: id, tagId })),
        skipDuplicates: true,
      });
    }

    return article;
  });

  const statusChanged = existing.status !== parsed.status;
  await createAuditLog({
    actorUserId: userId,
    action: statusChanged
      ? parsed.status === "PUBLISHED"
        ? "blog.article.publish"
        : "blog.article.unpublish"
      : "blog.article.update",
    targetType: "BlogArticle",
    targetId: id,
    details: {
      slug: parsed.slug,
      status: parsed.status,
      blockCount: parsed.content.length,
      statusChanged,
    },
  });

  if (statusChanged && parsed.status === "PUBLISHED") await notifyOnPublish(updated);

  return { id: updated.id, slug: updated.slug, status: updated.status };
}

export async function deleteBlogArticle(id: string) {
  const { userId } = await requireBlogAdmin();
  if (!id) throw new Error("INVALID_ID: Article id required");

  const existing = await db.blogArticle.findUnique({ where: { id } });
  if (!existing) throw new Error("NOT_FOUND: Article not found");

  await db.blogArticle.delete({ where: { id } });

  await createAuditLog({
    actorUserId: userId,
    action: "blog.article.delete",
    targetType: "BlogArticle",
    targetId: id,
    details: { slug: existing.slug },
  });

  return { id };
}

// ─── Publish + volunteer-task award ─────────────────────

export interface PublishArticleResult {
  id: string;
  slug: string;
  status: string;
  pointsAwarded: boolean;
}

/**
 * Core publish/unpublish logic (auth-free so peer-verification scripts can
 * exercise it directly). Returns whether a linked volunteer task was completed
 * with points awarded on first publish.
 */
export async function publishArticleCore(
  id: string,
  publish: boolean,
  actorUserId: string
): Promise<PublishArticleResult> {
  const article = await db.blogArticle.findUnique({ where: { id } });
  if (!article) throw new Error("NOT_FOUND: Article not found");

  const willPublish = publish && article.status !== "PUBLISHED";
  const updated = await db.blogArticle.update({
    where: { id },
    data: {
      status: publish ? "PUBLISHED" : "DRAFT",
      publishedAt: willPublish ? new Date() : article.publishedAt,
      updatedByUserId: actorUserId,
    },
  });

  let pointsAwarded = false;
  let finalAuthorId = article.authorId;
  if (willPublish) {
    const result = await applyTaskCompletionAward(
      { id: article.id, title: article.title, taskId: article.taskId, authorId: article.authorId },
      actorUserId
    );
    pointsAwarded = result.awarded;
    finalAuthorId = result.finalAuthorId;
  }

  await createAuditLog({
    actorUserId: actorUserId,
    action: publish ? "blog.article.publish" : "blog.article.unpublish",
    targetType: "BlogArticle",
    targetId: id,
    details: {
      slug: article.slug,
      status: updated.status,
      pointsAwarded,
    },
  });

  if (willPublish) {
    await notifyOnPublish({ ...updated, authorId: finalAuthorId });
  }

  return { id: updated.id, slug: updated.slug, status: updated.status, pointsAwarded };
}

/**
 * If the article is linked to a committee task, complete the task and award the
 * assignee points on first publish; also credit the assignee as the author when
 * no author was set. Returns whether points were awarded plus the final author.
 */
export async function applyTaskCompletionAward(
  article: { id: string; title: string; taskId: string | null; authorId: string | null },
  actorUserId: string
): Promise<{ awarded: boolean; finalAuthorId: string | null }> {
  if (!article.taskId) return { awarded: false, finalAuthorId: article.authorId };

  const task = await db.task.findUnique({ where: { id: article.taskId } });
  if (!task || task.status === "DONE" || !task.assignedToUserId) {
    return { awarded: false, finalAuthorId: article.authorId };
  }

  const profile = await db.volunteerProfile.findUnique({
    where: { userId: task.assignedToUserId },
  });
  if (!profile) return { awarded: false, finalAuthorId: article.authorId };

  const effectiveAmount = task.pointValue;
  const newBalance = profile.pointsBalance + effectiveAmount;

  await db.$transaction([
    db.pointsLedgerEntry.create({
      data: {
        volunteerProfileId: profile.id,
        amount: effectiveAmount,
        balanceAfter: newBalance,
        type: "TASK_COMPLETION",
        taskId: task.id,
        awardedByUserId: actorUserId,
        reason: `Article "${article.title}" published`,
      },
    }),
    db.volunteerProfile.update({
      where: { id: profile.id },
      data: { pointsBalance: newBalance },
    }),
    db.task.update({
      where: { id: task.id },
      data: { status: "DONE", completedAt: new Date() },
    }),
  ]);

  let finalAuthorId = article.authorId;
  if (!finalAuthorId) {
    await db.blogArticle.update({
      where: { id: article.id },
      data: { authorId: task.assignedToUserId, updatedByUserId: actorUserId },
    });
    finalAuthorId = task.assignedToUserId;
  }

  return { awarded: true, finalAuthorId };
}

export async function publishBlogArticle(id: string, publish: boolean) {
  const { userId } = await requireBlogAdmin();

  const { allowed } = await checkRateLimit(`blog-pub:${userId}`, RATE_LIMITS.ADMIN_ACTION);
  if (!allowed) throw new Error("RATE_LIMITED: Too many requests. Please wait.");

  return publishArticleCore(id, publish, userId);
}

// ─── Featured + "send as notification" ──────────────────

export async function toggleFeaturedCore(id: string, featured: boolean, actorUserId: string) {
  const article = await db.blogArticle.findUnique({ where: { id } });
  if (!article) throw new Error("NOT_FOUND: Article not found");

  const updated = await db.blogArticle.update({
    where: { id },
    data: { featured, updatedByUserId: actorUserId },
  });

  if (featured && article.authorId) {
    await createNotification({
      userId: article.authorId,
      type: "blog_featured",
      title: "Your article was featured",
      body: `"${article.title}" is now featured on the blog`,
      link: `/blog/${article.slug}`,
    });
  }

  await createAuditLog({
    actorUserId: actorUserId,
    action: "blog.article.feature",
    targetType: "BlogArticle",
    targetId: id,
    details: { slug: article.slug, featured },
  });

  return { id: updated.id, featured: updated.featured };
}

export async function toggleBlogArticleFeatured(id: string, featured: boolean) {
  const { userId } = await requireBlogAdmin();
  return toggleFeaturedCore(id, featured, userId);
}

export async function sendBlogArticleNotification(input: {
  articleId: string;
  recipientUserId: string;
}) {
  const { userId } = await requireBlogAdmin();
  if (!input.articleId || !input.recipientUserId) {
    throw new Error("INVALID_INPUT: articleId and recipientUserId are required");
  }

  const article = await db.blogArticle.findUnique({ where: { id: input.articleId } });
  if (!article) throw new Error("NOT_FOUND: Article not found");

  const recipient = await db.user.findUnique({ where: { id: input.recipientUserId } });
  if (!recipient) throw new Error("NOT_FOUND: Recipient not found");

  await createNotification({
    userId: input.recipientUserId,
    type: "blog_published",
    title: "Check out this article",
    body: `"${article.title}" — now live on the blog`,
    link: `/blog/${article.slug}`,
  });

  await createAuditLog({
    actorUserId: userId,
    action: "blog.article.notify",
    targetType: "BlogArticle",
    targetId: input.articleId,
    details: { slug: article.slug, recipientUserId: input.recipientUserId },
  });

  return { sent: true };
}
