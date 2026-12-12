"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { can, getUserWithRoles, type UserWithRoles } from "@/lib/authorization";
import { createAuditLog } from "@/lib/services/audit";
import { recomputeInstructorBadges } from "@/lib/services/badges";
import { notifyStudentsOfCourseUpdate } from "@/lib/services/course-notifications";
import { ensureUniqueSlug, generateSlug } from "@/lib/slug";
import {
  createCourseSchema,
  updateCourseSchema,
  publishCourseSchema,
  unpublishCourseSchema,
  submitForReviewSchema,
  type CreateCourseInput,
  type UpdateCourseInput,
} from "@/lib/validations/course";
import type { CourseStatus, Prisma } from "@prisma/client";
import { loadPreviewLesson } from "@/lib/learn-course";

// ─── Session Helpers ───────────────────────────────────

async function requireInstructorSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "course.create")) throw new Error("FORBIDDEN: Instructor role required");
  return { userId: session.user.id, user };
}

async function requireAdminSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "admin.settings.edit")) throw new Error("FORBIDDEN: Admin role required");
  return { userId: session.user.id, user };
}

// ─── Ownership Check ───────────────────────────────────

async function assertCourseOwner(courseId: string, user: UserWithRoles): Promise<void> {
  const course = await db.course.findUnique({
    where: { id: courseId },
    select: { instructorId: true },
  });
  if (!course) throw new Error("NOT_FOUND: Course not found");

  const isOwner = course.instructorId === user.id;
  const isAdmin = can(user, "admin.settings.edit");
  if (!isOwner && !isAdmin) throw new Error("FORBIDDEN: Not course owner");
}

// ─── CRUD Actions ──────────────────────────────────────

