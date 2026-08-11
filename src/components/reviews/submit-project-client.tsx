"use client";

import { useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { SubmissionForm } from "@/components/reviews/submission-form";
import type { ReviewHubCourse } from "@/actions/review";

interface SubmitProjectClientProps {
  courses: ReviewHubCourse[];
  initialCourseId: string | null;
}

export function SubmitProjectClient({ courses, initialCourseId }: SubmitProjectClientProps) {
  const t = useTranslations("course.peer");
  const submitable = courses.filter((c) => !c.hasSubmission);
  const [courseId, setCourseId] = useState<string | null>(() =>
    initialCourseId && submitable.some((c) => c.id === initialCourseId) ? initialCourseId : null
  );
  const [done, setDone] = useState(false);

  const selected = submitable.find((c) => c.id === courseId) ?? null;

  if (done) {
    return (
      <div role="status" className="space-y-6">
        <Link
          href="/dashboard/reviews"
          className="inline-flex items-center gap-1 text-sm text-text-muted hover:text-text transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          {t("backToHub")}
        </Link>
        <div className="bg-success/10 border border-success/20 rounded-xl p-8 text-center">
          <CheckCircle2 className="w-10 h-10 text-success mx-auto mb-3" aria-hidden="true" />
          <p className="text-sm font-semibold text-success">{t("submitSuccess")}</p>
        </div>
      </div>
    );
  }

  if (submitable.length === 0) {
    return (
      <div className="space-y-6">
        <Link
          href="/dashboard/reviews"
          className="inline-flex items-center gap-1 text-sm text-text-muted hover:text-text transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          {t("backToHub")}
        </Link>
        <div className="bg-surface border border-border rounded-xl p-8 text-center text-sm text-text-muted">
          {courses.length === 0 ? t("noCourses") : t("alreadySubmitted")}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <Link
        href="/dashboard/reviews"
        className="inline-flex items-center gap-1 text-sm text-text-muted hover:text-text transition-colors"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        {t("backToHub")}
      </Link>

      <header>
        <h1 className="text-2xl font-bold text-text">{t("submitNew")}</h1>
        <p className="text-sm text-text-muted mt-1">{t("subtitle")}</p>
      </header>

      <div className="bg-surface border border-border rounded-xl p-6 space-y-5">
        <div>
          <label htmlFor="peer-submit-course" className="block text-sm font-medium text-text mb-1">
            {t("courseLabel")}
          </label>
          <select
            id="peer-submit-course"
            value={courseId ?? ""}
            onChange={(e) => setCourseId(e.target.value || null)}
            className="w-full px-3 py-2 bg-surface-muted border border-border rounded-lg text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary/30"
          >
            <option value="">{t("selectCourse")}</option>
            {submitable.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>
        </div>

        {selected && (
          <div>
            <h2 className="text-sm font-semibold text-text mb-3">{t("submitFor", { course: selected.title })}</h2>
            <SubmissionForm
              courseId={selected.id}
              onSubmit={() => setDone(true)}
            />
          </div>
        )}
      </div>
    </div>
  );
}
