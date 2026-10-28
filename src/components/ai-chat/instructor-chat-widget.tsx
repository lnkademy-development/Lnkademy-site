"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  Bot,
  CheckCircle2,
  Clock,
  FileText,
  GraduationCap,
  Library,
  LifeBuoy,
  Loader2,
  Lock,
  PenLine,
  Puzzle,
  RefreshCw,
  Send,
  Sparkles,
  Wrench,
  X,
} from "lucide-react";
import { chatHubAssistant } from "@/actions/hub-assistant";
import type { HubAssistantAction } from "@/lib/services/hub-assistant";
import {
  getInstructorChatHistoryAction,
  sendInstructorChatMessage,
} from "@/actions/instructor-ai";
import type { InstructorChatPurpose } from "@/lib/services/instructor-ai";

// ─── Unified instructor chat widget ───────────────────────────────
// One floating circle opens a single panel with two tabs:
//   • "Hub Assistant" — the rule-based hub assistant (actions + links).
//   • "AI Assistant"  — the instructor AI chat (platform_help /
//                       course_building purposes).
// Both panes are copied here verbatim from their original components so the
// instructor dashboard mounts one bubble instead of two. Each pane owns its
// own state and stays mounted while the other tab is shown (hidden with CSS),
// so switching tabs preserves messages, draft input and loading state.
// All business logic still lives server-side in the actions they call.

// ─── Types ──────────────────────────────────────────────────────

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text?: string;
  messageKey?: string;
  params?: Record<string, string | number>;
  actions?: HubAssistantAction[];
  supportEmail?: string;
  intentId?: string | null;
}

interface AiChatDebouncedMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

type InstructorChatTab = "hub" | "ai";

interface InstructorChatWidgetProps {
  assistantEnabled: boolean;
  showAi: boolean;
}

const WELCOME_KEY = "instructorHub.assistant.welcome";

const HUB_NAMESPACE = "instructorHub";
const NAMESPACE_PREFIX = `${HUB_NAMESPACE}.`;