export async function createCourse(input: CreateCourseInput) {
  const { userId } = await requireInstructorSession();
  const parsed = createCourseSchema.parse(input);

  const slug = generateSlug(parsed.title);
  const uniqueSlug = await ensureUniqueSlug(slug);

  const course = await db.course.create({
    data: {
      title: parsed.title,
      slug: uniqueSlug,
      description: parsed.description,
      categoryId: parsed.categoryId,
      instructorId: userId,
      price: parsed.price ?? null,
      level: parsed.level,
      language: parsed.language,
      thumbnailUrl: parsed.thumbnailUrl ?? null,
      previewVideoUrl: parsed.previewVideoUrl ?? null,
      learningOutcomes: parsed.learningOutcomes ?? [],
      prerequisites: parsed.prerequisites ?? "",
      targetAudience: parsed.targetAudience ?? "",
      estimatedHours: parsed.estimatedHours ?? null,
      certificateAvailable: parsed.certificateAvailable ?? true,
      tags: parsed.tags ?? [],
      faqs: parsed.faqs ?? undefined,
      status: "DRAFT",
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "course.create",
    targetType: "Course",
    targetId: course.id,
    details: { title: parsed.title, slug: uniqueSlug },
  });

  return course;
}

export async function updateCourse(input: UpdateCourseInput) {
  const { userId, user } = await requireInstructorSession();
  const parsed = updateCourseSchema.parse(input);

  await assertCourseOwner(parsed.id, user);

  const existing = await db.course.findUnique({ where: { id: parsed.id } });
  if (!existing) throw new Error("NOT_FOUND: Course not found");
  if (existing.deletedAt) throw new Error("NOT_FOUND: Course not found");

  let slug = existing.slug;
  if (parsed.title && parsed.title !== existing.title) {
    slug = generateSlug(parsed.title);
    slug = await ensureUniqueSlug(slug);
  }

  const course = await db.course.update({
    where: { id: parsed.id },
    data: {
      ...(parsed.title !== undefined && { title: parsed.title }),
      ...(parsed.description !== undefined && { description: parsed.description }),
      ...(parsed.categoryId !== undefined && { categoryId: parsed.categoryId }),
      ...(parsed.price !== undefined && { price: parsed.price }),
      ...(parsed.level !== undefined && { level: parsed.level }),
      ...(parsed.language !== undefined && { language: parsed.language }),
      ...(parsed.thumbnailUrl !== undefined && { thumbnailUrl: parsed.thumbnailUrl }),
      ...(parsed.previewVideoUrl !== undefined && { previewVideoUrl: parsed.previewVideoUrl }),
      ...(parsed.aiAssistantEnabled !== undefined && { aiAssistantEnabled: parsed.aiAssistantEnabled }),
      ...(parsed.communityEnabled !== undefined && { communityEnabled: parsed.communityEnabled }),
      ...(parsed.learningOutcomes !== undefined && { learningOutcomes: parsed.learningOutcomes }),
      ...(parsed.prerequisites !== undefined && { prerequisites: parsed.prerequisites }),
      ...(parsed.targetAudience !== undefined && { targetAudience: parsed.targetAudience }),
      ...(parsed.estimatedHours !== undefined && { estimatedHours: parsed.estimatedHours }),
      ...(parsed.certificateAvailable !== undefined && { certificateAvailable: parsed.certificateAvailable }),
      ...(parsed.certificateIncludeInstructorLogo !== undefined && {
        certificateIncludeInstructorLogo: parsed.certificateIncludeInstructorLogo,
      }),
      ...(parsed.certificateIncludeOrganizationLogo !== undefined && {
        certificateIncludeOrganizationLogo: parsed.certificateIncludeOrganizationLogo,
      }),
      ...(parsed.certificateLogoKey !== undefined && { certificateLogoKey: parsed.certificateLogoKey }),
      ...(parsed.tags !== undefined && { tags: parsed.tags }),
      ...(parsed.faqs !== undefined && { faqs: parsed.faqs }),
      slug,
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "course.update",
    targetType: "Course",
    targetId: course.id,
    details: { before: { title: existing.title }, after: { title: course.title } },
  });

  // Published-course edits are student-visible: notify enrolled students.
  if (existing.status === "PUBLISHED") {
    const changed: string[] = [];
    if (parsed.description !== undefined && parsed.description !== existing.description) changed.push("course description");
    if (parsed.title !== undefined && parsed.title !== existing.title) changed.push("course details");
    if (parsed.thumbnailUrl !== undefined && parsed.thumbnailUrl !== existing.thumbnailUrl) changed.push("course cover");
    if (parsed.learningOutcomes !== undefined) changed.push("learning outcomes");
    if (changed.length === 0) changed.push("course information");
    notifyStudentsOfCourseUpdate(
      course.id,
      `The instructor updated the ${[...new Set(changed)].join(", ")}.`
    ).catch(console.error);
  }

  return course;
}

export async function submitForReview(input: { courseId: string }) {
  const { userId, user } = await requireInstructorSession();
  const parsed = submitForReviewSchema.parse(input);

  await assertCourseOwner(parsed.courseId, user);

  const course = await db.course.findUnique({ where: { id: parsed.courseId } });
  if (!course || course.deletedAt) throw new Error("NOT_FOUND: Course not found");
  // DRAFT → first publication review; ARCHIVED → republish after unpublish.
  if (course.status !== "DRAFT" && course.status !== "ARCHIVED") {
    throw new Error(`CONFLICT: Cannot submit ${course.status} course for review — must be DRAFT or ARCHIVED`);
  }

  const updated = await db.course.update({
    where: { id: parsed.courseId },
    data: { status: "PENDING_REVIEW" as CourseStatus },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "course.submitForReview",
    targetType: "Course",
    targetId: parsed.courseId,
    details: { from: course.status, to: "PENDING_REVIEW" },
  });

  return updated;
}

export async function publishCourse(input: { courseId: string }) {
  const { userId } = await requireAdminSession();

  const course = await db.course.findUnique({ where: { id: input.courseId } });
  if (!course) throw new Error("NOT_FOUND: Course not found");
  if (course.status !== "PENDING_REVIEW") {
    throw new Error(`CONFLICT: Cannot publish ${course.status} course — must be PENDING_REVIEW`);
  }

  const updated = await db.course.update({
    where: { id: input.courseId },
    data: {
      status: "PUBLISHED" as CourseStatus,
      publishedAt: new Date(),
    },
  });

  await db.instructorProfile.update({
    where: { userId: course.instructorId },
    data: { publishedCourses: { increment: 1 } },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "course.publish",
    targetType: "Course",
    targetId: input.courseId,
    details: { from: "PENDING_REVIEW", to: "PUBLISHED" },
  });

  recomputeInstructorBadges(course.instructorId).catch(console.error);

  return updated;
}

export async function unpublishCourse(input: { courseId: string; reason?: string }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  const userId = session.user.id;

  const course = await db.course.findUnique({ where: { id: input.courseId } });
  if (!course || course.deletedAt) throw new Error("NOT_FOUND: Course not found");
  if (course.status !== "PUBLISHED") {
    throw new Error(`CONFLICT: Cannot unpublish ${course.status} course`);
  }

  // Owner instructors may unpublish their own courses; admins may unpublish any.
  const isOwner = course.instructorId === userId;
  const isAdmin = can(user, "admin.settings.edit");
  if (!isOwner && !isAdmin) throw new Error("FORBIDDEN: Not course owner");

  const updated = await db.course.update({
    where: { id: input.courseId },
    data: { status: "ARCHIVED" as CourseStatus },
  });

  await db.instructorProfile.update({
    where: { userId: course.instructorId },
    data: { publishedCourses: { decrement: 1 } },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "course.unpublish",
    targetType: "Course",
    targetId: input.courseId,
    details: {
      from: "PUBLISHED",
      to: "ARCHIVED",
      reason: input.reason ?? null,
      byOwner: isOwner,
    },
  });

  return updated;
}

/**
 * Soft-deletes a course owned by the requesting instructor.
 *
 * Strategy: soft delete (`deletedAt`) — the row and all related records
 * (enrollments, wallet ledger references, certificates, progress, reviews)
 * are preserved for financial/audit integrity; every discovery and access
 * query filters deleted courses out, so the course disappears from the
 * marketplace, search, homepage, sitemap and the learn experience.
 * Deletion is effectively irreversible for students; only the course owner
 * (or an admin) may perform it.
 */
export async function deleteCourse(input: { courseId: string }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  const userId = session.user.id;

  const course = await db.course.findUnique({ where: { id: input.courseId } });
  if (!course || course.deletedAt) throw new Error("NOT_FOUND: Course not found");

  const isOwner = course.instructorId === userId;
  const isAdmin = can(user, "admin.settings.edit");
  if (!isOwner && !isAdmin) throw new Error("FORBIDDEN: Not course owner");

  const updated = await db.course.update({
    where: { id: input.courseId },
    data: {
      deletedAt: new Date(),
      // A deleted course must not remain publicly visible under any path.
      ...(course.status === "PUBLISHED" && { status: "ARCHIVED" as CourseStatus }),
    },
  });

  if (course.status === "PUBLISHED") {
    await db.instructorProfile.update({
      where: { userId: course.instructorId },
      data: { publishedCourses: { decrement: 1 } },
    }).catch(() => {});
  }

  await createAuditLog({
    actorUserId: userId,
    action: "course.delete",
    targetType: "Course",
    targetId: input.courseId,
    details: {
      title: course.title,
      slug: course.slug,
      softDelete: true,
      enrolledCount: course.enrolledCount,
    },
  });

  return updated;
}

// ─── Read Actions ──────────────────────────────────────

export interface CatalogFilters {
  category?: string;
  level?: string;
  language?: string;
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  search?: string;
  sort?: string;
  limit?: number;
  offset?: number;
}

export type CatalogItemType = "all" | "courses" | "diplomas";

export type CatalogCourseItem = {
  type: "course";
  id: string;
  title: string;
  slug: string;
  description: string;
  price: number | null;
  level: string;
  language: string;
  thumbnailUrl: string | null;
  enrolledCount: number;
  averageRating: number;
  publishedAt: Date | null;
  displayOrder: number | null;
  category: { id: string; name: string; slug: string };
  instructor: {
    id: string;
    name: string;
    username: string | null;
    verified: boolean;
    badgePoints: number;
    badgeTitleKey: string;
  };
};

export type CatalogDiplomaItem = {
  type: "diploma";
  id: string;
  slug: string;
  title: string;
  description: string;
  coverImageUrl: string | null;
  price: number | null;
  pricingPolicy: string;
  publishedAt: Date | null;
  displayOrder: number | null;
  componentCount: number;
  componentSum: number;
  totalEnrolled: number;
  rollupRating: number;
  certificateAvailable: boolean;
  instructor: {
    id: string;
    name: string;
    username: string;
    verified: boolean;
    badgePoints: number;
    badgeTitleKey: string;
  };
};

export type CatalogItem = CatalogCourseItem | CatalogDiplomaItem;

export interface CatalogItemsResult {
  items: CatalogItem[];
  total: number;
  courseCount: number;
  diplomaCount: number;
}

/**
 * Course catalog — courses ONLY. Diplomas are a separate Prisma model
 * (`db.diploma`) and live on their own `/diplomas` browsing page; they can
 * never surface here because this where-clause matches `Course` rows only and
 * no diploma filter parameter is accepted. Proven by
 * `scripts/peer-verification/diploma-catalog-verify.mjs` (direct-query bypass).
 */
export async function getCatalogCourses(filters: CatalogFilters = {}) {
  const {
    category,
    level,
    language,
    minPrice,
    maxPrice,
    minRating,
    search,
    sort = "popular",
    limit = 20,
    offset = 0,
  } = filters;

  const where: Prisma.CourseWhereInput = {
    status: "PUBLISHED",
    deletedAt: null,
  };

  if (category) {
    const cat = await db.category.findUnique({ where: { slug: category }, select: { id: true } });
    if (cat) where.categoryId = cat.id;
  }

  if (level && ["BEGINNER", "INTERMEDIATE", "ADVANCED"].includes(level)) {
    where.level = level as "BEGINNER" | "INTERMEDIATE" | "ADVANCED";
  }

  if (language && ["EN", "AR"].includes(language)) {
    where.language = language as "EN" | "AR";
  }

  if (minPrice !== undefined || maxPrice !== undefined) {
    where.price = {};
    if (minPrice !== undefined) where.price.gte = minPrice;
    if (maxPrice !== undefined) where.price.lte = maxPrice;
  }

  if (minRating !== undefined) {
    where.averageRating = { gte: minRating };
  }

  if (search) {
    where.OR = [
      { title: { contains: search, mode: "insensitive" } },
      { description: { contains: search, mode: "insensitive" } },
    ];
  }

  let orderBy: Prisma.CourseOrderByWithRelationInput;
  switch (sort) {
    case "newest":
      orderBy = { publishedAt: "desc" };
      break;
    case "rating":
      orderBy = { averageRating: "desc" };
      break;
    case "price-low":
      orderBy = { price: "asc" };
      break;
    case "price-high":
      orderBy = { price: "desc" };
      break;
    case "display":
      orderBy = { displayOrder: { nulls: "last", sort: "asc" } };
      break;
    case "popular":
    default:
      orderBy = { enrolledCount: "desc" };
      break;
  }

  const [courses, total] = await Promise.all([
    db.course.findMany({
      where,
      orderBy,
      take: limit,
      skip: offset,
      select: {
        id: true, title: true, slug: true, description: true, price: true, level: true, language: true,
        thumbnailUrl: true, enrolledCount: true, averageRating: true, publishedAt: true, displayOrder: true,
        category: { select: { id: true, name: true, slug: true } },
        instructor: {
          select: { id: true, name: true, username: true, instructorProfile: { select: { verified: true } } },
        },
      },
    }),
    db.course.count({ where }),
  ]);

  const { getInstructorBadgePointsMap, titleKeyForPoints } = await import(
    "@/lib/services/badges"
  );
  const instructorIds = [...new Set(courses.map((c) => c.instructor.id))];
  const pointsMap = await getInstructorBadgePointsMap(instructorIds);
  const enrichedCourses = courses.map((c) => {
    const points = pointsMap.get(c.instructor.id) ?? 0;
    return {
      ...c,
      instructor: {
        ...c.instructor,
        verified: c.instructor.instructorProfile?.verified ?? false,
        badgePoints: points,
        badgeTitleKey: titleKeyForPoints(points),
      },
    };
  });

  return { courses: enrichedCourses, total, limit, offset };
}

export async function getCatalogCategories() {
  return db.category.findMany({
    orderBy: { sortOrder: "asc" },
    include: { _count: { select: { courses: true } } },
  });
}

export async function getCatalogItems(
  filters: CatalogFilters & { type?: CatalogItemType } = {}
): Promise<CatalogItemsResult> {
  const { type = "all", ...rest } = filters;

  const fetchCourses = type === "all" || type === "courses";
  const fetchDiplomas = type === "all" || type === "diplomas";

  const [courseResult, diplomaResult] = await Promise.all([
    fetchCourses ? getCatalogCourses(rest) : Promise.resolve({ courses: [], total: 0 }),
    fetchDiplomas
      ? import("@/actions/diploma").then((m) =>
          m.getCatalogDiplomas({
            search: rest.search,
            category: rest.category,
            sort: rest.sort === "popular" ? "popular" : rest.sort === "newest" ? "newest" : rest.sort === "rating" ? "rating" : rest.sort === "price-low" ? "price-low" : rest.sort === "price-high" ? "price-high" : rest.sort === "display" ? "display" : "newest",
            limit: rest.limit ?? 50,
            offset: rest.offset ?? 0,
          })
        )
      : Promise.resolve({ diplomas: [], total: 0 }),
  ]);

  const courseItems: CatalogCourseItem[] = courseResult.courses.map((c) => ({
    type: "course" as const,
    id: c.id,
    title: c.title,
    slug: c.slug,
    description: c.description,
    price: c.price != null ? Number(c.price) : null,
    level: c.level,
    language: c.language,
    thumbnailUrl: c.thumbnailUrl,
    enrolledCount: c.enrolledCount,
    averageRating: Number(c.averageRating),
    publishedAt: c.publishedAt ?? null,
    displayOrder: c.displayOrder ?? null,
    category: c.category,
    instructor: {
      id: c.instructor.id,
      name: c.instructor.name,
      username: c.instructor.username,
      verified: c.instructor.verified ?? false,
      badgePoints: c.instructor.badgePoints ?? 0,
      badgeTitleKey: c.instructor.badgeTitleKey ?? "",
    },
  }));

  const diplomaItems: CatalogDiplomaItem[] = diplomaResult.diplomas.map((d) => ({
    type: "diploma" as const,
    id: d.id,
    slug: d.slug,
    title: d.title,
    description: d.description,
    coverImageUrl: d.coverImageUrl,
    price: d.price != null ? Number(d.price) : null,
    pricingPolicy: d.pricingPolicy,
    publishedAt: d.publishedAt,
    displayOrder: d.displayOrder ?? null,
    componentCount: d.componentCount,
    componentSum: d.componentSum,
    totalEnrolled: d.totalEnrolled,
    rollupRating: d.rollupRating,
    certificateAvailable: d.certificateAvailable,
    instructor: {
      id: d.instructor.id,
      name: d.instructor.name,
      username: d.instructor.username,
      verified: d.instructor.verified,
      badgePoints: d.instructor.badgePoints,
      badgeTitleKey: d.instructor.badgeTitleKey ?? "",
    },
  }));

  let items = [...courseItems, ...diplomaItems];

  if (rest.sort === "newest") {
    items.sort((a, b) => (b.publishedAt?.getTime() ?? 0) - (a.publishedAt?.getTime() ?? 0));
  } else if (rest.sort === "rating") {
    items.sort((a, b) => {
      const aRating = a.type === "course" ? a.averageRating : a.rollupRating;
      const bRating = b.type === "course" ? b.averageRating : b.rollupRating;
      return bRating - aRating;
    });
  } else if (rest.sort === "price-low") {
    items.sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity));
  } else if (rest.sort === "price-high") {
    items.sort((a, b) => (b.price ?? -Infinity) - (a.price ?? -Infinity));
  } else if (rest.sort === "display") {
    items.sort((a, b) => (a.displayOrder ?? Infinity) - (b.displayOrder ?? Infinity));
  } else {
    items.sort((a, b) => {
      const aCount = a.type === "course" ? a.enrolledCount : a.totalEnrolled;
      const bCount = b.type === "course" ? b.enrolledCount : b.totalEnrolled;
      return bCount - aCount;
    });
  }

  return {
    items,
    total: courseResult.total + diplomaResult.total,
    courseCount: courseResult.total,
    diplomaCount: diplomaResult.total,
  };
}

