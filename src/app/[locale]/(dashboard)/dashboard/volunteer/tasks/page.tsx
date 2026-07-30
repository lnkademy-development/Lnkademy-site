"use client";

import { useEffect, useState } from "react";
import {
  ClipboardList,
  Loader2,
  CheckCircle,
  Clock,
  Star,
  Filter,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { getMyTasks, updateTaskStatus } from "@/actions/volunteer";

interface Task {
  id: string;
  title: string;
  description: string | null;
  pointValue: number;
  status: string;
  submissionUrl: string | null;
  notes: string | null;
  assignedTo: { id: string; name: string } | null;
  createdBy: { id: string; name: string };
  committee: { id: string; name: string };
  createdAt: Date;
}

export default function VolunteerTasksPage() {
  const tc = useTranslations("dashboard.volunteer");
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<"ALL" | "TO_DO" | "IN_PROGRESS" | "DONE">("ALL");
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  useEffect(() => {
    getMyTasks()
      .then((data) => setTasks(data as Task[]))
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
  }, []);

  const handleStatusChange = async (taskId: string, status: string) => {
    setUpdatingId(taskId);
    try {
      await updateTaskStatus({ taskId, status: status as "TO_DO" | "IN_PROGRESS" | "DONE" });
      setTasks((prev) =>
        prev.map((t) => (t.id === taskId ? { ...t, status } : t))
      );
    } catch (err) {
      setError(String(err));
    } finally {
      setUpdatingId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  const filtered = filter === "ALL" ? tasks : tasks.filter((t) => t.status === filter);

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center gap-3 mb-8">
        <ClipboardList className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-text">{tc("myTasksTitle")}</h1>
          <p className="text-sm text-text-muted">{tc("totalTasksCount", { count: tasks.length })}</p>
        </div>
      </div>

      {error && (
        <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="flex items-center gap-2 mb-6">
        <Filter className="w-4 h-4 text-text-muted" />
        {(["ALL", "TO_DO", "IN_PROGRESS", "DONE"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${
              filter === f
                ? "bg-primary text-white"
                : "bg-surface-muted text-text-muted hover:bg-border"
            }`}
          >
            {f === "ALL" ? tc("all") : f === "TO_DO" ? tc("toDo") : f === "IN_PROGRESS" ? tc("inProgress") : tc("done")}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-20">
          <ClipboardList className="w-12 h-12 text-text-muted mx-auto mb-3" />
          <p className="text-text-muted">{tc("noTasksFound")}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((task) => (
            <div key={task.id} className="bg-surface border border-border rounded-lg p-4">
              <div className="flex items-start justify-between mb-2">
                <div className="flex-1 min-w-0">
                  <h3 className="font-medium text-text">{task.title}</h3>
                  {task.description && (
                    <p className="text-sm text-text-muted mt-1">{task.description}</p>
                  )}
                </div>
                <StatusBadge status={task.status} t={tc} />
              </div>

              <div className="flex items-center gap-4 text-xs text-text-muted mb-3">
                <span className="flex items-center gap-1">
                  <Star className="w-3 h-3" />
                  {tc("pointsAwarded", { points: task.pointValue })}
                </span>
                <span>{task.committee.name}</span>
                <span>{tc("by")} {task.createdBy.name}</span>
              </div>

              {task.status !== "DONE" && (
                <div className="flex items-center gap-2 pt-3 border-t border-border">
                  {task.status === "TO_DO" && (
                    <button
                      onClick={() => handleStatusChange(task.id, "IN_PROGRESS")}
                      disabled={updatingId === task.id}
                      className="flex items-center gap-1 px-3 py-1 bg-blue-50 text-blue-700 rounded text-xs font-medium hover:bg-blue-100 disabled:opacity-50"
                    >
                      <Clock className="w-3 h-3" />
                      {tc("startWorking")}
                    </button>
                  )}
                  {task.status === "IN_PROGRESS" && (
                    <button
                      onClick={() => handleStatusChange(task.id, "DONE")}
                      disabled={updatingId === task.id}
                      className="flex items-center gap-1 px-3 py-1 bg-green-50 text-green-700 rounded text-xs font-medium hover:bg-green-100 disabled:opacity-50"
                    >
                      <CheckCircle className="w-3 h-3" />
                      {tc("markComplete")}
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function StatusBadge({ status, t }: { status: string; t: (key: string) => string }) {
  const colors: Record<string, string> = {
    TO_DO: "bg-yellow-50 text-yellow-700",
    IN_PROGRESS: "bg-blue-50 text-blue-700",
    DONE: "bg-green-50 text-green-700",
  };
  return (
    <span className={`text-xs px-2 py-0.5 rounded ${colors[status] ?? "bg-gray-50 text-gray-700"}`}>
      {status === "TO_DO" ? t("toDo") : status === "IN_PROGRESS" ? t("inProgress") : t("done")}
    </span>
  );
}
