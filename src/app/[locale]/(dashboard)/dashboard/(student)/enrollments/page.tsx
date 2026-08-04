"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BookOpen, ArrowRight, Loader2 } from "lucide-react";
import { getMyEnrollments } from "@/actions/enrollment";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { StudyReminderControl } from "@/components/dashboard/study-reminder-control";

interface Enrollment {
  id: string;
  status: string;
  enrolledAt: Date;
  course: {
    id: string;
    title: string;
    slug: string;
    thumbnailUrl: string | null;
    averageRating: number;
    enrolledCount: number;
  };
}

export default function EnrollmentsPage() {
  const t = useTranslations("dashboard.student");
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"ALL" | "ACTIVE" | "COMPLETED" | "CANCELLED">("ALL");

  useEffect(() => {
    getMyEnrollments()
      .then(setEnrollments)
      .catch(() => setEnrollments([]))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  const filtered = filter === "ALL" ? enrollments : enrollments.filter((e) => e.status === filter);

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center gap-3 mb-8">
        <BookOpen className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-text">{t("myCourses")}</h1>
          <p className="text-sm text-text-muted">{t("yourEnrolledCourses")}</p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-2 mb-6">
        {(["ALL", "ACTIVE", "COMPLETED", "CANCELLED"] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setFilter(tab)}
            className={cn(
              "px-3 py-1.5 text-sm font-medium rounded-lg transition-colors",
              filter === tab
                ? "bg-primary text-white"
                : "bg-surface-muted text-text-muted hover:text-text"
            )}
          >
            {tab === "ALL" ? t("all") : tab === "ACTIVE" ? t("active") : tab === "COMPLETED" ? t("completed") : t("cancelled")}
            {tab !== "ALL" && (
              <span className="ml-1.5 text-xs">
                ({enrollments.filter((e) => e.status === tab).length})
              </span>
            )}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-16">
          <BookOpen className="w-12 h-12 text-text-muted mx-auto mb-3" />
          <p className="text-text-muted">
            {filter === "ALL" ? t("noEnrollmentsYet") : t("noEnrollmentsFilter", { filter: filter.toLowerCase() })}
          </p>
          <Link href="/courses" className="text-sm text-primary hover:underline mt-2 inline-block">
            {t("browseCourses")}
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((enrollment) => (
            <div
              key={enrollment.id}
              className="flex items-center gap-3 p-4 bg-surface border border-border rounded-lg hover:bg-surface-muted transition-colors"
            >
              <Link
                href={
                  enrollment.status === "ACTIVE"
                    ? `/courses/${enrollment.course.slug}/learn`
                    : `/courses/${enrollment.course.slug}`
                }
                className="flex items-center gap-4 flex-1 min-w-0"
              >
                <BookOpen className="w-5 h-5 text-primary flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-text truncate">
                    {enrollment.course.title}
                  </p>
                  <p className="text-xs text-text-muted">
                    {t("enrolled", { date: new Date(enrollment.enrolledAt).toLocaleDateString() })}
                  </p>
                </div>
                <span
                  className={cn(
                    "px-2 py-1 text-xs font-medium rounded-full",
                    enrollment.status === "ACTIVE" && "bg-success/10 text-success",
                    enrollment.status === "COMPLETED" && "bg-primary/10 text-primary",
                    enrollment.status === "CANCELLED" && "bg-error/10 text-error"
                  )}
                >
                  {enrollment.status}
                </span>
                <ArrowRight className="w-4 h-4 text-text-muted flex-shrink-0" />
              </Link>
              <div className="flex-shrink-0 pl-1">
                <StudyReminderControl
                  courseId={enrollment.course.id}
                  courseTitle={enrollment.course.title}
                  courseSlug={enrollment.course.slug}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