export async function getCourseBySlug(slug: string) {
  const course = await db.course.findUnique({
    where: { slug, status: "PUBLISHED", deletedAt: null },
    include: {
      category: { select: { id: true, name: true, slug: true } },
      instructor: {
        select: {
          id: true,
          name: true,
          username: true,
          avatarUrl: true,
          instructorProfile: {
            select: {
              verified: true,
              bio: true,
              experience: true,
              organization: { select: { id: true, name: true, slug: true, logoUrl: true } },
            },
          },
        },
      },
      modules: {
        orderBy: { sortOrder: "asc" },
        include: {
          lessons: {
            orderBy: { sortOrder: "asc" },
            select: { id: true, title: true, type: true, isPreview: true, videoDurationSec: true, sortOrder: true },
          },
        },
      },
      reviews: {
        orderBy: { createdAt: "desc" },
        take: 20,
        include: {
          user: { select: { id: true, name: true, avatarUrl: true } },
        },
      },
      coInstructors: {
        orderBy: { sortOrder: "asc" },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              username: true,
              avatarUrl: true,
              instructorProfile: {
                select: {
                  verified: true,
                  bio: true,
                  experience: true,
                },
              },
            },
          },
        },
      },
    },
  });
  if (!course || course.deletedAt) return null;

  const { getInstructorBadgePointsMap, titleKeyForPoints } = await import(
    "@/lib/services/badges"
  );
  const allInstructorIds = [course.instructor.id, ...course.coInstructors.map((ci) => ci.user.id)];
  const pointsMap = await getInstructorBadgePointsMap(allInstructorIds);
  const points = pointsMap.get(course.instructor.id) ?? 0;

  return {
    ...course,
    faqs: (course.faqs ?? []) as { question: string; answer: string }[],
    instructor: {
      ...course.instructor,
      verified: course.instructor.instructorProfile?.verified ?? false,
      bio: course.instructor.instructorProfile?.bio ?? null,
      experience: course.instructor.instructorProfile?.experience ?? null,
      organization: course.instructor.instructorProfile?.organization ?? null,
      badgePoints: points,
      badgeTitleKey: titleKeyForPoints(points),
    },
    coInstructors: course.coInstructors.map((ci) => ({
      id: ci.user.id,
      name: ci.user.name,
      username: ci.user.username,
      avatarUrl: ci.user.avatarUrl,
      verified: ci.user.instructorProfile?.verified ?? false,
      bio: ci.user.instructorProfile?.bio ?? null,
      experience: ci.user.instructorProfile?.experience ?? null,
      role: ci.role,
      badgePoints: pointsMap.get(ci.user.id) ?? 0,
      badgeTitleKey: titleKeyForPoints(pointsMap.get(ci.user.id) ?? 0),
    })),
  };
}

