"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import {
  Bell,
  CheckCheck,
  Loader2,
  Award,
  BadgeCheck,
  BookOpen,
  CreditCard,
  FileCheck,
  GraduationCap,
  MessageSquare,
  TrendingUp,
  UserPlus,
  Wallet,
  XCircle,
} from "lucide-react";
import {
  getMyNotifications,
  getUnreadCount,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/actions/notification-dashboard";

const POLL_INTERVAL_MS = 120_000;

interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  link: string | null;
  read: boolean;
  createdAt: string;
}

function typeIcon(type: string) {
  if (type.startsWith("topup") || type.startsWith("payout") || type === "affiliate_commission" || type === "instructor_earning") {
    return Wallet;
  }
  if (type.startsWith("enrollment") || type === "sponsored_placement_purchased") {
    return BookOpen;
  }
  if (type.startsWith("instructor_application") || type.startsWith("course_") || type.startsWith("promo_") || type.startsWith("advertising_")) {
    return FileCheck;
  }
  if (type.startsWith("certificate") || type === "badge_earned") {
    return Award;
  }
  if (type === "role_granted" || type === "assistant_appointed" || type === "committee_") {
    return BadgeCheck;
  }
  if (type.startsWith("peer_review") || type.startsWith("project_submission")) {
    return GraduationCap;
  }
  if (type.startsWith("application_")) {
    return MessageSquare;
  }
  if (type.startsWith("task_") || type === "points_awarded" || type === "points_deducted") {
    return TrendingUp;
  }
  if (type.includes("rejected")) {
    return XCircle;
  }
  return Bell;
}

function timeAgo(date: string, locale: string): string {
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  const diffMs = Date.now() - new Date(date).getTime();
  const seconds = Math.round(diffMs / 1000);
  const minutes = Math.round(seconds / 60);
  const hours = Math.round(minutes / 60);
  const days = Math.round(hours / 24);
  const weeks = Math.round(days / 7);
  const months = Math.round(days / 30);
  const years = Math.round(days / 365);

  if (Math.abs(seconds) < 60) return rtf.format(-seconds, "second");
  if (Math.abs(minutes) < 60) return rtf.format(-minutes, "minute");
  if (Math.abs(hours) < 24) return rtf.format(-hours, "hour");
  if (Math.abs(days) < 7) return rtf.format(-days, "day");
  if (Math.abs(weeks) < 4) return rtf.format(-weeks, "week");
  if (Math.abs(months) < 12) return rtf.format(-months, "month");
  return rtf.format(-years, "year");
}

export function NotificationsBell() {
  const t = useTranslations("notifications");
  const locale = useLocale();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [marking, setMarking] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const refreshUnread = useCallback(() => {
    getUnreadCount()
      .then(setUnread)
      .catch(() => {});
  }, []);

  const loadItems = useCallback(async () => {
    setLoading(true);
    try {
      const notifications = await getMyNotifications(8);
      setItems(notifications as unknown as NotificationItem[]);
      refreshUnread();
    } catch {
      // Silent fail
    } finally {
      setLoading(false);
    }
  }, [refreshUnread]);

  useEffect(() => {
    if (!open) return;
    loadItems();
    const interval = setInterval(loadItems, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [open, loadItems]);

  useEffect(() => {
    refreshUnread();
    const interval = setInterval(refreshUnread, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [refreshUnread]);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const keyHandler = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    document.addEventListener("keydown", keyHandler);
    return () => {
      document.removeEventListener("mousedown", handler);
      document.removeEventListener("keydown", keyHandler);
    };
  }, [open]);

  const handleItemClick = useCallback(
    async (notification: NotificationItem) => {
      if (!notification.read) {
        setItems((prev) => prev.map((n) => (n.id === notification.id ? { ...n, read: true } : n)));
        setUnread((prev) => Math.max(0, prev - 1));
        try {
          await markNotificationRead(notification.id);
        } catch {
          // Silent fail
        }
      }
      setOpen(false);
      if (notification.link) router.push(notification.link);
    },
    [router]
  );

  const handleMarkAll = useCallback(async () => {
    setMarking(true);
    try {
      await markAllNotificationsRead();
      setItems((prev) => prev.map((n) => ({ ...n, read: true })));
      setUnread(0);
    } catch {
      // Silent fail
    } finally {
      setMarking(false);
    }
  }, []);

  return (
    <div ref={containerRef} className="relative">
      <button
        onClick={() => setOpen(!open)}
        aria-label={t("title")}
        aria-expanded={open}
        className="relative flex items-center justify-center w-9 h-9 rounded-lg hover:bg-surface-muted transition-colors"
      >
        <Bell className="w-5 h-5 text-text" />
        {unread > 0 && (
          <span className="absolute -top-0.5 -end-0.5 flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full bg-primary text-white text-[10px] font-bold">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute end-0 mt-2 w-[360px] max-w-[90vw] bg-surface rounded-lg shadow-lg border border-border z-50 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-border">
            <span className="text-sm font-semibold text-text">{t("title")}</span>
            {unread > 0 && (
              <button
                onClick={handleMarkAll}
                disabled={marking}
                className="flex items-center gap-1.5 px-2 py-1 text-xs font-medium text-primary hover:bg-primary/10 rounded-lg transition-colors disabled:opacity-50"
              >
                {marking ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CheckCheck className="w-3.5 h-3.5" />
                )}
                {t("markAllRead")}
              </button>
            )}
          </div>

          <div className="max-h-[380px] overflow-y-auto">
            {loading && items.length === 0 ? (
              <div className="flex items-center justify-center py-12 text-text-muted">
                <Loader2 className="w-5 h-5 animate-spin mr-2" />
                {t("loading")}
              </div>
            ) : items.length === 0 ? (
              <div className="text-center py-12">
                <Bell className="w-8 h-8 text-text-muted mx-auto mb-2" />
                <p className="text-sm text-text-muted">{t("noNotifications")}</p>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {items.map((notification) => {
                  const Icon = typeIcon(notification.type);
                  return (
                    <button
                      key={notification.id}
                      onClick={() => handleItemClick(notification)}
                      className={`w-full text-start flex items-start gap-3 px-4 py-3 transition-colors ${
                        notification.read
                          ? "hover:bg-surface-muted"
                          : "bg-primary/5 hover:bg-primary/10"
                      }`}
                    >
                      <span
                        className={`flex items-center justify-center w-8 h-8 rounded-full flex-shrink-0 mt-0.5 ${
                          notification.read
                            ? "bg-surface-muted text-text-muted"
                            : "bg-primary/10 text-primary"
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </span>
                      <span className="flex-1 min-w-0">
                        <span
                          className={`block text-sm font-medium truncate ${
                            notification.read ? "text-text" : "text-text"
                          }`}
                        >
                          {notification.title}
                        </span>
                        {notification.body && (
                          <span className="block text-xs text-text-muted line-clamp-2 mt-0.5">
                            {notification.body}
                          </span>
                        )}
                        <span className="block text-[11px] text-text-muted mt-1">
                          {timeAgo(notification.createdAt, locale)}
                        </span>
                      </span>
                      {!notification.read && (
                        <span className="w-2 h-2 rounded-full bg-primary flex-shrink-0 mt-2" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <Link
            href="/dashboard/notifications"
            onClick={() => setOpen(false)}
            className="block text-center px-4 py-2.5 text-sm font-medium text-primary border-t border-border hover:bg-primary/5 transition-colors"
          >
            {t("viewAll")}
          </Link>
        </div>
      )}
    </div>
  );
}
