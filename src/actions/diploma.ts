"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { can, getUserWithRoles, type UserWithRoles } from "@/lib/authorization";
import { createWalletEntryTx, settleCourseCommissionInTx } from "@/lib/services/wallet";
import { resolveTransactionCommission } from "@/lib/services/commission";
import { getReferralInstructorId, clearReferralCookie } from "@/lib/services/referral";
import {
  clearAffiliateCookie,
  creditAffiliateCommission,
  resolveAffiliateAttribution,
} from "@/lib/services/affiliate";
import { createAuditLog } from "@/lib/services/audit";
import { createNotification } from "@/lib/services/notification";
import { recomputeInstructorBadges } from "@/lib/services/badges";
import { getNumberSetting } from "@/lib/services/settings";
import { isFeatureEnabled } from "@/lib/services/feature-flags";
import { generateSlug } from "@/lib/slug";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { enqueueRecommendationRecompute } from "@/lib/queue";
import {
  createDiplomaSchema,
  updateDiplomaSchema,
  diplomaIdSchema,
  purchaseDiplomaSchema,
  type CreateDiplomaInput,
  type UpdateDiplomaInput,
} from "@/lib/validations/diploma";
import { computeEnrollmentProgressForUser } from "@/lib/services/enrollment-progress";
import type { DiplomaPricingPolicy, DiplomaStatus, Prisma } from "@prisma/client";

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

async function requireStudentSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "enrollment.create")) throw new Error("FORBIDDEN: Student role required");
  return { userId: session.user.id, user };
}

// ─── Ownership & Validation Helpers ────────────────────

async function assertDiplomaOwner(diplomaId: string, user: UserWithRoles): Promise<void> {
  const diploma = await db.diploma.findUnique({
    where: { id: diplomaId },
    select: { instructorId: true },
  });
  if (!diploma) throw new Error("NOT_FOUND: Diploma not found");

  const isOwner = diploma.instructorId === user.id;
  const isAdmin = can(user, "admin.settings.edit");
  if (!isOwner && !isAdmin) throw new Error("FORBIDDEN: Not diploma owner");
}

async function ensureUniqueDiplomaSlug(baseSlug: string): Promise<string> {
  let candidate = baseSlug;
  let counter = 2;
  while (true) {
    const existing = await db.diploma.findUnique({
      where: { slug: candidate },
      select: { id: true },
    });
    if (!existing) return candidate;
    candidate = `${baseSlug}-${counter}`;
    counter++;
  }
}

interface DiplomaComponent {
  id: string;
  price: Prisma.Decimal | null;
}

/**
 * Every component must belong to the same instructor and be PUBLISHED.
 * Returns the validated courses (kept in input order).
 */
async function validateDiplomaComponents(
  courseIds: string[],
  instructorId: string
): Promise<DiplomaComponent[]> {
  const courses = await db.course.findMany({
    where: { id: { in: courseIds } },
    select: { id: true, title: true, instructorId: true, status: true, price: true },
  });

  const byId = new Map(courses.map((c) => [c.id, c]));
  const ordered: DiplomaComponent[] = [];

  for (const id of courseIds) {
    const course = byId.get(id);
    if (!course) throw new Error(`NOT_FOUND: Course ${id} not found`);
    if (course.instructorId !== instructorId) {
      throw new Error(`FORBIDDEN: Diploma components must be your own courses — "${course.title}" is not yours`);
    }
    if (course.status !== "PUBLISHED") {
      throw new Error(`CONFLICT: Diploma components must be PUBLISHED courses — "${course.title}" is ${course.status}`);
    }
    ordered.push({ id: course.id, price: course.price });
  }

  return ordered;
}

/**
 * A bundle must never cost more than the sum of its components.
 * price === null means the diploma is free (a gift) — always allowed.
 */
function assertDiplomaPriceValid(price: number | null | undefined, components: DiplomaComponent[]): void {
  if (price === null || price === undefined) return;
  const componentSum = components.reduce((sum, c) => sum + Number(c.price ?? 0), 0);
  if (price > componentSum) {
    throw new Error(
      `CONFLICT: Diploma price (${price} EGP) exceeds the sum of its components (${componentSum} EGP)`
    );
  }
}

// ─── CRUD Actions ──────────────────────────────────────

