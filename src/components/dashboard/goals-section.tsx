"use client";

import { useState } from "react";
import { Target, Plus, Trash2, CheckCircle2, Circle } from "lucide-react";
import type { GoalData } from "@/actions/student-dashboard";

interface GoalsSectionProps {
  goals: GoalData[];
  onCreate: (input: {
    goalType: "COMPLETE_COURSE" | "STUDY_MINUTES_WEEKLY" | "COMPLETE_LESSONS";
    title: string;
    courseId?: string;
    targetDate?: string;
    targetValue?: number;
  }) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

const GOAL_TYPE_LABELS: Record<string, string> = {
  COMPLETE_COURSE: "Complete Course",
  STUDY_MINUTES_WEEKLY: "Weekly Study",
  COMPLETE_LESSONS: "Complete Lessons",
};

export function GoalsSection({ goals, onCreate, onDelete }: GoalsSectionProps) {
  const [showForm, setShowForm] = useState(false);
  const [goalType, setGoalType] = useState<"COMPLETE_COURSE" | "STUDY_MINUTES_WEEKLY" | "COMPLETE_LESSONS">("COMPLETE_LESSONS");
  const [title, setTitle] = useState("");
  const [targetValue, setTargetValue] = useState(1);
  const [saving, setSaving] = useState(false);

  const handleCreate = async () => {
    if (!title.trim()) return;
    setSaving(true);
    try {
      await onCreate({ goalType, title: title.trim(), targetValue });
      setTitle("");
      setGoalType("COMPLETE_LESSONS");
      setTargetValue(1);
      setShowForm(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-surface border border-border rounded-2xl p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Target className="w-4 h-4 text-accent" />
          <h3 className="text-sm font-bold text-text">Goals</h3>
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="text-xs text-primary hover:underline flex items-center gap-1"
        >
          <Plus className="w-3 h-3" /> {showForm ? "Cancel" : "Add goal"}
        </button>
      </div>

      {showForm && (
        <div className="mb-4 p-3 bg-surface-muted rounded-xl space-y-2">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="What do you want to achieve?"
            className="w-full text-sm bg-background border border-border rounded-lg px-3 py-2 text-text placeholder:text-text-muted focus:outline-none focus:ring-1 focus:ring-primary"
          />
          <div className="flex gap-2">
            <select
              value={goalType}
              onChange={(e) => setGoalType(e.target.value as typeof goalType)}
              className="text-sm bg-background border border-border rounded-lg px-2 py-1.5 text-text"
            >
              <option value="COMPLETE_LESSONS">Complete N lessons</option>
              <option value="COMPLETE_COURSE">Complete a course</option>
              <option value="STUDY_MINUTES_WEEKLY">Study N min/week</option>
            </select>
            <input
              type="number"
              min={1}
              value={targetValue}
              onChange={(e) => setTargetValue(Math.max(1, parseInt(e.target.value) || 1))}
              className="w-20 text-sm bg-background border border-border rounded-lg px-2 py-1.5 text-text text-center"
            />
            <button
              onClick={handleCreate}
              disabled={saving || !title.trim()}
              className="text-sm bg-primary text-primary-foreground px-3 py-1.5 rounded-lg hover:opacity-90 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save"}
            </button>
          </div>
        </div>
      )}

      {goals.length === 0 ? (
        <div className="text-center py-6">
          <Target className="w-8 h-8 text-text-muted mx-auto mb-2" />
          <p className="text-xs text-text-muted">Set your first learning goal</p>
        </div>
      ) : (
        <div className="space-y-2">
          {goals.map((goal) => {
            const pct = goal.targetValue > 0 ? Math.min(100, Math.round((goal.currentValue / goal.targetValue) * 100)) : 0;
            return (
              <div key={goal.id} className="flex items-center gap-3 p-2.5 rounded-xl hover:bg-surface-muted transition-colors group">
                {goal.isComplete ? (
                  <CheckCircle2 className="w-5 h-5 text-success flex-shrink-0" />
                ) : (
                  <Circle className="w-5 h-5 text-text-muted flex-shrink-0" />
                )}
                <div className="flex-1 min-w-0">
                  <p className={`text-sm font-medium truncate ${goal.isComplete ? "text-success line-through" : "text-text"}`}>
                    {goal.title}
                  </p>
                  <div className="flex items-center gap-2 mt-1">
                    <div className="flex-1 h-1.5 bg-surface-muted rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${goal.isComplete ? "bg-success" : "bg-accent"}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="text-xs text-text-muted flex-shrink-0">
                      {goal.currentValue}/{goal.targetValue}
                    </span>
                  </div>
                  <span className="text-xs text-text-muted">{GOAL_TYPE_LABELS[goal.goalType] ?? goal.goalType}</span>
                </div>
                <button
                  onClick={() => onDelete(goal.id)}
                  className="opacity-0 group-hover:opacity-100 transition-opacity p-1 hover:bg-error/10 rounded"
                >
                  <Trash2 className="w-3.5 h-3.5 text-error" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
