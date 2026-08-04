"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { Star, Users, Award, BadgeCheck } from "lucide-react";
import { formatPrice } from "@/lib/format";

type CourseCardData = {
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
  instructor: {
    id: string;
    name: string;
    username: string | null;
    badgePoints?: number;
    badgeTitleKey?: string | null;
    verified?: boolean;
  };
};

function LevelBadge({ level }: { level: string }) {
  const t = useTranslations('catalog.filters');
  const label =
    level === "BEGINNER" ? t('beginner') :
    level === "INTERMEDIATE" ? t('intermediate') :
    level === "ADVANCED" ? t('advanced') :
    level;
  const colors: Record<string, string> = {
    BEGINNER: "bg-success/15 text-success",
    INTERMEDIATE: "bg-secondary/15 text-secondary",
    ADVANCED: "bg-hot/15 text-hot",
  };
  return (
    <span className={`inline-block px-2 py-0.5 text-xs font-medium rounded ${colors[level] ?? "bg-surface-muted text-text-muted"}`}>
      {label}
    </span>
  );
}

export function CourseCard({ course }: { course: CourseCardData }) {
  const t = useTranslations();
  const priceNum = course.price ?? 0;

  return (
    <Link
      href={`/courses/${course.slug}`}
      className="group block bg-surface rounded-xl border border-border overflow-hidden hover:shadow-lg hover:border-primary/30 transition-all duration-200 relative"
    >
      <div className="absolute top-0 left-0 right-0 h-0.5 bg-accent scale-x-0 group-hover:scale-x-100 transition-transform duration-200 origin-center z-10" />
      <div className="aspect-video bg-surface-muted relative overflow-hidden">
        {course.thumbnailUrl ? (
          <img
            src={course.thumbnailUrl}
            alt={course.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-primary/10 to-accent/10">
            <span className="text-4xl font-bold text-primary/20">{course.title.charAt(0)}</span>
          </div>
        )}
        <div className="absolute top-2 left-2 flex gap-1.5">
          <LevelBadge level={course.level} />
          <span className="inline-block px-2 py-0.5 text-xs font-medium rounded bg-surface/90 text-text-muted">
            {course.language}
          </span>
        </div>
      </div>

      <div className="p-4">
        <div className="text-xs text-primary font-medium mb-1">{course.category.name}</div>
        <h3 className="font-semibold text-text line-clamp-2 mb-2 group-hover:text-primary transition-colors">
          {course.title}
        </h3>
        <p className="text-sm text-text-muted line-clamp-2 mb-3">{course.description}</p>

        <div className="flex items-center gap-2 text-xs text-text-muted mb-3">
          <span className="flex items-center gap-1">
            {t('catalog.byInstructor', { name: course.instructor.name })}
            {course.instructor.verified && (
              <BadgeCheck className="w-3.5 h-3.5 text-secondary" aria-label="Verified instructor" />
            )}
          </span>
          {(course.instructor.badgeTitleKey || (course.instructor.badgePoints ?? 0) > 0) && (
            <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-primary bg-primary/10 rounded px-1.5 py-0.5">
              <Award className="w-3 h-3" />
              {course.instructor.badgeTitleKey
                ? t(`badge.tiers.${course.instructor.badgeTitleKey}`)
                : t('badge.points', { count: course.instructor.badgePoints ?? 0 })}
            </span>
          )}
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-border">
          <div className="flex items-center gap-3">
            {course.averageRating > 0 && (
              <div className="flex items-center gap-1">
                <Star className="w-3.5 h-3.5 fill-secondary text-secondary" />
                <span className="text-xs font-medium text-text">{course.averageRating.toFixed(1)}</span>
              </div>
            )}
            <div className="flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-text-muted" />
              <span className="text-xs text-text-muted">{course.enrolledCount.toLocaleString()}</span>
            </div>
          </div>
          <div className="font-bold text-text">
            {priceNum === 0 ? (
              <span className="text-success">{t('course.free')}</span>
            ) : (
              formatPrice(priceNum)
            )}
          </div>
        </div>
      </div>
    </Link>
  );
}
