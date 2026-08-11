"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { MessageSquarePlus, FolderOpen, Upload, Clock, ExternalLink, CheckCircle2 } from "lucide-react";
import { SubmissionForm } from "@/components/reviews/submission-form";

export interface CoursePeerReviewPending {
  id: string;
  title: string;
  authorName: string;
  reviewCount: number;
  minReviews: number;
  deadlineDays: number | null;
  rubricCount: number;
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
}

const STATUS_BADGE: Record<string, string> = {
  SUBMITTED: "bg-warning/10 text-warning",
  UNDER_REVIEW: "bg-primary/10 text-primary",
  REVIEWED: "bg-success/10 text-success",
};

export function CoursePeerReview({ course, pending, mySubmissions, hasSubmission, rubricCount }: CoursePeerReviewProps) {
  const t = useTranslations("course.peer");
  const hub = useTranslations("course.hub");
  const [justSubmitted, setJustSubmitted] = useState(false);

  const statusKey = (status: string): "status.SUBMITTED" | "status.UNDER_REVIEW" | "status.REVIEWED" =>
    status === "UNDER_REVIEW" ? "status.UNDER_REVIEW" : status === "REVIEWED" ? "status.REVIEWED" : "status.SUBMITTED";

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-bold text-text">{hub("sectionPeerTitle")}</h1>
        <p className="text-sm text-text-muted mt-1">{hub("sectionPeerSubtitle")}</p>
      </header>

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
                <Link
                  href={`/dashboard/reviews/${item.id}`}
                  className="flex items-center gap-4 p-4 bg-surface border border-border rounded-xl hover:bg-surface-muted transition-colors group"
                >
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
                    {item.deadlineDays !== null && (
                      <span className="text-xs text-warning block mt-0.5">
                        <Clock className="w-3 h-3 inline mr-0.5" aria-hidden="true" />
                        {t("deadlineDays", { count: item.deadlineDays })}
                      </span>
                    )}
                  </div>
                  <ExternalLink className="w-4 h-4 text-text-muted flex-shrink-0" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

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
                    <p className="text-xs text-text-muted mt-1">
                      {t("averageScore")}: <span className="font-semibold text-text">{sub.averageScore.toFixed(1)}/5.0</span>
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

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
            <SubmissionForm courseId={course.id} onSubmit={() => setJustSubmitted(true)} />
          </div>
        )}
      </section>
    </div>
  );
}
