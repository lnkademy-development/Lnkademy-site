import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getCatalogCourses, getCatalogCategories } from "@/actions/course";
import { getCatalogDiplomas } from "@/actions/diploma";
import { CatalogClient } from "@/components/courses/catalog-client";

export const metadata: Metadata = {
  title: "Course Catalog | LNKADEMY",
  description: "Browse our catalog of courses in web development, mobile development, data science, AI, design, and more. Filter by category, level, language, and price.",
  openGraph: {
    title: "Course Catalog | LNKADEMY",
    description: "Discover courses from expert instructors in Egypt. Filter by category, level, language, and price.",
    type: "website",
    siteName: "LNKADEMY",
  },
  twitter: {
    card: "summary",
    title: "Course Catalog | LNKADEMY",
    description: "Discover courses from expert instructors in Egypt.",
  },
};

interface CatalogPageProps {
  searchParams: Promise<Record<string, string | undefined>>;
}

export default async function CatalogPage(props: CatalogPageProps) {
  const params = await props.searchParams;
  const t = await getTranslations();

  const category = params.category;
  const level = params.level;
  const language = params.language;
  const minPrice = params.minPrice ? Number(params.minPrice) : undefined;
  const maxPrice = params.maxPrice ? Number(params.maxPrice) : undefined;
  const minRating = params.minRating ? Number(params.minRating) : undefined;
  const search = params.search;
  const sort = params.sort ?? "popular";

  const [{ courses, total }, categories, diplomas] = await Promise.all([
    getCatalogCourses({
      category,
      level,
      language,
      minPrice,
      maxPrice,
      minRating,
      search,
      sort,
      limit: 50,
    }),
    getCatalogCategories(),
    getCatalogDiplomas({ limit: 8 }),
  ]);

  const currentFilters: Record<string, string | undefined> = {
    category,
    level,
    language,
    minPrice: params.minPrice,
    maxPrice: params.maxPrice,
    minRating: params.minRating,
    search,
    sort,
  };

  const serializedCourses = courses.map((c) => ({
    ...c,
    price: c.price != null ? Number(c.price) : null,
  }));

  const serializedDiplomas = diplomas.map((d) => ({
    ...d,
    publishedAt: d.publishedAt?.toISOString() ?? null,
    instructor: {
      id: d.instructor.id,
      name: d.instructor.name,
      username: d.instructor.username,
      verified: d.instructor.verified,
      badgePoints: d.instructor.badgePoints,
      badgeTitleKey: d.instructor.badgeTitleKey,
    },
  }));

  return (
    <div className="min-h-screen bg-surface-alt">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-text">{t('catalog.title')}</h1>
          <p className="text-text-muted mt-2">
            {t('catalog.subtitle')}
          </p>
        </div>

        <Suspense fallback={<div className="text-text-muted">{t('common.loading')}</div>}>
          <CatalogClient
            courses={serializedCourses}
            total={total}
            categories={categories}
            currentFilters={currentFilters}
            diplomas={serializedDiplomas}
          />
        </Suspense>
      </div>
    </div>
  );
}
