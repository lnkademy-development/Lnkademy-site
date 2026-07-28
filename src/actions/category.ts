"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { can, getUserWithRoles } from "@/lib/authorization";
import { createAuditLog } from "@/lib/services/audit";
import { ensureUniqueCategorySlug, generateSlug } from "@/lib/slug";
import {
  createCategorySchema,
  updateCategorySchema,
  reorderCategoriesSchema,
  type CreateCategoryInput,
  type UpdateCategoryInput,
} from "@/lib/validations/course";

// ─── Session Helper ────────────────────────────────────

async function requireAdminSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) {
    throw new Error("UNAUTHORIZED: No session");
  }
  const user = await getUserWithRoles(session.user.id);
  if (!user) {
    throw new Error("UNAUTHORIZED: User not found");
  }
  if (!can(user, "admin.settings.edit")) {
    throw new Error("FORBIDDEN: Admin role required for category management");
  }
  return { userId: session.user.id, user };
}

// ─── Public Read ───────────────────────────────────────

export async function getCategories() {
  return db.category.findMany({
    orderBy: { sortOrder: "asc" },
    include: {
      _count: { select: { courses: true } },
    },
  });
}

export async function getCategoryBySlug(slug: string) {
  return db.category.findUnique({
    where: { slug },
    include: {
      courses: {
        where: { status: "PUBLISHED" },
        select: { id: true, title: true, slug: true },
      },
    },
  });
}

// ─── Admin Mutations ───────────────────────────────────

export async function createCategory(input: CreateCategoryInput) {
  const { userId, user } = await requireAdminSession();
  const parsed = createCategorySchema.parse(input);

  const slug = generateSlug(parsed.name);
  const uniqueSlug = await ensureUniqueCategorySlug(slug);

  const category = await db.category.create({
    data: {
      name: parsed.name,
      slug: uniqueSlug,
      icon: parsed.icon ?? null,
      parentId: parsed.parentId ?? null,
      sortOrder: parsed.sortOrder,
      createdByUserId: userId,
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "category.create",
    targetType: "Category",
    targetId: category.id,
    details: { name: parsed.name, slug: uniqueSlug },
  });

  return category;
}

export async function updateCategory(input: UpdateCategoryInput) {
  const { userId } = await requireAdminSession();
  const parsed = updateCategorySchema.parse(input);

  const existing = await db.category.findUnique({ where: { id: parsed.id } });
  if (!existing) throw new Error("NOT_FOUND: Category not found");

  let slug = existing.slug;
  if (parsed.name && parsed.name !== existing.name) {
    slug = generateSlug(parsed.name);
    slug = await ensureUniqueCategorySlug(slug);
  }

  const category = await db.category.update({
    where: { id: parsed.id },
    data: {
      ...(parsed.name !== undefined && { name: parsed.name }),
      ...(parsed.icon !== undefined && { icon: parsed.icon }),
      ...(parsed.parentId !== undefined && { parentId: parsed.parentId }),
      ...(parsed.sortOrder !== undefined && { sortOrder: parsed.sortOrder }),
      slug,
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "category.update",
    targetType: "Category",
    targetId: category.id,
    details: { before: { name: existing.name, slug: existing.slug }, after: { name: category.name, slug: category.slug } },
  });

  return category;
}

export async function deleteCategory(categoryId: string) {
  const { userId } = await requireAdminSession();

  const existing = await db.category.findUnique({
    where: { id: categoryId },
    include: { _count: { select: { courses: true } } },
  });
  if (!existing) throw new Error("NOT_FOUND: Category not found");
  if (existing._count.courses > 0) {
    throw new Error("CONFLICT: Cannot delete category with existing courses");
  }

  await db.category.delete({ where: { id: categoryId } });

  await createAuditLog({
    actorUserId: userId,
    action: "category.delete",
    targetType: "Category",
    targetId: categoryId,
    details: { name: existing.name, slug: existing.slug },
  });
}

export async function reorderCategories(input: { items: { id: string; sortOrder: number }[] }) {
  const { userId } = await requireAdminSession();
  const parsed = reorderCategoriesSchema.parse(input);

  await db.$transaction(
    parsed.items.map((item) =>
      db.category.update({
        where: { id: item.id },
        data: { sortOrder: item.sortOrder },
      })
    )
  );

  await createAuditLog({
    actorUserId: userId,
    action: "category.reorder",
    targetType: "Category",
    targetId: "bulk",
    details: { count: parsed.items.length },
  });
}