export async function createDiploma(input: CreateDiplomaInput) {
  const { userId } = await requireInstructorSession();
  const parsed = createDiplomaSchema.parse(input);

  const components = await validateDiplomaComponents(parsed.courseIds, userId);
  assertDiplomaPriceValid(parsed.price, components);

  const slug = await ensureUniqueDiplomaSlug(generateSlug(parsed.title));

  const diploma = await db.diploma.create({
    data: {
      title: parsed.title,
      slug,
      description: parsed.description,
      coverImageUrl: parsed.coverImageUrl ?? null,
      instructorId: userId,
      price: parsed.price ?? null,
      pricingPolicy: parsed.pricingPolicy as DiplomaPricingPolicy,
      status: "DRAFT",
      certificateAvailable: parsed.certificateAvailable ?? true,
      courses: {
        create: parsed.courseIds.map((courseId, index) => ({ courseId, sortOrder: index })),
      },
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "diploma.create",
    targetType: "Diploma",
    targetId: diploma.id,
    details: { title: parsed.title, slug, courseIds: parsed.courseIds },
  });

  return diploma;
}

export async function updateDiploma(input: UpdateDiplomaInput) {
  const { userId, user } = await requireInstructorSession();
  const parsed = updateDiplomaSchema.parse(input);

  await assertDiplomaOwner(parsed.id, user);

  const existing = await db.diploma.findUnique({
    where: { id: parsed.id },
    include: { courses: { select: { courseId: true } } },
  });
  if (!existing) throw new Error("NOT_FOUND: Diploma not found");
  if (existing.status === "PUBLISHED") {
    throw new Error("CONFLICT: Cannot edit a published diploma — unpublish first");
  }

  let slug = existing.slug;
  if (parsed.title && parsed.title !== existing.title) {
    slug = await ensureUniqueDiplomaSlug(generateSlug(parsed.title));
  }

  const nextCourseIds = parsed.courseIds ?? existing.courses.map((c) => c.courseId);
  const components = await validateDiplomaComponents(nextCourseIds, existing.instructorId);
  assertDiplomaPriceValid(
    parsed.price !== undefined ? parsed.price : existing.price !== null ? Number(existing.price) : null,
    components
  );

  const diploma = await db.$transaction(async (tx) => {
    if (parsed.courseIds) {
      await tx.diplomaCourse.deleteMany({ where: { diplomaId: parsed.id } });
      await tx.diplomaCourse.createMany({
        data: parsed.courseIds.map((courseId, index) => ({ diplomaId: parsed.id, courseId, sortOrder: index })),
      });
    }

    return tx.diploma.update({
      where: { id: parsed.id },
      data: {
        ...(parsed.title !== undefined && { title: parsed.title }),
        ...(parsed.description !== undefined && { description: parsed.description }),
        ...(parsed.coverImageUrl !== undefined && { coverImageUrl: parsed.coverImageUrl }),
        ...(parsed.price !== undefined && { price: parsed.price }),
        ...(parsed.pricingPolicy !== undefined && { pricingPolicy: parsed.pricingPolicy }),
        ...(parsed.certificateAvailable !== undefined && { certificateAvailable: parsed.certificateAvailable }),
        ...(parsed.certificateIncludeInstructorLogo !== undefined && {
          certificateIncludeInstructorLogo: parsed.certificateIncludeInstructorLogo,
        }),
        ...(parsed.certificateIncludeOrganizationLogo !== undefined && {
          certificateIncludeOrganizationLogo: parsed.certificateIncludeOrganizationLogo,
        }),
        ...(parsed.certificateLogoKey !== undefined && { certificateLogoKey: parsed.certificateLogoKey }),
        slug,
      },
    });
  });

  await createAuditLog({
    actorUserId: userId,
    action: "diploma.update",
    targetType: "Diploma",
    targetId: diploma.id,
    details: { before: { title: existing.title }, after: { title: diploma.title } },
  });

  return diploma;
}

export async function deleteDiploma(input: { diplomaId: string }) {
  const { userId, user } = await requireInstructorSession();
  const parsed = diplomaIdSchema.parse(input);

  await assertDiplomaOwner(parsed.diplomaId, user);

  const diploma = await db.diploma.findUnique({ where: { id: parsed.diplomaId } });
  if (!diploma) throw new Error("NOT_FOUND: Diploma not found");
  if (diploma.status !== "DRAFT") {
    throw new Error(`CONFLICT: Only DRAFT diplomas can be deleted — status is ${diploma.status}`);
  }

  await db.diploma.delete({ where: { id: parsed.diplomaId } });

  await createAuditLog({
    actorUserId: userId,
    action: "diploma.delete",
    targetType: "Diploma",
    targetId: parsed.diplomaId,
    details: { title: diploma.title },
  });

  return { deleted: true };
}

// ─── Lifecycle Actions (mirror course publish gates) ───

export async function submitDiplomaForReview(input: { diplomaId: string }) {
  const { userId, user } = await requireInstructorSession();
  const parsed = diplomaIdSchema.parse(input);

  await assertDiplomaOwner(parsed.diplomaId, user);

  const diploma = await db.diploma.findUnique({
    where: { id: parsed.diplomaId },
    include: { courses: { select: { courseId: true } } },
  });
  if (!diploma) throw new Error("NOT_FOUND: Diploma not found");
  if (diploma.status !== "DRAFT") {
    throw new Error(`CONFLICT: Cannot submit ${diploma.status} diploma for review — must be DRAFT`);
  }

  const components = await validateDiplomaComponents(
    diploma.courses.map((c) => c.courseId),
    diploma.instructorId
  );
  assertDiplomaPriceValid(diploma.price !== null ? Number(diploma.price) : null, components);

  const updated = await db.diploma.update({
    where: { id: parsed.diplomaId },
    data: { status: "PENDING_REVIEW" as DiplomaStatus },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "diploma.submitForReview",
    targetType: "Diploma",
    targetId: parsed.diplomaId,
    details: { from: "DRAFT", to: "PENDING_REVIEW" },
  });

  return updated;
}

export async function publishDiploma(input: { diplomaId: string }) {
  const { userId } = await requireAdminSession();

  const diploma = await db.diploma.findUnique({
    where: { id: input.diplomaId },
    include: { courses: { select: { courseId: true } } },
  });
  if (!diploma) throw new Error("NOT_FOUND: Diploma not found");
  if (diploma.status !== "PENDING_REVIEW") {
    throw new Error(`CONFLICT: Cannot publish ${diploma.status} diploma — must be PENDING_REVIEW`);
  }

  // Authoritative gate: components still PUBLISHED + owned, price within sum.
  const components = await validateDiplomaComponents(
    diploma.courses.map((c) => c.courseId),
    diploma.instructorId
  );
  assertDiplomaPriceValid(diploma.price !== null ? Number(diploma.price) : null, components);

  const updated = await db.diploma.update({
    where: { id: input.diplomaId },
    data: { status: "PUBLISHED" as DiplomaStatus, publishedAt: new Date() },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "diploma.publish",
    targetType: "Diploma",
    targetId: input.diplomaId,
    details: { from: "PENDING_REVIEW", to: "PUBLISHED" },
  });

  await createNotification({
    userId: diploma.instructorId,
    type: "diploma_published",
    title: "Diploma Published",
    body: `Your diploma "${diploma.title}" is now live.`,
    link: `/diplomas/${diploma.slug}`,
  });

  return updated;
}

export async function unpublishDiploma(input: { diplomaId: string; reason?: string }) {
  const { userId } = await requireAdminSession();

  const diploma = await db.diploma.findUnique({ where: { id: input.diplomaId } });
  if (!diploma) throw new Error("NOT_FOUND: Diploma not found");
  if (diploma.status !== "PUBLISHED") {
    throw new Error(`CONFLICT: Cannot unpublish ${diploma.status} diploma`);
  }

  const updated = await db.diploma.update({
    where: { id: input.diplomaId },
    data: { status: "ARCHIVED" as DiplomaStatus },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "diploma.unpublish",
    targetType: "Diploma",
    targetId: input.diplomaId,
    details: { from: "PUBLISHED", to: "ARCHIVED", reason: input.reason ?? null },
  });

  return updated;
}

// ─── Public: Read Actions ──────────────────────────────

export async function getDiplomaBySlug(slug: string) {
  if (!(await isFeatureEnabled("diplomas"))) return null;
  const diploma = await db.diploma.findUnique({
    where: { slug },
    include: {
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
      courses: {
        orderBy: { sortOrder: "asc" },
        include: {
          course: {
            select: {
              id: true,
              title: true,
              slug: true,
              description: true,
              thumbnailUrl: true,
              price: true,
              level: true,
              language: true,
              enrolledCount: true,
              averageRating: true,
            },
          },
        },
      },
    },
  });

  if (!diploma) return null;
  if (diploma.status !== "PUBLISHED") return null;

  const badgeData = await getInstructorBadgeData(diploma.instructorId);

  return {
    ...diploma,
    price: diploma.price != null ? Number(diploma.price) : null,
    courses: diploma.courses.map((dc) => ({
      ...dc,
      course: {
        ...dc.course,
        price: dc.course.price != null ? Number(dc.course.price) : null,
      },
    })),
    instructor: {
      ...diploma.instructor,
      verified: diploma.instructor.instructorProfile?.verified ?? false,
      bio: diploma.instructor.instructorProfile?.bio ?? null,
      experience: diploma.instructor.instructorProfile?.experience ?? null,
      organization: diploma.instructor.instructorProfile?.organization ?? null,
      badgePoints: badgeData.points,
      badgeTitleKey: badgeData.titleKey,
    },
  };
}

async function getInstructorBadgeData(instructorId: string) {
  const { getInstructorBadgePointsMap, titleKeyForPoints } = await import("@/lib/services/badges");
  const pointsMap = await getInstructorBadgePointsMap([instructorId]);
  const points = pointsMap.get(instructorId) ?? 0;
  return { points, titleKey: titleKeyForPoints(points) };
}

export async function getDiplomasForInstructor() {
  const { userId } = await requireInstructorSession();
  return db.diploma.findMany({
    where: { instructorId: userId },
    orderBy: { createdAt: "desc" },
    include: {
      _count: { select: { courses: true } },
    },
  });
}

export async function getMyPublishedCoursesForDiploma() {
  const { userId } = await requireInstructorSession();
  const courses = await db.course.findMany({
    where: { instructorId: userId, status: "PUBLISHED" },
    orderBy: { title: "asc" },
    select: {
      id: true,
      title: true,
      slug: true,
      price: true,
      enrolledCount: true,
      averageRating: true,
    },
  });
  return courses.map((c) => ({
    id: c.id,
    title: c.title,
    slug: c.slug,
    price: c.price === null ? null : Number(c.price),
    enrolledCount: c.enrolledCount,
    averageRating: c.averageRating,
  }));
}

export async function getDiplomaForInstructorEdit(diplomaId: string) {
  const { userId, user } = await requireInstructorSession();
  await assertDiplomaOwner(diplomaId, user);
  const diploma = await db.diploma.findUnique({
    where: { id: diplomaId },
    include: { courses: { orderBy: { sortOrder: "asc" }, select: { courseId: true } } },
  });
  if (!diploma) throw new Error("NOT_FOUND: Diploma not found");
  if (diploma.instructorId !== userId && !can(user, "admin.settings.edit")) {
    throw new Error("FORBIDDEN: Not diploma owner");
  }
  return {
    ...diploma,
    price: diploma.price != null ? Number(diploma.price) : null,
    courseIds: diploma.courses.map((c) => c.courseId),
  };
}

export async function getMyDiplomaEnrollments() {
  const { userId } = await requireStudentSession();
  return db.enrollment.findMany({
    where: { userId, diplomaId: { not: null } },
    distinct: ["diplomaId"],
    include: {
      diploma: {
        select: {
          id: true,
          slug: true,
          title: true,
          coverImageUrl: true,
        },
      },
    },
    orderBy: { enrolledAt: "desc" },
  });
}

export async function getMyDiplomaEnrollmentsWithCourses() {
  const { userId } = await requireStudentSession();

  const diplomaEnrollments = await db.enrollment.findMany({
    where: { userId, diplomaId: { not: null } },
    distinct: ["diplomaId"],
    include: {
      diploma: {
        select: {
          id: true,
          slug: true,
          title: true,
          coverImageUrl: true,
          description: true,
          courses: {
            select: {
              courseId: true,
              sortOrder: true,
              course: {
                select: {
                  id: true,
                  title: true,
                  slug: true,
                  thumbnailUrl: true,
                },
              },
            },
            orderBy: { sortOrder: "asc" },
          },
        },
      },
    },
    orderBy: { enrolledAt: "desc" },
  });

  const result = await Promise.all(
    diplomaEnrollments.map(async (enrollment) => {
      const diploma = enrollment.diploma;
      if (!diploma) return null;

      const courseIds = diploma.courses.map((dc) => dc.courseId);
      const [courseEnrollments, progressMap] = await Promise.all([
        db.enrollment.findMany({
          where: { userId, courseId: { in: courseIds } },
          select: {
            courseId: true,
            status: true,
          },
        }),
        computeEnrollmentProgressForUser(userId, courseIds),
      ]);

      const enrollmentMap = new Map(
        courseEnrollments.map((ce) => [ce.courseId, ce]),
      );

      const courses = diploma.courses.map((dc) => {
        const ce = enrollmentMap.get(dc.courseId);
        return {
          ...dc.course,
          sortOrder: dc.sortOrder,
          enrolled: !!ce,
          status: ce?.status ?? null,
          progressPercent: progressMap.get(dc.courseId) ?? 0,
        };
      });

      const completedCount = courses.filter(
        (c) => c.status === "COMPLETED",
      ).length;

      const averageProgress = courses.length > 0
        ? Math.round(courses.reduce((sum, c) => sum + c.progressPercent, 0) / courses.length)
        : 0;

      return {
        id: enrollment.id,
        enrolledAt: enrollment.enrolledAt,
        diploma: {
          id: diploma.id,
          slug: diploma.slug,
          title: diploma.title,
          coverImageUrl: diploma.coverImageUrl,
          description: diploma.description,
          totalCourses: courses.length,
          completedCourses: completedCount,
          averageProgress,
          courses,
        },
      };
    }),
  );

  return result.filter(Boolean);
}

export async function isEnrolledInDiploma(diplomaId: string): Promise<boolean> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) return false;
  const count = await db.enrollment.count({
    where: { userId: session.user.id, diplomaId },
  });
  return count > 0;
}

