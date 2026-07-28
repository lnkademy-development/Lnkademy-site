"use client";

import { useState } from "react";
import { Pin, Reply, Trash2, ChevronDown, ChevronRight } from "lucide-react";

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

interface MessageItemProps {
  message: Message;
  currentUserId: string;
  onReply: (content: string, parentMessageId: string) => void;
  courseSlug: string;
}

function formatTimeAgo(date: Date): string {
  const now = new Date();
  const diff = now.getTime() - new Date(date).getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function MessageItem({ message, currentUserId, onReply, courseSlug }: MessageItemProps) {
  const [showReplies, setShowReplies] = useState(message.replies.length <= 2);
  const [replying, setReplying] = useState(false);
  const [replyContent, setReplyContent] = useState("");

  const isOwn = message.authorId === currentUserId;

  const handleReply = () => {
    if (!replyContent.trim()) return;
    onReply(replyContent.trim(), message.id);
    setReplyContent("");
    setReplying(false);
  };

  return (
    <div className={`group ${message.isPinned ? "bg-primary/5 border border-primary/20 rounded-lg p-3" : ""}`}>
      {message.isPinned && (
        <div className="flex items-center gap-1 text-xs text-primary mb-1.5 font-medium">
          <Pin className="w-3 h-3" />
          Pinned
        </div>
      )}

      <div className="flex items-start gap-3">
        <div className="w-8 h-8 rounded-full bg-primary/15 flex items-center justify-center text-primary text-sm font-bold flex-shrink-0">
          {message.author.name.charAt(0).toUpperCase()}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-text">{message.author.name}</span>
            <span className="text-xs text-text-muted">@{message.author.username ?? "user"}</span>
            <span className="text-xs text-text-muted">{formatTimeAgo(message.createdAt)}</span>
          </div>
          <p className="text-sm text-text mt-1 whitespace-pre-wrap">{message.content}</p>

          {/* Actions */}
          <div className="flex items-center gap-3 mt-2 opacity-0 group-hover:opacity-100 transition-opacity">
            <button
              onClick={() => setReplying(!replying)}
              className="flex items-center gap-1 text-xs text-text-muted hover:text-primary transition-colors"
            >
              <Reply className="w-3 h-3" />
              Reply
            </button>
          </div>

          {/* Reply Input */}
          {replying && (
            <div className="mt-2 flex gap-2">
              <input
                type="text"
                value={replyContent}
                onChange={(e) => setReplyContent(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleReply()}
                placeholder="Write a reply..."
                className="flex-1 px-3 py-1.5 bg-surface-muted border border-border rounded-lg text-sm text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary/30"
                autoFocus
              />
              <button
                onClick={handleReply}
                disabled={!replyContent.trim()}
                className="px-3 py-1.5 bg-primary text-white rounded-lg text-xs font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors"
              >
                Reply
              </button>
            </div>
          )}

          {/* Replies */}
          {message.replies.length > 0 && (
            <div className="mt-2">
              <button
                onClick={() => setShowReplies(!showReplies)}
                className="flex items-center gap-1 text-xs text-text-muted hover:text-text transition-colors"
              >
                {showReplies ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                {message.replies.length} {message.replies.length === 1 ? "reply" : "replies"}
              </button>
              {showReplies && (
                <div className="mt-2 ml-2 pl-3 border-l-2 border-border space-y-2">
                  {message.replies.map((reply) => (
                    <div key={reply.id} className="flex items-start gap-2">
                      <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center text-primary text-xs font-bold flex-shrink-0">
                        {reply.author.name.charAt(0).toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-medium text-text">{reply.author.name}</span>
                          <span className="text-xs text-text-muted">{formatTimeAgo(reply.createdAt)}</span>
                        </div>
                        <p className="text-xs text-text mt-0.5 whitespace-pre-wrap">{reply.content}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
