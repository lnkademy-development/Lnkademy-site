"use client";

import { useEffect, useState, useCallback } from "react";
import {
  Loader2, Users, ClipboardList, Star, Target, Award,
  Plus, X, UserPlus, FileText, CheckCircle, ChevronDown, ChevronUp,
  Clock, AlertTriangle, ArrowRight,
} from "lucide-react";
import {
  getLeadershipDashboardSummary, getCommitteeMembers, registerVolunteer,
  createLeadershipTask, updateTaskKanban, awardPointsForTask,
  getAmbassadors, createAmbassador, setAmbassadorTarget, updateAmbassadorProgress,
  issueVolunteerCertificate, getAllLeadershipCertificates,
} from "@/actions/leadership";

type DashboardData = Awaited<ReturnType<typeof getLeadershipDashboardSummary>>;
type Committee = DashboardData["committees"][number];
type TaskItem = DashboardData["tasks"][number];
type AmbassadorProfile = DashboardData["ambassadors"][number];

const COLUMN_ORDER = ["TO_DO", "IN_PROGRESS", "DONE"] as const;
const COLUMN_LABELS: Record<string, string> = {
  TO_DO: "To Do", IN_PROGRESS: "In Progress", DONE: "Done",
};
const COLUMN_COLORS: Record<string, string> = {
  TO_DO: "border-t-yellow-400",
  IN_PROGRESS: "border-t-blue-400",
  DONE: "border-t-green-400",
};

