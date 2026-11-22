"use client";

import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  Play, CheckCircle, ChevronDown, ChevronRight,
  FileText, Paperclip, ArrowLeft, BookOpen, Clock, HelpCircle,
  MessageSquare, StickyNote, PanelRightOpen, PanelRightClose, Code2, Users,
  Loader2,
} from "lucide-react";
import { recordWatchPing, markLessonComplete } from "@/actions/learning";
import { hasSubmittedForLesson } from "@/actions/submission";
import { DiscussionThread } from "@/components/community/discussion-thread";
import { AiAssistantPanel } from "@/components/learning/ai-assistant-panel";
import { CourseCompletionPrompt } from "@/components/learning/course-completion-prompt";
import { QuizPlayer } from "@/components/learning/quiz-player";
import { CodeExercisePlayer } from "@/components/learning/code-exercise-player";
import { SubmissionForm } from "@/components/reviews/submission-form";
import { sanitize } from "@/lib/sanitize";
import Link from "next/link";
import { cn } from "@/lib/utils";

// ─── Types ─────────────────────────────────────────────

interface Attachment {
  id: string;
  fileName: string;
  fileUrl: string;
  fileSize: string | number | null;
  description?: string | null;
}

interface Lesson {
  id: string;
  title: string;
  type: string;
  content: string | null;
  videoUrl: string | null;
  bunnyEmbedUrl?: string | null;
  videoDurationSec: number | null;
  videoTranscript: string | null;
  codeExercise?: unknown | null;
  assignment?: unknown | null;
  isPreview: boolean;
  sortOrder: number;
  quiz?: unknown | null;
  peerReview?: {
    minReviews: number;
    anonymous: boolean;
    deadlineDays: number | null;
    minFeedbackLength: number;
    eligibility: string;
    isRequiredForCompletion: boolean;
    linkedAssignmentLessonId: string | null;
  } | null;
  quizAttempt?: {
    id: string;
    attemptNumber: number;
    status: string;
    autoScore: number;
    manualScore: number;
    totalScore: number;
    totalPoints: number;
    gradePercent: number;
    passed: boolean;
    reviewedAt: string | Date | null;
  } | null;
  attachments: Attachment[];
  completed?: boolean;
  watchedDurationSec?: number;
}

interface Module {
  id: string;
  title: string;
  sortOrder: number;
  lessons: Lesson[];
}

interface Course {
  id: string;
  title: string;
  slug: string;
  instructorId: string;
  instructor: { name: string; username: string };
  aiAssistantEnabled?: boolean;
  communityEnabled?: boolean;
}

interface PlayerProps {
  course: Course;
  modules: Module[];
  activeLessonId: string;
  isOwner: boolean;
  userId: string;
  hasReviewed?: boolean;
  /** Render inside the course hub shell: bounded height, no own top bar. */
  embedded?: boolean;
}

// ─── Ping Interval ─────────────────────────────────────

const PING_INTERVAL_MS = 10_000;
const NOTES_STORAGE_KEY_PREFIX = "lnkademy-notes-";

// ─── Player Component ──────────────────────────────────

