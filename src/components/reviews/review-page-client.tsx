"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowLeft, ExternalLink, CheckCircle2, Flag, Loader2 } from "lucide-react";
import { ReviewForm } from "@/components/reviews/review-form";
import { reportReview } from "@/actions/review";

export interface ReviewPageReview {
  id: string;
  reviewerId: string;
  feedback: string;
  score: number;
  reported: boolean;
  reportResolved: boolean;
  createdAt: Date;
  reviewer: { name: string | null };
}

export interface ReviewPageCriterion {
  id: string;
  title: string;
  maxScore: number;
  type: "NUMERIC" | "PASS_FAIL" | "TEXT";
  required: boolean;
}

export interface ReviewPageData {
  submission: {
    submissionId: string;
    title: string;
    description: string;
    submissionUrl: string;
    status: string;
    course: { title: string; slug: string };
    author: { name: string };
  };
  isAuthor: boolean;
  rubricCriteria: ReviewPageCriterion[];
  config: {
    minReviews: number;
    anonymous: boolean;
    deadlineDays: number | null;
    minFeedbackLength: number;
    eligibility: "ANY_ENROLLED" | "CAPSTONE_SUBMITTED";
  };
  canReview: boolean;
  deadlinePassed: boolean;
  existingReview: {
    feedback: string;
    score: number;
    rubricScores: Record<string, number | string>;
    createdAt: Date;
  } | null;
  reviews: ReviewPageReview[];
}

function ReportButton({ reviewId, reported, resolved }: { reviewId: string; reported: boolean; resolved: boolean }) {
  const t = useTranslations("course.peer");
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(reported);

  const openReport = resolved && reported;

  if (done && !openReport) {
    return (
      <span className="text-xs text-warning font-medium" role="status">
        {t("reportSubmitted")}
      </span>
    );
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await reportReview({ reviewId, reason });
      setDone(true);
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("reportFailed"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="text-right">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1 text-xs text-text-muted hover:text-error transition-colors"
        >
          <Flag className="w-3 h-3" aria-hidden="true" />
          {t("report")}
        </button>
      ) : (
        <form onSubmit={submit} className="mt-2 space-y-2 bg-surface-alt rounded-lg p-3 text-left" noValidate>
          <label htmlFor={`report-reason-${reviewId}`} className="block text-xs font-medium text-text">
            {t("reportReasonLabel")}
          </label>
          <textarea
            id={`report-reason-${reviewId}`}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            required
            minLength={5}
            maxLength={1000}
            rows={3}
            className="w-full px-3 py-2 bg-surface-muted border border-border rounded-lg text-sm text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
            placeholder={t("reportReasonPlaceholder")}
          />
          {error && (
            <div role="alert" className="bg-error/10 border border-error/20 rounded-lg p-2 text-xs text-error">
              {error}
            </div>
          )}
          <div className="flex gap-2 justify-end">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="px-3 py-1.5 text-xs text-text-muted hover:text-text rounded-lg border border-border"
            >
              {t("cancel")}
            </button>
            <button
              type="submit"
              disabled={loading || reason.trim().length < 5}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs text-white bg-error rounded-lg hover:bg-error/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading && <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />}
              {t("reportSubmit")}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export function ReviewPageClient({ data }: { data: ReviewPageData }) {
  const t = useTranslations("course.peer");
  const [done, setDone] = useState(false);

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      <Link
        href="/dashboard/reviews"
        className="inline-flex items-center gap-1 text-sm text-text-muted hover:text-text transition-colors"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        {t("backToHub")}
      </Link>

      <section className="bg-surface border border-border rounded-xl p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-text">{data.submission.title}</h1>
            <p className="text-sm text-text-muted mt-1">
              {t("reviewFor", { author: data.submission.author.name })} {t("inCourse", { course: data.submission.course.title })}
            </p>
          </div>
          <a
            href={data.submission.submissionUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 px-3 py-1.5 border border-border rounded-lg text-xs text-text-muted hover:text-text hover:border-primary/30 transition-colors flex-shrink-0"
          >
            <ExternalLink className="w-3 h-3" aria-hidden="true" />
            {t("openProject")}
          </a>
        </div>
        <p className="text-sm text-text mt-4 whitespace-pre-wrap">{data.submission.description}</p>
      </section>

      {data.canReview && !done && data.rubricCriteria.length > 0 && (
        <section className="bg-surface border border-border rounded-xl p-6" aria-label={t("writeReview")}>
          <ReviewForm
            submissionId={data.submission.submissionId}
            rubricCriteria={data.rubricCriteria}
            onSubmit={() => setDone(true)}
          />
        </section>
      )}

      {data.canReview && !done && data.deadlinePassed && (
        <div role="alert" className="bg-warning/10 border border-warning/20 rounded-xl p-4 text-center">
          <p className="text-sm font-medium text-warning">{t("deadlinePassed")}</p>
        </div>
      )}

      {(data.canReview || done) && (
        <div role="status" className="bg-success/10 border border-success/20 rounded-xl p-4 text-center">
          <CheckCircle2 className="w-8 h-8 text-success mx-auto mb-2" aria-hidden="true" />
          <p className="text-sm font-medium text-success">{t("reviewedByYou")}</p>
        </div>
      )}

      {!data.canReview && !done && data.existingReview && (
        <div className="bg-surface border border-border rounded-xl p-6">
          <p className="text-sm font-semibold text-text mb-3">{t("alreadyReviewedYou")}</p>
          <div className="bg-surface-alt rounded-lg p-4 space-y-2">
            <p className="text-sm text-text whitespace-pre-wrap">{data.existingReview.feedback}</p>
            <p className="text-xs text-text-muted">
              {t("averageScore")}: <span className="font-semibold text-text">{data.existingReview.score.toFixed(1)}/5.0</span>
            </p>
          </div>
        </div>
      )}

      {data.reviews.length > 0 && (
        <section aria-labelledby="reviews-received-heading">
          <h2 id="reviews-received-heading" className="text-lg font-bold text-text mb-3">
            {t("reviewsReceived")}
          </h2>
          <ul className="space-y-3">
            {data.reviews.map((review) => (
              <li key={review.id} className="bg-surface border border-border rounded-xl p-4">
                <div className="flex items-center justify-between mb-2 gap-2">
                  <p className="text-sm font-semibold text-text">
                    {review.reviewer.name ?? t("anonymousReviewer")}
                  </p>
                  <span className="text-xs text-text-muted">{review.score.toFixed(1)}/5.0</span>
                </div>
                <p className="text-sm text-text whitespace-pre-wrap">{review.feedback}</p>
                {data.isAuthor && (
                  <div className="mt-3 border-t border-border pt-2">
                    <ReportButton reviewId={review.id} reported={review.reported} resolved={review.reportResolved} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