export default function LeadershipDashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<"overview" | "members" | "tasks" | "ambassadors" | "certificates">("overview");

  const [committeeFilter, setCommitteeFilter] = useState<string>("all");

  const load = useCallback(async () => {
    try {
      const d = await getLeadershipDashboardSummary();
      setData(d as DashboardData);
      if (d.committees.length > 0 && committeeFilter === "all") {
        setCommitteeFilter(d.committees[0].id);
      }
    } catch (e) {
      setError(String(e));
    }
  }, [committeeFilter]);

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, [load]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center p-6">
        <div className="text-center max-w-md">
          <AlertTriangle className="w-16 h-16 text-text-muted mx-auto mb-4" />
          <h2 className="text-xl font-bold text-text mb-2">No Committees</h2>
          <p className="text-sm text-text-muted">
            {error || "You are not leading any committees."}
          </p>
        </div>
      </div>
    );
  }

  const { committees, tasks, totalMembers, totalTasks, ambassadors, isGlobal } = data;

  const filteredTasks = committeeFilter === "all"
    ? tasks
    : tasks.filter((t) => t.committee.id === committeeFilter);

  const filteredAmbassadors = committeeFilter === "all"
    ? ambassadors
    : ambassadors.filter((a) => a.volunteerProfile.committee.id === committeeFilter);

  const totalPoints = tasks
    .filter((t) => t.status === "DONE")
    .reduce((sum, t) => sum + t.pointValue, 0);

  const tabs = [
    { id: "overview" as const, label: "Overview", icon: ClipboardList },
    { id: "members" as const, label: "Members", icon: Users },
    { id: "tasks" as const, label: "Tasks", icon: FileText },
    { id: "ambassadors" as const, label: "Ambassadors", icon: Target },
    { id: "certificates" as const, label: "Certificates", icon: Award },
  ];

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
              Leadership Dashboard
            </h1>
            <p className="text-sm text-text-muted mt-0.5">
              {isGlobal
                ? "Head of Volunteers — full cross-committee oversight"
                : `Managing ${committees.length} committee${committees.length !== 1 ? "s" : ""}`}
            </p>
          </div>
        </div>
      </div>

      {/* ─── Committee Filter ──────────────────────────── */}
      {committees.length > 1 && (
        <div className="flex items-center gap-2">
          <span className="text-xs text-text-muted font-medium">Committee:</span>
          <select
            value={committeeFilter}
            onChange={(e) => setCommitteeFilter(e.target.value)}
            className="px-3 py-1.5 text-sm bg-surface border border-border rounded-lg text-text focus:outline-none focus:ring-1 focus:ring-primary"
          >
            <option value="all">All Committees</option>
            {committees.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
      )}

      {/* ─── Stat Cards ───────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={<Users className="w-5 h-5" />} label="Members" value={totalMembers} />
        <StatCard icon={<ClipboardList className="w-5 h-5" />} label="Tasks" value={totalTasks} />
        <StatCard icon={<Star className="w-5 h-5" />} label="Points Earned" value={totalPoints} />
        <StatCard icon={<Target className="w-5 h-5" />} label="Ambassadors" value={ambassadors.length} />
      </div>

      {/* ─── Tabs ──────────────────────────────────────── */}
      <div className="flex gap-1 border-b border-border">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium transition-colors border-b-2 -mb-px ${
              tab === t.id
                ? "text-primary border-primary"
                : "text-text-muted border-transparent hover:text-text"
            }`}
          >
            <t.icon className="w-4 h-4" />
            {t.label}
          </button>
        ))}
      </div>

      {/* ─── Tab: Overview ─────────────────────────────── */}
      {tab === "overview" && (
        <OverviewTab committees={committees} tasks={tasks} ambassadors={ambassadors} isGlobal={isGlobal} />
      )}

      {/* ─── Tab: Members ──────────────────────────────── */}
      {tab === "members" && (
        <MembersTab committeeFilter={committeeFilter} committees={committees} />
      )}

      {/* ─── Tab: Tasks ────────────────────────────────── */}
      {tab === "tasks" && (
        <TasksTab committeeFilter={committeeFilter} committees={committees} tasks={filteredTasks} onRefresh={load} />
      )}

      {/* ─── Tab: Ambassadors ──────────────────────────── */}
      {tab === "ambassadors" && (
        <AmbassadorsTab
          ambassadors={filteredAmbassadors}
          committeeFilter={committeeFilter}
          committees={committees}
          onRefresh={load}
        />
      )}

      {/* ─── Tab: Certificates ─────────────────────────── */}
      {tab === "certificates" && (
        <CertificatesTab
          committeeFilter={committeeFilter}
          committees={committees}
        />
      )}
    </div>
  );
}

// ─── StatCard ──────────────────────────────────────────────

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

// ─── Overview Tab ──────────────────────────────────────────

function OverviewTab({ committees, tasks, ambassadors, isGlobal }: {
  committees: Committee[]; tasks: TaskItem[]; ambassadors: AmbassadorProfile[]; isGlobal: boolean;
}) {
  const doneTasks = tasks.filter((t) => t.status === "DONE");
  const inProgressTasks = tasks.filter((t) => t.status === "IN_PROGRESS");

  return (
    <div className="space-y-6">
      {/* Committee Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {committees.map((c) => (
          <div key={c.id} className="bg-surface border border-border rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-text">{c.name}</h3>
              <span className="text-xs px-2 py-0.5 bg-primary/10 text-primary rounded-full">
                {c._count.members} members
              </span>
            </div>
            <div className="flex items-center gap-3 text-xs text-text-muted">
              {c.head && <span>Head: {c.head.name}</span>}
              {c.viceHead && <span>Vice: {c.viceHead.name}</span>}
            </div>
            <div className="grid grid-cols-3 gap-3 pt-1">
              <div className="bg-surface-muted rounded-lg p-2.5 text-center">
                <p className="text-lg font-bold text-text">{c._count.tasks}</p>
                <p className="text-xs text-text-muted">Tasks</p>
              </div>
              <div className="bg-surface-muted rounded-lg p-2.5 text-center">
                <p className="text-lg font-bold text-yellow-600">
                  {tasks.filter((t) => t.committee.id === c.id && t.status === "TO_DO").length}
                </p>
                <p className="text-xs text-text-muted">To Do</p>
              </div>
              <div className="bg-surface-muted rounded-lg p-2.5 text-center">
                <p className="text-lg font-bold text-green-600">
                  {tasks.filter((t) => t.committee.id === c.id && t.status === "DONE").length}
                </p>
                <p className="text-xs text-text-muted">Done</p>
              </div>
            </div>
            <p className="text-xs text-text-muted">
              Ambassadors: {ambassadors.filter((a) => a.volunteerProfile.committee.id === c.id).length}
            </p>
          </div>
        ))}
      </div>

      {/* Recent Activity */}
      <div className="bg-surface border border-border rounded-2xl p-5">
        <h3 className="text-sm font-bold text-text mb-3">Recent Tasks</h3>
        {tasks.length === 0 ? (
          <p className="text-sm text-text-muted text-center py-4">No tasks created yet.</p>
        ) : (
          <div className="space-y-2">
            {tasks.slice(0, 10).map((t) => (
              <div key={t.id} className="flex items-center justify-between py-1.5 border-b border-border/50 last:border-0">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${
                    t.status === "DONE" ? "bg-green-400" : t.status === "IN_PROGRESS" ? "bg-blue-400" : "bg-yellow-400"
                  }`} />
                  <span className="text-sm text-text truncate">{t.title}</span>
                  <span className="text-xs text-text-muted flex-shrink-0">({t.pointValue}pts)</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-text-muted flex-shrink-0">
                  <span className="px-1.5 py-0.5 rounded bg-surface-muted">{COLUMN_LABELS[t.status]}</span>
                  <span>{t.committee.name}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Members Tab ───────────────────────────────────────────

