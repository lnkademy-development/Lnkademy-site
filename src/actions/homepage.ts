"use server";

import { db } from "@/lib/db";
import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { getRecommendedCourses } from "@/lib/services/recommendation";
import { checkRateLimit, RATE_LIMITS } from "@/lib/rate-limit";
import { createAuditLog } from "@/lib/services/audit";
import { saveLayoutSchema } from "@/lib/validations/homepage";

export interface SectionConfig {
  id: string;
  type: string;
  title: string;
  visible: boolean;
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
  return sections.map((s: Record<string, unknown>, i: number) => ({
    id: String(s.id ?? `section-${i}`),
    type: String(s.type ?? "unknown"),
    title: String(s.title ?? s.type ?? "Section"),
    visible: s.visible !== undefined ? Boolean(s.visible) : s.enabled !== undefined ? Boolean(s.enabled) : true,
  }));
}

export interface InstructorRailData {
  id: string;
  name: string;
  avatarUrl: string | null;
  domains: string[];
  totalStudents: number;
  publishedCourses: number;
  averageRating: number;
}

export interface SponsoredCourseData {
  id: string;
  title: string;
  slug: string;
  thumbnailUrl: string | null;
  price: number;
  averageRating: number;
  enrolledCount: number;
  instructor: { id: string; name: string };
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
  instructor: { id: string; name: string };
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
  instructor: { id: string; name: string };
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
  categories: CategoryData[];
  topInstructors: InstructorRailData[];
}

export async function getHomepageData(): Promise<HomepageData> {
  const DEFAULT_SECTIONS: SectionConfig[] = [
    { id: "hero", type: "hero", title: "Welcome", visible: true },
    { id: "popular", type: "popular_courses", title: "Popular Courses", visible: true },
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
    const now = new Date();
    const sponsoredPlacements = await db.sponsoredPlacement.findMany({
      where: {
        startDate: { lte: now },
        endDate: { gte: now },
      },
      include: {
        course: {
          include: {
            instructor: { select: { id: true, name: true } },
            category: { select: { id: true, name: true, slug: true } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    const sponsoredCourses = sponsoredPlacements.map((p) => ({
      ...p.course,
      price: Number(p.course.price ?? 0),
      averageRating: Number(p.course.averageRating ?? 0),
      homepageSection: p.homepageSection,
      endDate: p.endDate,
    }));

    // 3. Get user-specific recommendations (if logged in)
    let recommendedCourses: HomepageData["recommendedCourses"] = [];
    try {
      const session = await auth.api.getSession({ headers: await headers() });
      if (session?.user?.id) {
        recommendedCourses = await getRecommendedCourses(session.user.id, 20);
      }
    } catch {
      // Not logged in or session error — show empty recommendations
    }

    // 4. Get popular courses (fallback for non-logged-in users)
    const popularCourses = await db.course.findMany({
      where: { status: "PUBLISHED" },
      include: {
        instructor: { select: { id: true, name: true } },
        category: { select: { id: true, name: true, slug: true } },
      },
      orderBy: [{ enrolledCount: "desc" }, { averageRating: "desc" }],
      take: 12,
    });

    const popularCoursesSerialized = popularCourses.map((c) => ({
      ...c,
      price: Number(c.price ?? 0),
      averageRating: Number(c.averageRating ?? 0),
    }));

    // 5. Get categories with course counts
    const categories = await db.category.findMany({
      include: {
        _count: {
          select: {
            courses: { where: { status: "PUBLISHED" } },
          },
        },
      },
      orderBy: { sortOrder: "asc" },
    });

    // 6. Get top instructors by enrolled students
    const topInstructorsProfiles = await db.instructorProfile.findMany({
      where: {
        user: { roleAssignments: { some: { role: "INSTRUCTOR", revokedAt: null } } },
      },
      include: { user: { select: { id: true, name: true, avatarUrl: true } } },
      orderBy: [{ totalStudents: "desc" }],
      take: 8,
    });

    const topInstructors = topInstructorsProfiles.map((p) => ({
      id: p.user.id,
      name: p.user.name,
      avatarUrl: p.user.avatarUrl,
      domains: Array.isArray(p.domains) ? (p.domains as string[]) : [],
      totalStudents: p.totalStudents ?? 0,
      publishedCourses: p.publishedCourses ?? 0,
      averageRating: Number(p.averageRating ?? 0),
    }));

    return {
      sections,
      sponsoredCourses,
      recommendedCourses: recommendedCourses.map((c) => ({
        ...c,
        price: Number(c.price ?? 0),
        averageRating: Number(c.averageRating ?? 0),
      })),
      popularCourses: popularCoursesSerialized,
      categories,
      topInstructors,
    };
  } catch {
    // Database unreachable or any other error — return safe defaults
    return {
      sections: DEFAULT_SECTIONS,
      sponsoredCourses: [],
      recommendedCourses: [],
      popularCourses: [],
      categories: [],
      topInstructors: [],
    };
  }
}

// ─── Admin: Layout Config Persistence ──────────────────

export interface Section {
  id: string;
  type: string;
  title: string;
  visible: boolean;
}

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

export async function saveHomepageLayout(sections: Section[], locale: string = "en") {
  const { userId } = await requireAdminSession();
  const parsed = saveLayoutSchema.parse({ sections, locale });

  const { allowed } = await checkRateLimit(`homepage:${userId}`, RATE_LIMITS.HOMEPAGE_LAYOUT);
  if (!allowed) throw new Error("RATE_LIMITED: Too many layout save requests. Please wait.");

  const saved = await db.homepageLayoutConfig.upsert({
    where: { locale: parsed.locale },
    update: {
      sections: parsed.sections as unknown as object,
      updatedByUserId: userId,
    },
    create: {
      locale: parsed.locale,
      sections: parsed.sections as unknown as object,
      updatedByUserId: userId,
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "homepage.layout.update",
    targetType: "HomepageLayoutConfig",
    targetId: saved.id,
    details: { locale: parsed.locale, sectionCount: parsed.sections.length, sectionTypes: parsed.sections.map((s) => s.type) },
  });

  return {
    id: saved.id,
    locale: saved.locale,
    sections: parsed.sections,
    updatedAt: saved.updatedAt,
  };
}
