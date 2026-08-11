"use client";

import { useState, useEffect } from "react";
import { useTranslations } from "next-intl";
import { Settings2, Loader2, CheckCircle } from "lucide-react";
import { getCourseReviewConfig, updateCourseReviewConfig } from "@/actions/review";

interface ReviewConfigEditorProps {
  courseId: string;
}

export function ReviewConfigEditor({ courseId }: ReviewConfigEditorProps) {
  const t = useTranslations("course.peer");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [minReviews, setMinReviews] = useState(3);
  const [anonymous, setAnonymous] = useState(false);
  const [deadlineDays, setDeadlineDays] = useState<string>("");
  const [minFeedbackLength, setMinFeedbackLength] = useState(1);
  const [eligibility, setEligibility] = useState<"ANY_ENROLLED" | "CAPSTONE_SUBMITTED">("ANY_ENROLLED");

  useEffect(() => {
    let cancelled = false;
    getCourseReviewConfig(courseId)
      .then((config) => {
        if (cancelled) return;
        setMinReviews(config.minReviews);
        setAnonymous(config.anonymous);
        setDeadlineDays(config.deadlineDays === null ? "" : String(config.deadlineDays));
        setMinFeedbackLength(config.minFeedbackLength);
        setEligibility(config.eligibility);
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
  }, [courseId, t]);

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      await updateCourseReviewConfig({
        courseId,
        minReviews,
        anonymous,
        deadlineDays: deadlineDays.trim() === "" ? null : Number(deadlineDays),
        minFeedbackLength,
        eligibility,
      });
      setSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("reviewFailed"));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="text-center py-4 text-text-muted text-sm">{t("loading")}</div>;
  }

  return (
    <div className="space-y-4">
      <h4 className="text-sm font-semibold text-text flex items-center gap-2">
        <Settings2 className="w-4 h-4 text-text-muted" aria-hidden="true" />
        {t("reviewConfigTitle")}
      </h4>

      {error && (
        <div role="alert" className="bg-error/10 border border-error/20 rounded-lg p-3 text-sm text-error">
          {error}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="review-config-min-reviews" className="block text-sm font-medium text-text mb-1">
            {t("minReviews")}
          </label>
          <input
            id="review-config-min-reviews"
            type="number"
            value={minReviews}
            onChange={(e) => setMinReviews(Number(e.target.value))}
            min={1}
            max={10}
            className="w-full px-3 py-2 bg-surface-muted border border-border rounded-lg text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
        </div>

        <div>
          <label htmlFor="review-config-deadline" className="block text-sm font-medium text-text mb-1">
            {t("deadlineDaysLabel")}
          </label>
          <input
            id="review-config-deadline"
            type="number"
            value={deadlineDays}
            onChange={(e) => setDeadlineDays(e.target.value)}
            min={1}
            max={90}
            placeholder={t("noDeadline")}
            className="w-full px-3 py-2 bg-surface-muted border border-border rounded-lg text-sm text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
          <p className="text-xs text-text-muted mt-1">{t("deadlineDaysHint")}</p>
        </div>

        <div>
          <label htmlFor="review-config-min-feedback" className="block text-sm font-medium text-text mb-1">
            {t("minFeedbackLength")}
          </label>
          <input
            id="review-config-min-feedback"
            type="number"
            value={minFeedbackLength}
            onChange={(e) => setMinFeedbackLength(Number(e.target.value))}
            min={0}
            max={5000}
            className="w-full px-3 py-2 bg-surface-muted border border-border rounded-lg text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
        </div>

        <div>
          <label htmlFor="review-config-eligibility" className="block text-sm font-medium text-text mb-1">
            {t("eligibility")}
          </label>
          <select
            id="review-config-eligibility"
            value={eligibility}
            onChange={(e) => setEligibility(e.target.value as "ANY_ENROLLED" | "CAPSTONE_SUBMITTED")}
            className="w-full px-3 py-2 bg-surface-muted border border-border rounded-lg text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary/30"
          >
            <option value="ANY_ENROLLED">{t("eligibility.anyEnrolled")}</option>
            <option value="CAPSTONE_SUBMITTED">{t("eligibility.capstoneSubmitted")}</option>
          </select>
        </div>
      </div>

      <label className="flex items-center gap-2 text-sm text-text cursor-pointer">
        <input
          type="checkbox"
          checked={anonymous}
          onChange={(e) => setAnonymous(e.target.checked)}
          className="w-4 h-4 rounded border-border text-primary focus:ring-2 focus:ring-primary/30"
        />
        {t("anonymous")}
      </label>

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-primary rounded-lg hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Settings2 className="w-4 h-4" aria-hidden="true" />}
          {saving ? t("save") : t("saveConfig")}
        </button>
        {saved && (
          <span role="status" className="inline-flex items-center gap-1 text-sm text-success">
            <CheckCircle className="w-4 h-4" aria-hidden="true" />
            {t("configSaved")}
          </span>
        )}
      </div>
    </div>
  );
}
