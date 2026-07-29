"use client";

import { Award, Flame, BookOpen, Play, CheckCircle2, MessageSquare } from "lucide-react";
import type { Badge } from "@/actions/student-dashboard";

interface AchievementBadgesProps {
  badges: Badge[];
}

const BADGE_ICONS: Record<string, React.ReactNode> = {
  play: <Play className="w-5 h-5" />,
  award: <Award className="w-5 h-5" />,
  book: <BookOpen className="w-5 h-5" />,
  flame: <Flame className="w-5 h-5" />,
  message: <MessageSquare className="w-5 h-5" />,
  check: <CheckCircle2 className="w-5 h-5" />,
};

function getBadgeColors(earned: boolean, icon: string): string {
  if (!earned) return "bg-surface-muted text-text-muted/40";
  const colorMap: Record<string, string> = {
    play: "bg-accent/10 text-accent",
    award: "bg-success/10 text-success",
    book: "bg-primary/10 text-primary",
    flame: "bg-orange-500/10 text-orange-500",
    message: "bg-warning/10 text-warning",
    check: "bg-emerald-500/10 text-emerald-500",
  };
  return colorMap[icon] ?? "bg-primary/10 text-primary";
}

export function AchievementBadges({ badges }: AchievementBadgesProps) {
  return (
    <div className="bg-surface border border-border rounded-2xl p-5">
      <div className="flex items-center gap-2 mb-4">
        <Award className="w-4 h-4 text-accent" />
        <h3 className="text-sm font-bold text-text">Achievements</h3>
      </div>
      {badges.length === 0 ? (
        <div className="text-center py-6">
          <Award className="w-8 h-8 text-text-muted mx-auto mb-2" />
          <p className="text-xs text-text-muted">No achievements yet</p>
        </div>
      ) : (
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-3">
          {badges.map((badge) => (
            <div
              key={badge.id}
              className={`flex flex-col items-center gap-1.5 p-2.5 rounded-xl text-center transition-all ${
                badge.earned ? "hover:bg-surface-muted" : "opacity-50"
              }`}
              title={badge.earned ? badge.description : `${badge.description} (not yet earned)`}
            >
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${getBadgeColors(badge.earned, badge.icon)}`}>
                {BADGE_ICONS[badge.icon] ?? <Award className="w-5 h-5" />}
              </div>
              <span className={`text-xs font-medium leading-tight ${badge.earned ? "text-text" : "text-text-muted"}`}>
                {badge.label}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
