"use client";

import { useState } from "react";
import Link from "next/link";
import { PlayCircle, Lock } from "lucide-react";
import { PreviewLessonModal } from "@/components/learning/preview-lesson-modal";

interface Lesson {
  id: string;
  title: string;
  type: string;
  isPreview: boolean;
  videoDurationSec: number | null;
}

export function ModuleLessons({
  lessons,
  slug,
  moduleNumber,
  moduleTitle,
  lessonCountLabel,
  previewLabel,
}: {
  lessons: Lesson[];
  slug: string;
  moduleNumber: number;
  moduleTitle: string;
  lessonCountLabel: string;
  previewLabel: string;
}) {
  const [previewLessonId, setPreviewLessonId] = useState<string | null>(null);

  return (
    <>
      <details className="group border border-border rounded-lg">
        <summary className="flex items-center justify-between px-4 py-3 cursor-pointer hover:bg-surface-muted transition-colors">
          <div className="flex items-center gap-3">
            <span className="text-sm font-medium text-text">
              {moduleNumber}: {moduleTitle}
            </span>
          </div>
          <span className="text-xs text-text-muted">
            {lessonCountLabel}
          </span>
        </summary>
        <div className="border-t border-border">
          {lessons.map((lesson) => {
            const inner = (
              <div className="flex items-center justify-between px-4 py-2.5 border-b border-border last:border-b-0">
                <div className="flex items-center gap-3">
                  {lesson.isPreview ? (
                    <PlayCircle className="w-4 h-4 text-success" />
                  ) : (
                    <Lock className="w-4 h-4 text-text-muted" />
                  )}
                  <span className="text-sm text-text">{lesson.title}</span>
                  {lesson.isPreview && (
                    <span className="text-xs bg-success/15 text-success px-1.5 py-0.5 rounded">
                      {previewLabel}
                    </span>
                  )}
                </div>
                {lesson.videoDurationSec && (
                  <span className="text-xs text-text-muted">
                    {Math.floor(lesson.videoDurationSec / 60)}:{(lesson.videoDurationSec % 60).toString().padStart(2, "0")}
                  </span>
                )}
              </div>
            );

            return lesson.isPreview ? (
              <button
                key={lesson.id}
                onClick={(e) => {
                  e.preventDefault();
                  setPreviewLessonId(lesson.id);
                }}
                className="hover:bg-surface-muted transition-colors block w-full text-left"
              >
                {inner}
              </button>
            ) : (
              <div key={lesson.id}>{inner}</div>
            );
          })}
        </div>
      </details>

      {previewLessonId && (
        <PreviewLessonModal
          slug={slug}
          lessonId={previewLessonId}
          open={true}
          onClose={() => setPreviewLessonId(null)}
        />
      )}
    </>
  );
}
