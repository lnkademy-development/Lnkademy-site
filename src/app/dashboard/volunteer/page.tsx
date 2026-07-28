"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ClipboardList,
  Loader2,
  CheckCircle,
  Clock,
  Star,
  Users,
  ArrowRight,
  Plus,
} from "lucide-react";
import { getVolunteerDashboardSummary } from "@/actions/volunteer";

interface DashboardSummary {
  profile: {
    id: string;
    pointsBalance: number;
    committee: { id: string; name: string };
  } | null;
  myTasks: number;
  pendingTasks: number;
  completedTasks: number;
  pointsBalance: number;
  recentTasks: {
    id: string;
    title: string;
    status: string;
    pointValue: number;
    assignedTo: { id: string; name: string } | null;
  }[];
}

export default function VolunteerDashboardPage() {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getVolunteerDashboardSummary()
      .then(setData)
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <div className="text-center">
          <ClipboardList className="w-12 h-12 text-text-muted mx-auto mb-3" />
          <p className="text-text-muted">{error || "No volunteer profile found"}</p>
          <p className="text-sm text-text-muted mt-2">
            Join a committee to get started.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex items-center gap-3 mb-8">
        <ClipboardList className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-text">Volunteer Dashboard</h1>
          <p className="text-sm text-text-muted">
            {data.profile?.committee.name ?? "No committee"}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
        <StatCard icon={<ClipboardList className="w-5 h-5" />} label="My Tasks" value={data.myTasks} />
        <StatCard icon={<Clock className="w-5 h-5" />} label="Pending" value={data.pendingTasks} />
        <StatCard icon={<CheckCircle className="w-5 h-5" />} label="Completed" value={data.completedTasks} />
        <StatCard icon={<Star className="w-5 h-5" />} label="Points" value={data.pointsBalance.toFixed(0)} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-surface border border-border rounded-lg p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-text">Quick Actions</h2>
          </div>
          <div className="space-y-3">
            <Link
              href="/dashboard/volunteer/tasks"
              className="flex items-center gap-3 p-3 rounded-lg hover:bg-surface-muted transition-colors"
            >
              <ClipboardList className="w-5 h-5 text-primary" />
              <span className="text-sm font-medium text-text">View Tasks</span>
              <ArrowRight className="w-4 h-4 text-text-muted ml-auto" />
            </Link>
            <Link
              href="/dashboard/volunteer/points"
              className="flex items-center gap-3 p-3 rounded-lg hover:bg-surface-muted transition-colors"
            >
              <Star className="w-5 h-5 text-primary" />
              <span className="text-sm font-medium text-text">Points History</span>
              <ArrowRight className="w-4 h-4 text-text-muted ml-auto" />
            </Link>
          </div>
        </div>

        <div className="bg-surface border border-border rounded-lg p-6">
          <h2 className="text-lg font-semibold text-text mb-4">Recent Tasks</h2>
          {data.recentTasks.length === 0 ? (
            <p className="text-sm text-text-muted py-4 text-center">No tasks yet</p>
          ) : (
            <div className="space-y-3">
              {data.recentTasks.map((task) => (
                <div key={task.id} className="flex items-center gap-3 p-3 rounded-lg bg-surface-alt">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-text truncate">{task.title}</p>
                    <p className="text-xs text-text-muted">
                      {task.pointValue} points
                      {task.assignedTo && ` · ${task.assignedTo.name}`}
                    </p>
                  </div>
                  <StatusBadge status={task.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string | number;
}) {
  return (
    <div className="bg-surface border border-border rounded-lg p-4">
      <div className="flex items-center gap-2 mb-2">
        <span className="text-primary">{icon}</span>
        <span className="text-xs font-medium text-text-muted uppercase">{label}</span>
      </div>
      <p className="text-2xl font-bold text-text">{value}</p>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    TO_DO: "bg-yellow-50 text-yellow-700",
    IN_PROGRESS: "bg-blue-50 text-blue-700",
    DONE: "bg-green-50 text-green-700",
  };
  return (
    <span className={`text-xs px-2 py-0.5 rounded ${colors[status] ?? "bg-gray-50 text-gray-700"}`}>
      {status.replace("_", " ")}
    </span>
  );
}