export async function getRelatedCourses(courseId: string, limit: number = 4) {
  const course = await db.course.findUnique({
    where: { id: courseId },
    select: { categoryId: true },
  });
  if (!course) return [];

  const sameCategory = await db.course.findMany({
    where: { status: "PUBLISHED", deletedAt: null, categoryId: course.categoryId, id: { not: courseId } },
    orderBy: { enrolledCount: "desc" },
    take: limit,
    select: {
      id: true, title: true, slug: true, thumbnailUrl: true, price: true, level: true, language: true,
      enrolledCount: true, averageRating: true, description: true,
      category: { select: { id: true, name: true, slug: true } },
      instructor: {
        select: { id: true, name: true, username: true, instructorProfile: { select: { verified: true } } },
      },
    },
  });

  let courses = sameCategory;
  if (courses.length < limit) {
    const picked = new Set(courses.map((c) => c.id));
    const fill = await db.course.findMany({
      where: {
        status: "PUBLISHED",
        deletedAt: null,
        id: { notIn: [courseId, ...picked] },
      },
      orderBy: { enrolledCount: "desc" },
      take: limit - courses.length,
      select: {
        id: true, title: true, slug: true, thumbnailUrl: true, price: true, level: true, language: true,
        enrolledCount: true, averageRating: true, description: true,
        category: { select: { id: true, name: true, slug: true } },
        instructor: {
          select: { id: true, name: true, username: true, instructorProfile: { select: { verified: true } } },
        },
      },
    });
    courses = [...courses, ...fill];
  }

  const { getInstructorBadgePointsMap, titleKeyForPoints } = await import(
    "@/lib/services/badges"
  );
  const instructorIds = [...new Set(courses.map((c) => c.instructor.id))];
  const pointsMap = await getInstructorBadgePointsMap(instructorIds);

  return courses.map((c) => ({
    ...c,
    price: Number(c.price ?? 0),
    averageRating: Number(c.averageRating ?? 0),
    instructor: {
      ...c.instructor,
      verified: c.instructor.instructorProfile?.verified ?? false,
      badgePoints: pointsMap.get(c.instructor.id) ?? 0,
      badgeTitleKey: titleKeyForPoints(pointsMap.get(c.instructor.id) ?? 0),
    },
  }));
}

