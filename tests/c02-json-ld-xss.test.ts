import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getCourseBySlug: vi.fn(),
  getReviewStats: vi.fn(),
  getRelatedCourses: vi.fn(),
  getCourseDiplomas: vi.fn(),
  getInstructorProfile: vi.fn(),
  getSession: vi.fn(),
  headers: vi.fn(),
  getTranslations: vi.fn(),
  notFound: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  notFound: mocks.notFound,
}));

vi.mock("next/headers", () => ({
  headers: mocks.headers,
}));

vi.mock("next-intl/server", () => ({
  getTranslations: mocks.getTranslations,
}));

vi.mock("next/link", async () => {
  const ReactModule = await import("react");

  return {
    default: ({
      href,
      children,
      ...props
    }: {
      href?: string;
      children?: React.ReactNode;
      [key: string]: unknown;
    }) => ReactModule.createElement("a", { href, ...props }, children),
  };
});

vi.mock("lucide-react", () => ({
  Star: () => null,
  Users: () => null,
  Clock: () => null,
  BarChart3: () => null,
  Globe: () => null,
  PlayCircle: () => null,
  ChevronDown: () => null,
  ChevronRight: () => null,
  Lock: () => null,
  CheckCircle: () => null,
  BadgeCheck: () => null,
  Award: () => null,
  Tags: () => null,
  HelpCircle: () => null,
  Target: () => null,
  GraduationCap: () => null,
  Infinity: () => null,
  Smartphone: () => null,
  Quote: () => null,
}));

vi.mock("@/actions/course", () => ({
  getCourseBySlug: mocks.getCourseBySlug,
  getReviewStats: mocks.getReviewStats,
  getRelatedCourses: mocks.getRelatedCourses,
}));

vi.mock("@/actions/diploma", () => ({
  getCourseDiplomas: mocks.getCourseDiplomas,
}));

vi.mock("@/actions/profile", () => ({
  getInstructorProfile: mocks.getInstructorProfile,
}));

vi.mock("@/lib/auth", () => ({
  auth: { api: { getSession: mocks.getSession } },
}));

vi.mock("@/lib/db", () => ({
  db: {},
}));

vi.mock("@/lib/format", () => ({
  formatPrice: (value: number) => String(value),
}));

vi.mock("@/components/courses/enroll-button-client", () => ({
  EnrollButtonClient: () => null,
}));

vi.mock("@/components/courses/ai-addon-section", () => ({
  AiAddOnSection: () => null,
}));

vi.mock("@/components/courses/course-review-form", () => ({
  CourseReviewForm: () => null,
}));

vi.mock("@/components/courses/course-detail-tabs", () => ({
  CourseDetailTabs: () => null,
}));

vi.mock("@/components/homepage/course-card", () => ({
  CourseCard: () => null,
}));

vi.mock("@/components/diplomas/course-diploma-banner", () => ({
  CourseDiplomaBanner: () => null,
}));

vi.mock("@/components/learning/module-lessons", () => ({
  ModuleLessons: () => null,
}));

vi.mock("@/components/profile/profile-actions", () => ({
  ProfileActions: () => null,
}));

vi.mock("@/components/instructor/profile-renderer", () => ({
  ProfileRenderer: () => null,
}));

import CourseDetailPage from "@/app/[locale]/(public)/courses/[slug]/page";
import InstructorProfilePage from "@/app/[locale]/(public)/instructors/[id]/page";
import { serializeJsonLd } from "@/lib/sanitize/json-ld";

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:3000";
const BREAKOUT = "</script><img src=x onerror=alert(document.domain)>";
const SEPARATORS = "line\u2028paragraph\u2029end";

function extractJsonLd(markup: string): Record<string, unknown> {
  const matches = [
    ...markup.matchAll(/<script type="application\/ld\+json">([^<]*)<\/script>/g),
  ];

  if (matches.length !== 1) {
    throw new Error("Expected exactly one rendered JSON-LD script");
  }

  return JSON.parse(matches[0][1]) as Record<string, unknown>;
}