// ─── Catalog: PUBLISHED diplomas with component summary ───
export interface DiplomaCatalogFilters {
  search?: string;
  /** Category slug — matches a diploma when any of its component courses is in the category. */
  category?: string;
  instructorId?: string;
  /** Free-text instructor name/username search. */
  instructor?: string;
  sort?: "newest" | "popular" | "rating" | "price-low" | "price-high" | "title" | "display";
  limit?: number;
  offset?: number;
}

function sortDiplomas<T extends { publishedAt: Date | null; title: string; price: number | null; totalEnrolled: number; rollupRating: number; displayOrder?: number | null }>(
  items: T[],
  sort: NonNullable<DiplomaCatalogFilters["sort"]>,
) {
  const sorted = [...items];
  switch (sort) {
    case "title":
      sorted.sort((a, b) => a.title.localeCompare(b.title));
      break;
    case "price-low":
      sorted.sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity));
      break;
    case "price-high":
      sorted.sort((a, b) => (b.price ?? -Infinity) - (a.price ?? -Infinity));
      break;
    case "popular":
      sorted.sort((a, b) => b.totalEnrolled - a.totalEnrolled);
      break;
    case "rating":
      sorted.sort((a, b) => b.rollupRating - a.rollupRating);
      break;
    case "display":
      sorted.sort((a, b) => (a.displayOrder ?? Infinity) - (b.displayOrder ?? Infinity));
      break;
    case "newest":
    default:
      sorted.sort((a, b) => (b.publishedAt?.getTime() ?? 0) - (a.publishedAt?.getTime() ?? 0));
      break;
  }
  return sorted;
}

