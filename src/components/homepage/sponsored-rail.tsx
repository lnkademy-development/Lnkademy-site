"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { ArrowRight, Megaphone, Star, Users } from "lucide-react";

interface SponsoredCourseData {
  id: string;
  title: string;
  slug: string;
  thumbnailUrl: string | null;
  price: number;
  averageRating: number;
  enrolledCount: number;
  instructor: { id: string; name: string };
  category: { id: string; name: string; slug: string } | null;
  homepageSection: string;
}

export function SponsoredRail({
  courses,
  sectionTitle,
}: {
  courses: SponsoredCourseData[];
  sectionTitle?: string;
}) {
  const t = useTranslations();
  if (courses.length === 0) return null;

  return (
    <section className="py-10 bg-accent/5 border-y border-accent/20">
      <div className="max-w-6xl mx-auto px-6">
        <div className="flex items-center gap-2 mb-6">
          <Megaphone className="w-5 h-5 text-accent" />
          <h2 className="text-2xl font-bold text-text">
            {sectionTitle ?? t('homepage.sponsoredTitle')}
          </h2>
          <span className="px-2 py-0.5 text-xs font-medium bg-accent/10 text-accent rounded">
            {t('homepage.adLabel')}
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {courses.map((course) => (
            <Link
              key={course.id}
              href={`/courses/${course.slug}`}
              className="group bg-surface border border-accent/20 rounded-lg overflow-hidden hover:shadow-lg transition-shadow relative"
            >
              <div className="absolute top-0 left-0 right-0 h-0.5 bg-accent scale-x-0 group-hover:scale-x-100 transition-transform duration-200 origin-center" />
              <div className="aspect-video bg-surface-muted relative overflow-hidden">
                {course.thumbnailUrl ? (
                  <img
                    src={course.thumbnailUrl}
                    alt={course.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-text-muted text-sm">
                    {t('common.noData')}
                  </div>
                )}
                {course.category && (
                  <span className="absolute top-2 left-2 px-2 py-0.5 text-xs font-medium bg-accent/90 text-white rounded">
                    {course.category.name}
                  </span>
                )}
              </div>
              <div className="p-4">
                <h3 className="font-medium text-text text-sm line-clamp-2 mb-1 group-hover:text-accent transition-colors">
                  {course.title}
                </h3>
                <p className="text-xs text-text-muted mb-2">{course.instructor.name}</p>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1">
                    <Star className="w-3.5 h-3.5 fill-yellow-400 text-yellow-400" />
                    <span className="text-xs font-medium text-text">
                      {course.averageRating > 0 ? course.averageRating.toFixed(1) : t('common.new')}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 text-xs text-text-muted">
                    <Users className="w-3 h-3" />
                    {course.enrolledCount}
                  </div>
                </div>
                <div className="mt-2 pt-2 border-t border-border">
                  <span className="text-sm font-bold text-accent">
                    {course.price > 0 ? `${course.price.toLocaleString()} EGP` : t('course.free')}
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
