import Link from "next/link";
import { Star, Users } from "lucide-react";

interface CourseCardProps {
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

export function CourseCard({ course }: { course: CourseCardProps }) {
  return (
    <Link
      href={`/courses/${course.slug}`}
      className="group bg-surface border border-border rounded-lg overflow-hidden hover:shadow-lg transition-shadow"
    >
      <div className="aspect-video bg-surface-muted relative overflow-hidden">
        {course.thumbnailUrl ? (
          <img
            src={course.thumbnailUrl}
            alt={course.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-text-muted text-sm">
            No thumbnail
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
        <p className="text-xs text-text-muted mb-2">{course.instructor.name}</p>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1">
            <Star className="w-3.5 h-3.5 fill-yellow-400 text-yellow-400" />
            <span className="text-xs font-medium text-text">
              {course.averageRating > 0 ? course.averageRating.toFixed(1) : "New"}
            </span>
          </div>
          <div className="flex items-center gap-1 text-xs text-text-muted">
            <Users className="w-3 h-3" />
            {course.enrolledCount}
          </div>
        </div>
        <div className="mt-2 pt-2 border-t border-border">
          <span className="text-sm font-bold text-primary">
            {course.price > 0 ? `${course.price.toLocaleString()} EGP` : "Free"}
          </span>
        </div>
      </div>
    </Link>
  );
}
