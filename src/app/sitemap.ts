import type { MetadataRoute } from "next";
import { db } from "@/lib/db";

const BASE_URL = (process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:3000").replace(/\/+$/, "");

/**
 * English is served unprefixed and Arabic under /ar, so every entry is emitted
 * twice with the pair as hreflang alternates. A page that only exists in one
 * language is not listed at all.
 */
function localized(
  path: string,
  opts: { lastModified?: Date; changeFrequency?: MetadataRoute.Sitemap[number]["changeFrequency"]; priority?: number } = {},
): MetadataRoute.Sitemap {
  const suffix = path === "/" ? "" : path;
  const en = `${BASE_URL}${suffix || "/"}`;
  const ar = `${BASE_URL}/ar${suffix}`;
  const alternates = { languages: { en, ar, "x-default": en } };
  return [
    { url: en, alternates, ...opts },
    { url: ar, alternates, ...opts },
  ];
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  // Static pages
  const staticPages: MetadataRoute.Sitemap = [
    ...localized("/", { lastModified: now, changeFrequency: "daily", priority: 1 }),
    ...localized("/courses", { lastModified: now, changeFrequency: "daily", priority: 0.9 }),
    ...localized("/diplomas", { lastModified: now, changeFrequency: "weekly", priority: 0.8 }),
    ...localized("/instructors", { lastModified: now, changeFrequency: "weekly", priority: 0.8 }),
    ...localized("/organizations", { lastModified: now, changeFrequency: "weekly", priority: 0.6 }),
    ...localized("/blog", { lastModified: now, changeFrequency: "daily", priority: 0.7 }),
    ...localized("/faq", { lastModified: now, changeFrequency: "monthly", priority: 0.4 }),
    ...localized("/for-instructors", { lastModified: now, changeFrequency: "monthly", priority: 0.5 }),
    ...localized("/privacy", { lastModified: now, changeFrequency: "yearly", priority: 0.2 }),
    ...localized("/terms", { lastModified: now, changeFrequency: "yearly", priority: 0.2 }),
  ];

  // Published courses
  const courses = await db.course.findMany({
    where: { status: "PUBLISHED", deletedAt: null },
    select: {
      slug: true,
      updatedAt: true,
      publishedAt: true,
    },
    orderBy: { publishedAt: "desc" },
  });

  const coursePages: MetadataRoute.Sitemap = courses.flatMap((course) =>
    localized(`/courses/${course.slug}`, {
      lastModified: course.updatedAt ?? course.publishedAt ?? now,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    }),
  );

  // Instructor profiles (users with InstructorProfile + verified + at least one published course)
  const instructors = await db.user.findMany({
    where: {
      instructorProfile: { isNot: null },
      roleAssignments: {
        some: { role: "INSTRUCTOR", revokedAt: null },
      },
    },
    select: {
      id: true,
      updatedAt: true,
    },
  });

  const instructorPages: MetadataRoute.Sitemap = instructors.flatMap((instructor) =>
    localized(`/instructors/${instructor.id}`, {
      lastModified: instructor.updatedAt ?? now,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    }),
  );

  // Public student profiles (users with PublicProfile visible=true)
  const students = await db.user.findMany({
    where: {
      publicProfile: {
        visible: true,
      },
    },
    select: {
      username: true,
      updatedAt: true,
    },
  });

  const studentPages: MetadataRoute.Sitemap = students.flatMap((student) =>
    localized(`/u/${student.username}`, {
      lastModified: student.updatedAt ?? now,
      changeFrequency: "monthly" as const,
      priority: 0.4,
    }),
  );

  // Certificate verification pages (public, no auth required)
  const certificates = await db.certificate.findMany({
    select: {
      verificationCode: true,
      issuedAt: true,
    },
    orderBy: { issuedAt: "desc" },
  });

  const certPages: MetadataRoute.Sitemap = certificates.flatMap((cert) =>
    localized(`/verify/${cert.verificationCode}`, {
      lastModified: cert.issuedAt,
      changeFrequency: "never" as const,
      priority: 0.3,
    }),
  );

  // CMS site pages (published, per-locale slugs)
  const sitePages = await db.sitePage.findMany({
    where: { status: "PUBLISHED" },
    select: {
      slug: true,
      locale: true,
      updatedAt: true,
      publishedAt: true,
    },
  });

  const sitePageEntries: MetadataRoute.Sitemap = sitePages.flatMap((page) =>
    localized(`/page/${page.slug}`, {
      lastModified: page.updatedAt ?? page.publishedAt ?? now,
      changeFrequency: "weekly" as const,
      priority: 0.5,
    }),
  );

  // Published blog articles
  const blogArticles = await db.blogArticle.findMany({
    where: { status: "PUBLISHED", publishedAt: { not: null } },
    select: {
      slug: true,
      publishedAt: true,
      updatedAt: true,
    },
    orderBy: { publishedAt: "desc" },
  });

  const blogEntries: MetadataRoute.Sitemap = blogArticles.flatMap((article) =>
    localized(`/blog/${article.slug}`, {
      lastModified: article.updatedAt ?? article.publishedAt ?? now,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    }),
  );

  return [
    ...staticPages,
    ...coursePages,
    ...instructorPages,
    ...studentPages,
    ...certPages,
    ...sitePageEntries,
    ...blogEntries,
  ];
}
