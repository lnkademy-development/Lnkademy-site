"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { getUserWithRoles, hasRole, can } from "@/lib/authorization";
import { createAuditLog } from "@/lib/services/audit";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import {
  RESOURCE_UPLOAD_EXTENSIONS,
  resourceLibraryCategorySchema,
  resourceLibraryItemSchema,
  resourceLibraryFileUploadSchema,
} from "@/lib/validations/resource-library";
import type { ResourceLibraryItemType } from "@prisma/client";
import path from "path";

// ─── Sessions ────────────────────────────────────────────

async function requireAdminHubSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "instructor.hub.manage")) {
    throw new Error("FORBIDDEN: Admin role required");
  }
  return { userId: session.user.id, user };
}

async function requireInstructorSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (
    !hasRole(user, "INSTRUCTOR") &&
    !can(user, "instructor.hub.manage")
  ) {
    throw new Error("FORBIDDEN: Instructor role required");
  }
  return { userId: session.user.id, user };
}

// ─── Views ───────────────────────────────────────────────

export interface ResourceCategoryView {
  id: string;
  name: string;
  slug: string;
  sortOrder: number;
  itemCount: number;
}

export interface AdminResourceItemView {
  id: string;
  title: string;
  description: string | null;
  categoryId: string | null;
  categoryName: string | null;
  itemType: ResourceLibraryItemType;
  tags: string[];
  isActive: boolean;
  downloadCount: number;
  fileUrl: string | null;
  hasFile: boolean;
  externalUrl: string | null;
  createdAt: Date;
}

export interface InstructorResourceView {
  id: string;
  title: string;
  description: string | null;
  categoryName: string | null;
  itemType: ResourceLibraryItemType;
  tags: string[];
  downloadCount: number;
  viewCount: number;
  fileUrl: string | null;
  externalUrl: string | null;
}

const instructorSelect = {
  id: true,
  title: true,
  description: true,
  itemType: true,
  tags: true,
  downloadCount: true,
  viewCount: true,
  fileUrl: true,
  externalUrl: true,
  category: { select: { name: true } },
} as const;

function toInstructorView(i: {
  id: string;
  title: string;
  description: string | null;
  itemType: ResourceLibraryItemType;
  tags: string[];
  downloadCount: number;
  viewCount: number;
  fileUrl: string | null;
  externalUrl: string | null;
  category: { name: string } | null;
}): InstructorResourceView {
  return {
    id: i.id,
    title: i.title,
    description: i.description,
    categoryName: i.category?.name ?? null,
    itemType: i.itemType,
    tags: i.tags,
    downloadCount: i.downloadCount,
    viewCount: i.viewCount,
    fileUrl: i.fileUrl,
    externalUrl: i.externalUrl,
  };
}

// ─── Instructor: Browse ──────────────────────────────────

export interface ResourceLibraryBrowseResult {
  categories: ResourceCategoryView[];
  items: InstructorResourceView[];
}

/**
 * Instructor-facing browse: active resources only, optionally narrowed by
 * category slug and/or a free-text search over title, description and tags.
 */
export async function getResourceLibrary(
  categorySlug?: string,
  search?: string,
): Promise<ResourceLibraryBrowseResult> {
  await requireInstructorSession();
  const searchTerm = search?.trim() ?? "";

  const [categories, items] = await Promise.all([
    db.resourceLibraryCategory.findMany({
      orderBy: { sortOrder: "asc" },
      select: {
        id: true,
        name: true,
        slug: true,
        sortOrder: true,
        _count: { select: { items: { where: { isActive: true } } } },
      },
    }),
    db.resourceLibraryItem.findMany({
      where: {
        isActive: true,
        ...(categorySlug
          ? { category: { slug: categorySlug } }
          : {}),
        ...(searchTerm
          ? {
              OR: [
                { title: { contains: searchTerm, mode: "insensitive" } },
                { description: { contains: searchTerm, mode: "insensitive" } },
                { tags: { has: searchTerm } },
              ],
            }
          : {}),
      },
      orderBy: [{ downloadCount: "desc" }, { viewCount: "desc" }, { createdAt: "desc" }, { id: "asc" }],
      select: instructorSelect,
    }),
  ]);

  return {
    categories: categories.map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      sortOrder: c.sortOrder,
      itemCount: c._count.items,
    })),
    items: items.map(toInstructorView),
  };
}

