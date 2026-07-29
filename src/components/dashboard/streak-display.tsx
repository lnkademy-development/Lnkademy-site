"use client";

import { Flame } from "lucide-react";

interface StreakDisplayProps {
  streak: number;
}

export function StreakDisplay({ streak }: StreakDisplayProps) {
  const colorClass =
    streak >= 7 ? "text-orange-500" : streak >= 3 ? "text-orange-400" : "text-text-muted";

  return (
    <div className="flex items-center gap-3 bg-surface border border-border rounded-2xl p-5">
      <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${streak > 0 ? "bg-orange-500/10" : "bg-surface-muted"}`}>
        <Flame className={`w-6 h-6 ${colorClass}`} />
      </div>
      <div>
        <p className={`text-3xl font-bold ${colorClass}`}>{streak}</p>
        <p className="text-xs text-text-muted">day{streak !== 1 ? "s" : ""} streak</p>
      </div>
    </div>
  );
}