export function Player({ course, modules, activeLessonId: initialLessonId, isOwner, userId, hasReviewed, embedded }: PlayerProps) {
  const t = useTranslations();
  const router = useRouter();
  const searchParams = useSearchParams();

  const allLessons = useMemo(
    () => modules.flatMap((m) => m.lessons),
    [modules]
  );

  const [currentLessonId, setCurrentLessonId] = useState(initialLessonId);
  const [lessonStates, setLessonStates] = useState<Record<string, { completed: boolean; watchedSec: number }>>(() => {
    const states: Record<string, { completed: boolean; watchedSec: number }> = {};
    for (const lesson of allLessons) {
      states[lesson.id] = {
        completed: lesson.completed ?? false,
        watchedSec: lesson.watchedDurationSec ?? 0,
      };
    }
    return states;
  });
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>(() => {
    const expanded: Record<string, boolean> = {};
    for (const mod of modules) {
      expanded[mod.id] = true;
    }
    return expanded;
  });
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeTab, setActiveTab] = useState<"attachments" | "discussion" | "notes">("discussion");
  const [notes, setNotes] = useState("");
  const [showCompletionPrompt, setShowCompletionPrompt] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const pingTimerRef = useRef<NodeJS.Timeout | null>(null);
  const currentStateRef = useRef(lessonStates);
  currentStateRef.current = lessonStates;
  const completionPromptFiredRef = useRef(false);

  const currentLesson = useMemo(
    () => allLessons.find((l) => l.id === currentLessonId),
    [allLessons, currentLessonId]
  );

  const currentModule = useMemo(
    () => modules.find((m) => m.lessons.some((l) => l.id === currentLessonId)),
    [modules, currentLessonId]
  );

  // ─── Notes (localStorage per lesson) ─────────────────

  const notesKey = currentLesson
    ? `${NOTES_STORAGE_KEY_PREFIX}${currentLesson.id}`
    : "";

  // Load notes when lesson changes
  useEffect(() => {
    if (!notesKey) return;
    try {
      const saved = localStorage.getItem(notesKey);
      setNotes(saved ?? "");
    } catch {
      setNotes("");
    }
  }, [notesKey]);

  // Persist notes on change (debounced via useEffect)
  useEffect(() => {
    if (!notesKey) return;
    try {
      localStorage.setItem(notesKey, notes);
    } catch {
      // storage quota exceeded — silent
    }
  }, [notes, notesKey]);

  // Navigate to lesson via URL
  const navigateToLesson = useCallback((lessonId: string) => {
    setCurrentLessonId(lessonId);
    setIsPlaying(false);
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.currentTime = 0;
    }
    router.push(`/courses/${course.slug}/learn?lesson=${lessonId}`, { scroll: false });
  }, [course.slug, router]);

  // Toggle module expansion
  const toggleModule = useCallback((moduleId: string) => {
    setExpandedModules((prev) => ({ ...prev, [moduleId]: !prev[moduleId] }));
  }, []);

  // ─── Watch Ping (Anti-Cheat) ─────────────────────────

  const sendPing = useCallback(async () => {
    const video = videoRef.current;
    if (!video || !currentLesson || currentLesson.type !== "VIDEO" || !currentLesson.videoUrl) return;

    const currentPosition = video.currentTime;
    const duration = video.duration;
    if (!isFinite(duration) || duration <= 0) return;

    try {
      const result = await recordWatchPing({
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
        if (nextLesson) {
          navigateToLesson(nextLesson.id);
        }
      }
    } catch {
      // Silently fail on network errors — pings are best-effort
    }
  }, [currentLesson, allLessons, navigateToLesson]);

  // Start/stop ping timer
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

  // ─── Manual Mark Complete ────────────────────────────

  const handleMarkComplete = useCallback(async () => {
    if (!currentLesson) return;
    if (currentLesson.type === "QUIZ") return;
    try {
      await markLessonComplete({ lessonId: currentLesson.id });
      setLessonStates((prev) => ({
        ...prev,
        [currentLesson.id]: { completed: true, watchedSec: prev[currentLesson.id]?.watchedSec ?? 0 },
      }));
      const nextLesson = findNextLesson(currentLesson.id, allLessons);
      if (nextLesson) {
        navigateToLesson(nextLesson.id);
      }
    } catch {
      // Error handling
    }
  }, [currentLesson, allLessons, navigateToLesson]);

  const handleQuizPassed = useCallback(() => {
    if (!currentLesson) return;
    setLessonStates((prev) => ({
      ...prev,
      [currentLesson.id]: { completed: true, watchedSec: prev[currentLesson.id]?.watchedSec ?? 0 },
    }));
  }, [currentLesson]);

  // ─── Progress Bar ────────────────────────────────────

  const totalLessons = allLessons.length;
  const completedCount = Object.values(lessonStates).filter((s) => s.completed).length;
  const progressPercent = totalLessons > 0 ? Math.round((completedCount / totalLessons) * 100) : 0;

  // ─── Completion Review Prompt (fires in-session at 100%) ──

  useEffect(() => {
    if (!isOwner && progressPercent >= 100 && !completionPromptFiredRef.current) {
      completionPromptFiredRef.current = true;
      setShowCompletionPrompt(true);
    }
  }, [progressPercent, isOwner]);

  const hasAttachments = currentLesson && currentLesson.attachments.length > 0;

  // ─── Tab Config ──────────────────────────────────────

  const tabs = [
    { key: "attachments" as const, label: t('learning.tabAttachments'), icon: Paperclip, count: currentLesson?.attachments.length ?? 0 },
    ...(course.communityEnabled !== false ? [{ key: "discussion" as const, label: t('learning.tabDiscussion'), icon: MessageSquare }] : []),
    { key: "notes" as const, label: t('learning.tabNotes'), icon: StickyNote },
  ];

  return (
    <div className={cn("bg-surface-alt flex flex-col", embedded ? "h-full" : "min-h-screen")}>
      {/* ─── Top Bar ────────────────────────────────── */}
      {!embedded && (
      <header className="bg-surface border-b border-border px-4 py-3 flex items-center gap-4">
        <Link
          href={`/courses/${course.slug}`}
          className="flex items-center gap-2 text-sm text-text-muted hover:text-text transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span className="hidden sm:inline">{t('learning.backToCourse')}</span>
        </Link>
        <div className="flex-1 min-w-0">
          <h1 className="text-sm font-semibold text-text truncate">{course.title}</h1>
        </div>
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-2 text-xs text-text-muted">
            <BookOpen className="w-3.5 h-3.5" />
            <span>{completedCount}/{totalLessons}</span>
          </div>
          <div className="w-24 h-1.5 bg-surface-muted rounded-full overflow-hidden">
            <div
              className="h-full bg-accent rounded-full transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      </header>
      )}

      <div className="flex flex-1 overflow-hidden">
        {/* ─── Main Pane ──────────────────────────────── */}
        <main className="flex-1 overflow-y-auto">
          {/* Video / Text Content */}
          {currentLesson && currentLesson.type === "VIDEO" && (currentLesson.bunnyEmbedUrl || currentLesson.videoUrl) ? (
            <>
              <div className="aspect-video bg-neutral-900 relative">
                {currentLesson.bunnyEmbedUrl ? (
                  <iframe
                    src={currentLesson.bunnyEmbedUrl}
                    allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture"
                    allowFullScreen
                    className="w-full h-full"
                  />
                ) : currentLesson.videoUrl ? (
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
                ) : null}
              </div>
              {currentLesson.videoTranscript?.trim() && (
                <div className="max-w-3xl mx-auto p-6">
                  <div className="bg-surface rounded-xl border border-border p-6">
                    <h3 className="text-sm font-semibold text-text mb-3">{t('learning.transcript')}</h3>
                    <div className="text-sm text-text whitespace-pre-wrap break-words leading-relaxed">
                      {currentLesson.videoTranscript}
                    </div>
                  </div>
                </div>
              )}
            </>
          ) : currentLesson && currentLesson.type === "TEXT" ? (
            <div className="max-w-3xl mx-auto p-8">
              <h2 className="text-2xl font-bold text-text mb-6">{currentLesson.title}</h2>
              <div
                className="prose prose-slate max-w-none text-text"
                dangerouslySetInnerHTML={{ __html: sanitize(currentLesson.content ?? "") }}
              />
            </div>
          ) : currentLesson && currentLesson.type === "QUIZ" ? (
            <QuizPlayer
              lessonId={currentLesson.id}
              lessonTitle={currentLesson.title}
              rawDefinition={currentLesson.quiz}
              attempt={currentLesson.quizAttempt}
              completed={lessonStates[currentLesson.id]?.completed ?? false}
              onPassed={handleQuizPassed}
            />
          ) : currentLesson && currentLesson.type === "CODE_EXERCISE" ? (
            <CodeExercisePlayer
              lessonId={currentLesson.id}
              lessonTitle={currentLesson.title}
              instructionsHtml={currentLesson.content ?? ""}
              rawDefinition={currentLesson.codeExercise}
            />
          ) : currentLesson && currentLesson.type === "ASSIGNMENT" ? (
            <AssignmentPlayer
              lessonId={currentLesson.id}
              lessonTitle={currentLesson.title}
              content={currentLesson.content}
              assignment={currentLesson.assignment}
              courseId={course.id}
              completed={lessonStates[currentLesson.id]?.completed ?? false}
            />
          ) : currentLesson && currentLesson.type === "PEER_REVIEW" ? (
            <PeerReviewPlayer
              lessonId={currentLesson.id}
              lessonTitle={currentLesson.title}
              peerReview={currentLesson.peerReview ?? null}
              completed={lessonStates[currentLesson.id]?.completed ?? false}
              courseSlug={course.slug}
              courseId={course.id}
              userId={userId}
            />
          ) : currentLesson && currentLesson.type === "ATTACHMENT" ? (
            <AttachmentViewer
              attachments={currentLesson.attachments}
              lessonTitle={currentLesson.title}
            />
          ) : currentLesson ? (
            <div className="flex items-center justify-center h-64">
              <div className="text-center">
                <FileText className="w-12 h-12 text-text-muted mx-auto mb-3" />
                <p className="text-text-muted">{t('learning.lessonTypeNotPreviewed')}</p>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-center h-64">
              <p className="text-text-muted">{t('learning.selectLessonToBegin')}</p>
            </div>
          )}

          {/* ─── Lesson Info Card ───────────────────────── */}
          {currentLesson && (
            <div className="max-w-3xl mx-auto p-6">
              <div className="bg-surface rounded-xl border border-border p-6">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h2 className="text-xl font-bold text-text">{currentLesson.title}</h2>
                    {currentLesson.videoDurationSec && (
                      <div className="flex items-center gap-1.5 mt-1 text-sm text-text-muted">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{t('learning.minutes', { count: Math.ceil(currentLesson.videoDurationSec / 60) })}</span>
                      </div>
                    )}
                  </div>
                  {currentLesson.type !== "QUIZ" && !lessonStates[currentLesson.id]?.completed && (
                    <button
                      onClick={handleMarkComplete}
                      className="flex items-center gap-2 px-4 py-2 bg-success text-white rounded-lg text-sm font-medium hover:bg-success/90 transition-colors"
                    >
                      <CheckCircle className="w-4 h-4" />
                      {t('learning.markCompleteAndNext')}
                    </button>
                  )}
                  {lessonStates[currentLesson.id]?.completed && (
                    <div className="flex items-center gap-2 px-4 py-2 bg-success/15 text-success rounded-lg text-sm font-medium">
                      <CheckCircle className="w-4 h-4" />
                      {t('learning.completed')}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ─── Tabs: Attachments / Discussion / Notes ── */}
          {currentLesson && (
            <div className="max-w-3xl mx-auto px-6 pb-8">
              <div className="bg-surface rounded-xl border border-border overflow-hidden">
                {/* Tab bar */}
                <div className="flex border-b border-border">
                  {tabs
                    .filter((tab) => !(tab.key === "attachments" && (!hasAttachments || tab.count === 0)))
                    .map((tab) => {
                    const Icon = tab.icon;
                    const isActive = activeTab === tab.key;
                    return (
                      <button
                        key={tab.key}
                        onClick={() => setActiveTab(tab.key)}
                        className={`flex items-center gap-2 px-5 py-3 text-sm font-medium border-b-2 transition-colors ${
                          isActive
                            ? "border-primary text-primary bg-primary/5"
                            : "border-transparent text-text-muted hover:text-text hover:bg-surface-muted"
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        {tab.label}
                        {tab.key === "attachments" && tab.count > 0 && (
                          <span className="text-xs bg-surface-muted text-text-muted px-1.5 py-0.5 rounded-full">
                            {tab.count}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Tab panels */}
                <div className="p-6">
                  {activeTab === "attachments" && currentLesson.attachments.length > 0 && (
                    <div className="space-y-2">
                      {currentLesson.attachments.map((att) => (
                        <a
                          key={att.id}
                          href={att.fileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-3 p-3 rounded-lg hover:bg-surface-muted transition-colors"
                        >
                          <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                            <Paperclip className="w-4 h-4 text-primary" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="text-sm font-medium text-text truncate">{att.fileName}</div>
                            {att.fileSize && (
                              <div className="text-xs text-text-muted">
                                {formatFileSize(Number(att.fileSize))}
                              </div>
                            )}
                            {att.description && (
                              <div className="text-xs text-text-muted mt-1 whitespace-pre-wrap break-words">
                                {att.description}
                              </div>
                            )}
                          </div>
                        </a>
                      ))}
                    </div>
                  )}

                  {activeTab === "discussion" && (
                    <DiscussionThread
                      courseId={course.id}
                      courseSlug={course.slug}
                      currentUserId={userId}
                      instructorId={course.instructorId}
                      currentLessonId={currentLesson.id}
                    />
                  )}

                  {activeTab === "notes" && (
                    <div>
                      <p className="text-xs text-text-muted mb-3">
                        {t('learning.notesSavedLocally')}
                      </p>
                      <textarea
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder={t('learning.typeNotesHere')}
                        className="w-full h-64 p-4 text-sm bg-surface-alt border border-border rounded-lg resize-y outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 placeholder:text-text-muted transition-colors"
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </main>

        {/* ─── Sidebar (Module/Lesson Tree) ─────────── */}
        <aside className="w-80 bg-surface border-l border-border overflow-y-auto hidden lg:block">
          <div className="p-4 border-b border-border">
            <h3 className="font-semibold text-text text-sm">{t('learning.courseContent')}</h3>
          </div>
          <div className="divide-y divide-border">
            {modules.map((mod) => {
              const modCompleted = mod.lessons.every((l) => lessonStates[l.id]?.completed);
              const expanded = expandedModules[mod.id];

              return (
                <div key={mod.id}>
                  <button
                    onClick={() => toggleModule(mod.id)}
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
                        {mod.lessons.filter((l) => lessonStates[l.id]?.completed).length}/{mod.lessons.length}
                      </div>
                    </div>
                    {modCompleted && <CheckCircle className="w-4 h-4 text-success flex-shrink-0" />}
                  </button>
                  {expanded && (
                    <div className="bg-surface-alt">
                      {mod.lessons.map((lesson) => {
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
                            {isActive && <div className="absolute -left-0.5 top-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-accent" />}
                            <div className="flex-shrink-0">
                              {isCompleted ? (
                                <CheckCircle className="w-4 h-4 text-accent" />
                              ) : lesson.type === "VIDEO" ? (
                                <Play className="w-4 h-4 text-text-muted" />
                              ) : lesson.type === "QUIZ" ? (
                                <HelpCircle className="w-4 h-4 text-text-muted" />
                              ) : lesson.type === "CODE_EXERCISE" ? (
                                <Code2 className="w-4 h-4 text-text-muted" />
                              ) : lesson.type === "PEER_REVIEW" ? (
                                <Users className="w-4 h-4 text-text-muted" />
                              ) : (
                                <FileText className="w-4 h-4 text-text-muted" />
                              )}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className={`text-sm truncate ${isActive ? "font-medium text-primary" : "text-text"}`}>
                                {lesson.title}
                              </div>
                              {lesson.videoDurationSec && (
                                <div className="text-xs text-text-muted">
                                  {Math.ceil(lesson.videoDurationSec / 60)} min
                                </div>
                              )}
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

      {/* ─── AI Assistant Panel (ONE instance, floating) ── */}
      {course.aiAssistantEnabled !== false && <AiAssistantPanel courseId={course.id} />}

      {/* ─── Completion Review Prompt ── */}
      <CourseCompletionPrompt
        open={showCompletionPrompt}
        onClose={() => setShowCompletionPrompt(false)}
        courseId={course.id}
        courseSlug={course.slug}
        alreadyReviewed={hasReviewed ?? false}
      />
    </div>
  );
}

// ─── Helpers ───────────────────────────────────────────

function findNextLesson(currentId: string, lessons: Lesson[]): Lesson | null {
  const idx = lessons.findIndex((l) => l.id === currentId);
  if (idx === -1 || idx >= lessons.length - 1) return null;
  return lessons[idx + 1];
}

function formatFileSize(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
}

// ─── Peer Review Player ───────────────────────────────

function PeerReviewPlayer({
  lessonId,
  lessonTitle,
  peerReview,
  completed,
  courseSlug,
  courseId,
  userId,
}: {
  lessonId: string;
  lessonTitle: string;
  peerReview: {
    minReviews: number;
    anonymous: boolean;
    deadlineDays: number | null;
    minFeedbackLength: number;
    eligibility: string;
    isRequiredForCompletion: boolean;
    linkedAssignmentLessonId: string | null;
  } | null;
  completed: boolean;
  courseSlug: string;
  courseId: string;
  userId: string;
}) {
  const t = useTranslations("learning");
  const [assignmentSubmitted, setAssignmentSubmitted] = useState<boolean | null>(null);

  useEffect(() => {
    if (!peerReview?.linkedAssignmentLessonId) {
      setAssignmentSubmitted(true);
      return;
    }
    hasSubmittedForLesson({ courseId, lessonId: peerReview.linkedAssignmentLessonId })
      .then(setAssignmentSubmitted)
      .catch(() => setAssignmentSubmitted(false));
  }, [peerReview?.linkedAssignmentLessonId, courseId]);

  if (!peerReview) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <Users className="w-12 h-12 text-text-muted mx-auto mb-3" />
          <p className="text-text-muted">{t("peerReviewNotConfigured")}</p>
        </div>
      </div>
    );
  }

  if (peerReview.linkedAssignmentLessonId && assignmentSubmitted === null) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  if (peerReview.linkedAssignmentLessonId && !assignmentSubmitted) {
    return (
      <div className="max-w-3xl mx-auto p-8">
        <h2 className="text-2xl font-bold text-text mb-6">{lessonTitle}</h2>
        <div className="bg-surface rounded-xl border border-border p-8 text-center space-y-4">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-warning/10">
            <Users className="h-7 w-7 text-warning" />
          </div>
          <h3 className="text-lg font-semibold text-text">{t("peerReviewAssignmentRequired")}</h3>
          <p className="text-sm text-text-muted max-w-md mx-auto">
            {t("peerReviewAssignmentRequiredDesc")}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto p-8">
      <h2 className="text-2xl font-bold text-text mb-6">{lessonTitle}</h2>

      <div className="bg-surface rounded-xl border border-border p-6 space-y-4">
        <div className="flex items-center gap-3 mb-4">
          <Users className="w-6 h-6 text-primary" />
          <h3 className="text-lg font-semibold text-text">{t("peerReviewTitle")}</h3>
        </div>

        <p className="text-sm text-text leading-relaxed">{t("peerReviewDescription")}</p>

        <div className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <span className="text-text-muted">{t("peerMinReviews")}: </span>
            <span className="text-text font-medium">{peerReview.minReviews}</span>
          </div>
          <div>
            <span className="text-text-muted">{t("peerAnonymous")}: </span>
            <span className="text-text font-medium">{peerReview.anonymous ? t("yes") : t("no")}</span>
          </div>
          {peerReview.deadlineDays && (
            <div>
              <span className="text-text-muted">{t("peerDeadlineDays")}: </span>
              <span className="text-text font-medium">{peerReview.deadlineDays} {t("days")}</span>
            </div>
          )}
          <div>
            <span className="text-text-muted">{t("peerMinFeedbackLength")}: </span>
            <span className="text-text font-medium">{peerReview.minFeedbackLength} {t("chars")}</span>
          </div>
        </div>

        {completed ? (
          <div className="flex items-center gap-2 p-3 bg-green-50 border border-green-200 rounded-lg text-sm text-green-700">
            <CheckCircle className="w-4 h-4" />
            {t("peerReviewCompleted")}
          </div>
        ) : (
          <Link
            href={`/courses/${courseSlug}/learn/peer-review?lesson=${lessonId}`}
            className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90"
          >
            <Users className="w-4 h-4" />
            {t("peerReviewGoTo")}
          </Link>
        )}
      </div>
    </div>
  );
}

// ─── Assignment Player ──────────────────────────────────

function AssignmentPlayer({
  lessonId,
  lessonTitle,
  content,
  assignment,
  courseId,
  completed,
}: {
  lessonId: string;
  lessonTitle: string;
  content: string | null;
  assignment: unknown;
  courseId: string;
  completed: boolean;
}) {
  const t = useTranslations("learning");
  const [existingSubmission, setExistingSubmission] = useState<{
    id: string; title: string; description: string; submissionUrl: string; status: string;
  } | null>(null);
  const [loading, setLoading] = useState(true);

  const a = (assignment ?? null) as {
    submissionRequirements?: string;
    dueDate?: string;
    gradingNotes?: string;
  } | null;

  useEffect(() => {
    import("@/actions/submission").then(({ getMySubmission }) =>
      getMySubmission({ courseId, lessonId })
        .then((sub) => setExistingSubmission(sub))
        .catch(() => setExistingSubmission(null))
        .finally(() => setLoading(false))
    );
  }, [courseId, lessonId]);

  return (
    <div className="max-w-3xl mx-auto p-8">
      <h2 className="text-2xl font-bold text-text mb-6">{lessonTitle}</h2>
      {content && (
        <div
          className="prose prose-slate max-w-none text-text mb-6"
          dangerouslySetInnerHTML={{ __html: sanitize(content) }}
        />
      )}
      <div className="bg-surface rounded-xl border border-border p-6 space-y-4">
        {a?.dueDate && (
          <p className="text-sm text-text">
            {t('assignmentDueDate', { date: a.dueDate })}
          </p>
        )}
        {a?.submissionRequirements && (
          <div>
            <h3 className="text-sm font-semibold text-text mb-2">
              {t('assignmentRequirements')}
            </h3>
            <p className="text-sm text-text whitespace-pre-wrap break-words">
              {a.submissionRequirements}
            </p>
          </div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-4">
            <Loader2 className="w-6 h-6 text-primary animate-spin" />
          </div>
        ) : completed && existingSubmission?.status !== "SUBMITTED" ? (
          <div className="flex items-center gap-2 p-3 bg-success/10 border border-success/20 rounded-lg text-sm text-success">
            <CheckCircle className="w-4 h-4" />
            {t("assignmentAlreadySubmitted")}
          </div>
        ) : (
          <div>
            <h3 className="text-sm font-semibold text-text mb-3">
              {existingSubmission ? t("assignmentEditWork") : t("assignmentSubmitWork")}
            </h3>
            <SubmissionForm
              courseId={courseId}
              lessonId={lessonId}
              existingSubmission={existingSubmission}
              onSubmit={() => setExistingSubmission((prev) => prev ? { ...prev, status: "SUBMITTED" } : prev)}
            />
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Attachment Viewer (inline PDF + download for others) ──

function AttachmentViewer({
  attachments,
  lessonTitle,
}: {
  attachments: Attachment[];
  lessonTitle: string;
}) {
  const [activeIdx, setActiveIdx] = useState(0);
  const active = attachments[activeIdx];
  const isPdf = active?.fileUrl?.toLowerCase().includes(".pdf");

  if (!active) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <FileText className="w-12 h-12 text-text-muted mx-auto mb-3" />
          <p className="text-text-muted">No attachments available</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full min-h-[500px]">
      {/* Attachment selector bar */}
      {attachments.length > 1 && (
        <div className="flex gap-2 p-3 border-b border-border bg-surface-muted overflow-x-auto">
          {attachments.map((att, idx) => (
            <button
              key={att.id}
              onClick={() => setActiveIdx(idx)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                idx === activeIdx
                  ? "bg-primary text-white"
                  : "bg-surface text-text-muted hover:bg-accent"
              }`}
            >
              <Paperclip className="w-3 h-3" />
              {att.fileName}
            </button>
          ))}
        </div>
      )}

      {/* PDF inline viewer or download prompt */}
      {isPdf ? (
        <div className="flex-1 relative min-h-0">
          <iframe
            src={active.fileUrl}
            className="w-full h-full border-0"
            title={active.fileName}
          />
        </div>
      ) : (
        <div className="flex-1 flex items-center justify-center p-8">
          <div className="text-center max-w-sm">
            <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-4">
              <FileText className="w-8 h-8 text-primary" />
            </div>
            <h3 className="text-lg font-semibold text-text mb-1">{active.fileName}</h3>
            {active.fileSize && (
              <p className="text-sm text-text-muted mb-4">
                {formatFileSize(Number(active.fileSize))}
              </p>
            )}
            {active.description && (
              <p className="text-sm text-text-muted mb-4 whitespace-pre-wrap break-words">
                {active.description}
              </p>
            )}
            <a
              href={active.fileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
            >
              Download File
            </a>
          </div>
        </div>
      )}

      {/* Bottom info bar */}
      <div className="flex items-center justify-between px-4 py-2 border-t border-border bg-surface-muted text-xs text-text-muted">
        <span className="truncate">{active.fileName}</span>
        <div className="flex items-center gap-3">
          {active.fileSize && <span>{formatFileSize(Number(active.fileSize))}</span>}
          <a
            href={active.fileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary hover:underline font-medium"
          >
            {isPdf ? "Open in new tab" : "Download"}
          </a>
        </div>
      </div>
    </div>
  );
}
