import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getCatalogItems, getCatalogCategories } from "@/actions/course";
import type { CatalogItemType } from "@/actions/course";
import { CatalogClient } from "@/components/courses/catalog-client";

export const metadata: Metadata = {
  title: "Course & Diploma Catalog | LNKADEMY",
  description: "Browse our catalog of courses and diploma programs in web development, mobile development, data science, AI, design, and more. Filter by type, category, level, language, and price.",
  openGraph: {
    title: "Course & Diploma Catalog | LNKADEMY",
    description: "Discover courses and diploma programs from expert instructors in Egypt. Filter by type, category, level, language, and price.",
    type: "website",
    siteName: "LNKADEMY",
  },
  twitter: {
    card: "summary",
    title: "Course & Diploma Catalog | LNKADEMY",
    description: "Discover courses and diploma programs from expert instructors in Egypt.",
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
  const type = (params.type ?? "all") as CatalogItemType;

  const [{ items, total, courseCount, diplomaCount }, categories] = await Promise.all([
    getCatalogItems({
      category,
      level,
      language,
      minPrice,
      maxPrice,
      minRating,
      search,
      sort,
      type,
      limit: 50,
    }),
    getCatalogCategories(),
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
    type,
  };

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
            items={items}
            total={total}
            courseCount={courseCount}
            diplomaCount={diplomaCount}
            categories={categories}
            currentFilters={currentFilters}
          />
        </Suspense>
      </div>
    </div>
  );
}
