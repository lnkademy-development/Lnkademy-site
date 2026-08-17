"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Star, Loader2, CheckCircle, Check, X } from "lucide-react";
import { createReview } from "@/actions/review";
import { StarRating } from "@/components/ui/star-rating";

interface RubricCriterion {
  id: string;
  title: string;
  maxScore: number;
  type: "NUMERIC" | "PASS_FAIL" | "TEXT";
  required: boolean;
}

interface ReviewFormProps {
  submissionId: string;
  rubricCriteria: RubricCriterion[];
  onSubmit?: () => void;
}

export function ReviewForm({ submissionId, rubricCriteria, onSubmit }: ReviewFormProps) {
  const t = useTranslations("course");
  const tp = useTranslations("course.peer");
  const [starRating, setStarRating] = useState(0);
  const [scores, setScores] = useState<Record<string, number | "pass" | "fail" | string>>({});
  const [feedback, setFeedback] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const hasRubric = rubricCriteria.length > 0;

  const isComplete = (criterion: RubricCriterion) => {
    const value = scores[criterion.id];
    if (criterion.type === "TEXT") {
      return criterion.required ? typeof value === "string" && value.trim().length > 0 : true;
    }
    return value !== undefined;
  };

  const rubricComplete = hasRubric && rubricCriteria.every(isComplete);

  const maxPossible = rubricCriteria.reduce((sum, c) => sum + (c.type === "NUMERIC" ? c.maxScore : c.type === "PASS_FAIL" ? 1 : 0), 0);
  const totalScore = rubricCriteria.reduce((sum, c) => {
    const value = scores[c.id];
    if (c.type === "NUMERIC" && typeof value === "number") return sum + value;
    if (c.type === "PASS_FAIL") return sum + (value === "pass" ? 1 : 0);
    return sum;
  }, 0);
  const normalizedScore = maxPossible > 0 ? ((totalScore / maxPossible) * 5).toFixed(1) : "0.0";

  const canSubmit = hasRubric
    ? rubricComplete && feedback.trim()
    : starRating > 0 && feedback.trim();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setLoading(true);
    setError(null);
    try {
      const rubricScores = hasRubric
        ? scores
        : { _starRating: starRating };
      await createReview({ submissionId, rubricScores, feedback });
      setSuccess(true);
      onSubmit?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : tp("reviewFailed"));
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div role="status" aria-live="polite" className="bg-success/10 border border-success/20 rounded-lg p-4 text-center">
        <CheckCircle className="w-8 h-8 text-success mx-auto mb-2" aria-hidden="true" />
        <p className="text-sm font-medium text-success">{t("reviewSubmitted")}</p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {hasRubric ? (
        <fieldset>
          <legend className="text-sm font-semibold text-text mb-3">{t("rubricScoring")}</legend>
          <div className="space-y-4">
            {rubricCriteria.map((criterion) => (
              <div key={criterion.id} className="bg-surface-alt rounded-lg p-3">
                <div className="flex items-center justify-between mb-2 gap-2">
                  <div className="min-w-0">
                    <span className="text-sm font-medium text-text">{criterion.title}</span>
                    {!criterion.required && (
                      <span className="ml-2 text-xs text-text-muted">({tp("optional")})</span>
                    )}
                  </div>
                  {criterion.type !== "TEXT" && (
                    <span className="text-xs text-text-muted flex-shrink-0" aria-live="polite">
                      {criterion.type === "PASS_FAIL"
                        ? scores[criterion.id] !== undefined
                          ? scores[criterion.id] === "pass"
                            ? tp("pass")
                            : tp("fail")
                          : t("notScored")
                        : scores[criterion.id] !== undefined
                          ? `${scores[criterion.id]}/${criterion.maxScore}`
                          : t("notScored")}
                    </span>
                  )}
                </div>

                {criterion.type === "NUMERIC" && (
                  <div className="flex flex-wrap gap-1" role="radiogroup" aria-label={criterion.title}>
                    {Array.from({ length: criterion.maxScore }, (_, i) => i + 1).map((score) => (
                      <button
                        key={score}
                        type="button"
                        role="radio"
                        aria-checked={scores[criterion.id] === score}
                        aria-label={`${criterion.title}: ${score}/${criterion.maxScore}`}
                        onClick={() => setScores((prev) => ({ ...prev, [criterion.id]: score }))}
                        className={`w-8 h-8 rounded-lg text-xs font-medium transition-colors ${
                          scores[criterion.id] === score
                            ? "bg-primary text-white"
                            : "bg-surface border border-border text-text-muted hover:border-primary hover:text-primary"
                        }`}
                      >
                        {score}
                      </button>
                    ))}
                  </div>
                )}

                {criterion.type === "PASS_FAIL" && (
                  <div className="flex gap-2" role="radiogroup" aria-label={criterion.title}>
                    {(["pass", "fail"] as const).map((option) => (
                      <button
                        key={option}
                        type="button"
                        role="radio"
                        aria-checked={scores[criterion.id] === option}
                        onClick={() => setScores((prev) => ({ ...prev, [criterion.id]: option }))}
                        className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-sm font-medium transition-colors ${
                          scores[criterion.id] === option
                            ? option === "pass"
                              ? "bg-success text-white"
                              : "bg-error text-white"
                            : "bg-surface border border-border text-text-muted hover:border-primary hover:text-primary"
                        }`}
                      >
                        {option === "pass" ? <Check className="w-4 h-4" aria-hidden="true" /> : <X className="w-4 h-4" aria-hidden="true" />}
                        {option === "pass" ? tp("pass") : tp("fail")}
                      </button>
                    ))}
                  </div>
                )}

                {criterion.type === "TEXT" && (
                  <textarea
                    value={typeof scores[criterion.id] === "string" ? (scores[criterion.id] as string) : ""}
                    onChange={(e) => setScores((prev) => ({ ...prev, [criterion.id]: e.target.value }))}
                    required={criterion.required}
                    maxLength={5000}
                    rows={3}
                    aria-label={criterion.title}
                    className="w-full px-3 py-2 bg-surface-muted border border-border rounded-lg text-sm text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
                  />
                )}
              </div>
            ))}
          </div>
          {rubricComplete && (
            <p className="mt-3 text-right text-sm text-text-muted" aria-live="polite">
              {t("totalScore", { score: totalScore, max: maxPossible, normalized: normalizedScore })}
            </p>
          )}
        </fieldset>
      ) : (
        <div>
          <label className="block text-sm font-semibold text-text mb-3">{tp("rateProject")}</label>
          <div className="flex items-center gap-3 bg-surface-alt rounded-lg p-4">
            <StarRating value={starRating} onChange={setStarRating} size="lg" />
            {starRating > 0 && (
              <span className="text-sm text-text-muted">{starRating}/5</span>
            )}
          </div>
        </div>
      )}

      <div>
        <label htmlFor="peer-review-feedback" className="block text-sm font-medium text-text mb-1">
          {t("feedbackLabel")}
        </label>
        <textarea
          id="peer-review-feedback"
          value={feedback}
          onChange={(e) => setFeedback(e.target.value)}
          required
          maxLength={5000}
          rows={4}
          className="w-full px-3 py-2 bg-surface-muted border border-border rounded-lg text-sm text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
          placeholder={t("feedbackPlaceholder")}
        />
      </div>

      {error && (
        <div role="alert" className="bg-error/10 border border-error/20 rounded-lg p-3 text-sm text-error">
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={loading || !canSubmit}
        className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {loading ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Star className="w-4 h-4" aria-hidden="true" />}
        {loading ? t("submitting") : t("submitReview")}
      </button>
    </form>
  );
}
