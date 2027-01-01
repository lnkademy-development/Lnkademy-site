"use server";

import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { computeEnrollmentProgress } from "@/lib/services/enrollment-progress";
import { getRecommendedCourses } from "@/lib/services/recommendation";
import {
  getInstructorBadgePointsMap,
  titleKeyForPoints,
} from "@/lib/services/badges";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { createAuditLog } from "@/lib/services/audit";
import { saveLayoutSchema } from "@/lib/validations/homepage";
import type { SectionStyleKey } from "@/lib/homepage-layout";
import type { DiplomaCardData } from "@/components/diplomas/diploma-card";
import { isFeatureEnabled } from "@/lib/services/feature-flags";

export interface SectionConfigData {
  /** Curated course IDs in display order. Absent/empty = algorithmic rail (existing behavior). */
  courses?: string[];
  /** Curated instructor IDs in display order. Absent/empty = algorithmic rail. */
  instructors?: string[];
  /** Brand-token style preset for the section wrapper. */
  style?: SectionStyleKey;
  /** Max items to render (CourseRail defaults to 8). */
  limit?: number;
}

export interface SectionConfig {
  id: string;
  type: string;
  title: string;
  visible: boolean;
  subtitle?: string;
  config?: SectionConfigData;
}

function parseSections(raw: unknown): SectionConfig[] {
  if (!raw) return [];
  let sections = raw;
  // Handle case where sections is a JSON-encoded string (from seed)
  if (typeof sections === "string") {
    try {
      sections = JSON.parse(sections);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(sections)) return [];
  // Normalize old format (enabled/order/config) to new format (id/type/title/visible)
  return sections.map((s: Record<string, unknown>, i: number) => {
    const rawConfig = s.config;
    const config: SectionConfigData | undefined =
      rawConfig && typeof rawConfig === "object" && !Array.isArray(rawConfig)
        ? {
            ...(Array.isArray((rawConfig as SectionConfigData).courses)
              ? { courses: ((rawConfig as SectionConfigData).courses as unknown[]).filter((c): c is string => typeof c === "string") }
              : {}),
            ...(Array.isArray((rawConfig as SectionConfigData).instructors)
              ? { instructors: ((rawConfig as SectionConfigData).instructors as unknown[]).filter((c): c is string => typeof c === "string") }
              : {}),
            ...(typeof (rawConfig as SectionConfigData).style === "string" ? { style: (rawConfig as SectionConfigData).style as SectionStyleKey } : {}),
            ...(typeof (rawConfig as SectionConfigData).limit === "number" ? { limit: (rawConfig as SectionConfigData).limit } : {}),
          }
        : undefined;
    return {
      id: String(s.id ?? `section-${i}`),
      type: String(s.type ?? "unknown"),
      title: String(s.title ?? s.type ?? "Section"),
      visible: s.visible !== undefined ? Boolean(s.visible) : s.enabled !== undefined ? Boolean(s.enabled) : true,
      ...(s.subtitle !== undefined && s.subtitle !== null ? { subtitle: String(s.subtitle) } : {}),
      ...(config ? { config } : {}),
    };
  });
}

export interface InstructorRef {
  id: string;
  name: string;
  /** Instructor badge points attached during home serialization (course cards). */
  badgePoints?: number;
  /** Badge tier title key (i18n), e.g. "risingInstructor". */
  badgeTitleKey?: string | null;
  /** Whether the instructor's profile is admin-verified. */
  verified?: boolean;
}

export interface InstructorRailData {
  id: string;
  name: string;
  avatarUrl: string | null;
  domains: string[];
  totalStudents: number;
  publishedCourses: number;
  averageRating: number;
  badgePoints: number;
  badgeTitleKey: string | null;
}

export interface SponsoredCourseData {
  id: string;
  title: string;
  slug: string;
  thumbnailUrl: string | null;
  price: number;
  averageRating: number;
  enrolledCount: number;
  instructor: InstructorRef;
  category: { id: string; name: string; slug: string } | null;
  homepageSection: string;
  endDate: Date;
}

export interface RecommendedCourseData {
  id: string;
  title: string;
  slug: string;
  thumbnailUrl: string | null;
  price: number;
  averageRating: number;
  enrolledCount: number;
  instructor: InstructorRef;
  category: { id: string; name: string; slug: string } | null;
}

export interface PopularCourseData {
  id: string;
  title: string;
  slug: string;
  thumbnailUrl: string | null;
  price: number;
  averageRating: number;
  enrolledCount: number;
  instructor: InstructorRef;
  category: { id: string; name: string; slug: string } | null;
}

export interface CategoryData {
  id: string;
  name: string;
  slug: string;
  icon: string | null;
  _count: { courses: number };
}

export interface HomepageData {
  sections: SectionConfig[];
  sponsoredCourses: SponsoredCourseData[];
  recommendedCourses: RecommendedCourseData[];
  popularCourses: PopularCourseData[];
  trendingCourses: PopularCourseData[];
  newReleases: PopularCourseData[];
  categories: CategoryData[];
  topInstructors: InstructorRailData[];
  /** PUBLISHED diplomas for the homepage diplomas rail (gated on the `diplomas` feature flag). */
  diplomas: DiplomaCardData[];
  /** Per-section curated course rails (resolved from section.config.courses in stored order). */
  curatedCourses?: Record<string, PopularCourseData[]>;
  /** Per-section curated instructor rails (resolved from section.config.instructors in stored order). */
  curatedInstructors?: Record<string, InstructorRailData[]>;
}

type CourseRow = {
  id: string;
  title: string;
  slug: string;
  thumbnailUrl: string | null;
  price: unknown;
  averageRating: unknown;
  enrolledCount: number;
  instructor: InstructorRef;
  category: { id: string; name: string; slug: string } | null;
};

function serializeCourse(c: CourseRow): PopularCourseData {
  return {
    ...c,
    price: Number(c.price ?? 0),
    averageRating: Number(c.averageRating ?? 0),
  };
}

/** Attach badge points + tier title to course instructor refs (batched lookup). */
function attachCourseBadges<T extends { instructor: { id: string; name: string; instructorProfile?: { verified?: boolean } | null } }>(
  rows: T[],
  pointsMap: Map<string, number>
): T[] {
  return rows.map((row) => {
    const points = pointsMap.get(row.instructor.id) ?? 0;
    return {
      ...row,
      instructor: {
        id: row.instructor.id,
        name: row.instructor.name,
        verified: row.instructor.instructorProfile?.verified ?? false,
        badgePoints: points,
        badgeTitleKey: titleKeyForPoints(points),
      },
    };
  });
}

function orderByIds<T extends { id: string }>(rows: T[], ids: string[]): T[] {
  const byId = new Map(rows.map((r) => [r.id, r]));
  return ids.map((id) => byId.get(id)).filter((r): r is T => Boolean(r));
}

export async function getHomepageData(excludeCourseIds: string[] = [], excludeDiplomaIds: string[] = []): Promise<HomepageData> {
  const DEFAULT_SECTIONS: SectionConfig[] = [
    { id: "hero", type: "hero", title: "Welcome", visible: true },
    { id: "popular", type: "popular_courses", title: "Popular Courses", visible: true },
    { id: "diplomas", type: "diplomas", title: "", visible: true },
    { id: "categories", type: "category_browser", title: "Browse Categories", visible: true },
  ];

  try {
    // 1. Get persisted layout config
    const config = await db.homepageLayoutConfig.findUnique({
      where: { locale: "en" },
    });

    const sections: SectionConfig[] = config
      ? parseSections(config.sections)
      : DEFAULT_SECTIONS;

    // 2. Get sponsored placements (active only, separate from organic)
    //    Gated on the advertising_website_enabled feature flag.
    const now = new Date();
    const websiteAdsEnabled = await isFeatureEnabled("advertising_website_enabled");
    const sponsoredPlacements = websiteAdsEnabled
      ? await db.sponsoredPlacement.findMany({
          where: {
            startDate: { lte: now },
            endDate: { gte: now },
          },
          include: {
            course: {
              include: {
                instructor: { select: { id: true, name: true, instructorProfile: { select: { verified: true } } } },
                category: { select: { id: true, name: true, slug: true } },
              },
            },
          },
          orderBy: { createdAt: "desc" },
        })
      : [];

    const sponsoredCourses = sponsoredPlacements
      .map((p) => ({
        ...p.course,
        price: Number(p.course.price ?? 0),
        averageRating: Number(p.course.averageRating ?? 0),
        homepageSection: p.homepageSection,
        endDate: p.endDate,
      }))
      .filter((c) => !excludeCourseIds.includes(c.id));

    // 3. Get user-specific recommendations (if logged in)
    let recommendedCourses: HomepageData["recommendedCourses"] = [];
    try {
      const session = await auth.api.getSession({ headers: await headers() });
      if (session?.user?.id) {
        recommendedCourses = await getRecommendedCourses(session.user.id, 20, excludeCourseIds);
      }
    } catch {
      // Not logged in or session error — show empty recommendations
    }

    // 4. Get popular courses (fallback for non-logged-in users)
    const popularCourses = await db.course.findMany({
      where: {
        status: "PUBLISHED",
        deletedAt: null,
        ...(excludeCourseIds.length > 0 ? { id: { notIn: excludeCourseIds } } : {}),
      },
      include: {
        instructor: { select: { id: true, name: true, instructorProfile: { select: { verified: true } } } },
        category: { select: { id: true, name: true, slug: true } },
      },
      orderBy: [{ enrolledCount: "desc" }, { averageRating: "desc" }],
      take: 12,
    });

    const popularCoursesSerialized = popularCourses.map(serializeCourse);

    // 5. Get categories with course counts
    const categories = await db.category.findMany({
      include: {
        _count: {
          select: {
            courses: { where: { status: "PUBLISHED", deletedAt: null } },
          },
        },
      },
      orderBy: { sortOrder: "asc" },
    });

    // 6. Get trending courses (recently high-activity by enrollment count)
    const trendingCourses = await db.course.findMany({
      where: {
        status: "PUBLISHED",
        deletedAt: null,
        ...(excludeCourseIds.length > 0 ? { id: { notIn: excludeCourseIds } } : {}),
      },
      include: {
        instructor: { select: { id: true, name: true, instructorProfile: { select: { verified: true } } } },
        category: { select: { id: true, name: true, slug: true } },
      },
      orderBy: [{ enrolledCount: "desc" }],
      take: 12,
    });

    const trendingCoursesSerialized = trendingCourses.map(serializeCourse);

    // 7. Get new releases (recently published courses)
    const newReleases = await db.course.findMany({
      where: {
        status: "PUBLISHED",
        deletedAt: null,
        ...(excludeCourseIds.length > 0 ? { id: { notIn: excludeCourseIds } } : {}),
      },
      include: {
        instructor: { select: { id: true, name: true, instructorProfile: { select: { verified: true } } } },
        category: { select: { id: true, name: true, slug: true } },
      },
      orderBy: [{ publishedAt: "desc" }],
      take: 12,
    });

    const newReleasesSerialized = newReleases.map(serializeCourse);

    // 7a. Diplomas rail (feature-flagged; rolls up component-course stats + badges)
    let diplomas: HomepageData["diplomas"] = [];
    try {
      if (await isFeatureEnabled("diplomas")) {
        const diplomaRows = await db.diploma.findMany({
          where: {
            status: "PUBLISHED",
            ...(excludeDiplomaIds.length > 0 ? { id: { notIn: excludeDiplomaIds } } : {}),
          },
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
          take: 12,
        });

        const diplomaInstructorIds = [...new Set(diplomaRows.map((d) => d.instructor.id))];
        const diplomaPoints = await getInstructorBadgePointsMap(diplomaInstructorIds);

        diplomas = diplomaRows.map((d) => {
          const points = diplomaPoints.get(d.instructor.id) ?? 0;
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
            componentCount,
            componentSum,
            totalEnrolled,
            rollupRating,
            certificateAvailable: d.certificateAvailable,
            instructor: {
              id: d.instructor.id,
              name: d.instructor.name,
              username: d.instructor.username,
              verified: d.instructor.instructorProfile?.verified ?? false,
              badgePoints: points,
              badgeTitleKey: titleKeyForPoints(points),
            },
          };
        });
      }
    } catch {
      // Non-critical — the diplomas rail simply stays empty
    }

    // 7b. Batch-fetch badge points for all instructors appearing in organic rails,
    // then attach points + tier title to each course's instructor ref.
    const organicInstructorIds = [
      ...new Set([
        ...popularCoursesSerialized.map((c) => c.instructor.id),
        ...trendingCoursesSerialized.map((c) => c.instructor.id),
        ...newReleasesSerialized.map((c) => c.instructor.id),
        ...recommendedCourses.map((c) => c.instructor.id),
      ]),
    ];
    const organicBadgePoints = await getInstructorBadgePointsMap(organicInstructorIds);
    const organicPopular = attachCourseBadges(popularCoursesSerialized, organicBadgePoints);
    const organicTrending = attachCourseBadges(trendingCoursesSerialized, organicBadgePoints);
    const organicNewReleases = attachCourseBadges(newReleasesSerialized, organicBadgePoints);
    const organicRecommended = attachCourseBadges(recommendedCourses, organicBadgePoints);

    // 8. Get top instructors by enrolled students (badge points as tiebreaker)
    const topInstructorsProfiles = await db.instructorProfile.findMany({
      where: {
        user: { roleAssignments: { some: { role: "INSTRUCTOR", revokedAt: null } } },
      },
      include: { user: { select: { id: true, name: true, avatarUrl: true } } },
      orderBy: [{ totalStudents: "desc" }],
      take: 30,
    });

    const topInstructorPoints = await getInstructorBadgePointsMap(
      topInstructorsProfiles.map((p) => p.user.id)
    );

    const topInstructors = topInstructorsProfiles
      .map((p) => {
        const points = topInstructorPoints.get(p.user.id) ?? 0;
        return {
          id: p.user.id,
          name: p.user.name,
          avatarUrl: p.user.avatarUrl,
          domains: Array.isArray(p.domains) ? (p.domains as string[]) : [],
          totalStudents: p.totalStudents ?? 0,
          publishedCourses: p.publishedCourses ?? 0,
          averageRating: Number(p.averageRating ?? 0),
          badgePoints: points,
          badgeTitleKey: titleKeyForPoints(points),
        };
      })
      .sort(
        (a, b) =>
          b.totalStudents - a.totalStudents || b.badgePoints - a.badgePoints
      )
      .slice(0, 8);

    // 9. Resolve curated course/instructor rails (section.config.courses / .instructors)
    //    in their stored display order. Curated overrides the algorithmic fallback.
    const curatedCourses: Record<string, PopularCourseData[]> = {};
    const curatedInstructors: Record<string, InstructorRailData[]> = {};
    const allCourseIds = [
      ...new Set(
        sections
          .filter((s) => Array.isArray(s.config?.courses) && s.config!.courses!.length > 0)
          .flatMap((s) => s.config!.courses!)
      ),
    ];
    const allInstructorIds = [
      ...new Set(
        sections
          .filter((s) => Array.isArray(s.config?.instructors) && s.config!.instructors!.length > 0)
          .flatMap((s) => s.config!.instructors!)
      ),
    ];

    const filteredCuratedIds = excludeCourseIds.length > 0
      ? allCourseIds.filter((id) => !excludeCourseIds.includes(id))
      : allCourseIds;

    if (filteredCuratedIds.length > 0) {
      const curatedCoursesRaw = await db.course.findMany({
        where: {
          id: { in: filteredCuratedIds },
          status: "PUBLISHED",
          deletedAt: null,
        },
        include: {
          instructor: { select: { id: true, name: true, instructorProfile: { select: { verified: true } } } },
          category: { select: { id: true, name: true, slug: true } },
        },
      });
      // Ensure the badge points map covers curated-only instructors.
      const curatedCourseInstructorIds = [
        ...new Set(curatedCoursesRaw.map((c) => c.instructor.id)),
      ];
      const missing = curatedCourseInstructorIds.filter(
        (id) => !organicBadgePoints.has(id)
      );
      if (missing.length > 0) {
        const extra = await getInstructorBadgePointsMap(missing);
        for (const [id, pts] of extra) organicBadgePoints.set(id, pts);
      }
      const byId = new Map(
        attachCourseBadges(curatedCoursesRaw.map(serializeCourse), organicBadgePoints).map(
          (c) => [c.id, c]
        )
      );
      for (const s of sections) {
        if (Array.isArray(s.config?.courses) && s.config.courses.length > 0) {
          curatedCourses[s.id] = orderByIds(
            s.config.courses.map((id) => byId.get(id)).filter((c): c is PopularCourseData => Boolean(c)),
            s.config.courses
          );
        }
      }
    }

    if (allInstructorIds.length > 0) {
      const curatedInstructorsRaw = await db.instructorProfile.findMany({
        where: {
          userId: { in: allInstructorIds },
          user: { roleAssignments: { some: { role: "INSTRUCTOR", revokedAt: null } } },
        },
        include: { user: { select: { id: true, name: true, avatarUrl: true } } },
      });
      const curatedPoints = await getInstructorBadgePointsMap(allInstructorIds);
      const byId = new Map(
        curatedInstructorsRaw.map((p) => {
          const points = curatedPoints.get(p.user.id) ?? 0;
          return [
            p.user.id,
            {
              id: p.user.id,
              name: p.user.name,
              avatarUrl: p.user.avatarUrl,
              domains: Array.isArray(p.domains) ? (p.domains as string[]) : [],
              totalStudents: p.totalStudents ?? 0,
              publishedCourses: p.publishedCourses ?? 0,
              averageRating: Number(p.averageRating ?? 0),
              badgePoints: points,
              badgeTitleKey: titleKeyForPoints(points),
            },
          ];
        })
      );
      for (const s of sections) {
        if (Array.isArray(s.config?.instructors) && s.config.instructors.length > 0) {
          curatedInstructors[s.id] = orderByIds(
            s.config.instructors.map((id) => byId.get(id)).filter((c): c is InstructorRailData => Boolean(c)),
            s.config.instructors
          );
        }
      }
    }

    return {
      sections,
      sponsoredCourses,
      recommendedCourses: organicRecommended,
      popularCourses: organicPopular,
      trendingCourses: organicTrending,
      newReleases: organicNewReleases,
      categories,
      topInstructors,
      diplomas,
      curatedCourses,
      curatedInstructors,
    };
  } catch {
    // Database unreachable or any other error — return safe defaults
    return {
      sections: DEFAULT_SECTIONS,
      sponsoredCourses: [],
      recommendedCourses: [],
      popularCourses: [],
      trendingCourses: [],
      newReleases: [],
      categories: [],
      topInstructors: [],
      diplomas: [],
    };
  }
}

