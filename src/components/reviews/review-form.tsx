"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Star, Loader2, CheckCircle } from "lucide-react";
import { createReview } from "@/actions/review";

interface RubricCriterion {
  id: string;
  title: string;
  maxScore: number;
}

interface ReviewFormProps {
  submissionId: string;
  rubricCriteria: RubricCriterion[];
  onSubmit?: () => void;
}

export function ReviewForm({ submissionId, rubricCriteria, onSubmit }: ReviewFormProps) {
  const t = useTranslations();
  const [scores, setScores] = useState<Record<string, number>>({});
  const [feedback, setFeedback] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const allScored = rubricCriteria.every((c) => scores[c.id] !== undefined);
  const totalScore = Object.values(scores).reduce((a, b) => a + b, 0);
  const maxPossible = rubricCriteria.reduce((a, c) => a + c.maxScore, 0);
  const normalizedScore = maxPossible > 0 ? ((totalScore / maxPossible) * 5).toFixed(1) : "0.0";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!allScored || !feedback.trim()) return;
    setLoading(true);
    setError(null);
    try {
      await createReview({ submissionId, rubricScores: scores, feedback });
      setSuccess(true);
      onSubmit?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Review submission failed");
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="bg-success/10 border border-success/20 rounded-lg p-4 text-center">
        <CheckCircle className="w-8 h-8 text-success mx-auto mb-2" />
        <p className="text-sm font-medium text-success">{t('course.reviewSubmitted')}</p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <h4 className="text-sm font-semibold text-text mb-3">{t('course.rubricScoring')}</h4>
        <div className="space-y-4">
          {rubricCriteria.map((criterion) => (
            <div key={criterion.id} className="bg-surface-alt rounded-lg p-3">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-text">{criterion.title}</span>
                <span className="text-xs text-text-muted">
                  {scores[criterion.id] !== undefined ? `${scores[criterion.id]}/${criterion.maxScore}` : t('course.notScored')}
                </span>
              </div>
              <div className="flex gap-1">
                {Array.from({ length: criterion.maxScore }, (_, i) => i + 1).map((score) => (
                  <button
                    key={score}
                    type="button"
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
            </div>
          ))}
        </div>
        {allScored && (
          <div className="mt-3 text-right text-sm text-text-muted">
            {t('course.totalScore', { score: totalScore, max: maxPossible, normalized: normalizedScore })}
          </div>
        )}
      </div>

      <div>
        <label className="block text-sm font-medium text-text mb-1">{t('course.feedbackLabel')}</label>
        <textarea
          value={feedback}
          onChange={(e) => setFeedback(e.target.value)}
          required
          maxLength={5000}
          rows={4}
          className="w-full px-3 py-2 bg-surface-muted border border-border rounded-lg text-sm text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
          placeholder={t('course.feedbackPlaceholder')}
        />
      </div>

      {error && (
        <div className="bg-error/10 border border-error/20 rounded-lg p-3 text-sm text-error">
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={loading || !allScored || !feedback.trim()}
        className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
      >
        {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Star className="w-4 h-4" />}
        {loading ? t('course.submitting') : t('course.submitReview')}
      </button>
    </form>
  );
}
