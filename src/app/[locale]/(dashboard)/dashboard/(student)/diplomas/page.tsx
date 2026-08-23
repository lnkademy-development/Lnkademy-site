"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Layers, ArrowRight, Loader2, CheckCircle2, Circle } from "lucide-react";
import { getMyDiplomaEnrollmentsWithCourses } from "@/actions/diploma";
import { useTranslations } from "next-intl";

interface DiplomaCourse {
  id: string;
  title: string;
  slug: string;
  thumbnailUrl: string | null;
  sortOrder: number;
  enrolled: boolean;
  status: string | null;
  progressPercent: number;
}

interface DiplomaEnrollment {
  id: string;
  enrolledAt: Date;
  diploma: {
    id: string;
    slug: string;
    title: string;
    coverImageUrl: string | null;
    description: string;
    totalCourses: number;
    completedCourses: number;
    averageProgress: number;
    courses: DiplomaCourse[];
  };
}

export default function StudentDiplomasPage() {
  const t = useTranslations("dashboard.student");
  const [diplomas, setDiplomas] = useState<DiplomaEnrollment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getMyDiplomaEnrollmentsWithCourses()
      .then((data) => setDiplomas(data as DiplomaEnrollment[]))
      .catch(() => setDiplomas([]))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center gap-3 mb-8">
        <Layers className="w-8 h-8 text-amber-700" />
        <div>
          <h1 className="text-2xl font-bold text-text">{t("myDiplomas")}</h1>
          <p className="text-sm text-text-muted">{t("diplomaSubtitle")}</p>
        </div>
      </div>

      {diplomas.length === 0 ? (
        <div className="text-center py-16">
          <Layers className="w-12 h-12 text-text-muted mx-auto mb-3" />
          <p className="text-text-muted">{t("noDiplomasYet")}</p>
          <Link
            href="/diplomas"
            className="text-sm text-primary hover:underline mt-2 inline-block"
          >
            {t("browseDiplomas")}
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {diplomas.map((item) => {
            const d = item.diploma;
            const progress =
              d.averageProgress;

            return (
              <div
                key={item.id}
                className="bg-surface border border-border rounded-2xl overflow-hidden"
              >
                {/* Diploma Header */}
                <div className="p-6 border-b border-border">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <Link
                        href={`/diplomas/${d.slug}`}
                        className="text-lg font-bold text-text hover:text-primary transition-colors"
                      >
                        {d.title}
                      </Link>
                      <p className="text-sm text-text-muted mt-1 line-clamp-2">
                        {d.description}
                      </p>
                      <p className="text-xs text-text-muted mt-2">
                        {t("enrolled", {
                          date: new Date(item.enrolledAt).toLocaleDateString(),
                        })}
                      </p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <div className="text-2xl font-bold text-primary">
                        {progress}%
                      </div>
                      <p className="text-xs text-text-muted">
                        {d.completedCourses}/{d.totalCourses}{" "}
                        {t("coursesCompleted")}
                      </p>
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div className="mt-4 h-2 bg-surface-muted rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-primary to-accent rounded-full transition-all duration-500"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>

                {/* Component Courses */}
                <div className="p-6">
                  <h3 className="text-sm font-bold text-text mb-4">
                    {t("componentCourses")}
                  </h3>
                  <div className="space-y-3">
                    {d.courses.map((course) => (
                      <div
                        key={course.id}
                        className="flex items-center gap-3 p-3 rounded-xl border border-border hover:bg-surface-muted transition-colors"
                      >
                        {course.status === "COMPLETED" ? (
                          <CheckCircle2 className="w-5 h-5 text-success flex-shrink-0" />
                        ) : (
                          <Circle className="w-5 h-5 text-text-muted flex-shrink-0" />
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-text truncate">
                            {course.title}
                          </p>
                          <p className="text-xs text-text-muted">
                            {course.enrolled
                              ? course.status === "COMPLETED"
                                ? t("completed")
                                : `${course.progressPercent}% ${t("progress")}`
                              : t("notEnrolled")}
                          </p>
                        </div>
                        <Link
                          href={
                            course.enrolled && course.status !== "COMPLETED"
                              ? `/courses/${course.slug}/learn`
                              : `/courses/${course.slug}`
                          }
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
      )}
    </div>
  );
}