export async function getCatalogDiplomas(options: DiplomaCatalogFilters = {}) {
  if (!(await isFeatureEnabled("diplomas"))) {
    return { diplomas: [], total: 0, limit: options.limit ?? 12, offset: options.offset ?? 0 };
  }
  const { search, category, instructorId, instructor, sort = "newest", limit = 12, offset = 0 } = options;

  const where: Prisma.DiplomaWhereInput = { status: "PUBLISHED" };
  if (search) {
    where.OR = [
      { title: { contains: search, mode: "insensitive" } },
      { description: { contains: search, mode: "insensitive" } },
    ];
  }
  if (instructorId) {
    where.instructorId = instructorId;
  }
  if (instructor) {
    where.instructor = {
      OR: [
        { name: { contains: instructor, mode: "insensitive" } },
        { username: { contains: instructor, mode: "insensitive" } },
      ],
    };
  }
  if (category) {
    const cat = await db.category.findUnique({ where: { slug: category }, select: { id: true } });
    if (!cat) {
      return { diplomas: [], total: 0, limit, offset };
    }
    where.courses = { some: { course: { categoryId: cat.id } } };
  }

  const diplomas = await db.diploma.findMany({
    where,
    orderBy: { publishedAt: "desc" },
    include: {
      instructor: {
        select: {
          id: true,
          name: true,
          username: true,
          instructorProfile: { select: { verified: true } },
        },
      },
      courses: {
        orderBy: { sortOrder: "asc" },
        select: {
          course: {
            select: {
              id: true,
              title: true,
              thumbnailUrl: true,
              price: true,
              enrolledCount: true,
              averageRating: true,
            },
          },
        },
      },
    },
  });

  const instructorIds = [...new Set(diplomas.map((d) => d.instructor.id))];
  const { getInstructorBadgePointsMap, titleKeyForPoints } = await import("@/lib/services/badges");
  const pointsMap = await getInstructorBadgePointsMap(instructorIds);

  const enriched = diplomas.map((d) => {
    const points = pointsMap.get(d.instructor.id) ?? 0;
    const componentCount = d.courses.length;
    const totalEnrolled = d.courses.reduce((sum, c) => sum + c.course.enrolledCount, 0);
    const rated = d.courses.filter((c) => c.course.averageRating > 0);
    const rollupRating = rated.length
      ? rated.reduce((sum, c) => sum + c.course.averageRating, 0) / rated.length
      : 0;
    const componentSum = d.courses.reduce((sum, c) => sum + Number(c.course.price ?? 0), 0);

    return {
      id: d.id,
      slug: d.slug,
      title: d.title,
      description: d.description,
      coverImageUrl: d.coverImageUrl,
      price: d.price != null ? Number(d.price) : null,
      pricingPolicy: d.pricingPolicy,
      publishedAt: d.publishedAt,
      displayOrder: d.displayOrder ?? null,
      componentCount,
      componentSum,
      totalEnrolled,
      rollupRating,
      certificateAvailable: d.certificateAvailable,
      instructor: {
        ...d.instructor,
        verified: d.instructor.instructorProfile?.verified ?? false,
        badgePoints: points,
        badgeTitleKey: titleKeyForPoints(points),
      },
    };
  });

  const sorted = sortDiplomas(enriched, sort);
  const total = sorted.length;
  const page = sorted.slice(offset, offset + limit);

  return { diplomas: page, total, limit, offset };
}

