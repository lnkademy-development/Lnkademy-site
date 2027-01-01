"use client";

import Link from "next/link";
import { AppImage } from "@/components/ui/app-image";
import { Star, Users, ArrowRight } from "lucide-react";

interface Course {
  id: string;
  title: string;
  slug: string;
  thumbnailUrl: string | null;
  averageRating: number;
  enrolledCount: number;
  price: number | null;
  categoryName: string | null;
}

interface RecommendationRailProps {
  courses: Course[];
}

export function RecommendationRail({ courses }: RecommendationRailProps) {
  if (courses.length === 0) {
    return (
      <div className="text-center py-8">
        <p className="text-sm text-text-muted">No recommendations yet. Enroll in courses to get personalized suggestions.</p>
      </div>
    );
  }

  return (
    <div className="flex gap-4 overflow-x-auto pb-2 -mx-1 px-1 scrollbar-thin">
      {courses.map((course) => (
        <Link
          key={course.id}
          href={`/courses/${course.slug}`}
          className="flex-shrink-0 w-56 group relative"
        >
          <div className="absolute top-0 left-0 right-0 h-0.5 bg-accent scale-x-0 group-hover:scale-x-100 transition-transform duration-200 origin-center z-10 rounded-t-xl" />
          <div className="bg-surface border border-border rounded-xl overflow-hidden hover:shadow-md transition-all duration-200 hover:border-accent/30">
            <div className="relative h-28 bg-gradient-to-br from-accent/10 to-primary/10 flex items-center justify-center">
              {course.thumbnailUrl ? (
                <AppImage src={course.thumbnailUrl} alt="" className="object-cover" sizes="224px" />
              ) : (
                <span className="text-3xl font-bold text-accent/30">
                  {course.title.charAt(0)}
                </span>
              )}
            </div>
            <div className="p-3">
              {course.categoryName && (
                <span className="text-[10px] font-medium text-accent uppercase tracking-wider">
                  {course.categoryName}
                </span>
              )}
              <h4 className="text-sm font-semibold text-text mt-1 line-clamp-2 leading-snug group-hover:text-accent transition-colors">
                {course.title}
              </h4>
              <div className="flex items-center gap-3 mt-2">
                <span className="flex items-center gap-1 text-xs text-text-muted">
                  <Star className="w-3 h-3 text-warning fill-warning" />
                  {course.averageRating > 0 ? course.averageRating.toFixed(1) : "New"}
                </span>
                <span className="flex items-center gap-1 text-xs text-text-muted">
                  <Users className="w-3 h-3" />
                  {course.enrolledCount}
                </span>
              </div>
              <div className="flex items-center justify-between mt-2">
                <span className="text-sm font-bold text-accent">
                  {course.price != null && course.price > 0 ? `${course.price} EGP` : "Free"}
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-text-muted group-hover:text-accent transition-colors" />
              </div>
            </div>
          </div>
        </Link>
      ))}
    </div>
  );
}