function makeCourse(overrides: Record<string, unknown> = {}) {
  return {
    id: "course-1",
    slug: "normal-course",
    title: "Normal Course",
    description: "Normal course description",
    status: "PUBLISHED",
    price: 499,
    level: "BEGINNER",
    language: "EN",
    thumbnailUrl: "https://example.com/thumb.png",
    instructorId: "instructor-1",
    instructor: {
      id: "instructor-1",
      name: "Dr. Ada",
      username: "ada",
      avatarUrl: null,
      verified: true,
      badgeTitleKey: null,
      bio: null,
      experience: null,
      organization: null,
    },
    category: { id: "category-1", name: "Security", slug: "security" },
    averageRating: 4.5,
    enrolledCount: 12,
    publishedAt: new Date("2026-01-02T00:00:00.000Z"),
    tags: ["security"],
    estimatedHours: 5,
    certificateAvailable: true,
    modules: [
      {
        id: "module-1",
        title: "Module 1",
        lessons: [
          {
            id: "lesson-1",
            title: "Lesson 1",
            type: "VIDEO",
            isPreview: false,
            videoDurationSec: 5400,
          },
        ],
      },
    ],
    prerequisites: "",
    targetAudience: "",
    faqs: [],
    coInstructors: [],
    learningOutcomes: [],
    reviews: [],
    ...overrides,
  };
}

function makeReviewStats(total = 2) {
  return {
    total,
    distribution: total > 0 ? [{ rating: 5, count: total }] : [],
  };
}

async function renderCourse(
  course: ReturnType<typeof makeCourse>,
  reviewStats = makeReviewStats()
): Promise<string> {
  mocks.getCourseBySlug.mockResolvedValue(course);
  mocks.getReviewStats.mockResolvedValue(reviewStats);
  mocks.getRelatedCourses.mockResolvedValue([]);
  mocks.getCourseDiplomas.mockResolvedValue([]);

  const element = await CourseDetailPage({
    params: Promise.resolve({ slug: course.slug }),
  });

  return renderToStaticMarkup(element);
}

function makeInstructor(overrides: Record<string, unknown> = {}) {
  return {
    user: {
      id: "instructor-1",
      name: "Dr. Ada",
      username: "ada",
      avatarUrl: null,
      createdAt: new Date("2024-01-02T00:00:00.000Z"),
    },
    profile: {
      bio: "Normal instructor bio",
      experience: null,
      domains: ["Security", "Networking"],
      socialLinks: {
        linkedin: "https://linkedin.com/in/ada",
        github: "https://github.com/ada",
      },
      verified: true,
      organization: null,
    },
    layout: { sections: [], theme: {}, navbar: {} },
    stats: {
      totalStudents: 10,
      publishedCourses: 2,
      averageRating: 4.6,
      yearsActive: 5,
    },
    badgeStanding: {},
    courses: [],
    ...overrides,
  };
}

async function renderInstructor(
  data: ReturnType<typeof makeInstructor>
): Promise<string> {
  mocks.getInstructorProfile.mockResolvedValue(data);
  mocks.getSession.mockResolvedValue(null);

  const element = await InstructorProfilePage({
    params: Promise.resolve({ id: data.user.id }),
  });

  return renderToStaticMarkup(element);
}

beforeEach(() => {
  for (const mock of Object.values(mocks)) {
    mock.mockReset();
  }

  mocks.headers.mockResolvedValue(new Headers());
  mocks.getTranslations.mockResolvedValue((key: string) => key);
  mocks.getSession.mockResolvedValue(null);
  mocks.notFound.mockImplementation(() => {
    throw new Error("NOT_FOUND");
  });
});

describe("C-02 serializeJsonLd compatibility", () => {
  it("preserves parsed JSON semantics and normal byte output", () => {
    const value = {
      "@context": "https://schema.org",
      "@type": "Course",
      name: "Normal value",
      rating: 4.5,
      active: true,
      empty: null,
      optional: undefined,
      nested: { keep: 1, drop: undefined },
      list: [1, undefined, "three"],
    };

    const serialized = serializeJsonLd(value);

    expect(serialized).toBe(JSON.stringify(value));
    expect(JSON.parse(serialized)).toEqual(JSON.parse(JSON.stringify(value)));
    expect(JSON.parse(serialized)).not.toHaveProperty("optional");
    expect(JSON.parse(serialized).nested).not.toHaveProperty("drop");
    expect(JSON.parse(serialized).list[1]).toBeNull();
  });

  it("escapes hostile characters while preserving the original string values", () => {
    const value = {
      title: BREAKOUT,
      text: `A & B < C > D ${SEPARATORS}`,
      list: [BREAKOUT, "R&D"],
    };

    const serialized = serializeJsonLd(value);

    expect(serialized).not.toMatch(/[<>&\u2028\u2029]/);
    expect(serialized.toLowerCase()).not.toContain("</script");
    expect(serialized).toContain("\\u003c/script\\u003e");
    expect(serialized).toContain("\\u0026");
    expect(serialized).toContain("\\u2028");
    expect(serialized).toContain("\\u2029");
    expect(JSON.parse(serialized)).toEqual(value);
  });

  it("keeps the helper's documented root undefined behavior", () => {
    expect(serializeJsonLd(undefined)).toBe("null");
  });
});

