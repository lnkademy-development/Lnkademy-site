"use client";

import { useEffect, useState } from "react";
import { X, PlayCircle, FileText, Download, Loader2, Lock } from "lucide-react";
import Link from "next/link";
import { getPreviewLesson } from "@/actions/course";
import { sanitize } from "@/lib/sanitize";

interface PreviewLessonData {
  courseTitle: string;
  courseSlug: string;
  lesson: {
    id: string;
    title: string;
    type: string;
    videoUrl: string | null;
    videoDurationSec: number | null;
    content: string | null;
    attachments: {
      id: string;
      fileName: string;
      fileUrl: string;
      fileSize: number | null;
      description: string | null;
    }[];
  };
}

export function PreviewLessonModal({
  slug,
  lessonId,
  open,
  onClose,
}: {
  slug: string;
  lessonId: string;
  open: boolean;
  onClose: () => void;
}) {
  const [data, setData] = useState<PreviewLessonData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!open || !lessonId) return;
    setLoading(true);
    setError(false);
    setData(null);
    getPreviewLesson(slug, lessonId)
      .then((res) => {
        if (res) setData(res);
        else setError(true);
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, [open, slug, lessonId]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />

      {/* Modal */}
      <div className="relative bg-surface rounded-2xl shadow-2xl w-full max-w-3xl mx-4 max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <div className="flex items-center gap-2 min-w-0">
            <PlayCircle className="w-5 h-5 text-success shrink-0" />
            <div className="min-w-0">
              <p className="text-xs text-text-muted truncate">{data?.courseTitle ?? slug}</p>
              <h2 className="text-base font-bold text-text truncate">
                {loading ? "..." : data?.lesson.title ?? ""}
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-surface-muted transition-colors shrink-0"
          >
            <X className="w-5 h-5 text-text-muted" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
          ) : error || !data ? (
            <div className="text-center py-20">
              <p className="text-text-muted">Unable to load preview.</p>
            </div>
          ) : (
            <div className="space-y-4 p-6">
              {/* Video / Content */}
              {data.lesson.type === "VIDEO" && data.lesson.videoUrl ? (
                <video
                  src={data.lesson.videoUrl}
                  controls
                  controlsList="nodownload"
                  className="w-full aspect-video bg-black rounded-xl"
                />
              ) : data.lesson.content ? (
                <div
                  className="prose max-w-none bg-surface-alt rounded-xl p-6 border border-border"
                  dangerouslySetInnerHTML={{ __html: sanitize(data.lesson.content) }}
                />
              ) : (
                <div className="text-center py-10 text-text-muted">
                  No preview content available.
                </div>
              )}

              {/* Attachments */}
              {data.lesson.attachments.length > 0 && (
                <div className="bg-surface-alt border border-border rounded-xl p-4">
                  <h3 className="text-sm font-semibold text-text mb-3 flex items-center gap-2">
                    <FileText className="w-4 h-4" />
                    Materials
                  </h3>
                  <ul className="space-y-2">
                    {data.lesson.attachments.map((a) => (
                      <li key={a.id}>
                        <a
                          href={a.fileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-2 px-3 py-2 rounded-lg border border-border hover:border-primary/40 hover:bg-primary/5 transition-colors text-sm"
                        >
                          <Download className="w-4 h-4 text-primary shrink-0" />
                          <span className="text-text truncate">{a.fileName}</span>
                          {a.fileSize ? (
                            <span className="text-xs text-text-muted ml-auto shrink-0">
                              {(a.fileSize / 1024).toFixed(0)} KB
                            </span>
                          ) : null}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Enroll CTA */}
              <div className="bg-surface border border-primary/30 rounded-xl p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-2 text-sm text-text-muted">
                  <Lock className="w-4 h-4 shrink-0" />
                  Want to access the full course?
                </div>
                <Link
                  href={`/courses/${data.courseSlug}`}
                  onClick={onClose}
                  className="px-5 py-2.5 bg-primary text-white rounded-lg font-medium text-sm hover:bg-primary-dark transition-colors shrink-0"
                >
                  Enroll Now
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
