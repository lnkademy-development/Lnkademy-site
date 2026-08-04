"use client";

import { useEffect, useState } from "react";
import {
  Award,
  Loader2,
  Plus,
  Trash2,
  ToggleLeft,
  ToggleRight,
  RefreshCw,
  Scale,
} from "lucide-react";

const METRIC_OPTIONS = [
  { value: "PUBLISHED_COURSES", label: "Published Courses" },
  { value: "TOTAL_STUDENTS", label: "Total Students" },
  { value: "AVERAGE_RATING", label: "Average Rating" },
  { value: "TOTAL_REVIEWS", label: "Total Reviews" },
  { value: "CERTIFIED_STUDENTS", label: "Certified Students" },
];

interface Badge {
  id: string;
  key: string;
  title: string;
  description: string | null;
  metric: string;
  threshold: number;
  points: number;
  icon: string;
  enabled: boolean;
  sortOrder: number;
  awardCount: number;
}

type BadgeMetricKey =
  | "PUBLISHED_COURSES"
  | "TOTAL_STUDENTS"
  | "AVERAGE_RATING"
  | "TOTAL_REVIEWS"
  | "CERTIFIED_STUDENTS";

const emptyForm: {
  key: string;
  title: string;
  description: string;
  metric: BadgeMetricKey;
  threshold: string;
  points: string;
  icon: string;
  sortOrder: string;
} = {
  key: "",
  title: "",
  description: "",
  metric: "PUBLISHED_COURSES",
  threshold: "1",
  points: "10",
  icon: "Award",
  sortOrder: "0",
};

