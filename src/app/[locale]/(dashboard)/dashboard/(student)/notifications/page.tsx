"use client";

import { useEffect, useState } from "react";
import {
  Bell,
  CheckCircle,
  CheckCheck,
  Loader2,
} from "lucide-react";
import {
  getMyNotifications,
  markNotificationRead,
  markAllNotificationsRead,
} from "@/actions/notification-dashboard";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";

interface Notification {
  id: string;
  type: string;
  title: string;
  body: string;
  link: string | null;
  read: boolean;
  createdAt: Date;
}

export default function NotificationsPage() {
  const t = useTranslations("notifications");
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [markingAll, setMarkingAll] = useState(false);

  const loadNotifications = () => {
    return getMyNotifications()
      .then(setNotifications)
      .catch(() => setNotifications([]));
  };

  useEffect(() => {
    loadNotifications().finally(() => setLoading(false));
  }, []);

  const handleMarkRead = async (id: string) => {
    await markNotificationRead(id);
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
  };

  const handleMarkAllRead = async () => {
    setMarkingAll(true);
    await markAllNotificationsRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    setMarkingAll(false);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-3">
          <Bell className="w-8 h-8 text-primary" />
          <div>
            <h1 className="text-2xl font-bold text-text">{t("title")}</h1>
            <p className="text-sm text-text-muted">
              {unreadCount > 0 ? t("unreadCount", { count: unreadCount }) : t("allCaughtUp")}
            </p>
          </div>
        </div>
        {unreadCount > 0 && (
          <button
            onClick={handleMarkAllRead}
            disabled={markingAll}
            className="flex items-center gap-2 px-3 py-1.5 text-sm font-medium text-primary hover:bg-primary/10 rounded-lg transition-colors disabled:opacity-50"
          >
            <CheckCheck className="w-4 h-4" />
            {t("markAllRead")}
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="text-center py-16">
          <Bell className="w-12 h-12 text-text-muted mx-auto mb-3" />
          <p className="text-text-muted">{t("noNotifications")}</p>
        </div>
      ) : (
        <div className="space-y-2">
          {notifications.map((notification) => (
            <div
              key={notification.id}
              className={cn(
                "flex items-start gap-3 p-4 rounded-lg border transition-colors",
                notification.read
                  ? "bg-surface border-border"
                  : "bg-primary/5 border-primary/20"
              )}
            >
              <CheckCircle
                className={cn(
                  "w-5 h-5 flex-shrink-0 mt-0.5",
                  notification.read ? "text-text-muted" : "text-primary"
                )}
              />
              <div className="flex-1 min-w-0">
                <p className={cn("text-sm font-medium", notification.read ? "text-text" : "text-text")}>
                  {notification.title}
                </p>
                <p className="text-sm text-text-muted mt-0.5">{notification.body}</p>
                <p className="text-xs text-text-muted mt-1">
                  {new Date(notification.createdAt).toLocaleDateString()}
                </p>
              </div>
              {!notification.read && (
                <button
                  onClick={() => handleMarkRead(notification.id)}
                  className="text-xs text-primary hover:underline flex-shrink-0 mt-0.5"
                >
                  {t("markRead")}
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