// ─── Catalog: distinct instructors of PUBLISHED diplomas (filter dropdown) ───
export async function getDiplomaInstructors() {
  if (!(await isFeatureEnabled("diplomas"))) return [];
  const instructors = await db.diploma.findMany({
    where: { status: "PUBLISHED" },
    distinct: ["instructorId"],
    select: {
      instructorId: true,
      instructor: {
        select: {
          id: true,
          name: true,
          username: true,
          instructorProfile: { select: { verified: true } },
        },
      },
    },
  });
  return instructors.map((i) => ({
    id: i.instructor.id,
    name: i.instructor.name,
    username: i.instructor.username,
    verified: i.instructor.instructorProfile?.verified ?? false,
  }));
}

// ─── Course-page integration: PUBLISHED diplomas containing a course ───
export async function getCourseDiplomas(courseId: string) {
  if (!(await isFeatureEnabled("diplomas"))) return [];
  const diplomas = await db.diplomaCourse.findMany({
    where: {
      courseId,
      diploma: { status: "PUBLISHED" },
    },
    include: {
      diploma: {
        include: {
          courses: { include: { course: { select: { price: true, enrolledCount: true, averageRating: true } } } },
          instructor: { select: { id: true, name: true } },
        },
      },
    },
    orderBy: { diploma: { publishedAt: "desc" } },
  });

  return diplomas.map(({ diploma }) => ({
    id: diploma.id,
    slug: diploma.slug,
    title: diploma.title,
    description: diploma.description,
    price: diploma.price != null ? Number(diploma.price) : null,
    pricingPolicy: diploma.pricingPolicy,
    certificateAvailable: diploma.certificateAvailable,
    componentCount: diploma.courses.length,
    componentSum: diploma.courses.reduce(
      (sum, c) => sum + Number(c.course.price ?? 0),
      0
    ),
    totalEnrolled: diploma.courses.reduce((sum, c) => sum + c.course.enrolledCount, 0),
    rollupRating: (() => {
      const rated = diploma.courses.filter((c) => c.course.averageRating > 0);
      return rated.length
        ? rated.reduce((sum, c) => sum + c.course.averageRating, 0) / rated.length
        : 0;
    })(),
    instructor: diploma.instructor,
  }));
}

// ─── Student: Purchase Diploma ─────────────────────────
function calculateDiscount(price: number, discountType: string, discountValue: number): number {
  if (discountType === "PERCENTAGE") {
    return Math.round((price * discountValue) / 100);
  }
  return Math.min(discountValue, price);
}