function resolveAssistantKey(messageKey: string): string {
  return messageKey.startsWith(NAMESPACE_PREFIX)
    ? messageKey.slice(NAMESPACE_PREFIX.length)
    : messageKey;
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

// ─── Widget shell ───────────────────────────────────────────────

export function InstructorChatWidget({
  assistantEnabled,
  showAi,
}: InstructorChatWidgetProps) {
  const tHub = useTranslations("instructorHub");
  const tAi = useTranslations("aiChat");

  const showTabs = assistantEnabled && showAi;
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<InstructorChatTab>(
    assistantEnabled ? "hub" : "ai",
  );

  // Feature flags are server-rendered per request, but keep the selected tab
  // valid if they change (e.g. one assistant gets switched off).
  useEffect(() => {
    if (activeTab === "hub" && !assistantEnabled) setActiveTab("ai");
    else if (activeTab === "ai" && !showAi) setActiveTab("hub");
  }, [activeTab, assistantEnabled, showAi]);

  const close = useCallback(() => setIsOpen(false), []);
  const openLabel = assistantEnabled ? tHub("assistant.open") : tAi("open");

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className={
          isOpen
            ? "hidden"
            : "fixed bottom-6 end-6 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-primary p-0 text-white shadow-lg hover:bg-primary-light transition-all duration-200 hover:scale-105"
        }
        aria-label={openLabel}
      >
        <Bot className="w-6 h-6" />
      </button>

      <div
        role="dialog"
        aria-modal="false"
        aria-label={
          assistantEnabled ? tHub("assistant.title") : tAi("instructorTitle")
        }
        className={
          isOpen
            ? "fixed bottom-6 end-6 z-50 w-[400px] max-w-[calc(100vw-3rem)] h-[560px] max-h-[calc(100vh-6rem)] bg-surface rounded-2xl shadow-2xl border border-border flex flex-col overflow-hidden animate-in slide-in-from-bottom-4 fade-in duration-200"
            : "hidden"
        }
      >
        {showTabs && (
          <div
            role="tablist"
            aria-label={`${tHub("assistant.title")} / ${tAi("instructorTitle")}`}
            className="flex items-center gap-1 px-2 py-2 border-b border-border bg-surface-alt"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "hub"}
              onClick={() => setActiveTab("hub")}
              className={`flex-1 min-w-0 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                activeTab === "hub"
                  ? "bg-primary text-white"
                  : "text-text-muted hover:bg-surface-muted hover:text-text"
              }`}
            >
              <Bot className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{tHub("assistant.title")}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "ai"}
              onClick={() => setActiveTab("ai")}
              className={`flex-1 min-w-0 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                activeTab === "ai"
                  ? "bg-primary text-white"
                  : "text-text-muted hover:bg-surface-muted hover:text-text"
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{tAi("instructorTitle")}</span>
            </button>
          </div>
        )}

        <HubAssistantPanel active={isOpen && activeTab === "hub"} onClose={close} />
        <AiAssistantPanel active={isOpen && activeTab === "ai"} onClose={close} />
      </div>
    </>
  );
}

// ─── Hub Assistant pane (copied from hub-assistant.tsx) ─────────

function HubAssistantPanel({
  active,
  onClose,
}: {
  active: boolean;
  onClose: () => void;
}) {
  const t = useTranslations("instructorHub");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const pushAssistantMessage = useCallback(
    (messageKey: string, overrides: Partial<ChatMessage> = {}) => {
      setMessages((prev) => [
        ...prev,
        { id: `assistant-${Date.now()}-${Math.random()}`, role: "assistant", messageKey, ...overrides },
      ]);
    },
    [],
  );

  const bootstrap = useCallback(() => {
    setMessages([
      { id: "welcome", role: "assistant", messageKey: WELCOME_KEY },
    ]);
    setError(null);
  }, []);

  useEffect(() => {
    if (active && messages.length === 0) bootstrap();
  }, [active, messages.length, bootstrap]);

  // Auto-scroll to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  // Focus input when the tab becomes active
  useEffect(() => {
    if (active) {
      setTimeout(() => inputRef.current?.focus(), 120);
    }
  }, [active]);

  const send = useCallback(
    async (raw: string) => {
      const trimmed = raw.trim();
      if (!trimmed || isTyping) return;

      setMessages((prev) => [
        ...prev,
        { id: `user-${Date.now()}`, role: "user", text: trimmed },
      ]);
      setInput("");
      setIsTyping(true);
      setError(null);

      try {
        const result = await chatHubAssistant(trimmed);
        if (result.ok) {
          setMessages((prev) => [
            ...prev,
            {
              id: `assistant-${Date.now()}`,
              role: "assistant",
              messageKey: result.reply.messageKey,
              actions: result.reply.actions,
              params:
                result.reply.messageKey === "instructorHub.assistant.fallback"
                  ? { supportEmail: result.supportEmail }
                  : {},
              supportEmail: result.supportEmail,
              intentId: result.reply.intentId,
            },
          ]);
        } else {
          pushAssistantMessage("instructorHub.assistant.error");
        }
      } catch (e) {
        setError(String(e));
        pushAssistantMessage("instructorHub.assistant.error");
      } finally {
        setIsTyping(false);
      }
    },
    [isTyping, pushAssistantMessage],
  );

  const handleSend = useCallback(() => {
    void send(input);
  }, [send, input]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        void send(input);
      }
    },
    [send, input],
  );

  return (
    <div
      className={
        active
          ? "flex min-h-0 flex-1 flex-col overflow-hidden"
          : "hidden"
      }
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-surface-alt">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-full bg-primary/10 flex items-center justify-center">
            <Bot className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-text">{t("assistant.title")}</h3>
            <p className="text-[11px] text-text-muted flex items-center gap-1">
              <span className="inline-flex items-center gap-1 text-accent">
                <CheckCircle2 className="w-3 h-3" />
              </span>
              {t("assistant.honest")}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={bootstrap}
            className="p-1.5 rounded-lg hover:bg-surface-muted transition-colors"
            aria-label={t("assistant.reset")}
            title={t("assistant.reset")}
          >
            <RefreshCw className="w-4 h-4 text-text-muted" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-surface-muted transition-colors"
            aria-label={t("assistant.close")}
          >
            <X className="w-4 h-4 text-text-muted" />
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col ${msg.role === "user" ? "items-end" : "items-start"}`}
          >
            {msg.role === "user" ? (
              <div className="max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed bg-primary text-white rounded-br-md whitespace-pre-wrap break-words">
                {msg.text}
              </div>
            ) : (
              <div className="max-w-[92%] space-y-2">
                <div className="rounded-2xl px-4 py-2.5 text-sm leading-relaxed bg-surface-alt text-text border border-border rounded-bl-md whitespace-pre-wrap break-words">
                  {msg.messageKey
                    ? t(resolveAssistantKey(msg.messageKey) as never, (msg.params ?? {}) as never)
                    : msg.text}
                  </div>

                {msg.actions && msg.actions.length > 0 && (
                  <div className="space-y-1.5">
                    {msg.actions.map((action, i) => (
                      <ActionCard
                        key={`${msg.id}-action-${i}`}
                        action={action}
                        t={t}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        ))}

        {isTyping && (
          <div className="flex justify-start">
            <div className="bg-surface-alt border border-border rounded-2xl rounded-bl-md px-4 py-3">
              <div className="flex gap-1.5">
                <span className="w-2 h-2 bg-text-muted rounded-full animate-bounce [animation-delay:0ms]" />
                <span className="w-2 h-2 bg-text-muted rounded-full animate-bounce [animation-delay:150ms]" />
                <span className="w-2 h-2 bg-text-muted rounded-full animate-bounce [animation-delay:300ms]" />
              </div>
            </div>
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </div>
        )}

        {/* Welcome suggestions */}
        {messages.some((m) => m.id === "welcome") && messages.length === 1 && !isTyping && (
          <div className="flex flex-wrap gap-2 pt-1">
            {[
              { key: "suggestionRecording", text: "record my course" },
              { key: "suggestionPlanning", text: "help me plan my course" },
              { key: "suggestionMarketing", text: "my course is not selling" },
              { key: "suggestionAi", text: "can ai draft my content?" },
            ].map((s) => (
              <button
                type="button"
                key={s.key}
                onClick={() => void send(s.text)}
                className="px-3 py-1.5 text-xs font-medium text-primary bg-primary/5 border border-primary/20 rounded-full hover:bg-primary/10 transition-colors"
              >
                {t(`assistant.${s.key}`)}
              </button>
            ))}
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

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
            placeholder={t("assistant.placeholder")}
            className="flex-1 px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 placeholder:text-text-muted transition-colors disabled:opacity-60"
          />
          <button
            type="button"
            onClick={handleSend}
            disabled={!input.trim() || isTyping}
            className="p-2 rounded-lg bg-primary text-white hover:bg-primary-light disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            aria-label={t("assistant.send")}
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

// ─── AI Assistant pane (copied from ai-chat-widget.tsx, instructor) ──

function AiAssistantPanel({
  active,
  onClose,
}: {
  active: boolean;
  onClose: () => void;
}) {
  const t = useTranslations("aiChat");
  const pathname = usePathname();

  const detectedCourseId = useMemo(
    () => extractCourseIdFromPath(pathname),
    [pathname],
  );

  const [purpose, setPurpose] = useState<InstructorChatPurpose>("platform_help");
  /** null = platform_help bucket; real id = course_building bucket. */
  const effectiveCourseId: string | null =
    purpose === "course_building" ? detectedCourseId : null;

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

  const contextKey = `${purpose}|${effectiveCourseId ?? ""}`;
  /** Context whose history is currently in `messages`; null = not loaded yet. */
  const loadedContextRef = useRef<string | null>(null);

  // ─── History loading ────────────────────────────────────────────

  const reloadHistory = useCallback(async () => {
    setLoadError(false);
    setLoadingHistory(true);
    try {
      const res = await getInstructorChatHistoryAction(effectiveCourseId, purpose);
      setMessages(
        res.messages.map((m) => ({ id: m.id, role: m.role, content: m.content }))
      );
      setHistoryLoaded(true);
      loadedContextRef.current = `${purpose}|${effectiveCourseId ?? ""}`;
    } catch (err) {
      console.error("[ai-chat-widget] history load failed:", err);
      setLoadError(true);
      setHistoryLoaded(false);
      loadedContextRef.current = null;
    } finally {
      setLoadingHistory(false);
    }
  }, [effectiveCourseId, purpose]);

  // Load once per chat context (platform_help vs each course) rather than on
  // every tab re-activation, so tab switching preserves the pane's state.
  useEffect(() => {
    if (!active) return;
    if (loadedContextRef.current === contextKey) return;
    setSendError(null);
    void reloadHistory();
  }, [active, contextKey, reloadHistory]);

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
        const result = await sendInstructorChatMessage(
          effectiveCourseId,
          trimmed,
          purpose
        );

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
    [effectiveCourseId, purpose, isTyping]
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
    if (!active) return;
    const focusTimer = setTimeout(() => inputRef.current?.focus(), 120);
    return () => clearTimeout(focusTimer);
  }, [active, purpose]);

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, onClose]);

  // Purpose toggle is disabled during an in-flight request and, for
  // course_building, whenever no course is in context (non-course pages).
  const courseBuildingAvailable = detectedCourseId !== null;

  const title = t("instructorTitle");
  const subtitle =
    purpose === "course_building"
      ? t("instructorCourseSubtitle")
      : t("instructorPlatformSubtitle");

  const welcome =
    messages.length === 0 && historyLoaded && !loadError ? (
      <div className="flex justify-start">
        <div className="max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed bg-surface-alt text-text border border-border rounded-bl-md whitespace-pre-wrap break-words">
          <div className="flex items-center gap-2 mb-2">
            <Bot className="w-4 h-4 text-primary shrink-0" />
            <span className="text-sm font-semibold text-text">{title}</span>
          </div>
          {purpose === "course_building" ? t("welcomeCourse") : t("welcomePlatform")}
        </div>
      </div>
    ) : null;

  return (
    <div
      className={
        active
          ? "flex min-h-0 flex-1 flex-col overflow-hidden"
          : "hidden"
      }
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
          onClick={onClose}
          className="p-1.5 rounded-lg hover:bg-surface-muted transition-colors shrink-0"
          aria-label={t("close")}
        >
          <X className="w-4 h-4 text-text-muted" />
        </button>
      </div>

      {/* Purpose toggle */}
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

// ─── Action Cards (copied from hub-assistant.tsx) ───────────────

interface ActionCardProps {
  action: HubAssistantAction;
  t: ReturnType<typeof useTranslations>;
}

function ActionCard({ action, t }: ActionCardProps) {
  if (action.kind === "program") {
    return (
      <Link
        href={`/dashboard/instructor/hub/${action.programSlug}`}
        className="flex items-center gap-3 p-3 bg-surface border border-border rounded-xl hover:border-primary/40 hover:bg-surface-muted transition-colors group"
      >
        <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
          <GraduationCap className="w-[18px] h-[18px] text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-text truncate">{action.title}</p>
          <p className="text-xs text-text-muted">{t("assistant.program")}</p>
        </div>
        {action.availability === "locked" && (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-text-muted bg-surface-muted px-2 py-1 rounded-full">
            <Lock className="w-3 h-3" />
            {t("assistant.locked")}
          </span>
        )}
        {action.availability === "comingSoon" && (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-text-muted bg-surface-muted px-2 py-1 rounded-full">
            <Clock className="w-3 h-3" />
            {t("comingSoonBadge")}
          </span>
        )}
      </Link>
    );
  }

  if (action.kind === "resource") {
    return (
      <Link
        href={`/dashboard/instructor/hub/resources?item=${encodeURIComponent(action.itemId)}`}
        className="flex items-center gap-3 p-3 bg-surface border border-border rounded-xl hover:border-primary/40 hover:bg-surface-muted transition-colors"
      >
        <div className="w-9 h-9 rounded-lg bg-accent/10 flex items-center justify-center shrink-0">
          <FileText className="w-[18px] h-[18px] text-accent" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-text truncate">{action.title}</p>
          <p className="text-xs text-text-muted">
            {action.categoryName ?? t("assistant.resource")}
          </p>
        </div>
      </Link>
    );
  }

  if (action.kind === "service") {
    return (
      <Link
        href={`/dashboard/instructor/hub/services?type=${encodeURIComponent(action.serviceTypeId)}`}
        className="w-full flex items-center gap-3 p-3 bg-surface border border-border rounded-xl hover:border-hot/40 hover:bg-surface-muted transition-colors text-start"
      >
        <div className="w-9 h-9 rounded-lg bg-hot/10 flex items-center justify-center shrink-0">
          <Wrench className="w-[18px] h-[18px] text-hot" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-text truncate">{action.name}</p>
          <p className="text-xs text-text-muted">
            {t("assistant.serviceBy", { partner: action.partnerName })}
          </p>
        </div>
        <span className="text-xs font-medium text-hot shrink-0">
          {t("assistant.requestService")}
        </span>
      </Link>
    );
  }

  if (action.kind === "browseServices") {
    return (
      <Link
        href="/dashboard/instructor/hub/services"
        className="flex items-center gap-3 p-3 bg-surface border border-border rounded-xl hover:border-primary/40 hover:bg-surface-muted transition-colors"
      >
        <div className="w-9 h-9 rounded-lg bg-hot/10 flex items-center justify-center shrink-0">
          <Puzzle className="w-[18px] h-[18px] text-hot" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-text">{t("assistant.browseServices")}</p>
          <p className="text-xs text-text-muted">{t("assistant.browseServicesDesc")}</p>
        </div>
      </Link>
    );
  }

  // browseResources
  return (
    <Link
      href="/dashboard/instructor/hub/resources"
      className="flex items-center gap-3 p-3 bg-surface border border-border rounded-xl hover:border-primary/40 hover:bg-surface-muted transition-colors"
    >
      <div className="w-9 h-9 rounded-lg bg-accent/10 flex items-center justify-center shrink-0">
        <Library className="w-[18px] h-[18px] text-accent" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-text">{t("assistant.browseResources")}</p>
        <p className="text-xs text-text-muted">{t("assistant.browseResourcesDesc")}</p>
      </div>
    </Link>
  );
}