// ─── Logged-In Homepage Data ───────────────────────────

export interface ContinueLearningCourse {
  courseId: string;
  courseTitle: string;
  courseSlug: string;
  thumbnailUrl: string | null;
  progressPercent: number;
  lastActivityAt: string;
}

export interface StudentRecommendations {
  continueLearning: ContinueLearningCourse[];
  personalizedRecs: RecommendedCourseData[];
}

/**
 * Recommendations for the signed-in learner.
 *
 * No user id parameter: the user comes from the session, so a caller cannot ask
 * for somebody else's progress and recommendations.
 */
export async function getStudentRecommendations(): Promise<StudentRecommendations> {
  let continueLearning: ContinueLearningCourse[] = [];
  let personalizedRecs: RecommendedCourseData[] = [];

  const session = await auth.api.getSession({ headers: await headers() });
  const userId = session?.user?.id;
  if (!userId) return { continueLearning: [], personalizedRecs: [] };

  try {
    const recentProgress = await db.lessonProgress.findMany({
      where: { userId },
      orderBy: { lastPingAt: "desc" },
      select: {
        lesson: {
          select: {
            module: { select: { courseId: true } },
          },
        },
      },
      take: 100,
    });

    const courseIds = [...new Set(recentProgress.map((p) => p.lesson.module.courseId))];

    const enrollments = await db.enrollment.findMany({
      where: { userId, courseId: { in: courseIds }, status: "ACTIVE" },
      include: {
        course: {
          select: {
            id: true,
            title: true,
            slug: true,
            thumbnailUrl: true,
          },
        },
      },
      orderBy: { enrolledAt: "desc" },
      take: 5,
    });

    const progressMap = await computeEnrollmentProgress(
      userId,
      enrollments.map((e) => e.courseId),
    );

    continueLearning = enrollments.map((e) => ({
      courseId: e.course.id,
      courseTitle: e.course.title,
      courseSlug: e.course.slug,
      thumbnailUrl: e.course.thumbnailUrl,
      progressPercent: progressMap.get(e.courseId) ?? 0,
      lastActivityAt: e.lastActivityAt.toISOString(),
    }));

    personalizedRecs = await getRecommendedCourses(userId, 12);
  } catch {
    // Non-critical — fall through with empty data
  }

  return { continueLearning, personalizedRecs };
}

