"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CourseCard } from "./course-card";

interface CourseData {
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

export function CourseRail({
  title,
  courses,
  viewAllHref,
  accentLeft,
}: {
  title: string;
  courses: CourseData[];
  viewAllHref?: string;
  accentLeft?: boolean;
}) {
  const t = useTranslations();
  if (courses.length === 0) return null;

  return (
    <section className="py-10">
      <div className="max-w-6xl mx-auto px-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            {accentLeft && <span className="w-1 h-7 rounded-full bg-accent flex-shrink-0" />}
            <h2 className="text-2xl font-bold text-text">{title}</h2>
          </div>
          {viewAllHref && (
            <Link
              href={viewAllHref}
              className="flex items-center gap-1 text-sm text-primary hover:text-primary/80 font-medium"
            >
              {t('common.viewAll')} <ArrowRight className="w-4 h-4" />
            </Link>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {courses.slice(0, 8).map((course) => (
            <CourseCard key={course.id} course={course} />
          ))}
        </div>
      </div>
    </section>
  );
}