function MembersTab({ committeeFilter, committees }: { committeeFilter: string; committees: Committee[] }) {
  const [members, setMembers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showRegister, setShowRegister] = useState(false);
  const [regName, setRegName] = useState("");
  const [regEmail, setRegEmail] = useState("");
  const [regCommitteeId, setRegCommitteeId] = useState(
    committeeFilter !== "all" ? committeeFilter : committees[0]?.id ?? ""
  );
  const [regResult, setRegResult] = useState<any>(null);
  const [regLoading, setRegLoading] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);

  const loadMembers = useCallback(async () => {
    if (committeeFilter === "all") {
      const all = await Promise.all(
        committees.map((c) => getCommitteeMembers(c.id).catch(() => []))
      );
      setMembers(all.flat());
    } else {
      setMembers(await getCommitteeMembers(committeeFilter).catch(() => []));
    }
    setLoading(false);
  }, [committeeFilter, committees]);

  useEffect(() => {
    setLoading(true);
    loadMembers();
  }, [loadMembers]);

  const handleRegister = async () => {
    setRegLoading(true);
    setRegError(null);
    setRegResult(null);
    try {
      const result = await registerVolunteer({ name: regName, email: regEmail, committeeId: regCommitteeId });
      setRegResult(result);
      setRegName("");
      setRegEmail("");
      loadMembers();
    } catch (e) {
      setRegError(String(e));
    } finally {
      setRegLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Register Volunteer */}
      <div className="bg-surface border border-border rounded-2xl p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-text">Register Volunteer</h3>
          <button
            onClick={() => setShowRegister(!showRegister)}
            className="flex items-center gap-1 text-sm text-primary hover:underline"
          >
            {showRegister ? <X className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
            {showRegister ? "Cancel" : "Add Volunteer"}
          </button>
        </div>
        {showRegister && (
          <div className="space-y-3 border-t border-border pt-4">
            {regResult ? (
              <div className="bg-green-50 border border-green-200 rounded-lg p-4 space-y-2">
                <p className="text-sm font-medium text-green-800">Volunteer Registered Successfully</p>
                <div className="text-sm text-green-700 space-y-1">
                  <p><strong>Name:</strong> {regResult.name}</p>
                  <p><strong>Email:</strong> {regResult.email}</p>
                  <p className="text-amber-700 font-medium">
                    <strong>Temporary Password:</strong> {regResult.tempPassword}
                  </p>
                </div>
                <p className="text-xs text-green-600 mt-2">
                  Share these credentials securely with the volunteer. They will use them to sign in for the first time.
                </p>
                <button
                  onClick={() => setRegResult(null)}
                  className="text-sm text-primary hover:underline mt-2"
                >
                  Register Another
                </button>
              </div>
            ) : (
              <>
                {regError && (
                  <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg p-3">{regError}</p>
                )}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <input
                    placeholder="Full name"
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    className="px-3 py-2 text-sm bg-surface-muted border border-border rounded-lg focus:outline-none focus:ring-1 focus:ring-primary text-text"
                  />
                  <input
                    type="email"
                    placeholder="Email address"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    className="px-3 py-2 text-sm bg-surface-muted border border-border rounded-lg focus:outline-none focus:ring-1 focus:ring-primary text-text"
                  />
                  <select
                    value={regCommitteeId}
                    onChange={(e) => setRegCommitteeId(e.target.value)}
                    className="px-3 py-2 text-sm bg-surface-muted border border-border rounded-lg focus:outline-none focus:ring-1 focus:ring-primary text-text"
                  >
                    {committees.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <button
                  onClick={handleRegister}
                  disabled={regLoading || !regName || !regEmail}
                  className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-dark disabled:opacity-50 transition-colors"
                >
                  {regLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                  Register & Send Invite
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Members List */}
      <div className="bg-surface border border-border rounded-2xl p-5">
        <h3 className="text-sm font-bold text-text mb-3">
          Committee Members ({members.length})
        </h3>
        {loading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin text-primary" />
          </div>
        ) : members.length === 0 ? (
          <p className="text-sm text-text-muted text-center py-4">No members in this committee.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-2 px-2 text-text-muted font-medium">Name</th>
                  <th className="text-left py-2 px-2 text-text-muted font-medium">Email</th>
                  <th className="text-center py-2 px-2 text-text-muted font-medium">Points</th>
                  <th className="text-center py-2 px-2 text-text-muted font-medium">Ambassador</th>
                  <th className="text-center py-2 px-2 text-text-muted font-medium">Joined</th>
                </tr>
              </thead>
              <tbody>
                {members.map((m) => (
                  <tr key={m.id} className="border-b border-border/50 hover:bg-surface-muted/50">
                    <td className="py-2.5 px-2 text-text font-medium">{m.user.name}</td>
                    <td className="py-2.5 px-2 text-text-muted">{m.user.email}</td>
                    <td className="py-2.5 px-2 text-center text-text">{m.pointsBalance ?? 0}</td>
                    <td className="py-2.5 px-2 text-center">
                      {m.ambassadorProfile ? (
                        <span className="text-xs px-2 py-0.5 bg-primary/10 text-primary rounded-full">
                          {m.ambassadorProfile.institutionName}
                        </span>
                      ) : (
                        <span className="text-xs text-text-muted">—</span>
                      )}
                    </td>
                    <td className="py-2.5 px-2 text-center text-xs text-text-muted">
                      {new Date(m.joinedAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Tasks Tab ─────────────────────────────────────────────

function TasksTab({ committeeFilter, committees, tasks, onRefresh }: {
  committeeFilter: string; committees: Committee[]; tasks: TaskItem[]; onRefresh: () => void;
}) {
  const [showCreate, setShowCreate] = useState(false);
  const [newTask, setNewTask] = useState({ title: "", description: "", pointValue: 10, assignedToUserId: "", committeeId: committeeFilter !== "all" ? committeeFilter : committees[0]?.id ?? "" });
  const [creating, setCreating] = useState(false);
  const [taskError, setTaskError] = useState<string | null>(null);

  const handleCreate = async () => {
    setCreating(true);
    setTaskError(null);
    try {
      await createLeadershipTask({
        committeeId: newTask.committeeId,
        title: newTask.title,
        description: newTask.description || undefined,
        pointValue: newTask.pointValue,
        assignedToUserId: newTask.assignedToUserId || null,
      });
      setNewTask({ title: "", description: "", pointValue: 10, assignedToUserId: "", committeeId: newTask.committeeId });
      setShowCreate(false);
      onRefresh();
    } catch (e) {
      setTaskError(String(e));
    } finally {
      setCreating(false);
    }
  };

  const handleStatusChange = async (taskId: string, status: "TO_DO" | "IN_PROGRESS" | "DONE") => {
    try {
      await updateTaskKanban({ taskId, status });
      onRefresh();
    } catch (e) {
      setTaskError(String(e));
    }
  };

  const tasksByStatus = (status: string) => tasks.filter((t) => t.status === status);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-text">Task Board</h3>
        <button
          onClick={() => setShowCreate(!showCreate)}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-dark transition-colors"
        >
          <Plus className="w-4 h-4" />
          New Task
        </button>
      </div>

      {taskError && (
        <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg p-3">{taskError}</p>
      )}

      {showCreate && (
        <div className="bg-surface border border-border rounded-2xl p-5 space-y-3">
          <h4 className="text-sm font-bold text-text">Create Task</h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input
              placeholder="Task title"
              value={newTask.title}
              onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
              className="col-span-full px-3 py-2 text-sm bg-surface-muted border border-border rounded-lg focus:outline-none focus:ring-1 focus:ring-primary text-text"
            />
            <textarea
              placeholder="Description (optional)"
              value={newTask.description}
              onChange={(e) => setNewTask({ ...newTask, description: e.target.value })}
              rows={2}
              className="col-span-full px-3 py-2 text-sm bg-surface-muted border border-border rounded-lg focus:outline-none focus:ring-1 focus:ring-primary text-text resize-none"
            />
            <div>
              <label className="text-xs text-text-muted block mb-1">Point Value</label>
              <input
                type="number"
                min={1}
                value={newTask.pointValue}
                onChange={(e) => setNewTask({ ...newTask, pointValue: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm bg-surface-muted border border-border rounded-lg focus:outline-none focus:ring-1 focus:ring-primary text-text"
              />
            </div>
            <div>
              <label className="text-xs text-text-muted block mb-1">Committee</label>
              <select
                value={newTask.committeeId}
                onChange={(e) => setNewTask({ ...newTask, committeeId: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-surface-muted border border-border rounded-lg focus:outline-none focus:ring-1 focus:ring-primary text-text"
              >
                {committees.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="col-span-full">
              <label className="text-xs text-text-muted block mb-1">Assign To (optional)</label>
              <input
                placeholder="User ID"
                value={newTask.assignedToUserId}
                onChange={(e) => setNewTask({ ...newTask, assignedToUserId: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-surface-muted border border-border rounded-lg focus:outline-none focus:ring-1 focus:ring-primary text-text"
              />
            </div>
          </div>
          <button
            onClick={handleCreate}
            disabled={creating || !newTask.title}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-dark disabled:opacity-50 transition-colors"
          >
            {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            Create Task
          </button>
        </div>
      )}

      {/* Kanban Board */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {COLUMN_ORDER.map((status) => (
          <div key={status} className={`bg-surface border border-border rounded-2xl border-t-4 ${COLUMN_COLORS[status]}`}>
            <div className="p-4">
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-sm font-bold text-text">{COLUMN_LABELS[status]}</h4>
                <span className="text-xs px-2 py-0.5 bg-surface-muted rounded-full text-text-muted">
                  {tasksByStatus(status).length}
                </span>
              </div>
              <div className="space-y-2 min-h-[200px]">
                {tasksByStatus(status).map((task) => (
                  <div key={task.id} className="bg-surface-muted rounded-xl p-3 space-y-2 border border-border/50">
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
                      {task.assignedTo && <span>Assigned: {task.assignedTo.name}</span>}
                      <span className="ml-auto">{task.committee.name}</span>
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      {status === "TO_DO" && (
                        <button
                          onClick={() => handleStatusChange(task.id, "IN_PROGRESS")}
                          className="flex items-center gap-1 px-2.5 py-1 bg-blue-50 text-blue-700 rounded text-xs font-medium hover:bg-blue-100 transition-colors"
                        >
                          <ArrowRight className="w-3 h-3" />
                          Start
                        </button>
                      )}
                      {status === "IN_PROGRESS" && (
                        <button
                          onClick={() => handleStatusChange(task.id, "DONE")}
                          className="flex items-center gap-1 px-2.5 py-1 bg-green-50 text-green-700 rounded text-xs font-medium hover:bg-green-100 transition-colors"
                        >
                          <CheckCircle className="w-3 h-3" />
                          Complete
                        </button>
                      )}
                      {status === "DONE" && (
                        <button
                          onClick={() => handleStatusChange(task.id, "TO_DO")}
                          className="flex items-center gap-1 px-2.5 py-1 bg-yellow-50 text-yellow-700 rounded text-xs font-medium hover:bg-yellow-100 transition-colors"
                        >
                          <Clock className="w-3 h-3" />
                          Reopen
                        </button>
                      )}
                    </div>
                  </div>
                ))}
                {tasksByStatus(status).length === 0 && (
                  <div className="text-center py-8 text-text-muted text-xs">
                    No tasks
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Ambassadors Tab ───────────────────────────────────────

function AmbassadorsTab({ ambassadors, committeeFilter, committees, onRefresh }: {
  ambassadors: AmbassadorProfile[]; committeeFilter: string; committees: Committee[]; onRefresh: () => void;
}) {
  const [showCreate, setShowCreate] = useState(false);
  const [newAmbassador, setNewAmbassador] = useState({ volunteerProfileId: "", institutionName: "" });
  const [newTarget, setNewTarget] = useState<{ ambassadorId: string; metricType: "SIGNUPS_REFERRED" | "EVENTS_HOSTED" | "COURSES_PROMOTED" | "SOCIAL_CAMPAIGNS" | "CUSTOM"; metricTypeCustom?: string; targetNumber: number; deadline?: string; label?: string } | null>(null);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [members, setMembers] = useState<{ id: string; user: { name: string } }[]>([]);

  useEffect(() => {
    const cid = committeeFilter !== "all" ? committeeFilter : committees[0]?.id;
    if (cid) {
      getCommitteeMembers(cid).then((m) => setMembers(m)).catch(() => {});
    }
  }, [committeeFilter, committees]);

  const handleCreateAmbassador = async () => {
    setCreating(true);
    setError(null);
    try {
      await createAmbassador(newAmbassador);
      setNewAmbassador({ volunteerProfileId: "", institutionName: "" });
      setShowCreate(false);
      onRefresh();
    } catch (e) {
      setError(String(e));
    } finally {
      setCreating(false);
    }
  };

  const handleSetTarget = async () => {
    if (!newTarget) return;
    setCreating(true);
    setError(null);
    try {
      await setAmbassadorTarget(newTarget);
      setNewTarget(null);
      onRefresh();
    } catch (e) {
      setError(String(e));
    } finally {
      setCreating(false);
    }
  };

  const metricLabels: Record<string, string> = {
    SIGNUPS_REFERRED: "Signups Referred",
    EVENTS_HOSTED: "Events Hosted",
    COURSES_PROMOTED: "Courses Promoted",
    SOCIAL_CAMPAIGNS: "Social Campaigns",
    CUSTOM: "Custom",
  };

  return (
    <div className="space-y-6">
      {error && (
        <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg p-3">{error}</p>
      )}

      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-text">Ambassadors ({ambassadors.length})</h3>
        <button
          onClick={() => setShowCreate(!showCreate)}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-dark transition-colors"
        >
          <Plus className="w-4 h-4" />
          Assign Ambassador
        </button>
      </div>

      {showCreate && (
        <div className="bg-surface border border-border rounded-2xl p-5 space-y-3">
          <h4 className="text-sm font-bold text-text">Create Ambassador</h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <select
              value={newAmbassador.volunteerProfileId}
              onChange={(e) => setNewAmbassador({ ...newAmbassador, volunteerProfileId: e.target.value })}
              className="px-3 py-2 text-sm bg-surface-muted border border-border rounded-lg focus:outline-none focus:ring-1 focus:ring-primary text-text"
            >
              <option value="">Select volunteer</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>{m.user.name}</option>
              ))}
            </select>
            <input
              placeholder="Institution name"
              value={newAmbassador.institutionName}
              onChange={(e) => setNewAmbassador({ ...newAmbassador, institutionName: e.target.value })}
              className="px-3 py-2 text-sm bg-surface-muted border border-border rounded-lg focus:outline-none focus:ring-1 focus:ring-primary text-text"
            />
          </div>
          <button
            onClick={handleCreateAmbassador}
            disabled={creating || !newAmbassador.volunteerProfileId || !newAmbassador.institutionName}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-dark disabled:opacity-50 transition-colors"
          >
            {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            Create Ambassador
          </button>
        </div>
      )}

      {ambassadors.length === 0 ? (
        <div className="text-center py-8 bg-surface border border-border rounded-2xl">
          <Target className="w-12 h-12 text-text-muted mx-auto mb-3" />
          <p className="text-sm text-text-muted">No ambassadors assigned yet.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {ambassadors.map((a) => (
            <div key={a.id} className="bg-surface border border-border rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-sm font-bold text-text">{a.volunteerProfile.user.name}</h4>
                  <p className="text-xs text-text-muted">{a.institutionName} — {a.volunteerProfile.committee.name}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setNewTarget({
                      ambassadorId: a.id,
                      metricType: "SIGNUPS_REFERRED",
                      targetNumber: 10,
                    })}
                    className="text-xs px-2.5 py-1 bg-primary/10 text-primary rounded-lg hover:bg-primary/20 transition-colors"
                  >
                    + Target
                  </button>
                </div>
              </div>

              {/* Targets */}
              {a.targets.length > 0 && (
                <div className="space-y-2">
                  {a.targets.map((t) => (
                    <div key={t.id} className="bg-surface-muted rounded-lg p-3">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-medium text-text">
                          {metricLabels[t.metricType] || t.metricTypeCustom || t.metricType}
                          {t.label && ` — ${t.label}`}
                        </span>
                        <span className="text-xs text-text-muted">
                          {t.currentValue}/{t.targetNumber}
                        </span>
                      </div>
                      <div className="w-full bg-border rounded-full h-2">
                        <div
                          className="bg-primary rounded-full h-2 transition-all"
                          style={{ width: `${Math.min(100, (t.currentValue / t.targetNumber) * 100)}%` }}
                        />
                      </div>
                      {t.deadline && (
                        <p className="text-xs text-text-muted mt-1">
                          Due: {new Date(t.deadline).toLocaleDateString()}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {a.targets.length === 0 && (
                <p className="text-xs text-text-muted italic">No targets set yet.</p>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Set Target Modal */}
      {newTarget && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-surface rounded-2xl p-6 max-w-md w-full mx-4 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-bold text-text">Set Target</h4>
              <button onClick={() => setNewTarget(null)} className="text-text-muted hover:text-text">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-xs text-text-muted block mb-1">Metric Type</label>
                <select
                  value={newTarget.metricType}
                  onChange={(e) => setNewTarget({ ...newTarget, metricType: e.target.value as any })}
                  className="w-full px-3 py-2 text-sm bg-surface-muted border border-border rounded-lg focus:outline-none focus:ring-1 focus:ring-primary text-text"
                >
                  <option value="SIGNUPS_REFERRED">Signups Referred</option>
                  <option value="EVENTS_HOSTED">Events Hosted</option>
                  <option value="COURSES_PROMOTED">Courses Promoted</option>
                  <option value="SOCIAL_CAMPAIGNS">Social Campaigns</option>
                  <option value="CUSTOM">Custom</option>
                </select>
              </div>
              {newTarget.metricType === "CUSTOM" && (
                <div>
                  <label className="text-xs text-text-muted block mb-1">Custom Metric Name</label>
                  <input
                    placeholder="e.g. Workshops Conducted"
                    value={newTarget.metricTypeCustom || ""}
                    onChange={(e) => setNewTarget({ ...newTarget, metricTypeCustom: e.target.value })}
                    className="w-full px-3 py-2 text-sm bg-surface-muted border border-border rounded-lg focus:outline-none focus:ring-1 focus:ring-primary text-text"
                  />
                </div>
              )}
              <div>
                <label className="text-xs text-text-muted block mb-1">Target Number</label>
                <input
                  type="number"
                  min={1}
                  value={newTarget.targetNumber}
                  onChange={(e) => setNewTarget({ ...newTarget, targetNumber: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-sm bg-surface-muted border border-border rounded-lg focus:outline-none focus:ring-1 focus:ring-primary text-text"
                />
              </div>
              <div>
                <label className="text-xs text-text-muted block mb-1">Label (optional)</label>
                <input
                  placeholder="e.g. Q3 2026 Goal"
                  value={newTarget.label || ""}
                  onChange={(e) => setNewTarget({ ...newTarget, label: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-surface-muted border border-border rounded-lg focus:outline-none focus:ring-1 focus:ring-primary text-text"
                />
              </div>
              <div>
                <label className="text-xs text-text-muted block mb-1">Deadline (optional)</label>
                <input
                  type="date"
                  value={newTarget.deadline || ""}
                  onChange={(e) => setNewTarget({ ...newTarget, deadline: e.target.value })}
                  className="w-full px-3 py-2 text-sm bg-surface-muted border border-border rounded-lg focus:outline-none focus:ring-1 focus:ring-primary text-text"
                />
              </div>
            </div>
            <button
              onClick={handleSetTarget}
              disabled={creating}
              className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-dark disabled:opacity-50 transition-colors"
            >
              {creating ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              Set Target
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Certificates Tab ──────────────────────────────────────

function CertificatesTab({ committeeFilter, committees }: { committeeFilter: string; committees: Committee[] }) {
  const [certificates, setCertificates] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showIssue, setShowIssue] = useState(false);
  const [issueData, setIssueData] = useState({ volunteerProfileId: "", title: "Certificate of Volunteer Service", message: "" });
  const [issuing, setIssuing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [issueResult, setIssueResult] = useState<any>(null);
  const [members, setMembers] = useState<{ id: string; user: { name: string } }[]>([]);

  const loadCertificates = useCallback(async () => {
    try {
      const certs = await getAllLeadershipCertificates();
      setCertificates(certs as any[]);
    } catch {}
    setLoading(false);
  }, []);

  useEffect(() => {
    setLoading(true);
    loadCertificates();
    const cid = committeeFilter !== "all" ? committeeFilter : committees[0]?.id;
    if (cid) {
      getCommitteeMembers(cid).then((m) => setMembers(m)).catch(() => {});
    }
  }, [committeeFilter, committees, loadCertificates]);

  const handleIssue = async () => {
    setIssuing(true);
    setError(null);
    setIssueResult(null);
    try {
      const result = await issueVolunteerCertificate(issueData);
      setIssueResult(result);
      setShowIssue(false);
      loadCertificates();
    } catch (e) {
      setError(String(e));
    } finally {
      setIssuing(false);
    }
  };

  return (
    <div className="space-y-6">
      {error && (
        <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg p-3">{error}</p>
      )}

      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-text">Certificates ({certificates.length})</h3>
        <button
          onClick={() => setShowIssue(!showIssue)}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-dark transition-colors"
        >
          <Plus className="w-4 h-4" />
          Issue Certificate
        </button>
      </div>

      {issueResult && (
        <div className="bg-green-50 border border-green-200 rounded-2xl p-5 space-y-2">
          <p className="text-sm font-medium text-green-800">Certificate Issued Successfully</p>
          <div className="text-sm text-green-700 space-y-1">
            <p><strong>Volunteer:</strong> {issueResult.volunteerName}</p>
            <p><strong>Committee:</strong> {issueResult.committeeName}</p>
            <p><strong>Title:</strong> {issueResult.title}</p>
            <p><strong>Verification Code:</strong> <span className="font-mono font-bold">{issueResult.verificationCode}</span></p>
          </div>
          <button
            onClick={() => setIssueResult(null)}
            className="text-sm text-primary hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {showIssue && (
        <div className="bg-surface border border-border rounded-2xl p-5 space-y-3">
          <h4 className="text-sm font-bold text-text">Issue Certificate</h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="col-span-full">
              <label className="text-xs text-text-muted block mb-1">Volunteer</label>
              <select
                value={issueData.volunteerProfileId}
                onChange={(e) => setIssueData({ ...issueData, volunteerProfileId: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-surface-muted border border-border rounded-lg focus:outline-none focus:ring-1 focus:ring-primary text-text"
              >
                <option value="">Select volunteer</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>{m.user.name}</option>
                ))}
              </select>
            </div>
            <div className="col-span-full">
              <label className="text-xs text-text-muted block mb-1">Certificate Title</label>
              <input
                value={issueData.title}
                onChange={(e) => setIssueData({ ...issueData, title: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-surface-muted border border-border rounded-lg focus:outline-none focus:ring-1 focus:ring-primary text-text"
              />
            </div>
            <div className="col-span-full">
              <label className="text-xs text-text-muted block mb-1">Message (optional)</label>
              <textarea
                value={issueData.message}
                onChange={(e) => setIssueData({ ...issueData, message: e.target.value })}
                rows={3}
                className="w-full px-3 py-2 text-sm bg-surface-muted border border-border rounded-lg focus:outline-none focus:ring-1 focus:ring-primary text-text resize-none"
              />
            </div>
          </div>
          <button
            onClick={handleIssue}
            disabled={issuing || !issueData.volunteerProfileId || !issueData.title}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-dark disabled:opacity-50 transition-colors"
          >
            {issuing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Award className="w-4 h-4" />}
            Issue Certificate
          </button>
        </div>
      )}

      {/* Certificates List */}
      <div className="bg-surface border border-border rounded-2xl p-5">
        <h4 className="text-sm font-bold text-text mb-3">Issued Certificates</h4>
        {loading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin text-primary" />
          </div>
        ) : certificates.length === 0 ? (
          <p className="text-sm text-text-muted text-center py-4">No certificates issued yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-2 px-2 text-text-muted font-medium">Volunteer</th>
                  <th className="text-left py-2 px-2 text-text-muted font-medium">Title</th>
                  <th className="text-left py-2 px-2 text-text-muted font-medium">Committee</th>
                  <th className="text-left py-2 px-2 text-text-muted font-medium">Issued By</th>
                  <th className="text-center py-2 px-2 text-text-muted font-medium">Verification</th>
                  <th className="text-center py-2 px-2 text-text-muted font-medium">Date</th>
                </tr>
              </thead>
              <tbody>
                {certificates.map((c) => (
                  <tr key={c.id} className="border-b border-border/50 hover:bg-surface-muted/50">
                    <td className="py-2.5 px-2 text-text font-medium">{c.user.name}</td>
                    <td className="py-2.5 px-2 text-text">{c.title}</td>
                    <td className="py-2.5 px-2 text-text-muted">{c.committee.name}</td>
                    <td className="py-2.5 px-2 text-text-muted">{c.issuedBy.name}</td>
                    <td className="py-2.5 px-2 text-center">
                      <code className="text-xs bg-surface-muted px-1.5 py-0.5 rounded text-primary font-mono">
                        {c.verificationCode}
                      </code>
                    </td>
                    <td className="py-2.5 px-2 text-center text-xs text-text-muted">
                      {new Date(c.issuedAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
