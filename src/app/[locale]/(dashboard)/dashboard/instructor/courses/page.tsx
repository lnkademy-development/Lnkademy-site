"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Plus,
  Loader2,
  CheckCircle,
  Clock,
  Archive,
  Edit,
  Star,
  DollarSign,
  Megaphone,
} from "lucide-react";
import { getMyCourses } from "@/actions/instructor";
import { useTranslations } from "next-intl";

interface Course {
  id: string;
  title: string;
  slug: string;
  status: string;
  enrolledCount: number;
  averageRating: number;
  price: number | null;
  createdAt: Date;
}

export default function InstructorCoursesPage() {
  const t = useTranslations("dashboard.instructor");
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getMyCourses()
      .then((data) => setCourses(data as Course[]))
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <p className="text-text-muted">{error}</p>
      </div>
    );
  }

  const statusIcon = (status: string) => {
    switch (status) {
      case "PUBLISHED":
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      case "DRAFT":
        return <Clock className="w-4 h-4 text-yellow-500" />;
      case "PENDING_REVIEW":
        return <Clock className="w-4 h-4 text-blue-500" />;
      case "ARCHIVED":
        return <Archive className="w-4 h-4 text-text-muted" />;
      default:
        return null;
    }
  };

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-3">
          <BookOpen className="w-8 h-8 text-primary" />
          <div>
            <h1 className="text-2xl font-bold text-text">{t("myCourses")}</h1>
            <p className="text-sm text-text-muted">{t("coursesTotal", { count: courses.length })}</p>
          </div>
        </div>
        <Link
          href="/dashboard/instructor/courses/new"
          className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
        >
          <Plus className="w-4 h-4" />
          {t("newCourse")}
        </Link>
      </div>

      {courses.length === 0 ? (
        <div className="text-center py-20">
          <BookOpen className="w-12 h-12 text-text-muted mx-auto mb-3" />
          <p className="text-text-muted">{t("noCoursesCreate")}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {courses.map((course) => (
            <div
              key={course.id}
              className="bg-surface border border-border rounded-lg p-4 flex items-center gap-4"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="font-medium text-text truncate">{course.title}</h3>
                  {statusIcon(course.status)}
                  <span className="text-xs text-text-muted bg-surface-muted px-2 py-0.5 rounded">
                    {course.status}
                  </span>
                </div>
                <div className="flex items-center gap-4 text-xs text-text-muted">
                  <span>{t("studentsCount", { count: course.enrolledCount })}</span>
                  <span className="flex items-center gap-1">
                    <Star className="w-3 h-3" />
                    {course.averageRating.toFixed(1)}
                  </span>
                  <span className="flex items-center gap-1">
                    <DollarSign className="w-3 h-3" />
                    {course.price
                      ? `${(Number(course.price) * course.enrolledCount).toLocaleString()} EGP`
                      : t("free")}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  href={`/dashboard/instructor/courses/${course.id}`}
                  className="flex items-center gap-2 px-3 py-2 border border-border rounded-lg text-sm text-text hover:bg-surface-muted transition-colors"
                >
                  <Edit className="w-4 h-4" />
                  {t("manage")}
                </Link>
                <Link
                  href={`/dashboard/instructor/advertising/new?course=${course.id}`}
                  className="flex items-center gap-2 px-3 py-2 border border-primary/40 bg-primary/5 rounded-lg text-sm text-primary hover:bg-primary/10 transition-colors"
                >
                  <Megaphone className="w-4 h-4" />
                  {t("advertiseCourse")}
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
