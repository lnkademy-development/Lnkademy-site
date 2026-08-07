"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  Bot,
  X,
  Send,
  GraduationCap,
  FileText,
  Wrench,
  Library,
  Puzzle,
  Lock,
  Clock,
  Loader2,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import {
  chatHubAssistant,
  requestHubService,
} from "@/actions/hub-assistant";
import type { HubAssistantAction } from "@/lib/services/hub-assistant";

// ─── Types ──────────────────────────────────────────────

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

interface HubAssistantProps {
  variant?: "floating" | "page";
  defaultOpen?: boolean;
}

const WELCOME_KEY = "instructorHub.assistant.welcome";

// ─── Component ──────────────────────────────────────────

export function HubAssistant({ variant = "floating", defaultOpen = false }: HubAssistantProps) {
  const t = useTranslations("instructorHub");
  const [isOpen, setIsOpen] = useState(defaultOpen);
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
    if (isOpen && messages.length === 0) bootstrap();
  }, [isOpen, messages.length, bootstrap]);

  // Auto-scroll to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  // Focus input when panel opens
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 120);
    }
  }, [isOpen]);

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

  const requestService = useCallback(
    async (action: Extract<HubAssistantAction, { kind: "service" }>) => {
      const result = await requestHubService(action.serviceTypeId, action.partnerId);
      setMessages((prev) => [
        ...prev,
        {
          id: `assistant-${Date.now()}`,
          role: "assistant",
          messageKey: result.ok
            ? "instructorHub.assistant.serviceRequested"
            : "instructorHub.assistant.serviceRequestFailed",
          params: result.ok
            ? {
                requestNumber: result.requestNumber,
              }
            : undefined,
        },
      ]);
    },
    [],
  );

  // ─── FAB (floating only) ──────────────────────────────

  if (variant === "floating" && !isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-6 end-6 z-50 flex items-center gap-2 px-4 py-3 bg-primary text-white rounded-full shadow-lg hover:bg-primary-light transition-all duration-200 hover:scale-105"
        aria-label={t("assistant.open")}
      >
        <Bot className="w-5 h-5" />
        <span className="text-sm font-medium hidden sm:inline">{t("assistant.open")}</span>
      </button>
    );
  }

  const isFloating = variant === "floating";

  return (
    <div
      className={
        isFloating
          ? "fixed bottom-6 end-6 z-50 w-[400px] max-w-[calc(100vw-3rem)] h-[560px] max-h-[calc(100vh-6rem)] bg-surface rounded-2xl shadow-2xl border border-border flex flex-col overflow-hidden animate-in slide-in-from-bottom-4 fade-in duration-200"
          : "flex flex-col h-full bg-surface border border-border rounded-2xl overflow-hidden"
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
            onClick={bootstrap}
            className="p-1.5 rounded-lg hover:bg-surface-muted transition-colors"
            aria-label={t("assistant.reset")}
            title={t("assistant.reset")}
          >
            <RefreshCw className="w-4 h-4 text-text-muted" />
          </button>
          {isFloating && (
            <button
              onClick={() => setIsOpen(false)}
              className="p-1.5 rounded-lg hover:bg-surface-muted transition-colors"
              aria-label={t("assistant.close")}
            >
              <X className="w-4 h-4 text-text-muted" />
            </button>
          )}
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
                    ? t(msg.messageKey as never, (msg.params ?? {}) as never)
                    : msg.text}                </div>

                {msg.actions && msg.actions.length > 0 && (
                  <div className="space-y-1.5">
                    {msg.actions.map((action, i) => (
                      <ActionCard
                        key={`${msg.id}-action-${i}`}
                        action={action}
                        t={t}
                        onRequestService={requestService}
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

// ─── Action Cards ───────────────────────────────────────

interface ActionCardProps {
  action: HubAssistantAction;
  t: ReturnType<typeof useTranslations>;
  onRequestService: (action: Extract<HubAssistantAction, { kind: "service" }>) => Promise<void>;
}

function ActionCard({ action, t, onRequestService }: ActionCardProps) {
  const [requesting, setRequesting] = useState(false);
  const [requested, setRequested] = useState(false);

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
      <button
        onClick={() => {
          setRequesting(true);
          void onRequestService(action).finally(() => {
            setRequesting(false);
            setRequested(true);
          });
        }}
        disabled={requesting || requested}
        className="w-full flex items-center gap-3 p-3 bg-surface border border-border rounded-xl hover:border-hot/40 hover:bg-surface-muted transition-colors text-start disabled:opacity-60"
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
          {requesting ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : requested ? (
            t("assistant.requested")
          ) : (
            t("assistant.requestService")
          )}
        </span>
      </button>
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
