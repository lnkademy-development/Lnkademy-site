"use client";

import { useTranslations } from "next-intl";
import { CourseCard } from "@/components/courses/course-card";
import { FilterBar } from "@/components/courses/filter-bar";

type CourseData = {
  id: string;
  title: string;
  slug: string;
  description: string;
  price: number | null;
  level: string;
  language: string;
  thumbnailUrl: string | null;
  enrolledCount: number;
  averageRating: number;
  category: { id: string; name: string; slug: string };
  instructor: { id: string; name: string; username: string | null };
};

type CategoryData = {
  id: string;
  name: string;
  slug: string;
  _count: { courses: number };
};

interface CatalogClientProps {
  courses: CourseData[];
  total: number;
  categories: CategoryData[];
  currentFilters: Record<string, string | undefined>;
}

export function CatalogClient({
  courses,
  total,
  categories,
  currentFilters,
}: CatalogClientProps) {
  const t = useTranslations();
  return (
    <div>
      <FilterBar categories={categories} currentFilters={currentFilters} />

      <div className="mt-6">
        <p className="text-sm text-text-muted mb-4">
          {t('catalog.resultsCount', { count: total })}
        </p>

        {courses.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-text-muted text-lg">{t('catalog.noResults')}</p>
            <p className="text-text-muted text-sm mt-2">{t('catalog.noResultsHint')}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {courses.map((course) => (
              <CourseCard key={course.id} course={course} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
