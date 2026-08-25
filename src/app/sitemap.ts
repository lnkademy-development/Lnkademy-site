import type { MetadataRoute } from "next";
import { db } from "@/lib/db";

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL ?? "http://localhost:3000";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();

  // Static pages
  const staticPages: MetadataRoute.Sitemap = [
    {
      url: BASE_URL,
      lastModified: now,
      changeFrequency: "daily",
      priority: 1,
    },
    {
      url: `${BASE_URL}/courses`,
      lastModified: now,
      changeFrequency: "daily",
      priority: 0.9,
    },
    {
      url: `${BASE_URL}/for-instructors`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.5,
    },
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

  const coursePages: MetadataRoute.Sitemap = courses.map((course) => ({
    url: `${BASE_URL}/courses/${course.slug}`,
    lastModified: course.updatedAt ?? course.publishedAt ?? now,
    changeFrequency: "weekly" as const,
    priority: 0.8,
  }));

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

  const instructorPages: MetadataRoute.Sitemap = instructors.map((instructor) => ({
    url: `${BASE_URL}/instructors/${instructor.id}`,
    lastModified: instructor.updatedAt ?? now,
    changeFrequency: "weekly" as const,
    priority: 0.7,
  }));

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

  const studentPages: MetadataRoute.Sitemap = students.map((student) => ({
    url: `${BASE_URL}/u/${student.username}`,
    lastModified: student.updatedAt ?? now,
    changeFrequency: "monthly" as const,
    priority: 0.4,
  }));

  // Certificate verification pages (public, no auth required)
  const certificates = await db.certificate.findMany({
    select: {
      verificationCode: true,
      issuedAt: true,
    },
    orderBy: { issuedAt: "desc" },
  });

  const certPages: MetadataRoute.Sitemap = certificates.map((cert) => ({
    url: `${BASE_URL}/verify/${cert.verificationCode}`,
    lastModified: cert.issuedAt,
    changeFrequency: "never" as const,
    priority: 0.3,
  }));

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

  const sitePageEntries: MetadataRoute.Sitemap = sitePages.map((page) => ({
    url: `${BASE_URL}/${page.locale === "en" ? "" : `${page.locale}/`}page/${page.slug}`,
    lastModified: page.updatedAt ?? page.publishedAt ?? now,
    changeFrequency: "weekly" as const,
    priority: 0.5,
  }));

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

  const blogEntries: MetadataRoute.Sitemap = [
    {
      url: `${BASE_URL}/blog`,
      lastModified: now,
      changeFrequency: "daily" as const,
      priority: 0.7,
    },
    ...blogArticles.map((article) => ({
      url: `${BASE_URL}/blog/${article.slug}`,
      lastModified: article.updatedAt ?? article.publishedAt ?? now,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
  ];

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
