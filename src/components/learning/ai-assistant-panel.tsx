"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { useTranslations } from "next-intl";
import { MessageCircle, X, Send, Bot, AlertTriangle, Lock } from "lucide-react";
import { sendAiChatMessage, getAiChatStatus } from "@/actions/ai-chat";

// ─── Types ─────────────────────────────────────────────

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
}

interface AiAssistantPanelProps {
  courseId: string;
  defaultOpen?: boolean;
}

// ─── Component ─────────────────────────────────────────

export function AiAssistantPanel({ courseId, defaultOpen }: AiAssistantPanelProps) {
  const t = useTranslations();
  const [isOpen, setIsOpen] = useState(defaultOpen ?? false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [eligible, setEligible] = useState<boolean | null>(null);
  const [reason, setReason] = useState("");
  const [dailyUsed, setDailyUsed] = useState(0);
  const [dailyLimit, setDailyLimit] = useState(20);
  const [history, setHistory] = useState<{ role: "user" | "assistant"; content: string }[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Check eligibility on mount
  useEffect(() => {
    if (!isOpen) return;
    getAiChatStatus(courseId)
      .then((status) => {
        setEligible(status.eligible);
        setReason(status.reason);
        setDailyUsed(status.dailyUsed);
        setDailyLimit(status.dailyLimit);
      })
      .catch(() => {
        setEligible(false);
        setReason("Failed to check AI status");
      });
  }, [courseId, isOpen]);

  // Auto-scroll to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isTyping]);

  // Focus input when panel opens
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen]);

  const handleSend = useCallback(async () => {
    const trimmed = input.trim();
    if (!trimmed || isTyping) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      content: trimmed,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsTyping(true);
    setError(null);

    try {
      const result = await sendAiChatMessage({
        courseId,
        message: trimmed,
        history,
      });

      const assistantMsg: ChatMessage = {
        id: `assistant-${Date.now()}`,
        role: "assistant",
        content: result.reply,
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
      setHistory((prev) => [
        ...prev,
        { role: "user", content: trimmed },
        { role: "assistant", content: result.reply },
      ]);
      setDailyUsed(result.dailyUsed);
      setDailyLimit(result.dailyLimit);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "Failed to get AI response";
      if (msg.includes("DAILY_LIMIT")) {
        setError(msg.replace(/^DAILY_LIMIT:/, ""));
        setDailyUsed(dailyLimit);
      } else if (msg.includes("FORBIDDEN")) {
        setError(msg.replace(/^FORBIDDEN:/, ""));
        setEligible(false);
      } else {
        setError(msg);
      }
    } finally {
      setIsTyping(false);
    }
  }, [input, isTyping, courseId, history, dailyLimit]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
    },
    [handleSend]
  );

  const dailyRemaining = Math.max(0, dailyLimit - dailyUsed);

  // ─── Collapsed FAB ────────────────────────────────

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-6 end-6 z-50 flex items-center gap-2 px-4 py-3 bg-primary text-white rounded-full shadow-lg hover:bg-primary-light transition-all duration-200 hover:scale-105"
        aria-label="Open AI Assistant"
      >
        <MessageCircle className="w-5 h-5" />
        <span className="text-sm font-medium hidden sm:inline">{t('learning.aiAssistant')}</span>
      </button>
    );
  }

  // ─── Open Panel ───────────────────────────────────

  return (
    <div className="fixed bottom-6 end-6 z-50 w-[380px] max-w-[calc(100vw-3rem)] h-[520px] max-h-[calc(100vh-6rem)] bg-surface rounded-2xl shadow-2xl border border-border flex flex-col overflow-hidden animate-in slide-in-from-bottom-4 fade-in duration-200">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-surface-alt">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
            <Bot className="w-4 h-4 text-primary" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-text">{t('learning.aiAssistant')}</h3>
            <p className="text-[11px] text-text-muted">
              {dailyRemaining > 0
                ? `${dailyRemaining} messages remaining today`
                : "Daily limit reached"}
            </p>
          </div>
        </div>
        <button
          onClick={() => setIsOpen(false)}
          className="p-1.5 rounded-lg hover:bg-surface-muted transition-colors"
          aria-label="Close AI Assistant"
        >
          <X className="w-4 h-4 text-text-muted" />
        </button>
      </div>

      {/* Eligibility Gate */}
      {eligible === false && (
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="text-center space-y-3">
            <Lock className="w-10 h-10 text-text-muted mx-auto" />
            <p className="text-sm font-medium text-text">AI Not Available</p>
            <p className="text-xs text-text-muted max-w-[240px]">
              {reason === "No active AI entitlement"
                ? "Purchase AI assistant access for this course to get started."
                : reason === "AI not enabled for this course"
                ? "AI assistant is not enabled for this course."
                : reason === "AI provider not connected"
                ? "The administrator needs to connect an AI provider."
                : reason}
            </p>
          </div>
        </div>
      )}

      {/* Eligibility Loading */}
      {eligible === null && (
        <div className="flex-1 flex items-center justify-center">
          <div className="text-sm text-text-muted">Loading...</div>
        </div>
      )}

      {/* Messages (only show when eligible) */}
      {eligible === true && (
        <>
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
            {messages.length === 0 && (
              <div className="text-center py-8">
                <Bot className="w-10 h-10 text-primary/30 mx-auto mb-3" />
                <p className="text-sm text-text-muted">
                  Ask me anything about this course!
                </p>
              </div>
            )}
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                    msg.role === "user"
                      ? "bg-primary text-white rounded-br-md"
                      : "bg-surface-alt text-text border border-border rounded-bl-md"
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            ))}

            {/* Typing indicator */}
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

            <div ref={messagesEndRef} />
          </div>

          {/* Error */}
          {error && (
            <div className="px-4 pb-2">
              <div className="flex items-center gap-2 p-2 bg-error/10 border border-error/20 rounded-lg text-xs text-error">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                {error}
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
                disabled={dailyRemaining <= 0}
                placeholder={dailyRemaining <= 0 ? "Daily limit reached" : t('learning.askQuestion')}
                className="flex-1 px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 placeholder:text-text-muted transition-colors disabled:opacity-50"
              />
              <button
                onClick={handleSend}
                disabled={!input.trim() || isTyping || dailyRemaining <= 0}
                className="p-2 rounded-lg bg-primary text-white hover:bg-primary-light disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                aria-label="Send message"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
