"use client";

import { useState, useEffect, useCallback } from "react";
import { useTranslations } from "next-intl";
import { MessageSquare, ChevronDown, AlertCircle, Loader2 } from "lucide-react";
import { getChannels, getMessages, createMessage, ensureChannel, getCourseLessons } from "@/actions/discussion";
import { MessageItem } from "./message-item";
import { MessageInput } from "./message-input";

interface Author {
  id: string;
  name: string;
  username: string | null;
  avatarUrl: string | null;
}

interface Reply {
  id: string;
  content: string;
  isPinned: boolean;
  createdAt: Date;
  authorId: string;
  author: Author;
}

interface Message {
  id: string;
  content: string;
  isPinned: boolean;
  createdAt: Date;
  authorId: string;
  author: Author;
  replies: Reply[];
  lessonId: string | null;
}

interface Channel {
  id: string;
  name: string;
  courseId: string;
  lessonId: string | null;
  createdAt: Date;
  _count: { messages: number };
  lesson: { id: string; title: string } | null;
}

interface LessonOption {
  id: string;
  title: string;
  type: string;
  moduleTitle: string;
}

interface DiscussionThreadProps {
  courseId: string;
  courseSlug: string;
  currentUserId: string;
  instructorId?: string;
  currentLessonId?: string;
}

