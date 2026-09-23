"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import {
  AlertTriangle,
  Bot,
  LifeBuoy,
  Loader2,
  PenLine,
  RefreshCw,
  Send,
  X,
} from "lucide-react";
import {
  getStudentChatHistoryAction,
  sendStudentChatMessage,
} from "@/actions/student-ai";
import {
  getInstructorChatHistoryAction,
  sendInstructorChatMessage,
} from "@/actions/instructor-ai";
import type { InstructorChatPurpose } from "@/lib/services/instructor-ai";

// ─── Shared floating AI chat widget ───────────────────────────────
// One client component drives both bots. The only thing it does is call the
// verified server actions (send + read-only history) and render the result —
// all business logic (auth, tiers, limits, bilingual replies, persistence)
// stays server-side. Student mounts on the course learn area (gated by the
// caller with legacy ai flags + ACTIVE enrollment); instructor mounts on the
// instructor dashboard and self-detects the course id from the URL so it can
// default to course_building on course-specific pages.

interface AiChatDebouncedMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

interface AiChatWidgetProps {
  variant: "student" | "instructor";
  /** Student: the course whose assistant this is (required). */
  courseId?: string | null;
  /** Student: course title for the localized welcome message. */
  courseTitle?: string;
  /** Instructor: initial purpose (default platform_help). */
  defaultPurpose?: InstructorChatPurpose;
  /** Which corner the bubble sits in (end = right in LTR, left in RTL). */
  position?: "start" | "end";
}

/** Parse a course id out of instructor routes: /dashboard/instructor/courses/<id>/... */
function extractCourseIdFromPath(pathname: string): string | null {
  const match = pathname.match(
    /\/(?:en|ar)?\/?dashboard\/instructor\/courses\/([^/]+)/
  );
  if (!match) return null;
  const id = match[1];
  if (!id || id === "new") return null;
  return id;
}