// ─── Admin: Layout Config Persistence ──────────────────

export type Section = SectionConfig;

export interface LayoutConfig {
  id: string;
  locale: string;
  sections: Section[];
  updatedAt: Date;
}

async function requireAdminSession() {
  const { can, getUserWithRoles } = await import("@/lib/authorization");
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  const user = await getUserWithRoles(session.user.id);
  if (!user) throw new Error("UNAUTHORIZED: User not found");
  if (!can(user, "admin.users.manage")) throw new Error("FORBIDDEN: Admin role required");
  return { userId: session.user.id, user };
}

export async function getHomepageLayout(locale: string = "en"): Promise<LayoutConfig | null> {
  await requireAdminSession();
  const existing = await db.homepageLayoutConfig.findUnique({ where: { locale } });
  if (!existing) return null;
  return {
    id: existing.id,
    locale: existing.locale,
    sections: parseSections(existing.sections),
    updatedAt: existing.updatedAt,
  };
}

// ─── Admin: Editor search helpers (curated rails) ───────

export async function searchCoursesForEditor(query: string) {
  await requireAdminSession();
  if (!query?.trim()) return [];
  const q = query.trim();

  return db.course.findMany({
    where: {
      status: "PUBLISHED",
      deletedAt: null,
      OR: [
        { title: { contains: q, mode: "insensitive" as const } },
        { slug: { contains: q, mode: "insensitive" as const } },
      ],
    },
    select: { id: true, title: true, slug: true, thumbnailUrl: true },
    orderBy: { title: "asc" },
    take: 10,
  });
}

