"use client";

import { useEffect, useState, useCallback } from "react";
import {
  Bell,
  Loader2,
  Send,
  Users,
  User,
  Shield,
  Search,
} from "lucide-react";
import { useTranslations } from "next-intl";
import {
  sendAdminNotification,
  previewNotificationTargets,
} from "@/actions/announcements";
import { usePermission } from "@/lib/hooks";

type TargetType = "all_users" | "role" | "specific_users";

const ROLE_OPTIONS = [
  "STUDENT",
  "INSTRUCTOR",
  "AFFILIATE",
  "VOLUNTEER",
  "ADMIN",
  "SUPER_ADMIN",
];

export default function AdminSendNotificationPage() {
  const t = useTranslations("announcements");
  const { can } = usePermission();
  const allowed = can("notification.send.admin");

  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [link, setLink] = useState("");
  const [targetType, setTargetType] = useState<TargetType>("all_users");
  const [selectedRoles, setSelectedRoles] = useState<string[]>([]);
  const [userIdsText, setUserIdsText] = useState("");
  const [recipientCount, setRecipientCount] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const loadPreview = useCallback(async () => {
    if (!title.trim() || !body.trim()) {
      setRecipientCount(null);
      return;
    }
    setLoading(true);
    try {
      const userIds =
        targetType === "specific_users"
          ? userIdsText
              .split(/[,\n]+/)
              .map((s) => s.trim())
              .filter(Boolean)
          : undefined;
      const res = await previewNotificationTargets({
        title,
        body,
        targetType,
        roles: targetType === "role" ? selectedRoles : undefined,
        userIds,
      });
      setRecipientCount(res.recipientCount);
    } catch {
      setRecipientCount(null);
    } finally {
      setLoading(false);
    }
  }, [title, body, targetType, selectedRoles, userIdsText]);

  useEffect(() => {
    const timer = setTimeout(loadPreview, 500);
    return () => clearTimeout(timer);
  }, [loadPreview]);

  const handleSend = async () => {
    setError(null);
    setSuccess(null);
    setSending(true);
    try {
      const userIds =
        targetType === "specific_users"
          ? userIdsText
              .split(/[,\n]+/)
              .map((s) => s.trim())
              .filter(Boolean)
          : undefined;
      const res = await sendAdminNotification({
        title,
        body,
        link: link || undefined,
        targetType,
        roles: targetType === "role" ? selectedRoles : undefined,
        userIds,
      });
      setSuccess(t("sentSuccess", { count: res.recipientCount }));
      setTitle("");
      setBody("");
      setLink("");
      setRecipientCount(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to send");
    } finally {
      setSending(false);
    }
  };

  if (!allowed) {
    return (
      <div className="p-6 max-w-3xl mx-auto">
        <p className="text-text-muted">You do not have permission to access this page.</p>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
          <Bell className="w-5 h-5 text-primary" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-text">{t("sendNotification")}</h1>
          <p className="text-sm text-text-muted">{t("sendNotificationDesc")}</p>
        </div>
      </div>

      {error && (
        <div className="p-3 bg-error/10 border border-error/20 rounded-lg text-sm text-error">
          {error}
        </div>
      )}
      {success && (
        <div className="p-3 bg-success/10 border border-success/20 rounded-lg text-sm text-success">
          {success}
        </div>
      )}

      <div className="bg-surface border border-border rounded-xl p-6 space-y-5">
        {/* Title */}
        <div>
          <label className="block text-sm font-medium text-text mb-1">
            {t("title")}
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-3 py-2 bg-surface-muted border border-border rounded-lg text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary/30"
            placeholder="e.g. New course available!"
          />
        </div>

        {/* Body */}
        <div>
          <label className="block text-sm font-medium text-text mb-1">
            {t("body")}
          </label>
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={4}
            className="w-full px-3 py-2 bg-surface-muted border border-border rounded-lg text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
            placeholder="Describe the notification..."
          />
        </div>

        {/* Link (optional) */}
        <div>
          <label className="block text-sm font-medium text-text mb-1">
            {t("buttonLink")} ({t("preview")})
          </label>
          <input
            type="url"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            className="w-full px-3 py-2 bg-surface-muted border border-border rounded-lg text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary/30"
            placeholder="/dashboard/courses/some-course"
          />
        </div>

        {/* Audience */}
        <div>
          <label className="block text-sm font-medium text-text mb-2">
            {t("audience")}
          </label>
          <div className="flex gap-3">
            {[
              { value: "all_users", label: t("allUsers"), icon: Users },
              { value: "role", label: t("specificRoles"), icon: Shield },
              { value: "specific_users", label: t("specificUsers"), icon: User },
            ].map((opt) => (
              <button
                key={opt.value}
                onClick={() => setTargetType(opt.value as TargetType)}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium border transition-colors ${
                  targetType === opt.value
                    ? "bg-primary text-white border-primary"
                    : "bg-surface-muted text-text-muted border-border hover:bg-primary/10"
                }`}
              >
                <opt.icon className="w-4 h-4" />
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Role selector */}
        {targetType === "role" && (
          <div>
            <label className="block text-sm font-medium text-text mb-2">
              {t("roles")}
            </label>
            <div className="flex flex-wrap gap-2">
              {ROLE_OPTIONS.map((role) => (
                <button
                  key={role}
                  onClick={() =>
                    setSelectedRoles((prev) =>
                      prev.includes(role)
                        ? prev.filter((r) => r !== role)
                        : [...prev, role]
                    )
                  }
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                    selectedRoles.includes(role)
                      ? "bg-primary text-white border-primary"
                      : "bg-surface-muted text-text-muted border-border hover:bg-primary/10"
                  }`}
                >
                  {role}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* User IDs */}
        {targetType === "specific_users" && (
          <div>
            <label className="block text-sm font-medium text-text mb-1">
              {t("userIds")}
            </label>
            <textarea
              value={userIdsText}
              onChange={(e) => setUserIdsText(e.target.value)}
              rows={3}
              className="w-full px-3 py-2 bg-surface-muted border border-border rounded-lg text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none font-mono"
              placeholder="Paste user IDs, one per line or comma-separated"
            />
          </div>
        )}

        {/* Preview */}
        <div className="flex items-center justify-between p-3 bg-surface-muted rounded-lg">
          <span className="text-sm text-text-muted">{t("preview")}:</span>
          <span className="text-sm font-semibold text-text">
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin inline" />
            ) : recipientCount !== null ? (
              t("recipientCount", { count: recipientCount })
            ) : (
              "—"
            )}
          </span>
        </div>

        {/* Send */}
        <button
          onClick={handleSend}
          disabled={sending || !title.trim() || !body.trim() || recipientCount === 0}
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {sending ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Send className="w-4 h-4" />
          )}
          {t("send")}
        </button>
      </div>
    </div>
  );
}