describe("C-02 course JSON-LD rendering", () => {
  it("renders the existing Course schema with all values intact", async () => {
    const markup = await renderCourse(makeCourse());
    const jsonLd = extractJsonLd(markup);

    expect(jsonLd).toEqual({
      "@context": "https://schema.org",
      "@type": "Course",
      name: "Normal Course",
      description: "Normal course description",
      provider: {
        "@type": "Organization",
        name: "LNKADEMY",
        url: BASE_URL,
      },
      instructor: {
        "@type": "Person",
        name: "Dr. Ada",
        url: `${BASE_URL}/instructors/instructor-1`,
      },
      category: "Security",
      courseLevel: "BEGINNER",
      inLanguage: "en",
      numberOfLessons: 1,
      duration: "PT90M",
      aggregateRating: {
        "@type": "AggregateRating",
        ratingValue: 4.5,
        reviewCount: 2,
        bestRating: 5,
        worstRating: 1,
      },
      offers: {
        "@type": "Offer",
        price: 499,
        priceCurrency: "EGP",
        availability: "https://schema.org/InStock",
        url: `${BASE_URL}/courses/normal-course`,
      },
      image: "https://example.com/thumb.png",
      url: `${BASE_URL}/courses/normal-course`,
    });
  });

  it("omits optional rating, duration, and image fields when absent", async () => {
    const markup = await renderCourse(
      makeCourse({
        price: 0,
        language: "AR",
        averageRating: 0,
        thumbnailUrl: null,
        modules: [
          {
            id: "module-1",
            title: "Module 1",
            lessons: [
              {
                id: "lesson-1",
                title: "Lesson 1",
                type: "TEXT",
                isPreview: false,
                videoDurationSec: null,
              },
            ],
          },
        ],
      }),
      makeReviewStats(0)
    );
    const jsonLd = extractJsonLd(markup);

    expect(jsonLd["@type"]).toBe("Course");
    expect(jsonLd.inLanguage).toBe("ar");
    expect(jsonLd.numberOfLessons).toBe(1);
    expect(jsonLd.offers).toEqual({
      "@type": "Offer",
      price: 0,
      priceCurrency: "EGP",
      availability: "https://schema.org/InStock",
      url: `${BASE_URL}/courses/normal-course`,
    });
    expect(jsonLd).not.toHaveProperty("duration");
    expect(jsonLd).not.toHaveProperty("aggregateRating");
    expect(jsonLd).not.toHaveProperty("image");
  });

  it("prevents hostile course values from breaking out of the JSON-LD script", async () => {
    const hostileSlug = `evil${BREAKOUT}?x=1&y=2`;
    const hostileImage = `https://example.com/${BREAKOUT}?a=1&b=2`;
    const hostileDescription = `Description & <tag> ${BREAKOUT} ${SEPARATORS}`;
    const hostileCategory = `Security <b>${BREAKOUT}</b>`;

    const markup = await renderCourse(
      makeCourse({
        title: BREAKOUT,
        description: hostileDescription,
        slug: hostileSlug,
        thumbnailUrl: hostileImage,
        category: {
          id: "category-1",
          name: hostileCategory,
          slug: "security",
        },
        instructor: {
          id: "instructor-1",
          name: BREAKOUT,
          username: "ada",
          avatarUrl: null,
          verified: true,
          badgeTitleKey: null,
          bio: null,
          experience: null,
          organization: null,
        },
      })
    );

    expect(markup).toContain('<script type="application/ld+json">');
    expect(markup.toLowerCase()).not.toContain("</script><img");
    expect(markup).not.toContain('<img src=x onerror=');

    const matches = [
      ...markup.matchAll(/<script type="application\/ld\+json">([^<]*)<\/script>/g),
    ];
    expect(matches).toHaveLength(1);
    const raw = matches[0][1];

    expect(raw).not.toMatch(/[<>&\u2028\u2029]/);
    expect(raw).toContain("\\u003c/script\\u003e");
    expect(raw).toContain("\\u0026");
    expect(raw).toContain("\\u2028");
    expect(raw).toContain("\\u2029");

    const jsonLd = extractJsonLd(markup);
    expect(jsonLd.name).toBe(BREAKOUT);
    expect(jsonLd.description).toBe(hostileDescription);
    expect((jsonLd.instructor as { name: string }).name).toBe(BREAKOUT);
    expect(jsonLd.category).toBe(hostileCategory);
    expect(jsonLd.image).toBe(hostileImage);
    expect(jsonLd.url).toBe(`${BASE_URL}/courses/${hostileSlug}`);
    expect((jsonLd.instructor as { url: string }).url).toBe(
      `${BASE_URL}/instructors/instructor-1`
    );
    expect((jsonLd.offers as { url: string }).url).toBe(
      `${BASE_URL}/courses/${hostileSlug}`
    );
  });
});