export async function searchInstructorsForEditor(query: string) {
  await requireAdminSession();
  if (!query?.trim()) return [];
  const q = query.trim();

  const profiles = await db.instructorProfile.findMany({
    where: {
      user: {
        roleAssignments: { some: { role: "INSTRUCTOR", revokedAt: null } },
        OR: [
          { name: { contains: q, mode: "insensitive" as const } },
          { email: { contains: q, mode: "insensitive" as const } },
        ],
      },
    },
    select: { user: { select: { id: true, name: true, avatarUrl: true } } },
    orderBy: { totalStudents: "desc" },
    take: 10,
  });

  return profiles.map((p) => ({
    id: p.user.id,
    name: p.user.name,
    avatarUrl: p.user.avatarUrl,
  }));
}

export async function getCoursesByIds(ids: string[]) {
  await requireAdminSession();
  if (ids.length === 0) return [];
  return db.course.findMany({
    where: { id: { in: ids }, status: "PUBLISHED", deletedAt: null },
    select: { id: true, title: true, slug: true, thumbnailUrl: true },
  });
}

export async function getInstructorsByIds(ids: string[]) {
  await requireAdminSession();
  if (ids.length === 0) return [];
  const profiles = await db.instructorProfile.findMany({
    where: {
      userId: { in: ids },
      user: { roleAssignments: { some: { role: "INSTRUCTOR", revokedAt: null } } },
    },
    select: { user: { select: { id: true, name: true, avatarUrl: true } } },
  });
  return profiles.map((p) => ({
    id: p.user.id,
    name: p.user.name,
    avatarUrl: p.user.avatarUrl,
  }));
}