export async function purchaseDiploma(input: { diplomaId: string; promoCode?: string; referralCode?: string }) {
  if (!(await isFeatureEnabled("diplomas"))) {
    throw new Error("CONFLICT: Diplomas are currently disabled.");
  }
  const { userId } = await requireStudentSession();
  const parsed = purchaseDiplomaSchema.parse(input);

  const { allowed } = await checkRateLimit(`enroll:${userId}`, RATE_LIMITS.ENROLL);
  if (!allowed) throw new Error("RATE_LIMITED: Too many enrollment attempts. Please wait.");

  const diploma = await db.diploma.findUnique({
    where: { id: parsed.diplomaId },
    include: {
      courses: {
        orderBy: { sortOrder: "asc" },
        include: {
          course: {
            select: {
              id: true,
              title: true,
              instructorId: true,
              status: true,
              price: true,
            },
          },
        },
      },
    },
  });
  if (!diploma) throw new Error("NOT_FOUND: Diploma not found");
  if (diploma.status !== "PUBLISHED") throw new Error("CONFLICT: Diploma is not published");

  const components = diploma.courses
    .map((dc) => dc.course)
    .filter((c) => c.status === "PUBLISHED")
    .map((c) => ({ id: c.id, title: c.title, price: Number(c.price ?? 0) }));

  if (components.length === 0) throw new Error("CONFLICT: Diploma has no purchasable courses");

  const componentIds = components.map((c) => c.id);
  const ownedEnrollments = await db.enrollment.findMany({
    where: { userId, courseId: { in: componentIds }, status: "ACTIVE" },
    select: { courseId: true },
  });
  const ownedIds = new Set(ownedEnrollments.map((e) => e.courseId));
  const toEnroll = components.filter((c) => !ownedIds.has(c.id));

  if (toEnroll.length === 0) {
    // Student already owns every component (e.g. bought them individually or via
    // another diploma). Granting the diploma costs nothing: the price guard
    // (diploma price ≤ sum of component prices) means owned credit always covers
    // a bundle whose components are all owned. Link existing enrollments so the
    // diploma association exists and a bundle certificate can be issued.
    await db.enrollment.updateMany({
      where: {
        userId,
        courseId: { in: componentIds },
        diplomaId: null,
        status: { in: ["ACTIVE", "COMPLETED"] },
      },
      data: { diplomaId: diploma.id },
    });

    await createAuditLog({
      actorUserId: userId,
      action: "diploma.purchase",
      targetType: "Diploma",
      targetId: diploma.id,
      details: {
        diplomaTitle: diploma.title,
        originalPrice: diploma.price != null ? Number(diploma.price) : 0,
        ownedCredit: components.reduce((sum, c) => sum + c.price, 0),
        discount: 0,
        finalPrice: 0,
        promoCodeId: null,
        courseIds: componentIds,
        alreadyOwnedAll: true,
      },
    });

    recomputeInstructorBadges(diploma.instructorId).catch(console.error);
    enqueueRecommendationRecompute(userId).catch(console.error);

    return { enrollments: [], charged: 0 };
  }

  // ─── Price: diploma price minus credit for already-owned components ───
  const diplomaPrice = diploma.price != null ? Number(diploma.price) : 0;
  const ownedCredit = components
    .filter((c) => ownedIds.has(c.id))
    .reduce((sum, c) => sum + c.price, 0);
  let finalPrice = Math.max(0, diplomaPrice - ownedCredit);

  // ─── Resolve affiliate attribution (cookie or manual code) ────
  const affiliateAttribution = await resolveAffiliateAttribution(userId, parsed.referralCode);

  // ─── Instructor referral cookie — independent of affiliate attribution ───
  let referringInstructorId: string | null = null;
  let isReferral = false;
  let shouldClearReferralCookie = false;

  const cookieInstructorId = await getReferralInstructorId();
  if (cookieInstructorId && cookieInstructorId === diploma.instructorId) {
    referringInstructorId = cookieInstructorId;
    isReferral = true;
    shouldClearReferralCookie = true;
  }

  // ─── Promo code (global promos only — course-scoped codes can't span a diploma) ───
  let promoCodeId: string | null = null;
  let discountAmount = 0;
  let chargedPrice = finalPrice;

  if (parsed.promoCode) {
    if (!(await isFeatureEnabled("promo_codes"))) {
      throw new Error("CONFLICT: Promo codes are currently disabled");
    }
    const promoCode = await db.promoCode.findUnique({ where: { code: parsed.promoCode } });
    if (!promoCode) throw new Error("NOT_FOUND: Promo code not found");
    if (!promoCode.isActive) throw new Error("CONFLICT: Promo code is inactive");
    if (promoCode.expiresAt && new Date() > promoCode.expiresAt) {
      throw new Error("CONFLICT: Promo code has expired");
    }
    if (promoCode.maxUses !== null && promoCode.currentUses >= promoCode.maxUses) {
      throw new Error("CONFLICT: Promo code usage limit reached");
    }
    if (promoCode.courseId !== null) {
      throw new Error("CONFLICT: Promo code is not valid for diplomas");
    }
    discountAmount = calculateDiscount(finalPrice, promoCode.discountType, Number(promoCode.discountValue));
    chargedPrice = Math.max(0, finalPrice - discountAmount);
    promoCodeId = promoCode.id;
  }

  const diplomaTitle = diploma.title;

  // ─── Zero-charge purchase: create enrollments atomically ───
  if (chargedPrice === 0) {
    const result = await db.$transaction(async (tx) => {
      if (promoCodeId) {
        await tx.promoCode.update({
          where: { id: promoCodeId },
          data: { currentUses: { increment: 1 } },
        });
      }

      // Re-check inside transaction to avoid unique constraint on race conditions
      const existingInsideTx = await tx.enrollment.findMany({
        where: { userId, courseId: { in: toEnroll.map((c) => c.id) } },
        select: { courseId: true },
      });
      const existingSet = new Set(existingInsideTx.map((e) => e.courseId));
      const safeToEnroll = toEnroll.filter((c) => !existingSet.has(c.id));

      const enrollments = safeToEnroll.length > 0
        ? await tx.enrollment.createManyAndReturn({
            data: safeToEnroll.map((c) => ({
              userId,
              courseId: c.id,
              status: "ACTIVE" as const,
              diplomaId: diploma.id,
              ...(referringInstructorId ? { referredByUserId: referringInstructorId } : {}),
            })),
          })
        : [];

      for (const c of safeToEnroll) {
        await tx.course.update({
          where: { id: c.id },
          data: { enrolledCount: { increment: 1 } },
        });
        const courseInstructor = await db.course.findUnique({
          where: { id: c.id },
          select: { instructorId: true },
        });
        if (courseInstructor) {
          await tx.instructorProfile.update({
            where: { userId: courseInstructor.instructorId },
            data: { totalStudents: { increment: 1 } },
          });
        }
      }

      return { enrollments, enrolledCourseIds: safeToEnroll.map((c) => c.id) };
    });

    if (shouldClearReferralCookie) clearReferralCookie().catch(console.error);

    await createAuditLog({
      actorUserId: userId,
      action: "diploma.purchase",
      targetType: "Diploma",
      targetId: diploma.id,
      details: {
        diplomaTitle,
        originalPrice: diplomaPrice,
        ownedCredit,
        discount: discountAmount,
        finalPrice: 0,
        promoCodeId,
        courseIds: result.enrolledCourseIds,
      },
    });

    recomputeInstructorBadges(diploma.instructorId).catch(console.error);
    enqueueRecommendationRecompute(userId).catch(console.error);

    return { enrollments: result.enrollments, charged: 0 };
  }

  // ─── Paid purchase — atomic: wallet debit + N enrollments + commission ───
  const wallet = await db.wallet.findUnique({ where: { userId } });
  if (!wallet) throw new Error("NOT_FOUND: Wallet not found");

  let commissionRate: number;
  let commissionRuleId: string | undefined;
  let commissionScope: string | undefined;
  try {
    const commission = await resolveTransactionCommission(diploma.instructorId, isReferral);
    commissionRate = commission.rate;
    commissionRuleId = commission.ruleId;
    commissionScope = commission.scope;
  } catch {
    const fallback = await getNumberSetting("instructor_earning_percent", 70);
    commissionRate = 1 - fallback / 100;
  }

  const result = await db.$transaction(async (tx) => {
    // Debit through the locked, transaction-aware helper. It acquires the
    // wallet row lock (SELECT ... FOR UPDATE) and enforces the non-negative
    // balance inside this transaction, so concurrent purchases cannot read the
    // same stale balance and overwrite each other's debit.
    const ledgerEntry = await createWalletEntryTx(tx, {
      walletId: wallet.id,
      amount: -chargedPrice,
      type: "ENROLLMENT_PURCHASE",
      referenceType: "Diploma",
      referenceId: diploma.id,
      description: `Purchased diploma: ${diplomaTitle}${promoCodeId ? ` (promo: ${parsed.promoCode})` : ""}`,
      createdByUserId: userId,
      reason: `Diploma purchase: ${diplomaTitle}`,
    }).catch((error: unknown) => {
      // Preserve the INSUFFICIENT_BALANCE contract the diploma UI relies on.
      if (error instanceof Error && error.message === "Insufficient wallet balance") {
        throw new Error("INSUFFICIENT_BALANCE: Insufficient wallet balance");
      }
      throw error;
    });

    if (promoCodeId) {
      const promoForUpdate = await tx.promoCode.findUnique({
        where: { id: promoCodeId },
        select: { maxUses: true, currentUses: true },
      });
      if (promoForUpdate && promoForUpdate.maxUses !== null && promoForUpdate.currentUses >= promoForUpdate.maxUses) {
        throw new Error("CONFLICT: Promo code usage limit reached");
      }
      await tx.promoCode.update({
        where: { id: promoCodeId },
        data: { currentUses: { increment: 1 } },
      });
    }

    // Re-check inside transaction to avoid unique constraint on race conditions
    const existingInsideTx = await tx.enrollment.findMany({
      where: { userId, courseId: { in: toEnroll.map((c) => c.id) } },
      select: { courseId: true },
    });
    const existingSet = new Set(existingInsideTx.map((e) => e.courseId));
    const safeToEnroll = toEnroll.filter((c) => !existingSet.has(c.id));

    const enrollments = safeToEnroll.length > 0
      ? await tx.enrollment.createManyAndReturn({
          data: safeToEnroll.map((c) => ({
            userId,
            courseId: c.id,
            status: "ACTIVE" as const,
            diplomaId: diploma.id,
            ...(referringInstructorId ? { referredByUserId: referringInstructorId } : {}),
          })),
        })
      : [];

    for (const c of safeToEnroll) {
      await tx.course.update({
        where: { id: c.id },
        data: { enrolledCount: { increment: 1 } },
      });
      const courseInstructor = await db.course.findUnique({
        where: { id: c.id },
        select: { instructorId: true },
      });
      if (courseInstructor) {
        await tx.instructorProfile.update({
          where: { userId: courseInstructor.instructorId },
          data: { totalStudents: { increment: 1 } },
        });
      }
    }

    // ─── Atomic settlement against the primary (first) enrollment ───
    const instructorWallet = await tx.wallet.findUnique({
      where: { userId: diploma.instructorId },
    });
    const settlement = instructorWallet
      ? await settleCourseCommissionInTx(tx, {
          instructorWalletId: instructorWallet.id,
          instructorUserId: diploma.instructorId,
          enrollmentId: enrollments[0].id,
          courseTitle: `diploma: ${diplomaTitle}`,
          grossAmount: chargedPrice,
          commissionRate,
          ruleId: commissionRuleId,
          scope: commissionScope,
          createdByUserId: userId,
        })
      : null;

    return { enrollments, ledgerEntry, settlement };
  });

  if (shouldClearReferralCookie) clearReferralCookie().catch(console.error);

  // ─── Instructor earning notification (post-commit) ──────
  const netEarningAmount = result.settlement?.netAmount ?? 0;
  if (netEarningAmount > 0) {
    await createNotification({
      userId: diploma.instructorId,
      type: "instructor_earning",
      title: "New Earning",
      body: `You earned ${netEarningAmount} EGP from a new diploma enrollment in "${diplomaTitle}".`,
      link: "/dashboard/instructor/earnings",
    });
  }

  // ─── Affiliate commission (one-time; window + closure enforced) ─────
  if (affiliateAttribution && chargedPrice > 0) {
    const credit = await creditAffiliateCommission({
      affiliateProfileId: affiliateAttribution.affiliateId,
      affiliateUserId: affiliateAttribution.affiliateUserId,
      referredUserId: userId,
      courseId: null,
      courseTitle: `diploma: ${diplomaTitle}`,
      enrollmentId: result.enrollments[0].id,
      finalPrice: chargedPrice,
      referenceType: "Diploma",
    });

    if (credit.credited && credit.amount > 0) {
      await createNotification({
        userId: affiliateAttribution.affiliateUserId,
        type: "affiliate_commission",
        title: "Commission Earned",
        body: `You earned ${credit.amount} EGP commission from a referred diploma enrollment in "${diplomaTitle}".`,
        link: "/dashboard/affiliate",
      });
      clearAffiliateCookie().catch(console.error);
    }
  }

  await createAuditLog({
    actorUserId: userId,
    action: "diploma.purchase",
    targetType: "Diploma",
    targetId: diploma.id,
    details: {
      diplomaTitle,
      originalPrice: diplomaPrice,
      ownedCredit,
      discount: discountAmount,
      finalPrice: chargedPrice,
      promoCodeId,
      referralCode: parsed.referralCode ?? null,
      instructorShare: Number((1 - commissionRate).toFixed(4)),
      commissionRate: Number(commissionRate.toFixed(4)),
      netAmount: result.settlement?.netAmount ?? 0,
      commissionAmount: result.settlement?.commissionAmount ?? 0,
      commissionRuleId: commissionRuleId ?? null,
      commissionScope: commissionScope ?? null,
      walletDebitEntryId: result.ledgerEntry.id,
      courseIds: toEnroll.map((c) => c.id),
    },
  });

  recomputeInstructorBadges(diploma.instructorId).catch(console.error);
  enqueueRecommendationRecompute(userId).catch(console.error);

  return { enrollments: result.enrollments, charged: chargedPrice };
}