/**
 * Increment an item's view counter. Fire-and-forget usage signal for the
 * instructor-facing "sort by real usage" ranking. Rate-limited per user.
 */
export async function trackResourceView(itemId: string) {
  const { userId } = await requireInstructorSession();
  await checkRateLimit(`resourceView:${userId}`, RATE_LIMITS.ADMIN_ACTION);
  await db.resourceLibraryItem.update({
    where: { id: itemId },
    data: { viewCount: { increment: 1 } },
  });
  return { ok: true as const };
}

// ─── Admin: Categories ───────────────────────────────────

export async function listResourceCategories(): Promise<ResourceCategoryView[]> {
  const { userId } = await requireAdminHubSession();
  await checkRateLimit(`hubAdmin:${userId}`, RATE_LIMITS.ADMIN_ACTION);
  const rows = await db.resourceLibraryCategory.findMany({
    orderBy: { sortOrder: "asc" },
    select: {
      id: true,
      name: true,
      slug: true,
      sortOrder: true,
      _count: { select: { items: true } },
    },
  });
  return rows.map((c) => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    sortOrder: c.sortOrder,
    itemCount: c._count.items,
  }));
}

export async function createResourceCategory(input: {
  name: string;
  slug: string;
  sortOrder?: number;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { userId } = await requireAdminHubSession();
    await checkRateLimit(`hubAdmin:${userId}`, RATE_LIMITS.ADMIN_ACTION);
    const parsed = resourceLibraryCategorySchema.parse(input);
    const existing = await db.resourceLibraryCategory.findUnique({
      where: { slug: parsed.slug },
      select: { id: true },
    });
    if (existing) return { ok: false, error: "SLUG_TAKEN" };

    const category = await db.resourceLibraryCategory.create({
      data: { name: parsed.name, slug: parsed.slug, sortOrder: parsed.sortOrder },
    });
    await createAuditLog({
      actorUserId: userId,
      action: "hub.resources.category.create",
      targetType: "ResourceLibraryCategory",
      targetId: category.id,
      details: { slug: parsed.slug },
    });
    return { ok: true };
  } catch (error) {
    console.error("[resource-library] create category failed:", error);
    return { ok: false, error: error instanceof Error ? error.message : "INTERNAL_ERROR" };
  }
}

export async function updateResourceCategory(
  id: string,
  input: { name: string; slug: string; sortOrder?: number },
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { userId } = await requireAdminHubSession();
    await checkRateLimit(`hubAdmin:${userId}`, RATE_LIMITS.ADMIN_ACTION);
    const parsed = resourceLibraryCategorySchema.parse(input);
    const clash = await db.resourceLibraryCategory.findFirst({
      where: { slug: parsed.slug, id: { not: id } },
      select: { id: true },
    });
    if (clash) return { ok: false, error: "SLUG_TAKEN" };

    await db.resourceLibraryCategory.update({
      where: { id },
      data: { name: parsed.name, slug: parsed.slug, sortOrder: parsed.sortOrder },
    });
    await createAuditLog({
      actorUserId: userId,
      action: "hub.resources.category.update",
      targetType: "ResourceLibraryCategory",
      targetId: id,
      details: { slug: parsed.slug },
    });
    return { ok: true };
  } catch (error) {
    console.error("[resource-library] update category failed:", error);
    return { ok: false, error: error instanceof Error ? error.message : "INTERNAL_ERROR" };
  }
}

export async function deleteResourceCategory(
  id: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { userId } = await requireAdminHubSession();
    await checkRateLimit(`hubAdmin:${userId}`, RATE_LIMITS.ADMIN_ACTION);
    const existing = await db.resourceLibraryCategory.findUnique({
      where: { id },
      include: { _count: { select: { items: true } } },
    });
    if (!existing) return { ok: false, error: "NOT_FOUND" };
    if (existing._count.items > 0) return { ok: false, error: "CATEGORY_HAS_ITEMS" };

    await db.resourceLibraryCategory.delete({ where: { id } });
    await createAuditLog({
      actorUserId: userId,
      action: "hub.resources.category.delete",
      targetType: "ResourceLibraryCategory",
      targetId: id,
    });
    return { ok: true };
  } catch (error) {
    console.error("[resource-library] delete category failed:", error);
    return { ok: false, error: error instanceof Error ? error.message : "INTERNAL_ERROR" };
  }
}

