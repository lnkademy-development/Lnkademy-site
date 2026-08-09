"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Star, CheckCircle } from "lucide-react";
import { submitCourseReview } from "@/actions/course";

interface CourseReviewFormProps {
  courseId: string;
  onSubmitted?: () => void;
  alreadyReviewed?: boolean;
  className?: string;
}

type FormStatus = "idle" | "submitting" | "submitted";

export function CourseReviewForm({
  courseId,
  onSubmitted,
  alreadyReviewed = false,
  className = "",
}: CourseReviewFormProps) {
  const t = useTranslations();
  const [rating, setRating] = useState(0);
  const [hovered, setHovered] = useState(0);
  const [comment, setComment] = useState("");
  const [status, setStatus] = useState<FormStatus>("idle");
  const [error, setError] = useState<string | null>(null);

  if (alreadyReviewed) {
    return (
      <div className={`flex items-center gap-2 text-sm text-success ${className}`}>
        <CheckCircle className="w-4 h-4 flex-shrink-0" />
        <span>{t('course.alreadyReviewed')}</span>
      </div>
    );
  }

  if (status === "submitted") {
    return (
      <div className={`flex items-center gap-2 text-sm text-success ${className}`}>
        <CheckCircle className="w-4 h-4 flex-shrink-0" />
        <span>{t('course.reviewSubmitted')}</span>
      </div>
    );
  }

  async function handleSubmit() {
    if (rating < 1) {
      setError(t('course.ratingRequired'));
      return;
    }
    setStatus("submitting");
    setError(null);
    try {
      await submitCourseReview({ courseId, rating, comment: comment.trim() || undefined });
      setStatus("submitted");
      onSubmitted?.();
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "";
      if (msg.includes("CONFLICT")) {
        setStatus("submitted");
      } else {
        setError(t('course.reviewFailed'));
      }
    }
  }

  return (
    <div className={className}>
      <div className="space-y-4">
        <div>
          <p className="text-sm font-medium text-text mb-2">{t('course.yourRating')}</p>
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((star) => {
              const active = star <= (hovered || rating);
              return (
                <button
                  key={star}
                  type="button"
                  aria-label={`${star} star`}
                  onMouseEnter={() => setHovered(star)}
                  onMouseLeave={() => setHovered(0)}
                  onClick={() => setRating(star)}
                  className="p-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 rounded"
                >
                  <Star
                    className={`w-6 h-6 transition-colors ${
                      active ? "fill-secondary text-secondary" : "text-border hover:text-secondary/50"
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label htmlFor="course-review-comment" className="block text-sm font-medium text-text mb-2">
            {t('course.yourReview')}
          </label>
          <textarea
            id="course-review-comment"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={t('course.yourReview')}
            maxLength={1000}
            rows={3}
            className="w-full p-3 text-sm bg-surface-alt border border-border rounded-lg resize-y outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 placeholder:text-text-muted transition-colors"
          />
        </div>

        {error && <p className="text-sm text-error">{error}</p>}

        <button
          type="button"
          onClick={handleSubmit}
          disabled={status === "submitting"}
          className="w-full py-2.5 px-4 bg-primary text-white rounded-lg text-sm font-semibold hover:bg-primary-light transition-colors disabled:opacity-50"
        >
          {status === "submitting" ? t('common.loading') : t('course.submitReview')}
        </button>
      </div>
    </div>
  );
}
