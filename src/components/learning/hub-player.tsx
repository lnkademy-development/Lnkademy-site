"use client";

import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useFeatureFlags } from "@/lib/hooks";
import Link from "next/link";
import {
  Play,
  CheckCircle,
  ChevronDown,
  ChevronRight,
  FileText,
  ArrowLeft,
  BookOpen,
  Clock,
  Loader2,
  AlertCircle,
  SkipForward,
  Eye,
  ExternalLink,
} from "lucide-react";
import { getLearningProgram, recordHubWatchPing, markHubLessonComplete } from "@/actions/learning-center";
import { sanitize } from "@/lib/sanitize";
import { HubAssistant } from "@/components/hub/hub-assistant";

const PING_INTERVAL_MS = 10_000;

interface HubLesson {
  id: string;
  title: string;
  type: string;
  content: string | null;
  videoUrl: string | null;
  videoDurationSec: number | null;
  externalUrl: string | null;
  isRequired: boolean;
  sortOrder: number;
  state: string;
  watchedDurationSec: number;
  completed: boolean;
  skipped: boolean;
}

interface HubModule {
  id: string;
  title: string;
  isExemptSkippable: boolean;
  exemptSkipped: boolean;
  lessons: HubLesson[];
}

interface HubProgram {
  id: string;
  slug: string;
  title: string;
  description: string;
  thumbnailUrl: string | null;
  track: string;
  status: string;
  completed: boolean;
  modules: HubModule[];
}

interface HubPlayerProps {
  programSlug: string;
  initialLessonId?: string;
}

