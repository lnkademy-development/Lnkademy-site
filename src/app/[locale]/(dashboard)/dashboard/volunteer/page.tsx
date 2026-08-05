"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  ClipboardList, Loader2, CheckCircle, Clock, Star, Users,
  ArrowRight, Plus, FileText, Target, UserCheck, Award,
  ChevronDown, ChevronUp, ExternalLink,
} from "lucide-react";
import {
  getMyTasks, updateTaskStatus, getMyPoints, getMyVolunteerProfile,
  getMyCommitteeInfo, getVolunteerCommitteeActivity,
} from "@/actions/volunteer";
import type { UpdateTaskStatusInput } from "@/lib/validations/volunteer";

interface TaskItem {
  id: string; title: string; description: string | null;
  pointValue: number; status: string;
  submissionUrl: string | null; notes: string | null;
  assignedTo: { id: string; name: string } | null;
  createdBy: { id: string; name: string };
  committee: { id: string; name: string };
  createdAt: Date; completedAt: Date | null;
}

interface CommitteeInfo {
  id: string; name: string; description: string | null;
  head: { id: string; name: string; avatarUrl: string | null } | null;
  viceHead: { id: string; name: string; avatarUrl: string | null } | null;
  _count: { members: number; tasks: number };
}

interface ActivityItem {
  recentTasks: TaskItem[];
  recentPoints: {
    id: string; amount: number; balanceAfter: number; type: string; reason: string;
    createdAt: Date;
    task: { id: string; title: string } | null;
    awardedBy: { id: string; name: string };
    volunteerProfile: { user: { id: string; name: string } };
  }[];
}

const COLUMN_ORDER = ["TO_DO", "IN_PROGRESS", "DONE"] as const;
const COLUMN_LABELS: Record<string, string> = {
  TO_DO: "To Do", IN_PROGRESS: "In Progress", DONE: "Done",
};
const COLUMN_COLORS: Record<string, string> = {
  TO_DO: "border-t-yellow-400",
  IN_PROGRESS: "border-t-blue-400",
  DONE: "border-t-green-400",
};

