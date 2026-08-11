"use client";

import { useTranslations } from "next-intl";
import { CourseCard } from "@/components/courses/course-card";
import { FilterBar } from "@/components/courses/filter-bar";
import { DiplomaCard } from "@/components/diplomas/diploma-card";
import { Layers } from "lucide-react";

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

type DiplomaData = {
  id: string;
  slug: string;
  title: string;
  description: string;
  coverImageUrl: string | null;
  price: number | null;
  pricingPolicy: string;
  publishedAt: string | null;
  componentCount: number;
  componentSum: number;
  totalEnrolled: number;
  rollupRating: number;
  certificateAvailable: boolean;
  instructor: {
    id: string;
    name: string;
    username: string;
    verified: boolean;
    badgePoints: number;
    badgeTitleKey: string | null;
  };
};

interface CatalogClientProps {
  courses: CourseData[];
  total: number;
  categories: CategoryData[];
  currentFilters: Record<string, string | undefined>;
  diplomas?: DiplomaData[];
}

export function CatalogClient({
  courses,
  total,
  categories,
  currentFilters,
  diplomas = [],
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

      {diplomas.length > 0 && (
        <div className="mt-14">
          <div className="flex items-center gap-2 mb-1">
            <Layers className="w-5 h-5 text-amber-700" />
            <h2 className="text-2xl font-bold text-text">{t('diploma.catalogTitle')}</h2>
          </div>
          <p className="text-sm text-text-muted mb-5">{t('diploma.catalogSubtitle')}</p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {diplomas.map((diploma) => (
              <DiplomaCard key={diploma.id} diploma={diploma} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