describe("C-02 instructor JSON-LD rendering", () => {
  it("renders the existing Person schema with all values intact", async () => {
    const markup = await renderInstructor(makeInstructor());
    const jsonLd = extractJsonLd(markup);

    expect(jsonLd).toEqual({
      "@context": "https://schema.org",
      "@type": "Person",
      name: "Dr. Ada",
      url: `${BASE_URL}/instructors/instructor-1`,
      jobTitle: "pageInstructor",
      description: "Normal instructor bio",
      knowsAbout: ["Security", "Networking"],
      sameAs: [
        "https://linkedin.com/in/ada",
        "https://github.com/ada",
      ],
      memberOf: {
        "@type": "Organization",
        name: "LNKADEMY",
        url: BASE_URL,
      },
      aggregateRating: {
        "@type": "AggregateRating",
        ratingValue: 4.6,
        bestRating: 5,
        worstRating: 1,
      },
    });
  });

  it("keeps empty arrays and omits aggregateRating when there is no rating", async () => {
    const markup = await renderInstructor(
      makeInstructor({
        profile: {
          bio: "Normal instructor bio",
          experience: null,
          domains: [],
          socialLinks: {},
          verified: true,
          organization: null,
        },
        stats: {
          totalStudents: 0,
          publishedCourses: 0,
          averageRating: 0,
          yearsActive: 1,
        },
      })
    );
    const jsonLd = extractJsonLd(markup);

    expect(jsonLd["@type"]).toBe("Person");
    expect(jsonLd.knowsAbout).toEqual([]);
    expect(jsonLd.sameAs).toEqual([]);
    expect(jsonLd).not.toHaveProperty("aggregateRating");
  });

  it("prevents hostile instructor values from breaking out of the JSON-LD script", async () => {
    const hostileBio = `Bio & <svg onload=alert(1)> ${BREAKOUT} ${SEPARATORS}`;
    const hostileSocial = `https://example.com/?q=${BREAKOUT}&x=1`;

    const markup = await renderInstructor(
      makeInstructor({
        user: {
          id: "instructor-1",
          name: BREAKOUT,
          username: "ada",
          avatarUrl: null,
          createdAt: new Date("2024-01-02T00:00:00.000Z"),
        },
        profile: {
          bio: hostileBio,
          experience: null,
          domains: ["<b>Security</b>", `R&D ${SEPARATORS}`],
          socialLinks: { website: hostileSocial },
          verified: true,
          organization: null,
        },
      })
    );

    expect(markup).toContain('<script type="application/ld+json">');
    expect(markup.toLowerCase()).not.toContain("</script><img");
    expect(markup).not.toContain('<img src=x onerror=');
    expect(markup).not.toContain("<svg");

    const matches = [
      ...markup.matchAll(/<script type="application\/ld\+json">([^<]*)<\/script>/g),
    ];
    expect(matches).toHaveLength(1);
    const raw = matches[0][1];

    expect(raw).not.toMatch(/[<>&\u2028\u2029]/);
    expect(raw).toContain("\\u003c/script\\u003e");
    expect(raw).toContain("\\u0026");
    expect(raw).toContain("\\u2028");
    expect(raw).toContain("\\u2029");

    const jsonLd = extractJsonLd(markup);
    expect(jsonLd.name).toBe(BREAKOUT);
    expect(jsonLd.description).toBe(hostileBio);
    expect(jsonLd.knowsAbout).toEqual(["<b>Security</b>", `R&D ${SEPARATORS}`]);
    expect(jsonLd.sameAs).toEqual([hostileSocial]);
    expect((jsonLd.memberOf as { name: string }).name).toBe("LNKADEMY");
  });
});