export default function VolunteerDashboardPage() {
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [committee, setCommittee] = useState<CommitteeInfo | null>(null);
  const [profile, setProfile] = useState<{ id: string; pointsBalance: number } | null>(null);
  const [points, setPoints] = useState<{ balance: number; entries: { id: string; amount: number; balanceAfter: number; type: string; reason: string; createdAt: Date; task: { id: string; title: string } | null; awardedBy: { id: string; name: string } }[] } | null>(null);
  const [activity, setActivity] = useState<ActivityItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [expandedTask, setExpandedTask] = useState<string | null>(null);
  const [submissionUrl, setSubmissionUrl] = useState("");
  const [notes, setNotes] = useState("");

  const load = useCallback(async () => {
    const [t, c, p, pts, act] = await Promise.all([
      getMyTasks().catch(() => []),
      getMyCommitteeInfo().catch(() => null),
      getMyVolunteerProfile().catch(() => null),
      getMyPoints().catch(() => null),
      getVolunteerCommitteeActivity(10).catch(() => ({ recentTasks: [], recentPoints: [] })),
    ]);
    setTasks(t as TaskItem[]);
    setCommittee(c as CommitteeInfo | null);
    setProfile(p ? { id: p.user.id, pointsBalance: p.pointsBalance } : null);
    setPoints(pts);
    setActivity(act as ActivityItem);
  }, []);

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, [load]);

  const handleStatusChange = async (taskId: string, status: "TO_DO" | "IN_PROGRESS" | "DONE", url?: string, note?: string) => {
    setUpdatingId(taskId);
    try {
      const payload: UpdateTaskStatusInput = { taskId, status };
      if (url) payload.submissionUrl = url;
      if (note) payload.notes = note;
      await updateTaskStatus(payload);
      setTasks((prev) =>
        prev.map((t) =>
          t.id === taskId
            ? { ...t, status, submissionUrl: url ?? t.submissionUrl, notes: note ?? t.notes, completedAt: status === "DONE" ? new Date() : t.completedAt }
            : t
        )
      );
      setExpandedTask(null);
      setSubmissionUrl("");
      setNotes("");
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

  if (!profile) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center p-6">
        <div className="text-center max-w-md">
          <Users className="w-16 h-16 text-text-muted mx-auto mb-4" />
          <h2 className="text-xl font-bold text-text mb-2">Not a Volunteer Yet</h2>
          <p className="text-sm text-text-muted mb-6">
            You haven&apos;t joined a committee yet. Ask your committee head or the Head of Volunteers to register you.
          </p>
          <Link
            href="/dashboard/volunteer"
            className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-dark transition-colors"
          >
            <Users className="w-4 h-4" />
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const myTasks = tasks.filter((t) => t.assignedTo?.id === profile.id);
  const myPending = myTasks.filter((t) => t.status !== "DONE");
  const myDone = myTasks.filter((t) => t.status === "DONE");
  const committeeTasks = tasks.filter((t) => t.assignedTo === null);

  const balance = points?.balance ?? profile.pointsBalance;
  const pointsEntries = points?.entries ?? [];

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
          <button onClick={() => setError(null)} className="ml-2 underline">Dismiss</button>
        </div>
      )}

      {/* ─── Hero Banner ──────────────────────────────── */}
      <div className="bg-gradient-to-r from-primary/10 via-primary/5 to-accent/10 rounded-2xl p-6 border border-primary/20">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-primary/20 flex items-center justify-center">
            <Users className="w-7 h-7 text-primary-dark" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-text">
              {committee?.name ?? "Volunteer Dashboard"}
            </h1>
            <p className="text-sm text-text-muted mt-0.5">
              {myPending.length > 0
                ? `You have ${myPending.length} pending task${myPending.length !== 1 ? "s" : ""}. Keep up the great work!`
                : "No pending tasks. Check the Kanban for available work."}
            </p>
          </div>
        </div>
      </div>

      {/* ─── Stat Cards ───────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={<ClipboardList className="w-5 h-5" />} label="My Tasks" value={myTasks.length} />
        <StatCard icon={<Clock className="w-5 h-5" />} label="Pending" value={myPending.length} />
        <StatCard icon={<CheckCircle className="w-5 h-5" />} label="Completed" value={myDone.length} />
        <StatCard icon={<Star className="w-5 h-5" />} label="Points" value={balance.toFixed(0)} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* ─── Left Column (2/3 — Kanban) ─────────────── */}
        <div className="lg:col-span-2 space-y-6">
          {/* Kanban Board */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-text">My Tasks</h2>
              <Link
                href="/dashboard/volunteer/tasks"
                className="text-sm text-primary hover:underline flex items-center gap-1"
              >
                Full list <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {myTasks.length === 0 && committeeTasks.length === 0 ? (
              <div className="text-center py-12 bg-surface border border-border rounded-2xl">
                <ClipboardList className="w-12 h-12 text-text-muted mx-auto mb-3" />
                <p className="text-sm text-text-muted">No tasks yet</p>
                <p className="text-xs text-text-muted mt-1">Tasks will appear here once assigned by your committee head.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {COLUMN_ORDER.map((col) => {
                  const colTasks = myTasks.filter((t) => t.status === col);
                  return (
                    <div
                      key={col}
                      className={`bg-surface border border-border rounded-2xl border-t-2 ${COLUMN_COLORS[col]}`}
                    >
                      <div className="flex items-center justify-between px-4 py-3 border-b border-border">
                        <span className="text-sm font-bold text-text">{COLUMN_LABELS[col]}</span>
                        <span className="text-xs px-2 py-0.5 bg-surface-muted rounded-full text-text-muted">
                          {colTasks.length}
                        </span>
                      </div>
                      <div className="p-3 space-y-3 max-h-[420px] overflow-y-auto">
                        {colTasks.length === 0 ? (
                          <p className="text-xs text-text-muted text-center py-4">No tasks</p>
                        ) : (
                          colTasks.map((task) => (
                            <TaskCard
                              key={task.id}
                              task={task}
                              userId={profile.id}
                              isExpanded={expandedTask === task.id}
                              isUpdating={updatingId === task.id}
                              submissionUrl={submissionUrl}
                              notes={notes}
                              onToggleExpand={() => {
                                if (expandedTask === task.id) {
                                  setExpandedTask(null);
                                } else {
                                  setExpandedTask(task.id);
                                  setSubmissionUrl(task.submissionUrl ?? "");
                                  setNotes(task.notes ?? "");
                                }
                              }}
                              onSubmissionUrlChange={setSubmissionUrl}
                              onNotesChange={setNotes}
                              onStatusChange={(status, url, note) =>
                                handleStatusChange(task.id, status, url, note)
                              }
                            />
                          ))
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Committee Activity Feed */}
          <div className="bg-surface border border-border rounded-2xl p-6">
            <h2 className="text-lg font-bold text-text mb-4">Committee Activity</h2>
            {(!activity || (activity.recentTasks.length === 0 && activity.recentPoints.length === 0)) ? (
              <p className="text-sm text-text-muted text-center py-4">No recent activity</p>
            ) : (
              <div className="space-y-3">
                {activity.recentTasks.slice(0, 5).map((task) => (
                  <div key={`task-${task.id}`} className="flex items-start gap-3 py-2">
                    <div className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${task.status === "DONE" ? "bg-green-500" : task.status === "IN_PROGRESS" ? "bg-blue-500" : "bg-yellow-500"}`} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-text truncate">{task.title}</p>
                      <p className="text-xs text-text-muted">
                        {task.createdBy.name} created this task &middot; {task.pointValue} pts
                        {task.assignedTo && ` · Assigned to ${task.assignedTo.name}`}
                      </p>
                    </div>
                  </div>
                ))}
                {activity.recentPoints.slice(0, 5).map((entry) => (
                  <div key={`pts-${entry.id}`} className="flex items-start gap-3 py-2">
                    <div className="w-2 h-2 rounded-full bg-star mt-1.5 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-text">{entry.reason}</p>
                      <p className="text-xs text-text-muted">
                        {entry.awardedBy.name} awarded {entry.volunteerProfile.user.name}
                        {entry.task && ` for "${entry.task.title}"`}
                        &middot; {entry.amount >= 0 ? "+" : ""}{entry.amount.toFixed(0)} pts
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* ─── Right Column (1/3) ───────────────────────── */}
        <div className="space-y-6">
          {/* Points Summary */}
          <div className="bg-surface border border-border rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-text">My Points</h3>
              <Link href="/dashboard/volunteer/points" className="text-xs text-primary hover:underline">History</Link>
            </div>
            <div className="text-center py-2">
              <p className="text-4xl font-bold text-primary">{balance.toFixed(0)}</p>
              <p className="text-xs text-text-muted mt-1">Total Points</p>
            </div>
            {pointsEntries.length > 0 && (
              <div className="mt-4 space-y-2 border-t border-border pt-4">
                {pointsEntries.slice(0, 4).map((entry) => (
                  <div key={entry.id} className="flex items-center gap-2 text-xs">
                    <span className={`font-semibold ${entry.amount >= 0 ? "text-green-600" : "text-red-600"}`}>
                      {entry.amount >= 0 ? "+" : ""}{entry.amount.toFixed(0)}
                    </span>
                    <span className="text-text-muted truncate flex-1">{entry.reason}</span>
                    <span className="text-text-muted flex-shrink-0">{new Date(entry.createdAt).toLocaleDateString()}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* My Committee */}
          <div className="bg-surface border border-border rounded-2xl p-5">
            <h3 className="text-sm font-bold text-text mb-4">My Committee</h3>
            {!committee ? (
              <p className="text-xs text-text-muted text-center py-4">Not in a committee</p>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <Users className="w-4 h-4 text-primary" />
                  <div>
                    <p className="text-sm font-medium text-text">{committee.name}</p>
                    <p className="text-xs text-text-muted">{committee._count.members} members &middot; {committee._count.tasks} tasks</p>
                  </div>
                </div>
                {committee.head && (
                  <div className="flex items-center gap-3 py-2 border-t border-border">
                    <UserCheck className="w-4 h-4 text-accent" />
                    <div>
                      <p className="text-xs text-text-muted">Committee Head</p>
                      <p className="text-sm font-medium text-text">{committee.head.name}</p>
                    </div>
                  </div>
                )}
                {committee.viceHead && (
                  <div className="flex items-center gap-3 py-2 border-t border-border">
                    <UserCheck className="w-4 h-4 text-accent" />
                    <div>
                      <p className="text-xs text-text-muted">Vice Head</p>
                      <p className="text-sm font-medium text-text">{committee.viceHead.name}</p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Unassigned Committee Tasks */}
          {committeeTasks.length > 0 && (
            <div className="bg-surface border border-border rounded-2xl p-5">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-bold text-text">Available Tasks</h3>
                <span className="text-xs px-2 py-0.5 bg-accent/10 text-accent rounded-full">{committeeTasks.length}</span>
              </div>
              <div className="space-y-2">
                {committeeTasks.slice(0, 5).map((task) => (
                  <div key={task.id} className="flex items-center gap-2 py-1.5">
                    <div className="w-1.5 h-1.5 rounded-full bg-accent flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-text truncate">{task.title}</p>
                      <p className="text-xs text-text-muted">{task.pointValue} pts</p>
                    </div>
                  </div>
                ))}
              </div>
              <p className="text-xs text-text-muted mt-2 italic">
                Ask your committee head to assign these to you.
              </p>
            </div>
          )}

          {/* My Certificates */}
          <div className="bg-surface border border-border rounded-2xl p-5">
            <div className="flex items-center gap-2 mb-3">
              <Award className="w-4 h-4 text-primary" />
              <h3 className="text-sm font-bold text-text">Volunteer Certificates</h3>
            </div>
            <div className="text-center py-4">
              <FileText className="w-8 h-8 text-text-muted mx-auto mb-2" />
              <p className="text-xs text-text-muted">No certificates issued yet</p>
              <p className="text-xs text-text-muted mt-1">
                Certificates for volunteer contributions will appear here.
              </p>
            </div>
          </div>

          {/* Ambassador Assignment */}
          <div className="bg-surface border border-border rounded-2xl p-5">
            <div className="flex items-center gap-2 mb-3">
              <Target className="w-4 h-4 text-primary" />
              <h3 className="text-sm font-bold text-text">Ambassador Program</h3>
            </div>
            <div className="text-center py-4">
              <Star className="w-8 h-8 text-text-muted mx-auto mb-2" />
              <p className="text-xs text-text-muted">No ambassador assignment yet</p>
              <p className="text-xs text-text-muted mt-1">
                Ambassador targets and progress will appear here once assigned.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: string | number }) {
  return (
    <div className="bg-surface border border-border rounded-xl p-4">
      <div className="flex items-center gap-2 mb-2">
        <span className="text-primary">{icon}</span>
        <span className="text-xs font-medium text-text-muted uppercase">{label}</span>
      </div>
      <p className="text-2xl font-bold text-text">{value}</p>
    </div>
  );
}

function TaskCard({
  task, userId, isExpanded, isUpdating,
  submissionUrl, notes,
  onToggleExpand, onSubmissionUrlChange, onNotesChange, onStatusChange,
}: {
  task: TaskItem; userId: string; isExpanded: boolean; isUpdating: boolean;
  submissionUrl: string; notes: string;
  onToggleExpand: () => void; onSubmissionUrlChange: (v: string) => void;
  onNotesChange: (v: string) => void;
  onStatusChange: (status: "TO_DO" | "IN_PROGRESS" | "DONE", url?: string, note?: string) => void;
}) {
  const isAssignee = task.assignedTo?.id === userId;
  if (!isAssignee) return null;

  const canProgress = task.status === "TO_DO";
  const canComplete = task.status === "IN_PROGRESS";

  return (
    <div className="bg-surface-muted rounded-xl p-3 space-y-2 border border-border/50">
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-text truncate">{task.title}</p>
          {task.description && (
            <p className="text-xs text-text-muted mt-0.5 line-clamp-2">{task.description}</p>
          )}
        </div>
        <span className="text-xs font-bold text-primary flex-shrink-0">{task.pointValue}pts</span>
      </div>

      <div className="flex items-center gap-2 text-xs text-text-muted">
        {task.assignedTo && <span>{task.assignedTo.name}</span>}
      </div>

      {/* Action buttons */}
      <div className="flex items-center gap-2 pt-1">
        {canProgress && (
          <button
            onClick={() => onStatusChange("IN_PROGRESS")}
            disabled={isUpdating}
            className="flex items-center gap-1 px-2.5 py-1 bg-blue-50 text-blue-700 rounded text-xs font-medium hover:bg-blue-100 disabled:opacity-50 transition-colors"
          >
            <Clock className="w-3 h-3" />
            Start
          </button>
        )}
        {canComplete && (
          <button
            onClick={() => {
              if (submissionUrl || notes) {
                onStatusChange("DONE", submissionUrl || undefined, notes || undefined);
              } else {
                onStatusChange("DONE");
              }
            }}
            disabled={isUpdating}
            className="flex items-center gap-1 px-2.5 py-1 bg-green-50 text-green-700 rounded text-xs font-medium hover:bg-green-100 disabled:opacity-50 transition-colors"
          >
            <CheckCircle className="w-3 h-3" />
            Complete
          </button>
        )}
        {canComplete && (
          <button
            onClick={onToggleExpand}
            className="flex items-center gap-1 px-2.5 py-1 bg-surface text-text-muted rounded text-xs hover:bg-border transition-colors"
          >
            {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            {isExpanded ? "Hide" : "Add details"}
          </button>
        )}
        {task.status === "DONE" && task.submissionUrl && (
          <a
            href={task.submissionUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 px-2.5 py-1 bg-surface text-primary rounded text-xs hover:bg-border transition-colors"
          >
            <ExternalLink className="w-3 h-3" />
            Submission
          </a>
        )}
      </div>

      {isExpanded && (
        <div className="space-y-2 pt-2 border-t border-border">
          <div>
            <label className="text-xs text-text-muted block mb-1">Submission URL</label>
            <input
              type="url"
              value={submissionUrl}
              onChange={(e) => onSubmissionUrlChange(e.target.value)}
              placeholder="https://..."
              className="w-full px-2.5 py-1.5 text-xs bg-surface border border-border rounded-lg focus:outline-none focus:ring-1 focus:ring-primary text-text"
            />
          </div>
          <div>
            <label className="text-xs text-text-muted block mb-1">Notes</label>
            <textarea
              value={notes}
              onChange={(e) => onNotesChange(e.target.value)}
              placeholder="Add work notes..."
              rows={2}
              className="w-full px-2.5 py-1.5 text-xs bg-surface border border-border rounded-lg focus:outline-none focus:ring-1 focus:ring-primary text-text resize-none"
            />
          </div>
          <button
            onClick={() => onStatusChange("DONE", submissionUrl || undefined, notes || undefined)}
            disabled={isUpdating}
            className="w-full flex items-center justify-center gap-1 px-3 py-1.5 bg-green-600 text-white rounded-lg text-xs font-medium hover:bg-green-700 disabled:opacity-50 transition-colors"
          >
            {isUpdating ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckCircle className="w-3 h-3" />}
            Submit & Complete
          </button>
        </div>
      )}
    </div>
  );
}
