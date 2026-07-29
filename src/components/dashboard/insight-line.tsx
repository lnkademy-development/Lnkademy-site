"use client";

import { Sparkles, Flame, AlertTriangle, TrendingUp, GraduationCap } from "lucide-react";
import type { InsightLine as InsightLineData } from "@/actions/student-dashboard";

interface InsightLineProps {
  insight: InsightLineData;
}

const INSIGHT_STYLES: Record<string, { icon: React.ReactNode; className: string }> = {
  streak: {
    icon: <Flame className="w-4 h-4 text-orange-500" />,
    className: "bg-orange-500/10 text-orange-600 border-orange-500/20",
  },
  inactive: {
    icon: <AlertTriangle className="w-4 h-4 text-warning" />,
    className: "bg-warning/10 text-warning border-warning/20",
  },
  progress: {
    icon: <TrendingUp className="w-4 h-4 text-accent" />,
    className: "bg-accent/10 text-accent-dark border-accent/20",
  },
  achievement: {
    icon: <GraduationCap className="w-4 h-4 text-success" />,
    className: "bg-success/10 text-success border-success/20",
  },
  empty: {
    icon: <Sparkles className="w-4 h-4 text-text-muted" />,
    className: "bg-surface-muted text-text-muted border-border",
  },
};

export function InsightLine({ insight }: InsightLineProps) {
  const style = INSIGHT_STYLES[insight.type] ?? INSIGHT_STYLES.empty;

  return (
    <div className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border ${style.className}`}>
      {style.icon}
      <p className="text-sm font-medium">{insight.text}</p>
    </div>
  );
}
