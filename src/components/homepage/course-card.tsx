"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { Star, Users, Award, BadgeCheck } from "lucide-react";

interface CourseCardProps {
  id: string;
  title: string;
  slug: string;
  thumbnailUrl: string | null;
  price: number;
  averageRating: number;
  enrolledCount: number;
  instructor: {
    id: string;
    name: string;
    badgePoints?: number;
    badgeTitleKey?: string | null;
    verified?: boolean;
  };
  category: { id: string; name: string; slug: string } | null;
}

export function CourseCard({ course }: { course: CourseCardProps }) {
  const t = useTranslations();
  const showBadge =
    Boolean(course.instructor.badgeTitleKey) || (course.instructor.badgePoints ?? 0) > 0;
  return (
    <Link
      href={`/courses/${course.slug}`}
      className="group bg-surface border border-border rounded-lg overflow-hidden hover:shadow-lg transition-shadow relative"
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
          <span className="absolute top-2 left-2 px-2 py-0.5 text-xs font-medium bg-primary/90 text-white rounded">
            {course.category.name}
          </span>
        )}
      </div>
      <div className="p-4">
        <h3 className="font-medium text-text text-sm line-clamp-2 mb-1 group-hover:text-primary transition-colors">
          {course.title}
        </h3>
        <p className="flex items-center gap-1 text-xs text-text-muted mb-2">
          {course.instructor.name}
          {course.instructor.verified && (
            <BadgeCheck className="w-3.5 h-3.5 text-secondary" aria-label="Verified instructor" />
          )}
        </p>
        {showBadge && (
          <p className="flex items-center gap-1 mb-2">
            <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-primary bg-primary/10 rounded px-1.5 py-0.5">
              <Award className="w-3 h-3" />
              {course.instructor.badgeTitleKey
                ? t(`badge.tiers.${course.instructor.badgeTitleKey}`)
                : t('badge.points', { count: course.instructor.badgePoints ?? 0 })}
            </span>
          </p>
        )}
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
          <span className="text-sm font-bold text-primary">
            {course.price > 0 ? `${course.price.toLocaleString()} EGP` : t('course.free')}
          </span>
        </div>
      </div>
    </Link>
  );
}
