"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BookOpen, ArrowRight, Loader2, Layers, CheckCircle2, Circle } from "lucide-react";
import { getMyEnrollments } from "@/actions/enrollment";
import { getMyDiplomaEnrollmentsWithCourses } from "@/actions/diploma";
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

interface DiplomaCourse {
  id: string;
  title: string;
  slug: string;
  status: string | null;
  enrolled: boolean;
  progressPercent: number;
}

interface DiplomaEnrollment {
  id: string;
  enrolledAt: Date;
  diploma: {
    id: string;
    slug: string;
    title: string;
    totalCourses: number;
    completedCourses: number;
    averageProgress: number;
    courses: DiplomaCourse[];
  };
}

type Tab = "ALL" | "ACTIVE" | "COMPLETED" | "CANCELLED" | "DIPLOMAS";

export default function EnrollmentsPage() {
  const t = useTranslations("dashboard.student");
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [diplomas, setDiplomas] = useState<DiplomaEnrollment[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Tab>("ALL");

  useEffect(() => {
    Promise.all([
      getMyEnrollments().catch(() => [] as Enrollment[]),
      getMyDiplomaEnrollmentsWithCourses().catch(() => [] as DiplomaEnrollment[]),
    ])
      .then(([e, d]) => {
        setEnrollments(e);
        setDiplomas(d as DiplomaEnrollment[]);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  const filtered =
    filter === "DIPLOMAS"
      ? []
      : filter === "ALL"
        ? enrollments
        : enrollments.filter((e) => e.status === filter);

  const tabs: { key: Tab; label: string; count: number }[] = [
    { key: "ALL", label: t("all"), count: enrollments.length },
    { key: "ACTIVE", label: t("active"), count: enrollments.filter((e) => e.status === "ACTIVE").length },
    { key: "COMPLETED", label: t("completed"), count: enrollments.filter((e) => e.status === "COMPLETED").length },
    { key: "CANCELLED", label: t("cancelled"), count: enrollments.filter((e) => e.status === "CANCELLED").length },
    { key: "DIPLOMAS", label: t("myDiplomas"), count: diplomas.length },
  ];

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
      <div className="flex gap-2 mb-6 flex-wrap">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setFilter(tab.key)}
            className={cn(
              "px-3 py-1.5 text-sm font-medium rounded-lg transition-colors",
              filter === tab.key
                ? "bg-primary text-white"
                : "bg-surface-muted text-text-muted hover:text-text"
            )}
          >
            {tab.label}
            <span className="ml-1.5 text-xs">({tab.count})</span>
          </button>
        ))}
      </div>

      {/* Diploma Enrollments */}
      {filter === "DIPLOMAS" ? (
        diplomas.length === 0 ? (
          <div className="text-center py-16">
            <Layers className="w-12 h-12 text-text-muted mx-auto mb-3" />
            <p className="text-text-muted">{t("noDiplomasYet")}</p>
            <Link href="/diplomas" className="text-sm text-primary hover:underline mt-2 inline-block">
              {t("browseDiplomas")}
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {diplomas.map((item) => {
              const d = item.diploma;
              const progress = d.averageProgress;
              return (
                <div key={item.id} className="bg-surface border border-border rounded-2xl overflow-hidden">
                  <div className="p-5 border-b border-border">
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center flex-shrink-0">
                          <Layers className="w-5 h-5 text-amber-700" />
                        </div>
                        <div>
                          <Link href={`/diplomas/${d.slug}`} className="text-base font-bold text-text hover:text-primary transition-colors">
                            {d.title}
                          </Link>
                          <p className="text-xs text-text-muted">
                            {d.completedCourses}/{d.totalCourses} {t("coursesCompleted")}
                          </p>
                        </div>
                      </div>
                      <span className="text-sm font-bold text-primary">{progress}%</span>
                    </div>
                    <div className="mt-3 h-1.5 bg-surface-muted rounded-full overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-primary to-accent rounded-full" style={{ width: `${progress}%` }} />
                    </div>
                  </div>
                  <div className="p-5">
                    <div className="space-y-2">
                      {d.courses.map((course) => (
                        <div key={course.id} className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-surface-muted transition-colors">
                          {course.status === "COMPLETED" ? (
                            <CheckCircle2 className="w-4 h-4 text-success flex-shrink-0" />
                          ) : (
                            <Circle className="w-4 h-4 text-text-muted flex-shrink-0" />
                          )}
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-text truncate">{course.title}</p>
                            <p className="text-xs text-text-muted">
                              {course.status === "COMPLETED"
                                ? t("completed")
                                : course.status === "ACTIVE"
                                  ? `${course.progressPercent}%`
                                  : t("notEnrolled")}
                            </p>
                          </div>
                          <Link
                            href={course.enrolled && course.status !== "COMPLETED" ? `/courses/${course.slug}/learn` : `/courses/${course.slug}`}
                            className="flex-shrink-0"
                          >
                            <ArrowRight className="w-4 h-4 text-text-muted hover:text-primary transition-colors" />
                          </Link>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : filtered.length === 0 ? (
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
