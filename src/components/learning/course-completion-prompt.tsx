"use client";

import { useTranslations } from "next-intl";
import { X, GraduationCap } from "lucide-react";
import { CourseReviewForm } from "@/components/courses/course-review-form";

interface CourseCompletionPromptProps {
  open: boolean;
  onClose: () => void;
  courseId: string;
  courseSlug: string;
  alreadyReviewed: boolean;
}

export function CourseCompletionPrompt({
  open,
  onClose,
  courseId,
  courseSlug,
  alreadyReviewed,
}: CourseCompletionPromptProps) {
  const t = useTranslations();
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-neutral-900/60"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('course.completionTitle')}
        className="relative bg-surface rounded-2xl border border-border shadow-2xl max-w-lg w-full p-6"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label={t('common.close')}
          className="absolute top-3 right-3 p-1.5 rounded-lg text-text-muted hover:text-text hover:bg-surface-muted transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="text-center">
          <div className="mx-auto w-14 h-14 rounded-full bg-success/15 flex items-center justify-center mb-3">
            <GraduationCap className="w-7 h-7 text-success" />
          </div>
          <h2 className="text-2xl font-bold text-text">{t('course.completionTitle')}</h2>
          <p className="text-sm text-text-muted mt-2 leading-relaxed">
            {t('course.completionBody')}
          </p>
        </div>

        <div className="mt-6">
          <CourseReviewForm courseId={courseId} alreadyReviewed={alreadyReviewed} onSubmitted={onClose} />
        </div>

        {!alreadyReviewed && (
          <div className="mt-4 text-center">
            <button
              type="button"
              onClick={onClose}
              className="text-sm text-text-muted hover:text-text transition-colors"
            >
              {t('course.skipForNow')}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
