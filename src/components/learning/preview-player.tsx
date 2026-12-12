"use client";

import { PlayCircle, FileText, Download, Lock, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { sanitize } from "@/lib/sanitize";

interface PreviewLesson {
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
}

export function PreviewPlayer({
  courseTitle,
  courseSlug,
  lesson,
}: {
  courseTitle: string;
  courseSlug: string;
  lesson: PreviewLesson;
}) {
  const t = useTranslations("course.preview");

  return (
    <div className="min-h-screen bg-surface-alt">
      {/* Header */}
      <div className="bg-gradient-to-br from-primary-dark to-primary text-white">
        <div className="max-w-4xl mx-auto px-6 py-8">
          <Link
            href={`/courses/${courseSlug}`}
            className="inline-flex items-center gap-1.5 text-white/80 hover:text-white text-sm mb-3"
          >
            <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
            {t("backToCourse")}
          </Link>
          <p className="text-white/70 text-sm">{courseTitle}</p>
          <h1 className="text-2xl font-bold mt-1">{lesson.title}</h1>
          <span className="inline-flex items-center gap-1.5 mt-3 px-3 py-1 rounded-full bg-success/90 text-white text-xs font-semibold">
            <PlayCircle className="w-3.5 h-3.5" />
            {t("badge")}
          </span>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-6 py-8 space-y-6">
        {/* Lesson body */}
        <div className="bg-surface border border-border rounded-xl overflow-hidden">
          {lesson.type === "VIDEO" && lesson.videoUrl ? (
            <video
              src={lesson.videoUrl}
              controls
              controlsList="nodownload"
              className="w-full aspect-video bg-black"
            />
          ) : lesson.content ? (
            <div
              className="prose max-w-none p-6"
              dangerouslySetInnerHTML={{ __html: sanitize(lesson.content) }}
            />
          ) : (
            <div className="p-10 text-center text-text-muted">{t("noContent")}</div>
          )}
        </div>

        {/* Attachments */}
        {lesson.attachments.length > 0 && (
          <div className="bg-surface border border-border rounded-xl p-5">
            <h2 className="font-semibold text-text mb-3 flex items-center gap-2">
              <FileText className="w-4 h-4" />
              {t("materials")}
            </h2>
            <ul className="space-y-2">
              {lesson.attachments.map((a) => (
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
        <div className="bg-surface border border-primary/30 rounded-xl p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-sm text-text-muted">
            <Lock className="w-4 h-4 shrink-0" />
            {t("enrollPrompt")}
          </div>
          <Link
            href={`/courses/${courseSlug}`}
            className="px-5 py-2.5 bg-primary text-white rounded-lg font-medium text-sm hover:bg-primary-dark transition-colors shrink-0"
          >
            {t("enrollCta")}
          </Link>
        </div>
      </div>
    </div>
  );
}