export function HubPlayer({ programSlug, initialLessonId }: HubPlayerProps) {
  const t = useTranslations("instructorHub");
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isEnabled } = useFeatureFlags();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [program, setProgram] = useState<HubProgram | null>(null);
  const [preview, setPreview] = useState(false);
  const [track, setTrack] = useState<string | null>(null);

  const [currentLessonId, setCurrentLessonId] = useState(initialLessonId ?? "");
  const [lessonStates, setLessonStates] = useState<Record<string, { completed: boolean; watchedSec: number }>>({});
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({});
  const [isPlaying, setIsPlaying] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const pingTimerRef = useRef<NodeJS.Timeout | null>(null);
  const lessonStatesRef = useRef(lessonStates);
  lessonStatesRef.current = lessonStates;

  useEffect(() => {
    getLearningProgram(programSlug)
      .then((d) => {
        if (!d.accessible) {
          setError("NOT_ACCESSIBLE");
          return;
        }
        const p = d.program;
        setProgram(p);
        setPreview(d.preview);
        setTrack(d.track);

        const states: Record<string, { completed: boolean; watchedSec: number }> = {};
        const expanded: Record<string, boolean> = {};
        for (const m of p.modules) {
          expanded[m.id] = true;
          for (const l of m.lessons) {
            states[l.id] = { completed: l.completed, watchedSec: l.watchedDurationSec };
          }
        }
        setLessonStates(states);
        setExpandedModules(expanded);

        let active = initialLessonId ?? "";
        if (!active || !states[active]) {
          for (const m of p.modules) {
            const lesson = m.lessons.find((l) => !l.skipped);
            if (lesson) {
              active = lesson.id;
              break;
            }
          }
        }
        setCurrentLessonId(active);
      })
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
  }, [programSlug, initialLessonId]);

  const allLessons = useMemo(() => program?.modules.flatMap((m) => m.lessons) ?? [], [program]);
  const currentLesson = useMemo(
    () => allLessons.find((l) => l.id === currentLessonId),
    [allLessons, currentLessonId]
  );

  const navigateToLesson = useCallback(
    (lessonId: string) => {
      setCurrentLessonId(lessonId);
      setIsPlaying(false);
      if (videoRef.current) {
        videoRef.current.pause();
        videoRef.current.currentTime = 0;
      }
      router.push(`/dashboard/instructor/hub/learn/${programSlug}?lesson=${lessonId}`, { scroll: false });
    },
    [programSlug, router]
  );

  const sendPing = useCallback(async () => {
    const video = videoRef.current;
    if (!video || !currentLesson || currentLesson.type !== "VIDEO" || !currentLesson.videoUrl) return;
    const currentPosition = video.currentTime;
    const duration = video.duration;
    if (!isFinite(duration) || duration <= 0) return;

    try {
      const result = await recordHubWatchPing({
        lessonId: currentLesson.id,
        currentPositionSec: currentPosition,
        durationSec: duration,
      });

      setLessonStates((prev) => ({
        ...prev,
        [currentLesson.id]: {
          completed: result.completed,
          watchedSec: result.watchedDurationSec,
        },
      }));

      if (result.autoCompleted) {
        const nextLesson = findNextLesson(currentLesson.id, allLessons);
        if (nextLesson) navigateToLesson(nextLesson.id);
      }
    } catch {
      // Best-effort pings
    }
  }, [currentLesson, allLessons, navigateToLesson]);

  useEffect(() => {
    if (isPlaying && currentLesson?.type === "VIDEO" && currentLesson.videoUrl) {
      pingTimerRef.current = setInterval(sendPing, PING_INTERVAL_MS);
    }
    return () => {
      if (pingTimerRef.current) {
        clearInterval(pingTimerRef.current);
        pingTimerRef.current = null;
      }
    };
  }, [isPlaying, currentLesson, sendPing]);

  const handleMarkComplete = useCallback(async () => {
    if (!currentLesson) return;
    try {
      await markHubLessonComplete({ lessonId: currentLesson.id });
      setLessonStates((prev) => ({
        ...prev,
        [currentLesson.id]: { completed: true, watchedSec: currentLesson.videoDurationSec ?? 0 },
      }));
      const nextLesson = findNextLesson(currentLesson.id, allLessons);
      if (nextLesson) navigateToLesson(nextLesson.id);
    } catch {
      // Error handling
    }
  }, [currentLesson, allLessons, navigateToLesson]);

  const progressStats = useMemo(() => {
    const visible = allLessons.filter((l) => !l.skipped);
    const total = visible.length;
    const completedCount = visible.filter((l) => lessonStates[l.id]?.completed).length;
    const pct = total > 0 ? Math.round((completedCount / total) * 100) : 0;
    return { total, completedCount, pct };
  }, [allLessons, lessonStates]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error === "NOT_ACCESSIBLE") {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <div className="flex items-center gap-2 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
          <AlertCircle className="w-5 h-5" />
          {t("programLockedDesc")}
        </div>
      </div>
    );
  }

  if (error || !program || !currentLesson) {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <div className="flex items-center gap-2 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
          <AlertCircle className="w-5 h-5" />
          {error ?? t("notFound")}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface-alt flex flex-col">
      <header className="bg-surface border-b border-border px-4 py-3 flex items-center gap-4">
        <Link
          href={`/dashboard/instructor/hub/${program.slug}`}
          className="flex items-center gap-2 text-sm text-text-muted hover:text-text transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span className="hidden sm:inline">{t("backToProgram")}</span>
        </Link>
        <div className="flex-1 min-w-0">
          <h1 className="text-sm font-semibold text-text truncate">{program.title}</h1>
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-2 text-xs text-text-muted">
            <BookOpen className="w-3.5 h-3.5" />
            <span>
              {progressStats.completedCount}/{progressStats.total}
            </span>
          </div>
          <div className="w-24 h-1.5 bg-surface-muted rounded-full overflow-hidden">
            <div
              className="h-full bg-accent rounded-full transition-all duration-300"
              style={{ width: `${progressStats.pct}%` }}
            />
          </div>
        </div>
      </header>

      {preview && (
        <div className="flex items-center gap-2 px-4 py-2 bg-amber-50 border-b border-amber-200 text-amber-800 text-sm">
          <Eye className="w-4 h-4" />
          {t("previewBanner")}
        </div>
      )}

      <div className="flex flex-1 overflow-hidden">
        <main className="flex-1 overflow-y-auto">
          {currentLesson.type === "VIDEO" && currentLesson.videoUrl ? (
            <div className="aspect-video bg-neutral-900 relative">
              <video
                ref={videoRef}
                src={currentLesson.videoUrl}
                className="w-full h-full"
                controls
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                onEnded={() => {
                  setIsPlaying(false);
                  handleMarkComplete();
                }}
              />
            </div>
          ) : currentLesson.type === "TEXT" ? (
            <div className="max-w-3xl mx-auto p-8">
              <h2 className="text-2xl font-bold text-text mb-6">{currentLesson.title}</h2>
              <div
                className="prose prose-slate max-w-none text-text"
                dangerouslySetInnerHTML={{ __html: sanitize(currentLesson.content ?? "") }}
              />
            </div>
          ) : (
            <div className="flex items-center justify-center h-64">
              <div className="text-center">
                <FileText className="w-12 h-12 text-text-muted mx-auto mb-3" />
                <p className="text-text-muted">{t("lessonTypeNotPreviewed")}</p>
                {currentLesson.externalUrl && (
                  <a
                    href={currentLesson.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 mt-4 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
                  >
                    <ExternalLink className="w-4 h-4" />
                    {t("openExternal")}
                  </a>
                )}
              </div>
            </div>
          )}

          {currentLesson && (
            <div className="max-w-3xl mx-auto p-6">
              <div className="bg-surface rounded-xl border border-border p-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-bold text-text">{currentLesson.title}</h2>
                    {currentLesson.videoDurationSec ? (
                      <div className="flex items-center gap-1.5 mt-1 text-sm text-text-muted">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{t("minutes", { count: Math.ceil(currentLesson.videoDurationSec / 60) })}</span>
                      </div>
                    ) : (
                      <p className="mt-1 text-sm text-text-muted">{t("track_" + (track ?? ""))}</p>
                    )}
                  </div>
                  {!lessonStates[currentLesson.id]?.completed && (
                    <button
                      onClick={handleMarkComplete}
                      className="flex items-center gap-2 px-4 py-2 bg-success text-white rounded-lg text-sm font-medium hover:bg-success/90 transition-colors"
                    >
                      <CheckCircle className="w-4 h-4" />
                      {t("markCompleteAndNext")}
                    </button>
                  )}
                  {lessonStates[currentLesson.id]?.completed && (
                    <div className="flex items-center gap-2 px-4 py-2 bg-success/15 text-success rounded-lg text-sm font-medium">
                      <CheckCircle className="w-4 h-4" />
                      {t("completed")}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </main>

        <aside className="w-80 bg-surface border-l border-border overflow-y-auto hidden lg:block">
          <div className="p-4 border-b border-border">
            <h3 className="font-semibold text-text text-sm">{t("programContent")}</h3>
          </div>
          <div className="divide-y divide-border">
            {program.modules.map((mod) => {
              const visibleLessons = mod.lessons.filter((l) => !l.skipped);
              const expanded = expandedModules[mod.id];
              const modCompleted =
                visibleLessons.length > 0 && visibleLessons.every((l) => lessonStates[l.id]?.completed);

              return (
                <div key={mod.id}>
                  <button
                    onClick={() => setExpandedModules((prev) => ({ ...prev, [mod.id]: !prev[mod.id] }))}
                    className="w-full flex items-center gap-2 px-4 py-3 hover:bg-surface-muted transition-colors text-left"
                  >
                    {expanded ? (
                      <ChevronDown className="w-4 h-4 text-text-muted flex-shrink-0" />
                    ) : (
                      <ChevronRight className="w-4 h-4 text-text-muted flex-shrink-0" />
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-text truncate">{mod.title}</div>
                      <div className="text-xs text-text-muted">
                        {visibleLessons.filter((l) => lessonStates[l.id]?.completed).length}/{visibleLessons.length}
                      </div>
                    </div>
                    {mod.exemptSkipped && (
                      <SkipForward className="w-4 h-4 text-green-600 flex-shrink-0" />
                    )}
                    {modCompleted && <CheckCircle className="w-4 h-4 text-success flex-shrink-0" />}
                  </button>
                  {expanded && (
                    <div className="bg-surface-alt">
                      {visibleLessons.map((lesson) => {
                        const isActive = lesson.id === currentLessonId;
                        const isCompleted = lessonStates[lesson.id]?.completed;
                        return (
                          <button
                            key={lesson.id}
                            onClick={() => navigateToLesson(lesson.id)}
                            className={`w-full flex items-center gap-3 px-4 py-2.5 text-left transition-colors ${
                              isActive
                                ? "bg-primary/10 border-l-2 border-primary relative"
                                : "hover:bg-surface-muted border-l-2 border-transparent"
                            }`}
                          >
                            {isActive && (
                              <div className="absolute -left-0.5 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-accent" />
                            )}
                            <div className="flex-shrink-0">
                              {isCompleted ? (
                                <CheckCircle className="w-4 h-4 text-accent" />
                              ) : lesson.type === "VIDEO" ? (
                                <Play className="w-4 h-4 text-text-muted" />
                              ) : (
                                <FileText className="w-4 h-4 text-text-muted" />
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className={`text-sm truncate ${isActive ? "font-medium text-primary" : "text-text"}`}>
                                {lesson.title}
                              </div>
                              {lesson.videoDurationSec ? (
                                <div className="text-xs text-text-muted">
                                  {Math.ceil(lesson.videoDurationSec / 60)} min
                                </div>
                              ) : null}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </aside>
      </div>

      {isEnabled("ai_hub_assistant") !== false && <HubAssistant variant="floating" />}
    </div>
  );
}

function findNextLesson(currentId: string, lessons: HubLesson[]): HubLesson | null {
  const idx = lessons.findIndex((l) => l.id === currentId);
  if (idx === -1 || idx >= lessons.length - 1) return null;
  const next = lessons[idx + 1];
  return next.skipped ? null : next;
}
