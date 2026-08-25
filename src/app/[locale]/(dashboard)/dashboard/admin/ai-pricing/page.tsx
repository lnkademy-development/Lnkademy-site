"use client";

import { useEffect, useState } from "react";
import {
  Bot,
  Loader2,
  Plus,
  Trash2,
  Save,
  ToggleLeft,
  ToggleRight,
  Sparkles,
} from "lucide-react";
import {
  listAiPricingRules,
  createAiPricingRule,
  updateAiPricingRule,
  deleteAiPricingRule,
  toggleAiPricingRule,
} from "@/actions/ai-admin";
import { useTranslations } from "next-intl";

interface AiPricingRule {
  id: string;
  minHours: number;
  maxHours: number | null;
  price: number;
  label: string;
  isActive: boolean;
  sortOrder: number;
}

export default function AdminAiPricingPage() {
  const t = useTranslations("dashboard.admin");
  const [rules, setRules] = useState<AiPricingRule[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);

  const [showAdd, setShowAdd] = useState(false);
  const [newMinHours, setNewMinHours] = useState("0");
  const [newMaxHours, setNewMaxHours] = useState("");
  const [newPrice, setNewPrice] = useState("0");
  const [newLabel, setNewLabel] = useState("");
  const [adding, setAdding] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editMinHours, setEditMinHours] = useState("0");
  const [editMaxHours, setEditMaxHours] = useState("");
  const [editPrice, setEditPrice] = useState("0");
  const [editLabel, setEditLabel] = useState("");

  const load = async () => {
    try {
      const data = await listAiPricingRules();
      setRules(
        data.map((r) => ({
          ...r,
          price: Number(r.price),
        })) as AiPricingRule[],
      );
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleAdd = async () => {
    setAdding(true);
    setError(null);
    try {
      await createAiPricingRule({
        minHours: parseInt(newMinHours) || 0,
        maxHours: newMaxHours ? parseInt(newMaxHours) : null,
        price: parseFloat(newPrice) || 0,
        label: newLabel || `AI Access (${newMinHours}h+)`,
        sortOrder: rules.length,
      });
      setShowAdd(false);
      setNewMinHours("0");
      setNewMaxHours("");
      setNewPrice("0");
      setNewLabel("");
      await load();
    } catch (e) {
      setError(String(e));
    } finally {
      setAdding(false);
    }
  };

  const handleUpdate = async (rule: AiPricingRule) => {
    setSaving(rule.id);
    setError(null);
    try {
      await updateAiPricingRule(rule.id, {
        minHours: parseInt(editMinHours) || 0,
        maxHours: editMaxHours ? parseInt(editMaxHours) : null,
        price: parseFloat(editPrice) || 0,
        label: editLabel,
      });
      setEditingId(null);
      await load();
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this pricing rule?")) return;
    setSaving(id);
    setError(null);
    try {
      await deleteAiPricingRule(id);
      await load();
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(null);
    }
  };

  const handleToggle = async (rule: AiPricingRule) => {
    setSaving(rule.id);
    setError(null);
    try {
      await toggleAiPricingRule(rule.id, !rule.isActive);
      await load();
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(null);
    }
  };

  const startEdit = (rule: AiPricingRule) => {
    setEditingId(rule.id);
    setEditMinHours(String(rule.minHours));
    setEditMaxHours(rule.maxHours !== null ? String(rule.maxHours) : "");
    setEditPrice(String(rule.price));
    setEditLabel(rule.label);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <Bot className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-text">AI Pricing Rules</h1>
          <p className="text-sm text-text-muted">
            Manage one-time pricing tiers for the Course AI Assistant add-on.
            Rules match courses by their estimated hours. Access is permanent (no time expiry).
          </p>
        </div>
      </div>

      {error && (
        <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
          <button onClick={() => setError(null)} className="ml-2 underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Add New Rule */}
      <div className="mb-6">
        {!showAdd ? (
          <button
            onClick={() => setShowAdd(true)}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
          >
            <Plus className="w-4 h-4" /> Add Pricing Rule
          </button>
        ) : (
          <div className="bg-surface border border-border rounded-lg p-4 space-y-3">
            <h3 className="font-medium text-text text-sm">New Pricing Rule</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-text-muted mb-1">
                  Min Course Hours
                </label>
                <input
                  type="number"
                  value={newMinHours}
                  onChange={(e) => setNewMinHours(e.target.value)}
                  min="0"
                  className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-text-muted mb-1">
                  Max Course Hours (blank = no limit)
                </label>
                <input
                  type="number"
                  value={newMaxHours}
                  onChange={(e) => setNewMaxHours(e.target.value)}
                  min="0"
                  placeholder="∞"
                  className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-text-muted mb-1">
                  Price (EGP)
                </label>
                <input
                  type="number"
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  min="0"
                  step="0.01"
                  className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs text-text-muted mb-1">
                Label (shown to students)
              </label>
              <input
                type="text"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder="e.g. AI Tutor Access"
                className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
              />
            </div>
            <p className="text-xs text-text-muted">
              Students purchase once and get permanent AI access for this course.
              Daily message limits are configured in AI Settings.
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={handleAdd}
                disabled={adding}
                className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-50"
              >
                {adding ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                Save Rule
              </button>
              <button
                onClick={() => setShowAdd(false)}
                className="px-3 py-2 text-sm text-text-muted hover:text-text"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Rules List */}
      <div className="space-y-3">
        {rules.length === 0 && (
          <div className="text-center py-12 text-text-muted">
            <Sparkles className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p>No pricing rules yet. Add one to enable AI add-on purchases.</p>
          </div>
        )}

        {rules.map((rule) => (
          <div
            key={rule.id}
            className={`bg-surface border rounded-lg p-4 ${
              rule.isActive ? "border-border" : "border-border opacity-60"
            }`}
          >
            {editingId === rule.id ? (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-text-muted mb-1">
                      Min Hours
                    </label>
                    <input
                      type="number"
                      value={editMinHours}
                      onChange={(e) => setEditMinHours(e.target.value)}
                      min="0"
                      className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-text-muted mb-1">
                      Max Hours
                    </label>
                    <input
                      type="number"
                      value={editMaxHours}
                      onChange={(e) => setEditMaxHours(e.target.value)}
                      min="0"
                      placeholder="∞"
                      className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-text-muted mb-1">
                      Price (EGP)
                    </label>
                    <input
                      type="number"
                      value={editPrice}
                      onChange={(e) => setEditPrice(e.target.value)}
                      min="0"
                      step="0.01"
                      className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs text-text-muted mb-1">
                    Label
                  </label>
                  <input
                    type="text"
                    value={editLabel}
                    onChange={(e) => setEditLabel(e.target.value)}
                    className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleUpdate(rule)}
                    disabled={saving === rule.id}
                    className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-50"
                  >
                    {saving === rule.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4" />
                    )}
                    Save
                  </button>
                  <button
                    onClick={() => setEditingId(null)}
                    className="px-3 py-2 text-sm text-text-muted hover:text-text"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-text text-sm">
                      {rule.label}
                    </span>
                    {!rule.isActive && (
                      <span className="px-2 py-0.5 bg-amber-100 text-amber-700 text-xs rounded">
                        Inactive
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-text-muted mt-1">
                    Courses {rule.minHours}h
                    {rule.maxHours !== null ? ` – ${rule.maxHours}h` : "+"} ·{" "}
                    <span className="font-medium text-text">
                      {rule.price.toLocaleString()} EGP
                    </span>{" "}
                    · Permanent access
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => handleToggle(rule)}
                    disabled={saving === rule.id}
                    className="p-1.5 text-text-muted hover:text-text"
                    title={rule.isActive ? "Deactivate" : "Activate"}
                  >
                    {rule.isActive ? (
                      <ToggleRight className="w-5 h-5 text-success" />
                    ) : (
                      <ToggleLeft className="w-5 h-5" />
                    )}
                  </button>
                  <button
                    onClick={() => startEdit(rule)}
                    className="px-2 py-1 text-xs text-primary hover:bg-primary/10 rounded"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => handleDelete(rule.id)}
                    disabled={saving === rule.id}
                    className="p-1.5 text-text-muted hover:text-red-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
