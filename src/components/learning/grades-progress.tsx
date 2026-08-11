"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { Award, BarChart3, FolderOpen, CheckCircle2, Clock } from "lucide-react";

export interface GradesModule {
  id: string;
  title: string;
  lessons: { id: string; title: string; completed: boolean }[];
}

export interface GradesSubmission {
  id: string;
  title: string;
  status: string;
  reviewCount: number;
  minReviews: number;
  averageScore: number | null;
}

interface GradesProgressProps {
  certificateAvailable: boolean;
  modules: GradesModule[];
  progress: { completed: number; total: number };
  submissions: GradesSubmission[];
  certificate: { issuedAt: Date } | null;
}

const STATUS_BADGE: Record<string, string> = {
  SUBMITTED: "bg-warning/10 text-warning",
  UNDER_REVIEW: "bg-primary/10 text-primary",
  REVIEWED: "bg-success/10 text-success",
};

export function GradesProgress({ certificateAvailable, modules, progress, submissions, certificate }: GradesProgressProps) {
  const hub = useTranslations("course.hub");
  const t = useTranslations("course.peer");
  const learn = useTranslations("learning");

  const percent = progress.total > 0 ? Math.round((progress.completed / progress.total) * 100) : 0;
  const complete = progress.total > 0 && progress.completed >= progress.total;

  const statusKey = (status: string): "status.SUBMITTED" | "status.UNDER_REVIEW" | "status.REVIEWED" =>
    status === "UNDER_REVIEW" ? "status.UNDER_REVIEW" : status === "REVIEWED" ? "status.REVIEWED" : "status.SUBMITTED";

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-2xl font-bold text-text">{hub("sectionGradesTitle")}</h1>
        <p className="text-sm text-text-muted mt-1">{hub("sectionGradesSubtitle")}</p>
      </header>

      <section aria-labelledby="overall-progress-heading">
        <h2 id="overall-progress-heading" className="text-lg font-bold text-text flex items-center gap-2 mb-3">
          <BarChart3 className="w-5 h-5 text-primary" aria-hidden="true" />
          {hub("overallProgress")}
        </h2>
        <div className="bg-surface border border-border rounded-xl p-6">
          <div className="flex items-center justify-between text-sm mb-2">
            <span className="text-text-muted">
              {progress.completed}/{progress.total}
            </span>
            <span className="font-semibold text-text">{percent}%</span>
          </div>
          <div className="h-2 bg-surface-muted rounded-full overflow-hidden">
            <div className="h-full bg-accent rounded-full transition-all duration-300" style={{ width: `${percent}%` }} />
          </div>

          {complete && (
            <div role="status" className="mt-4 flex items-center gap-2 text-sm font-medium text-success">
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              {learn("courseComplete")}
            </div>
          )}
        </div>
      </section>

      <section aria-labelledby="module-breakdown-heading">
        <h2 id="module-breakdown-heading" className="text-lg font-bold text-text mb-3">{hub("courseMeta")}</h2>
        <ul className="space-y-3">
          {modules.map((mod, idx) => {
            const done = mod.lessons.filter((l) => l.completed).length;
            const modPercent = mod.lessons.length > 0 ? Math.round((done / mod.lessons.length) * 100) : 0;
            return (
              <li key={mod.id} className="bg-surface border border-border rounded-xl p-4">
                <div className="flex items-center justify-between mb-2 gap-2">
                  <p className="text-sm font-semibold text-text truncate">
                    {hub("moduleProgress", { number: idx + 1 })}: {mod.title}
                  </p>
                  <span className="text-xs text-text-muted flex-shrink-0">
                    {done}/{mod.lessons.length}
                  </span>
                </div>
                <div className="h-1.5 bg-surface-muted rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary rounded-full transition-all duration-300"
                    style={{ width: `${modPercent}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="scores-heading">
        <h2 id="scores-heading" className="text-lg font-bold text-text flex items-center gap-2 mb-3">
          <FolderOpen className="w-5 h-5 text-primary" aria-hidden="true" />
          {hub("myScores")}
        </h2>
        {submissions.length === 0 ? (
          <div className="bg-surface border border-border rounded-xl p-6 text-center text-sm text-text-muted">
            {t("mySubmissionsEmpty")}
          </div>
        ) : (
          <ul className="space-y-3">
            {submissions.map((sub) => (
              <li key={sub.id} className="flex items-center gap-4 p-4 bg-surface border border-border rounded-xl">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-text truncate">{sub.title}</p>
                  <p className="text-xs text-text-muted mt-0.5">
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
                  {sub.averageScore !== null ? (
                    <p className="text-xs text-text-muted mt-1">
                      {hub("peerScores")}:{" "}
                      <span className="font-semibold text-text">{sub.averageScore.toFixed(1)}/5.0</span>
                    </p>
                  ) : (
                    <p className="text-xs text-text-muted mt-1">{hub("noPeerScores")}</p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {certificateAvailable && (
        <section aria-labelledby="certificate-heading">
          <h2 id="certificate-heading" className="text-lg font-bold text-text flex items-center gap-2 mb-3">
            <Award className="w-5 h-5 text-accent" aria-hidden="true" />
            {hub("certificateTitle")}
          </h2>
          {certificate ? (
            <div className="bg-success/10 border border-success/20 rounded-xl p-6 flex flex-col items-center text-center gap-3">
              <CheckCircle2 className="w-8 h-8 text-success" aria-hidden="true" />
              <p className="text-sm font-medium text-success">{hub("certificateAvailable")}</p>
              <Link
                href="/dashboard/certificates"
                className="px-4 py-2 bg-success text-white rounded-lg text-sm font-medium hover:bg-success/90 transition-colors"
              >
                {hub("viewCertificate")}
              </Link>
            </div>
          ) : complete ? (
            <div className="bg-success/10 border border-success/20 rounded-xl p-6 text-center text-sm font-medium text-success">
              {hub("certificateAvailable")}
            </div>
          ) : (
            <div className="bg-surface border border-border rounded-xl p-6 text-center text-sm text-text-muted">
              {hub("certificateNotEarned")}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
