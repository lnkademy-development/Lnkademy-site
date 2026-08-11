"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  ArrowLeft,
  ExternalLink,
  MessageSquarePlus,
  Loader2,
  Star,
  Users,
  X,
  CheckCircle2,
  UserPlus,
  Flag,
  Settings2,
} from "lucide-react";
import {
  assignReviewers,
  getReviewerCandidates,
  getReportedReviews,
  resolveReviewReport,
  type ReviewerCandidate,
} from "@/actions/review";
import { RubricEditor } from "@/components/reviews/rubric-editor";
import { ReviewConfigEditor } from "@/components/reviews/review-config-editor";

interface SubmissionWithReviews {
  id: string;
  title: string;
  description: string;
  submissionUrl: string;
  submittedAt: Date;
  status: string;
  user: { id: string; name: string; username: string };
  reviews: { id: string; score: number; reviewer: { id: string; name: string; username: string } }[];
}

interface RubricCriterionView {
  id: string;
  title: string;
  maxScore: number;
  sortOrder: number;
  courseId: string;
}

interface ReportedReview {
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

interface CourseReviewsPanelProps {
  courseId: string;
  initialSubmissions: SubmissionWithReviews[];
  initialRubric: RubricCriterionView[];
}

function AssignReviewersModal({
  submission,
  onClose,
  onAssigned,
}: {
  submission: { id: string; title: string };
  onClose: () => void;
  onAssigned: () => void;
}) {
  const t = useTranslations("course.peer");
  const [candidates, setCandidates] = useState<ReviewerCandidate[] | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getReviewerCandidates(submission.id)
      .then((c) => {
        if (!cancelled) setCandidates(c);
      })
      .catch(() => {
        if (!cancelled) setError(t("reviewFailed"));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [submission.id, t]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [onClose]);

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleAssign = async () => {
    setSaving(true);
    setError(null);
    try {
      await assignReviewers({ submissionId: submission.id, reviewerIds: [...selected] });
      onAssigned();
    } catch (e) {
      setError(e instanceof Error ? e.message : t("reviewFailed"));
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={t("assignTo", { title: submission.title })}>
      <div className="absolute inset-0 bg-black/40" onClick={onClose} aria-hidden="true" />
      <div className="relative w-full max-w-lg bg-surface border border-border rounded-xl shadow-xl max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h3 className="text-sm font-bold text-text truncate">{t("assignTo", { title: submission.title })}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("close")}
            className="p-1.5 rounded-lg hover:bg-surface-muted transition-colors"
          >
            <X className="w-4 h-4 text-text-muted" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-xs text-text-muted">{t("assignSubtitle")}</p>

          {error && (
            <div role="alert" className="bg-error/10 border border-error/20 rounded-lg p-3 text-sm text-error">
              {error}
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center py-8 text-text-muted text-sm">
              <Loader2 className="w-5 h-5 animate-spin me-2" aria-hidden="true" />
              {t("loading")}
            </div>
          ) : candidates && candidates.length > 0 ? (
            <ul className="space-y-2" aria-label={t("selectReviewer")}>
              {candidates.map((c) => (
                <li key={c.id}>
                  <label className="flex items-center gap-3 p-3 rounded-lg bg-surface-muted hover:bg-surface-alt cursor-pointer transition-colors">
                    <input
                      type="checkbox"
                      checked={selected.has(c.id)}
                      onChange={() => toggle(c.id)}
                      className="w-4 h-4 rounded border-border text-primary focus:ring-2 focus:ring-primary/30"
                    />
                    <span className="flex-1 min-w-0">
                      <span className="block text-sm font-medium text-text truncate">{c.name}</span>
                      <span className="block text-xs text-text-muted truncate">{c.email}</span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-text-muted text-center py-6">{t("noCandidates")}</p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-text-muted hover:text-text border border-border rounded-lg transition-colors"
            >
              {t("cancel")}
            </button>
            <button
              type="button"
              onClick={handleAssign}
              disabled={saving || selected.size === 0}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-primary rounded-lg hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <UserPlus className="w-4 h-4" aria-hidden="true" />}
              {saving ? t("assignLoading") : t("assignButton")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function CourseReviewsPanel({ courseId, initialSubmissions, initialRubric }: CourseReviewsPanelProps) {
  const t = useTranslations("course.peer");
  const [submissions, setSubmissions] = useState<SubmissionWithReviews[]>(initialSubmissions);
  const [assignTarget, setAssignTarget] = useState<SubmissionWithReviews | null>(null);
  const [showRubric, setShowRubric] = useState(false);
  const [showConfig, setShowConfig] = useState(false);
  const [showReports, setShowReports] = useState(false);
  const [reports, setReports] = useState<ReportedReview[]>([]);
  const [reportsLoading, setReportsLoading] = useState(false);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [reportsError, setReportsError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const reload = useCallback(async () => {
    const { getSubmissions } = await import("@/actions/submission");
    const next = await getSubmissions(courseId);
    setSubmissions(next as unknown as SubmissionWithReviews[]);
    setAssignTarget(null);
  }, [courseId]);

  useEffect(() => {
    if (refreshKey === 0) return;
    reload().catch(() => undefined);
  }, [refreshKey, reload]);

  const loadReports = useCallback(async () => {
    setReportsLoading(true);
    setReportsError(null);
    try {
      setReports(await getReportedReviews(courseId));
    } catch (e) {
      setReportsError(e instanceof Error ? e.message : t("reviewFailed"));
    } finally {
      setReportsLoading(false);
    }
  }, [courseId, t]);

  useEffect(() => {
    if (!showReports) return;
    loadReports().catch(() => undefined);
  }, [showReports, loadReports]);

  const handleResolve = async (reviewId: string) => {
    setResolvingId(reviewId);
    setReportsError(null);
    try {
      await resolveReviewReport({ reviewId });
      await loadReports();
    } catch (e) {
      setReportsError(e instanceof Error ? e.message : t("reviewFailed"));
    } finally {
      setResolvingId(null);
    }
  };

  const statusBadge = (status: string) =>
    status === "REVIEWED"
      ? "bg-success/10 text-success"
      : status === "UNDER_REVIEW"
        ? "bg-primary/10 text-primary"
        : "bg-warning/10 text-warning";

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <Link
        href={`/dashboard/instructor/courses/${courseId}`}
        className="inline-flex items-center gap-1 text-sm text-text-muted hover:text-text transition-colors"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        {t("backToHub")}
      </Link>

      <header className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text">{t("title")}</h1>
          <p className="text-sm text-text-muted mt-1">
            {t("submissionCount", { count: submissions.length })}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setShowConfig((v) => !v);
              setShowRubric(false);
            }}
            aria-expanded={showConfig}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-text border border-border rounded-lg hover:bg-surface-muted transition-colors"
          >
            <Settings2 className="w-4 h-4 text-text-muted" aria-hidden="true" />
            {t("reviewConfigTitle")}
          </button>
          <button
            type="button"
            onClick={() => {
              setShowRubric((v) => !v);
              setShowConfig(false);
            }}
            aria-expanded={showRubric}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-text border border-border rounded-lg hover:bg-surface-muted transition-colors"
          >
            <Star className="w-4 h-4 text-text-muted" aria-hidden="true" />
            {t("rubricLabel")}
          </button>
          <button
            type="button"
            onClick={() => setShowReports((v) => !v)}
            aria-expanded={showReports}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-text border border-border rounded-lg hover:bg-surface-muted transition-colors"
          >
            <Flag className="w-4 h-4 text-text-muted" aria-hidden="true" />
            {t("reportedReviews")}
            {reports.length > 0 && (
              <span className="px-1.5 py-0.5 bg-error/10 text-error text-xs font-bold rounded-full">{reports.length}</span>
            )}
          </button>
        </div>
      </header>

      {showConfig && (
        <section className="bg-surface border border-border rounded-xl p-6" aria-label={t("reviewConfigTitle")}>
          <ReviewConfigEditor courseId={courseId} />
        </section>
      )}

      {showRubric && (
        <section className="bg-surface border border-border rounded-xl p-6" aria-label={t("saveRubric")}>
          <RubricEditor courseId={courseId} />
        </section>
      )}

      {showReports && (
        <section className="bg-surface border border-border rounded-xl p-6" aria-label={t("reportedReviews")}>
          <h2 className="text-lg font-bold text-text mb-3 flex items-center gap-2">
            <Flag className="w-5 h-5 text-error" aria-hidden="true" />
            {t("reportedReviews")}
          </h2>
          {reportsError && (
            <div role="alert" className="bg-error/10 border border-error/20 rounded-lg p-3 text-sm text-error mb-3">
              {reportsError}
            </div>
          )}
          {reportsLoading ? (
            <div className="flex items-center justify-center py-8 text-text-muted text-sm">
              <Loader2 className="w-5 h-5 animate-spin me-2" aria-hidden="true" />
              {t("loading")}
            </div>
          ) : reports.length === 0 ? (
            <p className="text-sm text-text-muted text-center py-6">{t("reportsEmpty")}</p>
          ) : (
            <ul className="space-y-3">
              {reports.map((report) => (
                <li key={report.id} className="border border-border rounded-lg p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-semibold text-text truncate">{report.submission.title}</p>
                    <span className="text-xs text-text-muted">
                      {report.reviewer.name} &middot; {report.reportedAt ? new Date(report.reportedAt).toLocaleDateString() : ""}
                    </span>
                  </div>
                  <p className="text-sm text-text whitespace-pre-wrap">
                    <span className="font-medium">{t("reportReason")}: </span>
                    {report.reportReason}
                  </p>
                  <p className="text-xs text-text-muted">
                    {t("averageScore")}: {report.score.toFixed(1)}/5.0 &middot; {t("feedback")}:
                  </p>
                  <p className="text-sm text-text whitespace-pre-wrap">{report.feedback}</p>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleResolve(report.id)}
                      disabled={resolvingId === report.id}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-success border border-success/30 rounded-lg hover:bg-success/10 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {resolvingId === report.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      {t("resolve")}
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section aria-labelledby="submissions-heading">
        <h2 id="submissions-heading" className="text-lg font-bold text-text mb-3 flex items-center gap-2">
          <MessageSquarePlus className="w-5 h-5 text-primary" aria-hidden="true" />
          {t("submissionsTitle")}
        </h2>

        {submissions.length === 0 ? (
          <div className="bg-surface border border-border rounded-xl p-8 text-center text-sm text-text-muted">
            {t("noSubmissions")}
          </div>
        ) : (
          <ul className="space-y-3">
            {submissions.map((sub) => {
              const pending = sub.status !== "REVIEWED";
              return (
                <li key={sub.id} className="bg-surface border border-border rounded-xl p-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-text truncate">{sub.title}</p>
                      <p className="text-xs text-text-muted mt-0.5 truncate">
                        {sub.user.name} &middot; {new Date(sub.submittedAt).toLocaleDateString()}
                      </p>
                    </div>
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${statusBadge(sub.status)}`}>
                      {t(`status.${sub.status}`)}
                    </span>
                    <span className="text-xs text-text-muted">
                      {pending ? t("needsReviews", { count: sub.reviews.length }) : `${sub.reviews.length} ${t("reviewersLabel")}`}
                    </span>
                    <a
                      href={sub.submissionUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-2 rounded-lg hover:bg-surface-muted transition-colors"
                      aria-label={t("openProject")}
                    >
                      <ExternalLink className="w-4 h-4 text-text-muted" aria-hidden="true" />
                    </a>
                    {pending && (
                      <button
                        type="button"
                        onClick={() => setAssignTarget(sub)}
                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-primary border border-primary/30 rounded-lg hover:bg-primary/10 transition-colors"
                      >
                        <Users className="w-3.5 h-3.5" aria-hidden="true" />
                        {t("assignReviewers")}
                      </button>
                    )}
                  </div>

                  {sub.reviews.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-border space-y-2">
                      {sub.reviews.map((r) => (
                        <div key={r.id} className="flex items-center justify-between text-xs">
                          <span className="text-text-muted">{r.reviewer.name}</span>
                          <span className="inline-flex items-center gap-1 text-success font-medium">
                            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                            {r.score.toFixed(1)}/5.0
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {assignTarget && (
        <AssignReviewersModal
          submission={{ id: assignTarget.id, title: assignTarget.title }}
          onClose={() => setAssignTarget(null)}
          onAssigned={() => setRefreshKey((k) => k + 1)}
        />
      )}
    </div>
  );
}