export async function getCoursesByInstructor(instructorId: string) {
  // Public instructor-page read: only published, non-deleted courses and
  // public-facing fields are exposed. Draft review/feature toggles stay private.
  const courses = await db.course.findMany({
    where: { instructorId, status: "PUBLISHED", deletedAt: null },
    orderBy: { createdAt: "desc" },
    select: {
      id: true, title: true, slug: true, enrolledCount: true, averageRating: true,
      price: true, createdAt: true,
    },
  });

  return courses.map((c) => ({ ...c, price: c.price != null ? Number(c.price) : null }));
}

export async function getReviewStats(courseId: string) {
  const stats = await db.courseReview.groupBy({
    by: ["rating"],
    where: { courseId },
    _count: true,
  });

  const total = stats.reduce((sum, s) => sum + s._count, 0);
  const distribution = [5, 4, 3, 2, 1].map((rating) => {
    const found = stats.find((s) => s.rating === rating);
    return { rating, count: found?._count ?? 0 };
  });

  return { total, distribution };
}

export async function submitCourseReview(input: {
  courseId: string;
  rating: number;
  comment?: string;
}) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const userId = session.user.id;

  if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5) {
    throw new Error("INVALID_RATING: Rating must be between 1 and 5");
  }
  const comment = typeof input.comment === "string" ? input.comment.trim() : null;
  if (comment && comment.length > 1000) {
    throw new Error("INVALID_COMMENT: Comment cannot exceed 1000 characters");
  }

  const course = await db.course.findUnique({ where: { id: input.courseId } });
  if (!course || course.status !== "PUBLISHED") throw new Error("NOT_FOUND: Course not found");

  const enrollment = await db.enrollment.findUnique({
    where: { userId_courseId: { userId, courseId: input.courseId } },
    select: { id: true },
  });
  if (!enrollment) throw new Error("FORBIDDEN: Must be enrolled in the course to review it");

  const existing = await db.courseReview.findUnique({
    where: { courseId_userId: { courseId: input.courseId, userId } },
    select: { id: true },
  });
  if (existing) throw new Error("CONFLICT: You have already reviewed this course");

  const review = await db.courseReview.create({
    data: { courseId: input.courseId, userId, rating: input.rating, comment },
  });

  const agg = await db.courseReview.aggregate({
    where: { courseId: input.courseId },
    _avg: { rating: true },
  });
  await db.course.update({
    where: { id: input.courseId },
    data: { averageRating: agg._avg.rating ?? 0 },
  });

  const instructorAgg = await db.courseReview.aggregate({
    where: { course: { instructorId: course.instructorId } },
    _avg: { rating: true },
  });
  await db.instructorProfile.update({
    where: { userId: course.instructorId },
    data: { averageRating: instructorAgg._avg.rating ?? 0 },
  });

  recomputeInstructorBadges(course.instructorId).catch(console.error);

  return review;
}