// ─── Admin: Items ────────────────────────────────────────

export async function listResourceLibraryItems(): Promise<AdminResourceItemView[]> {
  const { userId } = await requireAdminHubSession();
  await checkRateLimit(`hubAdmin:${userId}`, RATE_LIMITS.ADMIN_ACTION);
  const rows = await db.resourceLibraryItem.findMany({
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: {
      id: true,
      title: true,
      description: true,
      categoryId: true,
      itemType: true,
      tags: true,
      isActive: true,
      downloadCount: true,
      fileUrl: true,
      fileKey: true,
      externalUrl: true,
      createdAt: true,
      category: { select: { name: true } },
    },
  });
  return rows.map((i) => ({
    id: i.id,
    title: i.title,
    description: i.description,
    categoryId: i.categoryId,
    categoryName: i.category?.name ?? null,
    itemType: i.itemType,
    tags: i.tags,
    isActive: i.isActive,
    downloadCount: i.downloadCount,
    fileUrl: i.fileUrl,
    hasFile: Boolean(i.fileKey),
    externalUrl: i.externalUrl,
    createdAt: i.createdAt,
  }));
}

export interface ResourceItemInput {
  title: string;
  description?: string;
  categoryId?: string;
  itemType: ResourceLibraryItemType;
  tags: string[];
  isActive?: boolean;
  externalUrl?: string;
}

export async function createResourceItem(
  input: ResourceItemInput,
): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  try {
    const { userId } = await requireAdminHubSession();
    await checkRateLimit(`hubAdmin:${userId}`, RATE_LIMITS.ADMIN_ACTION);
    const parsed = resourceLibraryItemSchema.parse({
      ...input,
      tags: input.tags ?? [],
    });

    const item = await db.resourceLibraryItem.create({
      data: {
        title: parsed.title,
        description: parsed.description ?? null,
        categoryId: parsed.categoryId || null,
        itemType: parsed.itemType,
        tags: parsed.tags,
        isActive: parsed.isActive,
        externalUrl: parsed.itemType === "LINK" ? (parsed.externalUrl || null) : null,
      },
    });
    await createAuditLog({
      actorUserId: userId,
      action: "hub.resources.item.create",
      targetType: "ResourceLibraryItem",
      targetId: item.id,
      details: { itemType: item.itemType },
    });
    return { ok: true, id: item.id };
  } catch (error) {
    console.error("[resource-library] create item failed:", error);
    return { ok: false, error: error instanceof Error ? error.message : "INTERNAL_ERROR" };
  }
}

export async function updateResourceItem(
  id: string,
  input: ResourceItemInput,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { userId } = await requireAdminHubSession();
    await checkRateLimit(`hubAdmin:${userId}`, RATE_LIMITS.ADMIN_ACTION);
    const parsed = resourceLibraryItemSchema.parse({
      ...input,
      tags: input.tags ?? [],
    });

    const existing = await db.resourceLibraryItem.findUnique({
      where: { id },
      select: { fileKey: true, itemType: true },
    });
    if (!existing) return { ok: false, error: "NOT_FOUND" };

    const becomesLink = parsed.itemType === "LINK";
    const wasLink = existing.itemType === "LINK";

    await db.resourceLibraryItem.update({
      where: { id },
      data: {
        title: parsed.title,
        description: parsed.description ?? null,
        categoryId: parsed.categoryId || null,
        itemType: parsed.itemType,
        tags: parsed.tags,
        isActive: parsed.isActive,
        externalUrl: becomesLink ? (parsed.externalUrl || null) : null,
        ...(becomesLink && existing.fileKey
          ? { fileKey: null, fileUrl: null }
          : {}),
        ...(wasLink && !becomesLink ? { externalUrl: null } : {}),
      },
    });
    await createAuditLog({
      actorUserId: userId,
      action: "hub.resources.item.update",
      targetType: "ResourceLibraryItem",
      targetId: id,
    });
    return { ok: true };
  } catch (error) {
    console.error("[resource-library] update item failed:", error);
    return { ok: false, error: error instanceof Error ? error.message : "INTERNAL_ERROR" };
  }
}

