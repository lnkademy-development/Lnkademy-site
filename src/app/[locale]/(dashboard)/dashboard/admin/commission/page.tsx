"use client";

import { useEffect, useState, useCallback } from "react";
import {
  Percent,
  Loader2,
  Plus,
  X,
  AlertTriangle,
} from "lucide-react";
import {
  listInstructorsForAdmin,
  listCommissionRulesForAdmin,
  createInstructorCommissionOverride,
} from "@/actions/admin";
import { getPlatformHealthMetrics } from "@/actions/analytics";

interface Instructor {
  userId: string;
  name: string;
  email: string;
  courseCount: number;
  assignmentId: string;
}

interface CommissionRule {
  id: string;
  scope: string;
  rate: number;
  effectiveFrom: Date;
  effectiveTo: Date | null;
  instructor: { id: string; name: string } | null;
  createdBy: { id: string; name: string };
  createdAt: Date;
}

const SCOPE_COLORS: Record<string, string> = {
  GLOBAL: "bg-blue-100 text-blue-700",
  INSTRUCTOR: "bg-purple-100 text-purple-700",
  REFERRAL: "bg-green-100 text-green-700",
};

export default function CommissionPage() {
  const [instructors, setInstructors] = useState<Instructor[]>([]);
  const [rules, setRules] = useState<CommissionRule[]>([]);
  const [maxRate, setMaxRate] = useState(0.5);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [selectedInstructor, setSelectedInstructor] = useState<Instructor | null>(null);
  const [rateInput, setRateInput] = useState("");
  const [effectiveFrom, setEffectiveFrom] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [instructorsData, rulesData, metrics] = await Promise.all([
        listInstructorsForAdmin(),
        listCommissionRulesForAdmin(),
        getPlatformHealthMetrics(),
      ]);
      setInstructors(instructorsData);
      setRules(rulesData.map((r) => ({ ...r, rate: Number(r.rate) })));
      setMaxRate(metrics.maxCommissionRate);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openForm = (instructor: Instructor) => {
    setSelectedInstructor(instructor);
    setRateInput("");
    setEffectiveFrom("");
    setError(null);
    setSuccess(null);
  };

  const handleSubmit = async () => {
    if (!selectedInstructor) return;
    const rate = parseFloat(rateInput);
    if (isNaN(rate) || rate < 0 || rate > 100) {
      setError("Rate must be between 0 and 100");
      return;
    }
    const rateAsFraction = rate / 100;
    if (rateAsFraction > maxRate) {
      setError(`Rate exceeds maximum allowed (${(maxRate * 100).toFixed(0)}%)`);
      return;
    }

    setSubmitting(true);
    setError(null);
    setSuccess(null);
    try {
      await createInstructorCommissionOverride({
        instructorId: selectedInstructor.userId,
        rate: rateAsFraction,
        effectiveFrom: effectiveFrom || undefined,
      });
      setSuccess(`Commission rate set for ${selectedInstructor.name}`);
      setSelectedInstructor(null);
      await load();
      setTimeout(() => setSuccess(null), 4000);
    } catch (e) {
      setError(String(e));
    } finally {
      setSubmitting(false);
    }
  };

  const getInstructorRate = (userId: string) => {
    const rule = rules.find(
      (r) => r.scope === "INSTRUCTOR" && r.instructor?.id === userId && !r.effectiveTo
    );
    return rule ? rule.rate : null;
  };

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <Percent className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-text">Instructor Commission Override</h1>
          <p className="text-sm text-text-muted">
            Max rate: {(maxRate * 100).toFixed(0)}%
          </p>
        </div>
      </div>

      {error && (
        <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          {error}
          <button onClick={() => setError(null)} className="ml-auto underline">dismiss</button>
        </div>
      )}

      {success && (
        <div className="p-3 mb-4 bg-green-50 border border-green-200 rounded-lg text-sm text-green-700">
          {success}
        </div>
      )}

      <div className="p-3 mb-6 bg-yellow-50 border border-yellow-200 rounded-lg text-sm text-yellow-700 flex items-center gap-2">
        <AlertTriangle className="w-4 h-4 flex-shrink-0" />
        Maximum rate bounded by platform setting (admin_max_commission_rate). Contact Super Admin to adjust bounds.
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : (
        <div className="space-y-8">
          <div>
            <h2 className="text-lg font-semibold text-text mb-3">Existing Commission Rules</h2>
            {rules.length === 0 ? (
              <p className="text-sm text-text-muted">No commission rules defined yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-2 px-3 text-text-muted font-medium">Scope</th>
                      <th className="text-left py-2 px-3 text-text-muted font-medium">Rate</th>
                      <th className="text-left py-2 px-3 text-text-muted font-medium">Instructor</th>
                      <th className="text-left py-2 px-3 text-text-muted font-medium">Effective From</th>
                      <th className="text-left py-2 px-3 text-text-muted font-medium">Effective To</th>
                      <th className="text-left py-2 px-3 text-text-muted font-medium">Created By</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rules.map((rule) => (
                      <tr key={rule.id} className="border-b border-border hover:bg-surface-muted transition-colors">
                        <td className="py-2 px-3">
                          <span className={`px-2 py-0.5 text-xs rounded font-medium ${SCOPE_COLORS[rule.scope] ?? "bg-gray-100 text-gray-700"}`}>
                            {rule.scope}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-text font-medium">{(rule.rate * 100).toFixed(1)}%</td>
                        <td className="py-2 px-3 text-text-muted">{rule.instructor?.name ?? "—"}</td>
                        <td className="py-2 px-3 text-text-muted">{new Date(rule.effectiveFrom).toLocaleDateString()}</td>
                        <td className="py-2 px-3 text-text-muted">{rule.effectiveTo ? new Date(rule.effectiveTo).toLocaleDateString() : "—"}</td>
                        <td className="py-2 px-3 text-text-muted">{rule.createdBy.name}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div>
            <h2 className="text-lg font-semibold text-text mb-3">Instructors</h2>
            {instructors.length === 0 ? (
              <p className="text-sm text-text-muted">No instructors found.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border">
                      <th className="text-left py-2 px-3 text-text-muted font-medium">Name</th>
                      <th className="text-left py-2 px-3 text-text-muted font-medium">Email</th>
                      <th className="text-left py-2 px-3 text-text-muted font-medium">Courses</th>
                      <th className="text-left py-2 px-3 text-text-muted font-medium">Current Rate</th>
                      <th className="text-right py-2 px-3 text-text-muted font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {instructors.map((inst) => {
                      const currentRate = getInstructorRate(inst.userId);
                      return (
                        <tr key={inst.userId} className="border-b border-border hover:bg-surface-muted transition-colors">
                          <td className="py-2 px-3 text-text font-medium">{inst.name}</td>
                          <td className="py-2 px-3 text-text-muted">{inst.email}</td>
                          <td className="py-2 px-3 text-text-muted">{inst.courseCount}</td>
                          <td className="py-2 px-3 text-text">
                            {currentRate !== null ? `${(currentRate * 100).toFixed(1)}%` : "—"}
                          </td>
                          <td className="py-2 px-3 text-right">
                            <button
                              onClick={() => openForm(inst)}
                              className="flex items-center gap-1 px-3 py-1.5 bg-primary text-white rounded-lg text-xs font-medium hover:bg-primary/90 ml-auto"
                            >
                              <Plus className="w-3 h-3" />
                              Set Rate
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {selectedInstructor && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-surface border border-border rounded-lg max-w-md w-full p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-text">Set Commission Rate</h2>
              <button onClick={() => setSelectedInstructor(null)} className="text-text-muted hover:text-text text-sm">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-text-muted mb-4">
              {selectedInstructor.name} ({selectedInstructor.email})
            </p>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-text mb-1">Rate (%)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  value={rateInput}
                  onChange={(e) => setRateInput(e.target.value)}
                  placeholder={`0 – ${(maxRate * 100).toFixed(0)}`}
                  className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-text mb-1">Effective From</label>
                <input
                  type="date"
                  value={effectiveFrom}
                  onChange={(e) => setEffectiveFrom(e.target.value)}
                  className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-6">
              <button
                onClick={() => setSelectedInstructor(null)}
                className="px-4 py-2 border border-border rounded-lg text-sm text-text-muted hover:text-text"
              >
                Cancel
              </button>
              <button
                onClick={handleSubmit}
                disabled={submitting}
                className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-50"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Percent className="w-4 h-4" />}
                Apply Rate
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
