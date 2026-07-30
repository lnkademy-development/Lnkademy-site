"use client";

import { useState, useEffect, useCallback } from "react";
import { useTranslations } from "next-intl";
import { MessageSquare, ChevronDown, ChevronRight } from "lucide-react";
import { getChannels, getMessages, createMessage } from "@/actions/discussion";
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
}

interface Channel {
  id: string;
  name: string;
  courseId: string;
  createdAt: Date;
  _count: { messages: number };
}

interface DiscussionThreadProps {
  courseId: string;
  courseSlug: string;
  currentUserId: string;
  instructorId?: string;
}

export function DiscussionThread({ courseId, courseSlug, currentUserId, instructorId }: DiscussionThreadProps) {
  const t = useTranslations();
  const [channels, setChannels] = useState<Channel[]>([]);
  const [activeChannelId, setActiveChannelId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [messagesLoading, setMessagesLoading] = useState(false);

  useEffect(() => {
    async function loadChannels() {
      try {
        const chs = await getChannels(courseId);
        setChannels(chs);
        if (chs.length > 0 && !activeChannelId) {
          setActiveChannelId(chs[0].id);
        }
      } catch {
        // silently fail
      } finally {
        setLoading(false);
      }
    }
    loadChannels();
  }, [courseId]);

  useEffect(() => {
    if (!activeChannelId) return;
    async function loadMessages() {
      setMessagesLoading(true);
      try {
        const msgs = await getMessages(activeChannelId!);
        setMessages(msgs as Message[]);
      } catch {
        // silently fail
      } finally {
        setMessagesLoading(false);
      }
    }
    loadMessages();
  }, [activeChannelId]);

  const handleSendMessage = useCallback(async (content: string, parentMessageId?: string) => {
    if (!activeChannelId) return;
    try {
      const newMsg = await createMessage({ channelId: activeChannelId, content, parentMessageId });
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
    } catch {
      // error handling
    }
  }, [activeChannelId]);

  if (loading) {
    return (
      <div className="p-4 text-center text-text-muted text-sm">
        {t('community.loadingDiscussions')}
      </div>
    );
  }

  if (channels.length === 0) {
    return (
      <div className="p-4 text-center">
        <MessageSquare className="w-8 h-8 text-text-muted mx-auto mb-2" />
        <p className="text-sm text-text-muted">{t('community.noDiscussionChannels')}</p>
      </div>
    );
  }

  return (
    <div className="border border-border rounded-lg overflow-hidden">
      {/* Channel Tabs */}
      <div className="bg-surface-alt border-b border-border">
        <div className="flex overflow-x-auto">
          {channels.map((ch) => (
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

      {/* Messages */}
      <div className="max-h-96 overflow-y-auto p-4 space-y-3 bg-surface">
        {messagesLoading ? (
          <div className="text-center text-text-muted text-sm py-4">{t('community.loadingMessages')}</div>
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

      {/* Input */}
      <div className="border-t border-border bg-surface p-3">
        <MessageInput onSend={(content) => handleSendMessage(content)} />
      </div>
    </div>
  );
}
