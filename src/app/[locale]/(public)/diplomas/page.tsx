import { Suspense } from "react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { getCatalogDiplomas, getDiplomaInstructors } from "@/actions/diploma";
import { getCatalogCategories } from "@/actions/course";
import { DiplomaCatalogClient } from "@/components/diplomas/diploma-catalog-client";
import { staticPageMetadata } from "@/lib/seo";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  return staticPageMetadata("diplomas", locale, "/diplomas");
}

interface DiplomaCatalogPageProps {
  searchParams: Promise<Record<string, string | undefined>>;
}

const PAGE_SIZE = 12;

export default async function DiplomaCatalogPage(props: DiplomaCatalogPageProps) {
  const params = await props.searchParams;
  const t = await getTranslations();

  const search = params.search;
  const category = params.category;
  const instructor = params.instructor;
  const sort = (params.sort ?? "newest") as
    | "newest"
    | "popular"
    | "rating"
    | "price-low"
    | "price-high"
    | "title";
  const page = Math.max(1, Number(params.page) || 1);
  const offset = (page - 1) * PAGE_SIZE;

  const [{ diplomas, total }, categories, instructors] = await Promise.all([
    getCatalogDiplomas({ search, category, instructorId: instructor, sort, limit: PAGE_SIZE, offset }),
    getCatalogCategories(),
    getDiplomaInstructors(),
  ]);

  const serializedDiplomas = diplomas.map((d) => ({
    ...d,
    publishedAt: d.publishedAt?.toISOString() ?? null,
  }));

  const currentFilters: Record<string, string | undefined> = {
    search,
    category,
    instructor,
    sort,
    page: page > 1 ? String(page) : undefined,
  };

  return (
    <div className="min-h-screen bg-surface-alt">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-text">{t('diploma.catalog.title')}</h1>
          <p className="text-text-muted mt-2">{t('diploma.catalog.subtitle')}</p>
        </div>

        <Suspense fallback={<div className="text-text-muted">{t('common.loading')}</div>}>
          <DiplomaCatalogClient
            diplomas={serializedDiplomas}
            total={total}
            categories={categories}
            instructors={instructors}
            currentFilters={currentFilters}
            page={page}
            pageSize={PAGE_SIZE}
          />
        </Suspense>
      </div>
    </div>
  );
}
