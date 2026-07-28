"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";

interface HealthIndicatorProps {
  label: string;
  count: number;
  href: string;
  icon: React.ReactNode;
  color: "success" | "warning" | "error" | "primary";
}

const COLOR_MAP = {
  success: { bg: "bg-success/10", border: "border-success/30", text: "text-success", badge: "bg-success text-white" },
  warning: { bg: "bg-warning/10", border: "border-warning/30", text: "text-warning", badge: "bg-warning text-white" },
  error: { bg: "bg-error/10", border: "border-error/30", text: "text-error", badge: "bg-error text-white" },
  primary: { bg: "bg-primary/10", border: "border-primary/30", text: "text-primary", badge: "bg-primary text-white" },
};

export function HealthIndicator({ label, count, href, icon, color }: HealthIndicatorProps) {
  const colors = COLOR_MAP[color];
  const hasAction = count > 0;

  return (
    <Link
      href={href}
      className={`flex items-center gap-3 p-3 rounded-xl border transition-all duration-200 ${
        hasAction
          ? `${colors.bg} ${colors.border} hover:shadow-sm`
          : "bg-surface border-border"
      }`}
    >
      <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${hasAction ? colors.bg : "bg-surface-muted"}`}>
        <span className={hasAction ? colors.text : "text-text-muted"}>{icon}</span>
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-text">{label}</p>
        <p className="text-xs text-text-muted">
          {hasAction ? `${count} pending` : "All clear"}
        </p>
      </div>
      {hasAction ? (
        <span className={`px-2 py-0.5 text-xs font-bold rounded-full ${colors.badge}`}>
          {count}
        </span>
      ) : (
        <ArrowRight className="w-4 h-4 text-text-muted" />
      )}
    </Link>
  );
}
