"use client";

import {
  Users,
  BookOpen,
  CreditCard,
  DollarSign,
  FileText,
  Shield,
  Settings,
  Award,
  LogIn,
  LogOut,
  UserPlus,
  Key,
} from "lucide-react";

interface AuditEntry {
  id: string;
  action: string;
  targetType: string;
  targetId: string;
  details: Record<string, unknown>;
  createdAt: Date | string;
  actor?: { name: string; email: string } | null;
}

interface ActivityFeedProps {
  entries: AuditEntry[];
  maxItems?: number;
}

const ACTION_ICONS: Record<string, typeof Users> = {
  user: Users,
  course: BookOpen,
  topup: CreditCard,
  payout: DollarSign,
  enrollment: FileText,
  role: Shield,
  setting: Settings,
  certificate: Award,
  session: LogIn,
  review: FileText,
};

const ACTION_COLORS: Record<string, string> = {
  grant: "bg-success/15 text-success",
  revoke: "bg-error/15 text-error",
  approve: "bg-success/15 text-success",
  reject: "bg-error/15 text-error",
  create: "bg-primary/15 text-primary",
  update: "bg-warning/15 text-warning",
  delete: "bg-error/15 text-error",
  login: "bg-accent/15 text-accent",
  credit: "bg-success/15 text-success",
  debit: "bg-warning/15 text-warning",
};

function getIconForAction(action: string): typeof Users {
  const lower = action.toLowerCase();
  for (const [key, icon] of Object.entries(ACTION_ICONS)) {
    if (lower.includes(key)) return icon;
  }
  return FileText;
}

function getColorForAction(action: string): string {
  const lower = action.toLowerCase();
  for (const [key, color] of Object.entries(ACTION_COLORS)) {
    if (lower.includes(key)) return color;
  }
  return "bg-surface-muted text-text-muted";
}

function formatActionLabel(action: string): string {
  return action
    .replace(/_/g, " ")
    .replace(/\./g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function timeAgo(date: Date | string): string {
  const now = new Date();
  const d = new Date(date);
  const diffMs = now.getTime() - d.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

export function ActivityFeed({ entries, maxItems = 10 }: ActivityFeedProps) {
  const displayed = entries.slice(0, maxItems);

  if (displayed.length === 0) {
    return (
      <div className="text-center py-6 text-sm text-text-muted">
        No recent activity
      </div>
    );
  }

  return (
    <div className="space-y-1">
      {displayed.map((entry) => {
        const Icon = getIconForAction(entry.action);
        const colorClass = getColorForAction(entry.action);
        return (
          <div
            key={entry.id}
            className="flex items-start gap-3 px-3 py-2.5 rounded-lg hover:bg-surface-muted transition-colors"
          >
            <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${colorClass}`}>
              <Icon className="w-3.5 h-3.5" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm text-text leading-snug">
                <span className="font-medium">{entry.actor?.name ?? "System"}</span>{" "}
                {formatActionLabel(entry.action)}
              </p>
              <p className="text-xs text-text-muted mt-0.5">
                {entry.targetType} &middot; {timeAgo(entry.createdAt)}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
