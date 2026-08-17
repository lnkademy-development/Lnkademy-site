"use client";

import { useTranslations } from "next-intl";
import { CourseCard } from "@/components/courses/course-card";
import { DiplomaCard } from "@/components/diplomas/diploma-card";
import { FilterBar } from "@/components/courses/filter-bar";
import type { CatalogItem } from "@/actions/course";

type CategoryData = {
  id: string;
  name: string;
  slug: string;
  _count: { courses: number };
};

interface CatalogClientProps {
  items: CatalogItem[];
  total: number;
  courseCount: number;
  diplomaCount: number;
  categories: CategoryData[];
  currentFilters: Record<string, string | undefined>;
}

export function CatalogClient({
  items,
  total,
  courseCount,
  diplomaCount,
  categories,
  currentFilters,
}: CatalogClientProps) {
  const t = useTranslations();

  return (
    <div>
      <FilterBar
        categories={categories}
        currentFilters={currentFilters}
        showTypeFilter
        courseCount={courseCount}
        diplomaCount={diplomaCount}
      />

      <div className="mt-6">
        <p className="text-sm text-text-muted mb-4">
          {t('catalog.resultsCount', { count: total })}
        </p>

        {items.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-text-muted text-lg">{t('catalog.noResults')}</p>
            <p className="text-text-muted text-sm mt-2">{t('catalog.noResultsHint')}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {items.map((item) =>
              item.type === "course" ? (
                <CourseCard key={`course-${item.id}`} course={item} />
              ) : (
                <DiplomaCard key={`diploma-${item.id}`} diploma={item} />
              )
            )}
          </div>
        )}
      </div>
    </div>
  );
}
