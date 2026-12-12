"use server";

import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { can, getUserWithRoles } from "@/lib/authorization";
import { revalidatePath } from "next/cache";
import { z } from "zod";

async function requireAdminSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  const hasGlobalAdminAccess = can(user, "admin.users.manage");
  // SUPER_ADMIN is global regardless of assignment scope; admin.audit.view is SUPER_ADMIN-only.
  if (!hasGlobalAdminAccess && !can(user, "admin.audit.view")) {
    throw new Error("FORBIDDEN: Admin access required");
  }
  return { userId: user.id, user };
}

// ─── Schema ────────────────────────────────────────────

const organizationSchema = z.object({
  name: z.string().min(1).max(100),
  slug: z.string().min(1).max(100).regex(/^[a-z0-9-]+$/),
  description: z.string().max(2000).optional().or(z.literal("")),
  logoUrl: z.string().url().optional().or(z.literal("")),
  websiteUrl: z.string().url().optional().or(z.literal("")),
  isActive: z.boolean().optional().default(true),
  sortOrder: z.number().int().optional().default(0),
});

export type OrganizationInput = z.infer<typeof organizationSchema>;

export async function getOrganizations() {
  await requireAdminSession();
  return db.organization.findMany({
    orderBy: { sortOrder: "asc" },
    include: { _count: { select: { instructors: true } } },
  });
}

export async function getOrganization(id: string) {
  await requireAdminSession();
  return db.organization.findUnique({
    where: { id },
    include: {
      instructors: {
        select: {
          id: true,
          userId: true,
          user: { select: { id: true, name: true, email: true, avatarUrl: true } },
          verified: true,
          publishedCourses: true,
          totalStudents: true,
        },
      },
      _count: { select: { instructors: true } },
    },
  });
}

export async function createOrganization(input: OrganizationInput) {
  const userId = await requireAdminSession();
  const parsed = organizationSchema.parse(input);

  const org = await db.organization.create({
    data: {
      name: parsed.name,
      slug: parsed.slug,
      description: parsed.description || null,
      logoUrl: parsed.logoUrl || null,
      websiteUrl: parsed.websiteUrl || null,
      isActive: parsed.isActive ?? true,
      sortOrder: parsed.sortOrder ?? 0,
    },
  });

  revalidatePath("/dashboard/admin/organizations");
  revalidatePath("/organizations");
  return org;
}

export async function updateOrganization(id: string, input: Partial<OrganizationInput>) {
  await requireAdminSession();
  const parsed = organizationSchema.partial().parse(input);

  const org = await db.organization.update({
    where: { id },
    data: {
      ...(parsed.name !== undefined && { name: parsed.name }),
      ...(parsed.slug !== undefined && { slug: parsed.slug }),
      ...(parsed.description !== undefined && { description: parsed.description || null }),
      ...(parsed.logoUrl !== undefined && { logoUrl: parsed.logoUrl || null }),
      ...(parsed.websiteUrl !== undefined && { websiteUrl: parsed.websiteUrl || null }),
      ...(parsed.isActive !== undefined && { isActive: parsed.isActive }),
      ...(parsed.sortOrder !== undefined && { sortOrder: parsed.sortOrder }),
    },
  });

  revalidatePath("/dashboard/admin/organizations");
  revalidatePath("/organizations");
  return org;
}

export async function deleteOrganization(id: string) {
  await requireAdminSession();
  await db.organization.delete({ where: { id } });
  revalidatePath("/dashboard/admin/organizations");
  revalidatePath("/organizations");
}

export async function assignInstructorToOrganization(userId: string, organizationId: string | null) {
  await requireAdminSession();

  const profile = await db.instructorProfile.findUnique({
    where: { userId },
    select: { id: true },
  });
  if (!profile) throw new Error("Instructor profile not found");

  await db.instructorProfile.update({
    where: { userId },
    data: { organizationId: organizationId || null },
  });

  revalidatePath("/dashboard/admin/organizations");
  revalidatePath(`/instructors/${userId}`);
}

export async function searchInstructors(query: string) {
  await requireAdminSession();
  if (!query || query.length < 2) return [];
  return db.user.findMany({
    where: {
      roleAssignments: { some: { role: "INSTRUCTOR", revokedAt: null } },
      OR: [
        { name: { contains: query, mode: "insensitive" } },
        { email: { contains: query, mode: "insensitive" } },
      ],
    },
    take: 10,
    select: {
      id: true,
      name: true,
      email: true,
      instructorProfile: {
        select: {
          organizationId: true,
          organization: { select: { id: true, name: true } },
        },
      },
    },
  });
}

// ─── Public ────────────────────────────────────────────

export async function getActiveOrganizations() {
  const orgs = await db.organization.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: "asc" },
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      logoUrl: true,
      websiteUrl: true,
      _count: { select: { instructors: true } },
      instructors: {
        select: {
          publishedCourses: true,
          totalStudents: true,
        },
      },
    },
  });

  return orgs.map((org) => ({
    id: org.id,
    name: org.name,
    slug: org.slug,
    description: org.description,
    logoUrl: org.logoUrl,
    websiteUrl: org.websiteUrl,
    instructorCount: org._count.instructors,
    totalCourses: org.instructors.reduce((sum, i) => sum + i.publishedCourses, 0),
    totalStudents: org.instructors.reduce((sum, i) => sum + i.totalStudents, 0),
  }));
}

export async function getOrganizationBySlug(slug: string) {
  // Public read: inactive organizations must not be reachable by direct action
  // invocation even though the page also relies on active-only list queries.
  const org = await db.organization.findFirst({
    where: { slug, isActive: true },
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      logoUrl: true,
      websiteUrl: true,
      instructors: {
        select: {
          user: { select: { id: true, name: true, avatarUrl: true, username: true } },
          bio: true,
          domains: true,
          verified: true,
          totalStudents: true,
          publishedCourses: true,
          averageRating: true,
        },
      },
    },
  });
  if (!org) return null;

  const totalCourses = org.instructors.reduce((sum, i) => sum + i.publishedCourses, 0);
  const totalStudents = org.instructors.reduce((sum, i) => sum + i.totalStudents, 0);

  return {
    ...org,
    totalCourses,
    totalStudents,
    instructorCount: org.instructors.length,
  };
}
