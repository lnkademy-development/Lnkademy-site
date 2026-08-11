"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Flag, Loader2, CheckCircle2, ShieldAlert } from "lucide-react";
import { getReportedReviews, resolveReviewReport } from "@/actions/review";

interface AdminReportedReview {
  id: string;
  reported: boolean;
  reportResolved: boolean;
  reportReason: string | null;
  reportedAt: Date | null;
  feedback: string;
  score: number;
  reviewer: { id: string; name: string; username: string };
  submission: {
    id: string;
    title: string;
    courseId: string;
    userId: string;
    course: { id: string; title: string; slug: string };
  };
}

export default function AdminReportedReviewsPage() {
  const t = useTranslations("dashboard.admin");
  const [reports, setReports] = useState<AdminReportedReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [resolvingId, setResolvingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setReports(await getReportedReviews());
    } catch (e) {
      setError(e instanceof Error ? e.message : t("reviewFailed"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    load();
  }, [load]);

  const handleResolve = async (reviewId: string) => {
    setResolvingId(reviewId);
    setError(null);
    try {
      await resolveReviewReport({ reviewId });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : t("reviewFailed"));
    } finally {
      setResolvingId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center gap-3 mb-8">
        <ShieldAlert className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-text">{t("reportedReviewsTitle")}</h1>
          <p className="text-sm text-text-muted">{reports.length} {t("reportedReviewsCount")}</p>
        </div>
      </div>

      {error && (
        <div role="alert" className="p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
          <button onClick={() => setError(null)} className="ml-2 underline">{t("dismiss")}</button>
        </div>
      )}

      {reports.length === 0 ? (
        <div className="text-center py-20">
          <Flag className="w-12 h-12 text-text-muted mx-auto mb-3" />
          <p className="text-text-muted">{t("reportedReviewsEmpty")}</p>
        </div>
      ) : (
        <div className="space-y-4">
          {reports.map((report) => (
            <div key={report.id} className="bg-surface border border-border rounded-lg p-6">
              <div className="flex flex-wrap items-start justify-between gap-2 mb-2">
                <div>
                  <p className="font-medium text-text">{report.submission.title}</p>
                  <p className="text-xs text-text-muted">{report.submission.course.title}</p>
                </div>
                <div className="text-right text-xs text-text-muted">
                  <p>{report.reviewer.name}</p>
                  <p>{report.reportedAt ? new Date(report.reportedAt).toLocaleDateString() : ""}</p>
                </div>
              </div>
              <p className="text-sm text-text whitespace-pre-wrap mb-3">
                <span className="font-medium">{t("reportReason")}: </span>
                {report.reportReason}
              </p>
              <div className="text-xs text-text-muted mb-3">
                {t("averageScore")}: <span className="font-semibold text-text">{report.score.toFixed(1)}/5.0</span>
                &nbsp;&middot;&nbsp;{t("feedback")}:
              </div>
              <p className="text-sm text-text whitespace-pre-wrap mb-4">{report.feedback}</p>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-4 border-t border-border">
                <Link
                  href={`/dashboard/admin/courses/${report.submission.courseId}`}
                  className="text-xs text-text-muted hover:text-text underline"
                >
                  {t("viewCourse")}
                </Link>
                <button
                  onClick={() => handleResolve(report.id)}
                  disabled={resolvingId === report.id}
                  className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 disabled:opacity-50"
                >
                  {resolvingId === report.id ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  {t("resolve")}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