export async function toggleCourseAiAssistant(courseId: string, enabled: boolean) {
  const { userId, user } = await requireInstructorSession();
  await assertCourseOwner(courseId, user);

  if (enabled) {
    const courseCheck = await db.course.findUnique({
      where: { id: courseId },
      select: { price: true },
    });
    const coursePrice = Number(courseCheck?.price ?? 0);
    if (coursePrice < 200) {
      throw new Error("FORBIDDEN: AI assistant requires a course price of at least 200 LE");
    }
  }

  const course = await db.course.update({
    where: { id: courseId },
    data: { aiAssistantEnabled: enabled },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "course.update",
    targetType: "Course",
    targetId: courseId,
    details: { field: "aiAssistantEnabled", before: !enabled, after: enabled },
  });

  return course;
}

export async function toggleCourseCommunity(courseId: string, enabled: boolean) {
  const { userId, user } = await requireInstructorSession();
  await assertCourseOwner(courseId, user);

  const course = await db.course.update({
    where: { id: courseId },
    data: { communityEnabled: enabled },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "course.update",
    targetType: "Course",
    targetId: courseId,
    details: { field: "communityEnabled", before: !enabled, after: enabled },
  });

  return course;
}

export async function getCourseForInstructor(courseId: string) {
  const { user } = await requireInstructorSession();
  await assertCourseOwner(courseId, user);

  const course = await db.course.findUnique({
    where: { id: courseId },
    include: {
      category: { select: { id: true, name: true, slug: true } },
      _count: { select: { modules: true, enrollments: true, reviews: true } },
    },
  });

  if (!course) throw new Error("NOT_FOUND: Course not found");
  return {
    ...course,
    price: course.price ? Number(course.price) : 0,
    averageRating: course.averageRating ? Number(course.averageRating) : null,
  };
}

export async function getPreviewLesson(slug: string, lessonId: string) {
  try {
    return await loadPreviewLesson(slug, lessonId);
  } catch {
    return null;
  }
}