export function DiscussionThread({ courseId, courseSlug, currentUserId, instructorId, currentLessonId }: DiscussionThreadProps) {
  const t = useTranslations();
  const [channels, setChannels] = useState<Channel[]>([]);
  const [activeChannelId, setActiveChannelId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [channelError, setChannelError] = useState<string | null>(null);
  const [lessons, setLessons] = useState<LessonOption[]>([]);
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(currentLessonId ?? null);
  const [scopeOpen, setScopeOpen] = useState(false);

  useEffect(() => {
    getCourseLessons(courseId)
      .then(setLessons)
      .catch(() => {});
  }, [courseId]);

  useEffect(() => {
    let cancelled = false;
    async function loadChannels() {
      setLoading(true);
      setChannelError(null);
      try {
        let chs = await getChannels(courseId, selectedLessonId ?? undefined);
        if (cancelled) return;

        if (chs.length === 0) {
          const gen = await ensureChannel({ courseId });
          if (cancelled) return;
          chs = [{ id: gen.id, name: gen.name, courseId, lessonId: null, createdAt: new Date(), _count: { messages: 0 }, lesson: null }];
        }

        if (selectedLessonId && !chs.some((c) => c.lessonId === selectedLessonId)) {
          const lessonCh = await ensureChannel({ courseId, lessonId: selectedLessonId });
          if (cancelled) return;
          const newLessonCh: Channel = {
            id: lessonCh.id,
            name: lessonCh.name,
            courseId,
            lessonId: selectedLessonId,
            createdAt: new Date(),
            _count: { messages: 0 },
            lesson: lessons.find((l) => l.id === selectedLessonId) ? { id: selectedLessonId, title: lessons.find((l) => l.id === selectedLessonId)!.title } : null,
          };
          chs = [...chs, newLessonCh];
        }

        if (cancelled) return;
        setChannels(chs);

        const general = chs.find((c) => !c.lessonId);
        const lessonCh = chs.find((c) => c.lessonId === selectedLessonId);
        setActiveChannelId(lessonCh?.id ?? general?.id ?? chs[0].id);
      } catch (err) {
        if (!cancelled) {
          setChannels([]);
          setChannelError(err instanceof Error ? err.message : "Failed to load channels");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadChannels();
    return () => { cancelled = true; };
  }, [courseId, selectedLessonId]);

  useEffect(() => {
    if (!activeChannelId) return;
    let cancelled = false;
    const activeChannel = channels.find((c) => c.id === activeChannelId);
    async function loadMessages() {
      setMessagesLoading(true);
      try {
        const msgs = await getMessages(activeChannelId!, activeChannel?.lessonId ?? undefined);
        if (cancelled) return;
        const filtered = activeChannel?.lessonId
          ? msgs.filter((m: Message) => m.lessonId === activeChannel.lessonId)
          : msgs.filter((m: Message) => !m.lessonId);
        setMessages(filtered as Message[]);
      } catch {
        if (!cancelled) setMessages([]);
      } finally {
        if (!cancelled) setMessagesLoading(false);
      }
    }
    loadMessages();
    return () => { cancelled = true; };
  }, [activeChannelId, channels]);

  const handleSendMessage = useCallback(async (content: string, parentMessageId?: string) => {
    setSendError(null);

    let channelId = activeChannelId;
    let channelLessonId: string | null = null;

    if (!channelId) {
      try {
        const gen = await ensureChannel({ courseId });
        channelId = gen.id;
        const newCh: Channel = { id: gen.id, name: gen.name, courseId, lessonId: null, createdAt: new Date(), _count: { messages: 0 }, lesson: null };
        setChannels((prev) => {
          if (prev.some((c) => c.id === gen.id)) return prev;
          return [...prev, newCh];
        });
        setActiveChannelId(gen.id);
      } catch (err) {
        setSendError(err instanceof Error ? err.message : "Failed to create channel");
        return;
      }
    } else {
      const activeChannel = channels.find((c) => c.id === channelId);
      channelLessonId = activeChannel?.lessonId ?? null;
    }

    try {
      const newMsg = await createMessage({
        channelId,
        content,
        parentMessageId,
        lessonId: channelLessonId ?? undefined,
      });
      if (parentMessageId) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === parentMessageId
              ? { ...m, replies: [...m.replies, newMsg as Reply] }
              : m
          )
        );
      } else {
        setMessages((prev) => [...prev, { ...newMsg, replies: [] } as Message]);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to send message";
      setSendError(msg);
    }
  }, [activeChannelId, channels, courseId]);

  const scopeLabel = selectedLessonId
    ? lessons.find((l) => l.id === selectedLessonId)?.title ?? t("community.thisLesson")
    : t("community.entireCourse");

  if (loading) {
    return (
      <div className="p-4 flex items-center justify-center gap-2 text-text-muted text-sm">
        <Loader2 className="w-4 h-4 animate-spin" />
        {t('community.loadingDiscussions')}
      </div>
    );
  }

  if (channelError) {
    return (
      <div className="p-4 bg-error/10 border border-error/20 rounded-lg text-center">
        <AlertCircle className="w-5 h-5 text-error mx-auto mb-2" />
        <p className="text-sm text-error">{channelError}</p>
      </div>
    );
  }

  return (
    <div className="border border-border rounded-lg overflow-hidden">
      <div className="bg-surface-alt border-b border-border px-4 py-2 flex items-center gap-2">
        <span className="text-xs text-text-muted font-medium">{t("community.postMessageTo")}:</span>
        <div className="relative">
          <button
            type="button"
            onClick={() => setScopeOpen(!scopeOpen)}
            className="flex items-center gap-1.5 px-2.5 py-1 bg-surface border border-border rounded-lg text-xs font-medium text-text hover:bg-surface-muted transition-colors"
          >
            {scopeLabel}
            <ChevronDown className={`w-3 h-3 transition-transform ${scopeOpen ? "rotate-180" : ""}`} />
          </button>
          {scopeOpen && (
            <div className="absolute z-20 top-full left-0 mt-1 w-64 bg-surface border border-border rounded-xl shadow-lg py-1">
              <button
                type="button"
                onClick={() => { setSelectedLessonId(null); setScopeOpen(false); }}
                className={`w-full text-left px-3 py-2 text-sm hover:bg-surface-muted transition-colors ${!selectedLessonId ? "text-primary font-medium" : "text-text"}`}
              >
                {t("community.entireCourse")}
              </button>
              {lessons.length > 0 && (
                <div className="border-t border-border mt-1 pt-1">
                  {lessons.map((lesson) => (
                    <button
                      key={lesson.id}
                      type="button"
                      onClick={() => { setSelectedLessonId(lesson.id); setScopeOpen(false); }}
                      className={`w-full text-left px-3 py-2 text-sm hover:bg-surface-muted transition-colors ${selectedLessonId === lesson.id ? "text-primary font-medium" : "text-text"}`}
                    >
                      <span className="truncate block">{lesson.title}</span>
                      <span className="text-xs text-text-muted">{lesson.moduleTitle}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {(() => {
        const visibleChannels = selectedLessonId
          ? channels.filter((c) => c.lessonId === selectedLessonId)
          : channels.filter((c) => !c.lessonId);
        return visibleChannels.length > 0 && (
          <div className="bg-surface-alt border-b border-border">
            <div className="flex overflow-x-auto">
              {visibleChannels.map((ch) => (
              <button
                key={ch.id}
                onClick={() => setActiveChannelId(ch.id)}
                className={`px-4 py-2.5 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
                  activeChannelId === ch.id
                    ? "border-primary text-primary bg-surface"
                    : "border-transparent text-text-muted hover:text-text hover:bg-surface"
                }`}
              >
                {ch.name}
                <span className="ml-1.5 text-xs text-text-muted">({ch._count.messages})</span>
              </button>
            ))}
          </div>
        </div>
        );
      })()}

      <div className="max-h-96 overflow-y-auto p-4 space-y-3 bg-surface">
        {messagesLoading ? (
          <div className="flex items-center justify-center gap-2 text-text-muted text-sm py-4">
            <Loader2 className="w-4 h-4 animate-spin" />
            {t('community.loadingMessages')}
          </div>
        ) : messages.length === 0 ? (
          <div className="text-center py-6">
            <MessageSquare className="w-6 h-6 text-text-muted mx-auto mb-2" />
            <p className="text-sm text-text-muted">{t('community.noMessagesYet')}</p>
          </div>
        ) : (
          messages.map((msg) => (
            <MessageItem
              key={msg.id}
              message={msg}
              currentUserId={currentUserId}
              onReply={handleSendMessage}
              courseSlug={courseSlug}
              isInstructor={instructorId ? msg.authorId === instructorId : false}
              instructorId={instructorId}
            />
          ))
        )}
      </div>

      <div className="border-t border-border bg-surface p-3">
        {sendError && (
          <div className="mb-2 px-3 py-2 bg-error/10 border border-error/20 rounded-lg text-xs text-error">
            {sendError}
          </div>
        )}
        <MessageInput onSend={(content) => handleSendMessage(content)} />
      </div>
    </div>
  );
}