// ─── Review rollup: aggregate component-course reviews for the diploma ───

export async function getDiplomaReviewRollup(diplomaId: string) {
  const diploma = await db.diploma.findUnique({
    where: { id: diplomaId },
    select: {
      courses: {
        select: { course: { select: { id: true, title: true, averageRating: true } } },
      },
    },
  });
  if (!diploma) return { total: 0, distribution: [], weightedAverage: 0, reviews: [] };

  const courseIds = diploma.courses.map((dc) => dc.course.id);
  const groups = await db.courseReview.groupBy({
    by: ["courseId", "rating"],
    where: { courseId: { in: courseIds } },
    _count: { _all: true },
  });

  const distribution = [5, 4, 3, 2, 1].map((rating) => ({
    rating,
    count: groups
      .filter((g) => g.rating === rating)
      .reduce((sum, g) => sum + g._count._all, 0),
  }));

  const total = distribution.reduce((sum, d) => sum + d.count, 0);
  const weightedAverage =
    total > 0
      ? distribution.reduce((sum, d) => sum + d.rating * d.count, 0) / total
      : 0;

  const reviews = await db.courseReview.findMany({
    where: { courseId: { in: courseIds } },
    orderBy: { createdAt: "desc" },
    take: 12,
    select: {
      id: true,
      rating: true,
      comment: true,
      createdAt: true,
      course: { select: { id: true, title: true, slug: true } },
      user: { select: { id: true, name: true, avatarUrl: true } },
    },
  });

  return { total, distribution, weightedAverage, reviews };
}

