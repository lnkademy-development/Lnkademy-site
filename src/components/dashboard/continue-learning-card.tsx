"use client";

import Link from "next/link";
import { Play, ArrowRight, Clock } from "lucide-react";
import type { ContinueLearningData } from "@/actions/student-dashboard";
import { AppImage } from "@/components/ui/app-image";

interface ContinueLearningCardProps {
  data: ContinueLearningData;
}

export function ContinueLearningCard({ data }: ContinueLearningCardProps) {
  const resumeHref = data.lastLessonId
    ? `/courses/${data.courseSlug}/learn?lesson=${data.lastLessonId}`
    : `/courses/${data.courseSlug}/learn`;

  const pct = Math.round(data.progressPercent);

  return (
    <Link
      href={resumeHref}
      className="block bg-gradient-to-r from-accent/10 via-accent/5 to-primary/10 rounded-2xl border border-accent/20 p-5 group hover:shadow-md transition-all"
    >
      <div className="flex items-center gap-4">
        <div className="relative w-16 h-16 rounded-xl overflow-hidden bg-surface-muted flex-shrink-0">
          {data.thumbnailUrl ? (
            <AppImage src={data.thumbnailUrl} alt="" className="object-cover" sizes="64px" />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-text-muted text-xs">
              No image
            </div>
          )}
          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors flex items-center justify-center">
            <Play className="w-6 h-6 text-white opacity-0 group-hover:opacity-100 transition-opacity drop-shadow-lg" />
          </div>
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs text-text-muted font-medium uppercase tracking-wide">Continue Learning</p>
          <p className="text-base font-bold text-text truncate mt-0.5 group-hover:text-accent transition-colors">
            {data.courseTitle}
          </p>
          <div className="flex items-center gap-2 mt-1.5">
            <div className="flex-1 h-1.5 bg-surface-muted rounded-full overflow-hidden max-w-[120px]">
              <div className="h-full bg-accent rounded-full transition-all" style={{ width: `${pct}%` }} />
            </div>
            <span className="text-xs text-text-muted">{pct}% complete</span>
          </div>
          {data.lastActivityAt && (
            <div className="flex items-center gap-1 mt-1">
              <Clock className="w-3 h-3 text-text-muted" />
              <span className="text-xs text-text-muted">{timeAgo(data.lastActivityAt)}</span>
            </div>
          )}
        </div>
        <ArrowRight className="w-5 h-5 text-text-muted group-hover:text-accent transition-colors flex-shrink-0" />
      </div>
    </Link>
  );
}

function timeAgo(dateStr: string): string {
  const now = Date.now();
  const d = new Date(dateStr).getTime();
  const diffMs = now - d;
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return "just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}
