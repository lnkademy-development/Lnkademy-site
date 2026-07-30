"use client";

import { useEffect, useState } from "react";
import {
  BarChart3,
  Loader2,
  Users,
  Star,
  BookOpen,
  TrendingUp,
} from "lucide-react";
import { getInstructorAnalytics } from "@/actions/instructor";
import { useTranslations } from "next-intl";

interface CourseAnalytics {
  id: string;
  title: string;
  slug: string;
  status: string;
  enrolledCount: number;
  averageRating: number;
  liveEnrollmentCount: number;
  reviewCount: number;
  price: number | null;
}

interface AnalyticsData {
  courses: CourseAnalytics[];
  recentEnrollments: {
    id: string;
    enrolledAt: Date;
    user: { id: string; name: string; email: string };
    course: { id: string; title: string; slug: string };
  }[];
  totalEarnings: number;
  totalStudents: number;
  totalCourses: number;
}

export default function InstructorAnalyticsPage() {
  const t = useTranslations("dashboard.instructor");
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getInstructorAnalytics()
      .then((raw) => {
        const d = raw as Record<string, unknown>;
        d.totalEarnings = Number(d.totalEarnings);
        if (d.courses) {
          (d.courses as Record<string, unknown>[]).forEach((c) => {
            c.price = c.price != null ? Number(c.price) : null;
          });
        }
        setData(d as unknown as AnalyticsData);
      })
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

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex items-center gap-3 mb-8">
        <BarChart3 className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-text">{t("analytics")}</h1>
          <p className="text-sm text-text-muted">{t("trackPerformance")}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        <StatCard
          icon={<BookOpen className="w-5 h-5" />}
          label={t("totalCourses")}
          value={data?.totalCourses ?? 0}
        />
        <StatCard
          icon={<Users className="w-5 h-5" />}
          label={t("totalStudents")}
          value={data?.totalStudents ?? 0}
        />
        <StatCard
          icon={<TrendingUp className="w-5 h-5" />}
          label={t("totalEarnings")}
          value={`${(data?.totalEarnings ?? 0).toFixed(2)} EGP`}
        />
      </div>

      <div className="bg-surface border border-border rounded-lg overflow-hidden mb-8">
        <div className="p-4 border-b border-border">
          <h2 className="text-lg font-semibold text-text">{t("coursePerformance")}</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-surface-muted">
                <th className="text-left p-3 font-medium text-text-muted">{t("course")}</th>
                <th className="text-left p-3 font-medium text-text-muted">{t("status")}</th>
                <th className="text-right p-3 font-medium text-text-muted">{t("students")}</th>
                <th className="text-right p-3 font-medium text-text-muted">{t("rating")}</th>
                <th className="text-right p-3 font-medium text-text-muted">{t("reviews")}</th>
                <th className="text-right p-3 font-medium text-text-muted">{t("price")}</th>
              </tr>
            </thead>
            <tbody>
              {data?.courses.map((course) => (
                <tr key={course.id} className="border-t border-border">
                  <td className="p-3">
                    <p className="font-medium text-text">{course.title}</p>
                  </td>
                  <td className="p-3">
                    <span
                      className={`px-2 py-0.5 rounded text-xs font-medium ${
                        course.status === "PUBLISHED"
                          ? "bg-green-50 text-green-700"
                          : course.status === "DRAFT"
                          ? "bg-yellow-50 text-yellow-700"
                          : "bg-gray-50 text-gray-700"
                      }`}
                    >
                      {course.status}
                    </span>
                  </td>
                  <td className="p-3 text-right text-text">{course.liveEnrollmentCount}</td>
                  <td className="p-3 text-right">
                    <span className="flex items-center justify-end gap-1 text-text">
                      <Star className="w-3 h-3 text-yellow-500" />
                      {course.averageRating.toFixed(1)}
                    </span>
                  </td>
                  <td className="p-3 text-right text-text">{course.reviewCount}</td>
                  <td className="p-3 text-right text-text">
                    {course.price !== null ? `${course.price} EGP` : t("free")}
                  </td>
                </tr>
              ))}
              {data?.courses.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-text-muted">
                    {t("noCoursesYetData")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-surface border border-border rounded-lg p-6">
        <h2 className="text-lg font-semibold text-text mb-4">{t("recentEnrollmentsTitle")}</h2>
        {data?.recentEnrollments.length === 0 ? (
          <p className="text-sm text-text-muted text-center py-4">{t("noEnrollmentsYet")}</p>
        ) : (
          <div className="space-y-3">
            {data?.recentEnrollments.map((enrollment) => (
              <div
                key={enrollment.id}
                className="flex items-center gap-3 p-3 rounded-lg bg-surface-alt"
              >
                <Users className="w-4 h-4 text-text-muted" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-text">{enrollment.user.name}</p>
                  <p className="text-xs text-text-muted">
                    {t("enrolledIn", { course: enrollment.course.title })}
                  </p>
                </div>
                <span className="text-xs text-text-muted">
                  {new Date(enrollment.enrolledAt).toLocaleDateString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
}) {
  return (
    <div className="bg-surface border border-border rounded-lg p-4">
      <div className="flex items-center gap-2 mb-2">
        <span className="text-primary">{icon}</span>
        <span className="text-xs font-medium text-text-muted uppercase">{label}</span>
      </div>
      <p className="text-2xl font-bold text-text">{value}</p>
    </div>
  );
}