export async function saveHomepageLayout(sections: Section[], locale: string = "en") {
  const { userId } = await requireAdminSession();
  const parsed = saveLayoutSchema.parse({ sections, locale });
  const normalizedSections: Section[] = parsed.sections.map((s) => ({
    id: s.id,
    type: s.type,
    title: s.title ?? "",
    visible: s.visible,
    ...(s.subtitle !== undefined ? { subtitle: s.subtitle } : {}),
    ...(s.config ? { config: s.config } : {}),
  }));

  const { allowed } = await checkRateLimit(`homepage:${userId}`, RATE_LIMITS.HOMEPAGE_LAYOUT);
  if (!allowed) throw new Error("RATE_LIMITED: Too many layout save requests. Please wait.");

  const saved = await db.homepageLayoutConfig.upsert({
    where: { locale: parsed.locale },
    update: {
      sections: normalizedSections as unknown as object,
      updatedByUserId: userId,
    },
    create: {
      locale: parsed.locale,
      sections: normalizedSections as unknown as object,
      updatedByUserId: userId,
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "homepage.layout.update",
    targetType: "HomepageLayoutConfig",
    targetId: saved.id,
    details: { locale: parsed.locale, sectionCount: normalizedSections.length, sectionTypes: normalizedSections.map((s) => s.type) },
  });

  return {
    id: saved.id,
    locale: saved.locale,
    sections: normalizedSections,
    updatedAt: saved.updatedAt,
  };
}