export async function setResourceItemActive(
  id: string,
  isActive: boolean,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { userId } = await requireAdminHubSession();
    await checkRateLimit(`hubAdmin:${userId}`, RATE_LIMITS.ADMIN_ACTION);
    const existing = await db.resourceLibraryItem.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) return { ok: false, error: "NOT_FOUND" };
    await db.resourceLibraryItem.update({
      where: { id },
      data: { isActive },
    });
    await createAuditLog({
      actorUserId: userId,
      action: "hub.resources.item.active",
      targetType: "ResourceLibraryItem",
      targetId: id,
      details: { isActive },
    });
    return { ok: true };
  } catch (error) {
    console.error("[resource-library] set active failed:", error);
    return { ok: false, error: error instanceof Error ? error.message : "INTERNAL_ERROR" };
  }
}

export async function deleteResourceItem(
  id: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const { userId } = await requireAdminHubSession();
    await checkRateLimit(`hubAdmin:${userId}`, RATE_LIMITS.ADMIN_ACTION);
    const existing = await db.resourceLibraryItem.findUnique({
      where: { id },
      select: { fileKey: true },
    });
    if (!existing) return { ok: false, error: "NOT_FOUND" };

    if (existing.fileKey) {
      try {
        const { storage } = await import("@/lib/storage");
        await storage.delete(existing.fileKey);
      } catch {
        // best-effort cleanup; the DB row is the source of truth
      }
    }

    await db.resourceLibraryItem.delete({ where: { id } });
    await createAuditLog({
      actorUserId: userId,
      action: "hub.resources.item.delete",
      targetType: "ResourceLibraryItem",
      targetId: id,
    });
    return { ok: true };
  } catch (error) {
    console.error("[resource-library] delete item failed:", error);
    return { ok: false, error: error instanceof Error ? error.message : "INTERNAL_ERROR" };
  }
}

// ─── Admin: File upload ──────────────────────────────────

export async function uploadResourceFile(
  id: string,
  input: { data: string; fileName: string; contentType: string },
): Promise<{ ok: true; fileUrl: string } | { ok: false; error: string }> {
  try {
    const { userId } = await requireAdminHubSession();
    await checkRateLimit(`hubAdmin:${userId}`, RATE_LIMITS.ADMIN_ACTION);
    const parsed = resourceLibraryFileUploadSchema.parse(input);

    const ext = path.extname(parsed.fileName).toLowerCase();
    if (!(RESOURCE_UPLOAD_EXTENSIONS as readonly string[]).includes(ext)) {
      return { ok: false, error: "UNSUPPORTED_FILE_TYPE" };
    }

    const rawBytes = Buffer.from(parsed.data, "base64").length;
    if (rawBytes > 25 * 1024 * 1024) {
      return { ok: false, error: "FILE_TOO_LARGE" };
    }

    const existing = await db.resourceLibraryItem.findUnique({
      where: { id },
      select: { fileKey: true },
    });
    if (!existing) return { ok: false, error: "NOT_FOUND" };

    const key = `resources/${id}-${Date.now()}${ext}`;
    const { storage } = await import("@/lib/storage");
    await storage.upload(key, Buffer.from(parsed.data, "base64"), parsed.contentType);
    const fileUrl = `/api/storage/signed?key=${encodeURIComponent(key)}`;

    if (existing.fileKey && existing.fileKey !== key) {
      try {
        await storage.delete(existing.fileKey);
      } catch {
        // best-effort cleanup of superseded file
      }
    }

    await db.resourceLibraryItem.update({
      where: { id },
      data: { fileKey: key, fileUrl, externalUrl: null },
    });
    await createAuditLog({
      actorUserId: userId,
      action: "hub.resources.item.file",
      targetType: "ResourceLibraryItem",
      targetId: id,
      details: { key, sizeBytes: rawBytes },
    });
    return { ok: true, fileUrl };
  } catch (error) {
    console.error("[resource-library] file upload failed:", error);
    return { ok: false, error: error instanceof Error ? error.message : "INTERNAL_ERROR" };
  }
}
