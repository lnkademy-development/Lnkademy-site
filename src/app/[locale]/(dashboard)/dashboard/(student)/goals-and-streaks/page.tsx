"use client";

import { useEffect, useState, useCallback } from "react";
import { Flame, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  getLearningStreak,
  getActivityHeatmap,
  getAchievementBadges,
  getLearningGoals,
  createLearningGoal,
  deleteLearningGoal,
  recomputeGoalProgress,
} from "@/actions/student-dashboard";
import type { GoalData, Badge, HeatmapDay } from "@/actions/student-dashboard";
import { StreakDisplay } from "@/components/dashboard/streak-display";
import { ActivityHeatmap } from "@/components/dashboard/activity-heatmap";
import { GoalsSection } from "@/components/dashboard/goals-section";
import { AchievementBadges } from "@/components/dashboard/achievement-badges";

export default function GoalsAndStreaksPage() {
  const t = useTranslations("nav");
  const [streak, setStreak] = useState(0);
  const [heatmap, setHeatmap] = useState<HeatmapDay[]>([]);
  const [badges, setBadges] = useState<Badge[]>([]);
  const [goals, setGoals] = useState<GoalData[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const [s, h, b, g] = await Promise.all([
      getLearningStreak().catch(() => 0),
      getActivityHeatmap().catch(() => []),
      getAchievementBadges().catch(() => []),
      getLearningGoals().catch(() => []),
    ]);
    setStreak(s);
    setHeatmap(h);
    setBadges(b);
    setGoals(g);
  }, []);

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, [load]);

  const handleCreateGoal = async (input: {
    goalType: "COMPLETE_COURSE" | "STUDY_MINUTES_WEEKLY" | "COMPLETE_LESSONS";
    title: string;
    courseId?: string;
    targetDate?: string;
    targetValue?: number;
  }) => {
    await createLearningGoal(input);
    await recomputeGoalProgress();
    const updated = await getLearningGoals();
    setGoals(updated);
  };

  const handleDeleteGoal = async (id: string) => {
    await deleteLearningGoal({ id });
    setGoals((prev) => prev.filter((g) => g.id !== id));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-12 h-12 rounded-2xl bg-orange-500/10 flex items-center justify-center">
          <Flame className="w-6 h-6 text-orange-500" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-text">{t("goalsAndStreaks")}</h1>
          <p className="text-sm text-text-muted mt-0.5">
            Track your daily rhythm and set learning goals to keep the streak alive.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <StreakDisplay streak={streak} />
        <ActivityHeatmap data={heatmap} />
        <GoalsSection goals={goals} onCreate={handleCreateGoal} onDelete={handleDeleteGoal} />
        <AchievementBadges badges={badges} />
      </div>
    </div>
  );
}
