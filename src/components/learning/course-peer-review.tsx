"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { MessageSquarePlus, FolderOpen, Upload, Clock, ExternalLink, CheckCircle2, ArrowLeft, Loader2, Star } from "lucide-react";
import { SubmissionForm } from "@/components/reviews/submission-form";
import { ReviewForm } from "@/components/reviews/review-form";
import { StarRating } from "@/components/ui/star-rating";
import { getReviewPageData } from "@/actions/review";
import type { ReviewPageData } from "@/components/reviews/review-page-client";

export interface CoursePeerReviewPending {
  id: string;
  title: string;
  authorName: string;
  reviewCount: number;
  minReviews: number;
  deadlineDays: number | null;
  rubricCount: number;
  submissionStatus: string;
}

export interface CoursePeerReviewSubmission {
  id: string;
  title: string;
  status: string;
  reviewCount: number;
  minReviews: number;
  averageScore: number | null;
}

interface CoursePeerReviewProps {
  course: { id: string; title: string };
  pending: CoursePeerReviewPending[];
  mySubmissions: CoursePeerReviewSubmission[];
  hasSubmission: boolean;
  rubricCount: number;
  lessonId?: string;
}

const STATUS_BADGE: Record<string, string> = {
  SUBMITTED: "bg-warning/10 text-warning",
  UNDER_REVIEW: "bg-primary/10 text-primary",
  REVIEWED: "bg-success/10 text-success",
};

