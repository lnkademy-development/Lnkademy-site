"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { can, getUserWithRoles, type UserWithRoles } from "@/lib/authorization";
import { createAuditLog } from "@/lib/services/audit";
import { recomputeInstructorBadges } from "@/lib/services/badges";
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
  if (existing.status === "PUBLISHED") {
    throw new Error("CONFLICT: Cannot edit a published course — unpublish first");
  }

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

  return course;
}

export async function submitForReview(input: { courseId: string }) {
  const { userId, user } = await requireInstructorSession();
  const parsed = submitForReviewSchema.parse(input);

  await assertCourseOwner(parsed.courseId, user);

  const course = await db.course.findUnique({ where: { id: parsed.courseId } });
  if (!course) throw new Error("NOT_FOUND: Course not found");
  if (course.status !== "DRAFT") {
    throw new Error(`CONFLICT: Cannot submit ${course.status} course for review — must be DRAFT`);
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
    details: { from: "DRAFT", to: "PENDING_REVIEW" },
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
  const { userId } = await requireAdminSession();

  const course = await db.course.findUnique({ where: { id: input.courseId } });
  if (!course) throw new Error("NOT_FOUND: Course not found");
  if (course.status !== "PUBLISHED") {
    throw new Error(`CONFLICT: Cannot unpublish ${course.status} course`);
  }

  const updated = await db.course.update({
    where: { id: input.courseId },
    data: { status: "ARCHIVED" as CourseStatus },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "course.unpublish",
    targetType: "Course",
    targetId: input.courseId,
    details: { from: "PUBLISHED", to: "ARCHIVED", reason: input.reason ?? null },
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
        thumbnailUrl: true, enrolledCount: true, averageRating: true, publishedAt: true,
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

export async function getCourseBySlug(slug: string) {
  const course = await db.course.findUnique({
    where: { slug },
    include: {
      category: { select: { id: true, name: true, slug: true } },
      instructor: {
        select: {
          id: true,
          name: true,
          username: true,
          avatarUrl: true,
          instructorProfile: { select: { verified: true } },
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
    },
  });
  if (!course) return null;

  const { getInstructorBadgePointsMap, titleKeyForPoints } = await import(
    "@/lib/services/badges"
  );
  const pointsMap = await getInstructorBadgePointsMap([course.instructor.id]);
  const points = pointsMap.get(course.instructor.id) ?? 0;

  return {
    ...course,
    faqs: (course.faqs ?? []) as { question: string; answer: string }[],
    instructor: {
      ...course.instructor,
      verified: course.instructor.instructorProfile?.verified ?? false,
      badgePoints: points,
      badgeTitleKey: titleKeyForPoints(points),
    },
  };
}

export async function getRelatedCourses(courseId: string, limit: number = 4) {
  const course = await db.course.findUnique({
    where: { id: courseId },
    select: { categoryId: true },
  });
  if (!course) return [];

  const sameCategory = await db.course.findMany({
    where: { status: "PUBLISHED", categoryId: course.categoryId, id: { not: courseId } },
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
  return db.course.findMany({
    where: { instructorId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true, title: true, slug: true, status: true, enrolledCount: true, averageRating: true,
      price: true, isFeatured: true, aiAssistantEnabled: true, communityEnabled: true, createdAt: true,
    },
  });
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

  recomputeInstructorBadges(course.instructorId).catch(console.error);

  return review;
}

export async function toggleCourseAiAssistant(courseId: string, enabled: boolean) {
  const { userId, user } = await requireInstructorSession();
  await assertCourseOwner(courseId, user);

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
  return course;
}