// ─── Purchase context for the diploma detail page (owned-component credit) ───

export async function getDiplomaPurchaseContext(diplomaId: string) {
  if (!(await isFeatureEnabled("diplomas"))) {
    return { ownedComponentCount: 0, ownedCredit: 0, alreadyEnrolled: false };
  }
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) {
    return { ownedComponentCount: 0, ownedCredit: 0, alreadyEnrolled: false };
  }

  const diploma = await db.diploma.findUnique({
    where: { id: diplomaId },
    select: {
      courses: {
        where: { course: { status: "PUBLISHED" } },
        select: { course: { select: { id: true, price: true } } },
      },
    },
  });
  if (!diploma) return { ownedComponentCount: 0, ownedCredit: 0, alreadyEnrolled: false };

  const componentIds = diploma.courses.map((dc) => dc.course.id);
  const ownedEnrollments = await db.enrollment.findMany({
    where: { userId: session.user.id, courseId: { in: componentIds }, status: "ACTIVE" },
    select: { courseId: true },
  });
  const ownedIds = new Set(ownedEnrollments.map((e) => e.courseId));

  const alreadyEnrolled =
    (await db.enrollment.count({ where: { userId: session.user.id, diplomaId } })) > 0;

  const ownedCredit = diploma.courses
    .filter((dc) => ownedIds.has(dc.course.id))
    .reduce((sum, dc) => sum + Number(dc.course.price ?? 0), 0);

  return {
    ownedComponentCount: ownedIds.size,
    ownedCredit,
    alreadyEnrolled,
  };
}