export default function AdminBadgesPage() {
  const [badges, setBadges] = useState<Badge[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [weight, setWeight] = useState("0.05");
  const [recomputing, setRecomputing] = useState(false);

  const load = async () => {
    try {
      const { listInstructorBadges, getBadgeWeight } = await import("@/actions/admin-badges");
      const [data, w] = await Promise.all([listInstructorBadges(), getBadgeWeight()]);
      setBadges(data);
      setWeight(String(w.weight));
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async () => {
    try {
      const { createInstructorBadge } = await import("@/actions/admin-badges");
      await createInstructorBadge({
        key: form.key.trim(),
        title: form.title.trim(),
        description: form.description.trim() || undefined,
        metric: form.metric,
        threshold: Number(form.threshold),
        points: Number(form.points),
        icon: form.icon.trim() || "Award",
        sortOrder: Number(form.sortOrder),
      });
      setShowCreate(false);
      setForm(emptyForm);
      setMessage("Badge created. Run \"Recompute All\" to apply it to instructors.");
      await load();
    } catch (e) {
      setError(String(e));
    }
  };

  const handleToggle = async (id: string, current: boolean) => {
    setProcessingId(id);
    try {
      const { updateInstructorBadge } = await import("@/actions/admin-badges");
      await updateInstructorBadge(id, { enabled: !current });
      await load();
    } catch (e) {
      setError(String(e));
    } finally {
      setProcessingId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this badge? Existing awards will also be removed.")) return;
    setProcessingId(id);
    try {
      const { deleteInstructorBadge } = await import("@/actions/admin-badges");
      await deleteInstructorBadge(id);
      await load();
    } catch (e) {
      setError(String(e));
    } finally {
      setProcessingId(null);
    }
  };

  const handleSaveWeight = async () => {
    try {
      const { updateBadgeWeight } = await import("@/actions/admin-badges");
      await updateBadgeWeight(Number(weight));
      setMessage("Ranking weight saved. It takes effect on the next score recomputation.");
    } catch (e) {
      setError(String(e));
    }
  };

  const handleRecompute = async () => {
    setRecomputing(true);
    setMessage(null);
    try {
      const { recomputeAllInstructorBadges } = await import("@/actions/admin-badges");
      const result = await recomputeAllInstructorBadges();
      setMessage(`Recomputed ${result.instructorsProcessed} instructors — ${result.newlyAwarded} new award(s).`);
      await load();
    } catch (e) {
      setError(String(e));
    } finally {
      setRecomputing(false);
    }
  };

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Award className="w-8 h-8 text-primary" />
          <div>
            <h1 className="text-2xl font-bold text-text">Instructor Badges</h1>
            <p className="text-sm text-text-muted">
              {badges.length} badge definitions · auto-awarded from measurable criteria
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleRecompute}
            disabled={recomputing}
            className="flex items-center gap-2 px-4 py-2 border border-border rounded-lg text-sm font-medium hover:bg-surface-muted disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${recomputing ? "animate-spin" : ""}`} />
            Recompute All
          </button>
          <button
            onClick={() => setShowCreate(!showCreate)}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90"
          >
            <Plus className="w-4 h-4" />
            New Badge
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
          <button onClick={() => setError(null)} className="ml-2 underline">dismiss</button>
        </div>
      )}
      {message && (
        <div className="p-3 mb-4 bg-green-50 border border-green-200 rounded-lg text-sm text-green-700">
          {message}
          <button onClick={() => setMessage(null)} className="ml-2 underline">dismiss</button>
        </div>
      )}

      <div className="bg-surface border border-border rounded-lg p-4 mb-6">
        <h2 className="flex items-center gap-2 font-semibold text-text mb-1">
          <Scale className="w-4 h-4 text-primary" />
          Phase 11 Ranking Weight
        </h2>
        <p className="text-xs text-text-muted mb-3">
          Instructor badge standing contributes this share (0–0.5) of each course&apos;s organic
          recommendation composite score. Separate from paid sponsored placement.
        </p>
        <div className="flex items-center gap-3">
          <input
            type="number"
            step="0.01"
            min={0}
            max={0.5}
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
            className="w-40 px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
          />
          <button
            onClick={handleSaveWeight}
            className="px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90"
          >
            Save Weight
          </button>
        </div>
      </div>

      {showCreate && (
        <div className="bg-surface border border-border rounded-lg p-6 mb-6">
          <h2 className="font-semibold text-text mb-4">New Badge Definition</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-text-muted mb-1">Key (unique, snake_case)</label>
              <input
                type="text"
                value={form.key}
                onChange={(e) => setForm({ ...form, key: e.target.value })}
                placeholder="e.g. hundred_students"
                className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
              />
            </div>
            <div>
              <label className="block text-sm text-text-muted mb-1">Title</label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g. 100 Students Taught"
                className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm text-text-muted mb-1">Description</label>
              <input
                type="text"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Measured from published courses"
                className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
              />
            </div>
            <div>
              <label className="block text-sm text-text-muted mb-1">Metric</label>
              <select
                value={form.metric}
                onChange={(e) => setForm({ ...form, metric: e.target.value as BadgeMetricKey })}
                className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
              >
                {METRIC_OPTIONS.map((m) => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm text-text-muted mb-1">Threshold ({"\u2265"})</label>
              <input
                type="number"
                step="0.1"
                min={0}
                value={form.threshold}
                onChange={(e) => setForm({ ...form, threshold: e.target.value })}
                className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
              />
            </div>
            <div>
              <label className="block text-sm text-text-muted mb-1">Points</label>
              <input
                type="number"
                min={1}
                value={form.points}
                onChange={(e) => setForm({ ...form, points: e.target.value })}
                className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
              />
            </div>
            <div>
              <label className="block text-sm text-text-muted mb-1">Sort Order</label>
              <input
                type="number"
                min={0}
                value={form.sortOrder}
                onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
                className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
              />
            </div>
          </div>
          <div className="flex items-center gap-3 mt-4">
            <button
              onClick={handleCreate}
              disabled={!form.key || !form.title}
              className="px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-50"
            >
              Create Badge
            </button>
            <button
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 text-sm text-text-muted hover:text-text"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : badges.length === 0 ? (
        <div className="text-center py-20">
          <Award className="w-12 h-12 text-text-muted mx-auto mb-3" />
          <p className="text-text-muted">No badges defined yet</p>
        </div>
      ) : (
        <div className="space-y-3">
          {badges.map((badge) => (
            <div key={badge.id} className="bg-surface border border-border rounded-lg p-4">
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                    <Award className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-semibold text-text">{badge.title}</span>
                      <span className="px-2 py-0.5 text-xs rounded font-medium bg-blue-100 text-blue-700">
                        {badge.points} pts
                      </span>
                      <span className="px-2 py-0.5 text-xs rounded font-medium bg-surface-muted text-text-muted">
                        {METRIC_OPTIONS.find((m) => m.value === badge.metric)?.label ?? badge.metric} {"\u2265"} {badge.threshold}
                      </span>
                      <span className="px-2 py-0.5 text-xs rounded font-medium bg-green-100 text-green-700">
                        {badge.awardCount} awarded
                      </span>
                      {!badge.enabled && (
                        <span className="px-2 py-0.5 text-xs rounded font-medium bg-gray-100 text-gray-500">
                          Disabled
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-text-muted">
                      <span className="font-mono">{badge.key}</span>
                      {badge.description && <> · {badge.description}</>}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleToggle(badge.id, badge.enabled)}
                    disabled={processingId === badge.id}
                    className="p-1.5 rounded-lg hover:bg-surface-muted"
                    title={badge.enabled ? "Disable" : "Enable"}
                  >
                    {badge.enabled ? (
                      <ToggleRight className="w-5 h-5 text-green-600" />
                    ) : (
                      <ToggleLeft className="w-5 h-5 text-gray-400" />
                    )}
                  </button>
                  <button
                    onClick={() => handleDelete(badge.id)}
                    disabled={processingId === badge.id}
                    className="p-1.5 rounded-lg hover:bg-red-50 text-text-muted hover:text-red-600"
                    title="Delete"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