export function CoursePeerReview({ course, pending, mySubmissions, hasSubmission, rubricCount, lessonId }: CoursePeerReviewProps) {
  const t = useTranslations("course.peer");
  const hub = useTranslations("course.hub");
  const [justSubmitted, setJustSubmitted] = useState(false);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [reviewData, setReviewData] = useState<ReviewPageData | null>(null);
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewDone, setReviewDone] = useState(false);

  const statusKey = (status: string): "status.SUBMITTED" | "status.UNDER_REVIEW" | "status.REVIEWED" =>
    status === "UNDER_REVIEW" ? "status.UNDER_REVIEW" : status === "REVIEWED" ? "status.REVIEWED" : "status.SUBMITTED";

  const handleStartReview = async (submissionId: string) => {
    setReviewingId(submissionId);
    setReviewData(null);
    setReviewError(null);
    setReviewDone(false);
    setReviewLoading(true);
    try {
      const data = await getReviewPageData(submissionId);
      setReviewData(data);
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : "Failed to load review");
    } finally {
      setReviewLoading(false);
    }
  };

  const handleCancelReview = () => {
    setReviewingId(null);
    setReviewData(null);
    setReviewError(null);
    setReviewDone(false);
  };

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-bold text-text">{hub("sectionPeerTitle")}</h1>
        <p className="text-sm text-text-muted mt-1">{hub("sectionPeerSubtitle")}</p>
      </header>

      {/* Inline Review Panel */}
      {reviewingId && (
        <section className="bg-surface border-2 border-primary/20 rounded-xl p-6">
          <button
            type="button"
            onClick={handleCancelReview}
            className="inline-flex items-center gap-1 text-sm text-text-muted hover:text-text transition-colors mb-4"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            {t("backToList")}
          </button>

          {reviewLoading ? (
            <div className="flex items-center justify-center gap-2 py-8 text-text-muted text-sm">
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              {t("loadingReview")}
            </div>
          ) : reviewError ? (
            <div className="bg-error/10 border border-error/20 rounded-lg p-4 text-sm text-error text-center">
              {reviewError}
            </div>
          ) : reviewData ? (
            <div className="space-y-4">
              <div>
                <h3 className="text-lg font-bold text-text">{reviewData.submission.title}</h3>
                <p className="text-sm text-text-muted mt-1">
                  {t("reviewFor", { author: reviewData.submission.author.name })} — {reviewData.submission.course.title}
                </p>
                <p className="text-sm text-text mt-2 whitespace-pre-wrap">{reviewData.submission.description}</p>
                {reviewData.submission.submissionUrl && (
                  <a
                    href={reviewData.submission.submissionUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 mt-2 text-xs text-primary hover:underline"
                  >
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    {t("openProject")}
                  </a>
                )}
              </div>

              {reviewDone ? (
                <div role="status" className="bg-success/10 border border-success/20 rounded-xl p-4 text-center">
                  <CheckCircle2 className="w-8 h-8 text-success mx-auto mb-2" aria-hidden="true" />
                  <p className="text-sm font-medium text-success">{t("reviewSubmitted")}</p>
                </div>
              ) : reviewData.canReview ? (
                <ReviewForm
                  submissionId={reviewData.submission.submissionId}
                  rubricCriteria={reviewData.rubricCriteria}
                  onSubmit={() => setReviewDone(true)}
                />
              ) : reviewData.existingReview ? (
                <div className="bg-surface-alt rounded-lg p-4 space-y-2">
                  <p className="text-sm font-semibold text-text">{t("alreadyReviewedYou")}</p>
                  <StarRating value={reviewData.existingReview.score} readonly size="md" />
                  <p className="text-sm text-text whitespace-pre-wrap">{reviewData.existingReview.feedback}</p>
                </div>
              ) : reviewData.deadlinePassed ? (
                <div className="bg-warning/10 border border-warning/20 rounded-xl p-4 text-center">
                  <p className="text-sm font-medium text-warning">{t("deadlinePassed")}</p>
                </div>
              ) : (
                <p className="text-sm text-text-muted text-center py-4">{t("notEligible")}</p>
              )}

              {reviewData.reviews.length > 0 && (
                <div>
                  <h4 className="text-sm font-semibold text-text mb-2">{t("reviewsReceived")}</h4>
                  <ul className="space-y-2">
                    {reviewData.reviews.map((review) => (
                      <li key={review.id} className="bg-surface-alt rounded-lg p-3">
                        <div className="flex items-center justify-between mb-1">
                          <p className="text-xs font-semibold text-text">
                            {review.reviewer.name ?? t("anonymousReviewer")}
                          </p>
                          <StarRating value={review.score} readonly size="sm" />
                        </div>
                        <p className="text-xs text-text whitespace-pre-wrap">{review.feedback}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : null}
        </section>
      )}

      {/* Pending Reviews */}
      {!reviewingId && (
        <section aria-labelledby="course-pending-heading">
          <div className="flex items-center justify-between mb-3">
            <h2 id="course-pending-heading" className="text-lg font-bold text-text flex items-center gap-2">
              <MessageSquarePlus className="w-5 h-5 text-warning" aria-hidden="true" />
              {t("pendingTitle")}
              {pending.length > 0 && (
                <span className="px-2 py-0.5 bg-warning/10 text-warning text-xs font-bold rounded-full">
                  {pending.length}
                </span>
              )}
            </h2>
          </div>
          {pending.length === 0 ? (
            <div className="bg-surface border border-border rounded-xl p-6 text-center text-sm text-text-muted">
              {t("pendingEmpty")}
            </div>
          ) : (
            <ul className="space-y-3">
              {pending.map((item) => (
                <li key={item.id}>
                  <div className="flex items-center gap-4 p-4 bg-surface border border-border rounded-xl hover:bg-surface-muted transition-colors group">
                    <div className="w-10 h-10 rounded-lg bg-warning/10 flex items-center justify-center flex-shrink-0">
                      <MessageSquarePlus className="w-5 h-5 text-warning" aria-hidden="true" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-text truncate group-hover:text-primary transition-colors">
                        {item.title}
                      </p>
                      <p className="text-xs text-text-muted mt-0.5 truncate">
                        {t("reviewFor", { author: item.authorName })} {t("inCourse", { course: course.title })}
                      </p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <span className="text-xs text-text-muted block">
                        {t("reviewCount", { count: item.reviewCount })} / {item.minReviews}
                      </span>
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium mt-1 ${
                        item.submissionStatus === "REVIEWED" ? "bg-success/10 text-success" :
                        item.submissionStatus === "UNDER_REVIEW" ? "bg-primary/10 text-primary" :
                        "bg-warning/10 text-warning"
                      }`}>
                        {t(statusKey(item.submissionStatus))}
                      </span>
                      {item.deadlineDays !== null && (
                        <span className="text-xs text-warning block mt-0.5">
                          <Clock className="w-3 h-3 inline mr-0.5" aria-hidden="true" />
                          {t("deadlineDays", { count: item.deadlineDays })}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => handleStartReview(item.id)}
                        className="px-3 py-1.5 bg-primary text-white text-xs font-medium rounded-lg hover:bg-primary/90 transition-colors"
                      >
                        {t("reviewNow")}
                      </button>
                      <Link
                        href={`/dashboard/reviews/${item.id}`}
                        className="p-1.5 text-text-muted hover:text-text transition-colors"
                        title={t("openInDashboard")}
                      >
                        <ExternalLink className="w-4 h-4" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* My Submissions */}
      {!reviewingId && (
        <section aria-labelledby="course-submissions-heading">
          <h2 id="course-submissions-heading" className="text-lg font-bold text-text flex items-center gap-2 mb-3">
            <FolderOpen className="w-5 h-5 text-primary" aria-hidden="true" />
            {t("mySubmissionsTitle")}
          </h2>
          {mySubmissions.length === 0 ? (
            <div className="bg-surface border border-border rounded-xl p-6 text-center text-sm text-text-muted">
              {t("mySubmissionsEmpty")}
            </div>
          ) : (
            <ul className="space-y-3">
              {mySubmissions.map((sub) => (
                <li key={sub.id} className="flex items-center gap-4 p-4 bg-surface border border-border rounded-xl">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-text truncate">{sub.title}</p>
                    <p className="text-xs text-text-muted mt-0.5 truncate">
                      {t("reviewCount", { count: sub.reviewCount })}
                      {sub.minReviews > 0 && ` / ${sub.minReviews}`}
                    </p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_BADGE[sub.status] ?? "bg-surface-muted text-text-muted"}`}
                    >
                      <Clock className="w-3 h-3" aria-hidden="true" />
                      {t(statusKey(sub.status))}
                    </span>
                    {sub.averageScore !== null && (
                      <div className="mt-1">
                        <StarRating value={sub.averageScore} readonly size="sm" showValue />
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleStartReview(sub.id)}
                    className="px-3 py-1.5 border border-border text-text text-xs font-medium rounded-lg hover:bg-surface-muted transition-colors flex items-center gap-1 flex-shrink-0"
                  >
                    <Star className="w-3 h-3" aria-hidden="true" />
                    {t("viewDetails")}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* Submit New */}
      {!reviewingId && (
        <section aria-labelledby="course-submit-heading">
          <h2 id="course-submit-heading" className="text-lg font-bold text-text flex items-center gap-2 mb-3">
            <Upload className="w-5 h-5 text-accent" aria-hidden="true" />
            {t("submitNew")}
          </h2>
          {hasSubmission || justSubmitted ? (
            <div role="status" className="flex items-center justify-center gap-2 bg-success/10 border border-success/20 rounded-xl p-6 text-sm font-medium text-success">
              <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
              {t("alreadySubmitted")}
            </div>
          ) : rubricCount === 0 ? (
            <div className="bg-surface border border-border rounded-xl p-6 text-center text-sm text-text-muted">
              {t("rubricEmpty")}
            </div>
          ) : (
            <div className="bg-surface border border-border rounded-xl p-6">
              <p className="text-sm font-semibold text-text mb-4">{t("submitFor", { course: course.title })}</p>
              <SubmissionForm courseId={course.id} lessonId={lessonId} onSubmit={() => setJustSubmitted(true)} />
            </div>
          )}
        </section>
      )}
    </div>
  );
}