export function AiChatWidget({
  variant,
  courseId = null,
  courseTitle,
  defaultPurpose = "platform_help",
  position = "end",
}: AiChatWidgetProps) {
  const t = useTranslations("aiChat");
  const pathname = usePathname();

  const isInstructor = variant === "instructor";
  const detectedCourseId = useMemo(
    () => (isInstructor ? extractCourseIdFromPath(pathname) : courseId ?? null),
    [isInstructor, pathname, courseId]
  );

  const [purpose, setPurpose] = useState<InstructorChatPurpose>(defaultPurpose);
  /** null = platform_help bucket; real id = course_building bucket. */
  const effectiveCourseId: string | null = isInstructor
    ? purpose === "course_building"
      ? detectedCourseId
      : null
    : courseId ?? null;

  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<AiChatDebouncedMessage[]>([]);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [lastFailed, setLastFailed] = useState("");

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // ─── History loading ────────────────────────────────────────────

  const reloadHistory = useCallback(async () => {
    setLoadError(false);
    setLoadingHistory(true);
    try {
      const res = isInstructor
        ? await getInstructorChatHistoryAction(effectiveCourseId, purpose)
        : await getStudentChatHistoryAction(courseId ?? "");
      setMessages(
        res.messages.map((m) => ({ id: m.id, role: m.role, content: m.content }))
      );
      setHistoryLoaded(true);
    } catch (err) {
      console.error("[ai-chat-widget] history load failed:", err);
      setLoadError(true);
      setHistoryLoaded(false);
    } finally {
      setLoadingHistory(false);
    }
  }, [isInstructor, courseId, effectiveCourseId, purpose]);

  // Load on open and whenever the chat context changes (purpose switch or
  // navigating between courses while open).
  useEffect(() => {
    if (!isOpen) return;
    void reloadHistory();
    setSendError(null);
  }, [isOpen, purpose, effectiveCourseId, reloadHistory]);

  // ─── Sending ────────────────────────────────────────────────────

  const send = useCallback(
    async (raw: string, alreadyQueued?: boolean) => {
      const trimmed = raw.trim();
      if (!trimmed || isTyping) return;

      if (!alreadyQueued) {
        setMessages((prev) => [
          ...prev,
          { id: `local-${Date.now()}`, role: "user", content: trimmed },
        ]);
      }
      setInput("");
      setIsTyping(true);
      setSendError(null);
      setLastFailed("");

      try {
        const result = isInstructor
          ? await sendInstructorChatMessage(
              effectiveCourseId,
              trimmed,
              purpose
            )
          : await sendStudentChatMessage(courseId ?? "", trimmed);

        // Business replies - including limit blocks ("blocked.kind") and
        // transcript not-ready notes - come back as regular text and render as
        // a normal assistant message. Only *thrown* errors hit the banner.
        setMessages((prev) => [
          ...prev,
          { id: `local-${Date.now()}-a`, role: "assistant", content: result.reply },
        ]);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setSendError(msg);
        setLastFailed(trimmed);
      } finally {
        setIsTyping(false);
      }
    },
    [isInstructor, courseId, effectiveCourseId, purpose, isTyping]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        void send(input);
      }
    },
    [send, input]
  );

  // ─── Auto-scroll / focus / escape ───────────────────────────────

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  useEffect(() => {
    if (!isOpen) return;
    const focusTimer = setTimeout(() => inputRef.current?.focus(), 120);
    return () => clearTimeout(focusTimer);
  }, [isOpen, purpose]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen]);

  // Purpose toggle is disabled during an in-flight request and, for
  // course_building, whenever no course is in context (non-course pages).
  const courseBuildingAvailable = isInstructor ? detectedCourseId !== null : true;
  const bubbleStyle = position === "start" ? "bottom-6 start-6" : "bottom-6 end-6";

  const title = isInstructor ? t("instructorTitle") : t("studentTitle");
  const subtitle = isInstructor
    ? purpose === "course_building"
      ? t("instructorCourseSubtitle")
      : t("instructorPlatformSubtitle")
    : t("studentSubtitle");

  const welcome =
    messages.length === 0 && historyLoaded && !loadError ? (
      <div className="flex justify-start">
        <div className="max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed bg-surface-alt text-text border border-border rounded-bl-md whitespace-pre-wrap break-words">
          <div className="flex items-center gap-2 mb-2">
            <Bot className="w-4 h-4 text-primary shrink-0" />
            <span className="text-sm font-semibold text-text">{title}</span>
          </div>
          {isInstructor
            ? purpose === "course_building"
              ? t("welcomeCourse")
              : t("welcomePlatform")
            : t("welcomeStudent", { courseTitle: courseTitle ?? "" })}
        </div>
      </div>
    ) : null;

  // ─── Collapsed floating bubble ──────────────────────────────────

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className={`fixed ${bubbleStyle} z-50 flex items-center gap-2 px-4 py-3 bg-primary text-white rounded-full shadow-lg hover:bg-primary-light transition-all duration-200 hover:scale-105`}
        aria-label={t("open")}
      >
        <Bot className="w-5 h-5" />
        <span className="text-sm font-medium hidden sm:inline">{title}</span>
      </button>
    );
  }

  // ─── Open overlay panel ─────────────────────────────────────────

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-modal="false"
      aria-label={title}
      className={`fixed ${bubbleStyle} z-50 w-[380px] max-w-[calc(100vw-3rem)] h-[520px] max-h-[calc(100vh-6rem)] bg-surface rounded-2xl shadow-2xl border border-border flex flex-col overflow-hidden animate-in slide-in-from-bottom-4 fade-in duration-200`}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-surface-alt">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
            <Bot className="w-5 h-5 text-primary" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-text truncate">{title}</h3>
            <p className="text-[11px] text-text-muted truncate">{subtitle}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setIsOpen(false)}
          className="p-1.5 rounded-lg hover:bg-surface-muted transition-colors shrink-0"
          aria-label={t("close")}
        >
          <X className="w-4 h-4 text-text-muted" />
        </button>
      </div>

      {/* Instructor purpose toggle */}
      {isInstructor && (
        <div
          role="tablist"
          aria-label={t("purposeLabel")}
          className="flex items-center gap-1 px-4 py-2 border-b border-border bg-surface-alt/50"
        >
          <button
            type="button"
            role="tab"
            aria-selected={purpose === "platform_help"}
            onClick={() => setPurpose("platform_help")}
            disabled={isTyping}
            className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
              purpose === "platform_help"
                ? "bg-primary text-white"
                : "text-text-muted hover:bg-surface-muted hover:text-text"
            }`}
          >
            <LifeBuoy className="w-3.5 h-3.5" />
            {t("platformHelp")}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={purpose === "course_building"}
            onClick={() => setPurpose("course_building")}
            disabled={isTyping || !courseBuildingAvailable}
            title={!courseBuildingAvailable ? t("noCourseContext") : undefined}
            className={`flex-1 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
              purpose === "course_building"
                ? "bg-primary text-white"
                : "text-text-muted hover:bg-surface-muted hover:text-text"
            }`}
          >
            <PenLine className="w-3.5 h-3.5" />
            {t("courseBuilding")}
          </button>
        </div>
      )}

      {/* Messages */}
      <div
        role="log"
        aria-live="polite"
        aria-label={t("messagesLabel")}
        className="flex-1 overflow-y-auto px-4 py-4 space-y-3"
      >
        {loadingHistory && (
          <div className="text-center py-8">
            <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-2">
              <Loader2 className="w-4 h-4 text-primary animate-spin" />
            </div>
            <p className="text-xs text-text-muted">{t("loading")}</p>
          </div>
        )}

        {!loadingHistory && loadError && (
          <div className="flex items-center justify-between gap-2 p-3 bg-error/10 border border-error/30 rounded-lg text-xs text-error">
            <span className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              {t("loadError")}
            </span>
            <button
              type="button"
              onClick={() => void reloadHistory()}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-error/15 hover:bg-error/25 transition-colors font-medium"
            >
              <RefreshCw className="w-3 h-3" />
              {t("retry")}
            </button>
          </div>
        )}

        {!loadingHistory && !loadError && welcome}
        {!loadingHistory &&
          !loadError &&
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap break-words ${
                  msg.role === "user"
                    ? "bg-primary text-white rounded-br-md"
                    : "bg-surface-alt text-text border border-border rounded-bl-md"
                }`}
              >
                {msg.content}
              </div>
            </div>
          ))}

        {isTyping && (
          <div
            className="flex justify-start"
            role="status"
            aria-label={t("typing")}
          >
            <div className="bg-surface-alt border border-border rounded-2xl rounded-bl-md px-4 py-3">
              <div className="flex gap-1.5">
                <span className="w-2 h-2 bg-text-muted rounded-full animate-bounce [animation-delay:0ms]" />
                <span className="w-2 h-2 bg-text-muted rounded-full animate-bounce [animation-delay:150ms]" />
                <span className="w-2 h-2 bg-text-muted rounded-full animate-bounce [animation-delay:300ms]" />
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Send error banner (thrown server errors — distinct from AI replies) */}
      {sendError && (
        <div className="px-4 pb-2">
          <div
            className="flex items-center justify-between gap-2 p-2 bg-error/10 border border-error/30 rounded-lg text-xs text-error"
            title={sendError}
          >
            <span className="flex items-center gap-2">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              {t("sendError")}
            </span>
            {lastFailed && (
              <button
                type="button"
                onClick={() => void send(lastFailed, true)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-error/15 hover:bg-error/25 transition-colors font-medium shrink-0"
              >
                <RefreshCw className="w-3 h-3" />
                {t("retry")}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Input */}
      <div className="border-t border-border px-4 py-3">
        <div className="flex items-center gap-2">
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isTyping}
            placeholder={t("placeholder")}
            aria-label={t("placeholder")}
            className="flex-1 px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 placeholder:text-text-muted transition-colors disabled:opacity-60"
          />
          <button
            type="button"
            onClick={() => void send(input)}
            disabled={!input.trim() || isTyping}
            className="p-2 rounded-lg bg-primary text-white hover:bg-primary-light disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            aria-label={t("send")}
          >
            {isTyping ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}