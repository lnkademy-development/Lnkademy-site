"use client";

import { useEffect, useState } from "react";
import {
  Tag,
  Loader2,
  Plus,
  Trash2,
  ToggleLeft,
  ToggleRight,
} from "lucide-react";
import {
  listPromoCodes,
  createPromoCode,
  updatePromoCode,
  deletePromoCode,
} from "@/actions/promo";

interface PromoCode {
  id: string;
  code: string;
  discountType: string;
  discountValue: number;
  maxUses: number | null;
  currentUses: number;
  expiresAt: Date | null;
  isActive: boolean;
  courseId: string | null;
  course: { id: string; title: string; slug: string } | null;
  createdAt: Date;
}

export default function AdminPromoCodesPage() {
  const [codes, setCodes] = useState<PromoCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);

  const [form, setForm] = useState({
    code: "",
    discountType: "PERCENTAGE" as "PERCENTAGE" | "FIXED",
    discountValue: "",
    maxUses: "",
    expiresAt: "",
  });

  const load = async () => {
    try {
      const data = await listPromoCodes();
      setCodes(data.map((c: Record<string, unknown>) => ({
        ...c,
        discountValue: Number(c.discountValue),
      })) as unknown as PromoCode[]);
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
      await createPromoCode({
        code: form.code.toUpperCase(),
        discountType: form.discountType,
        discountValue: Number(form.discountValue),
        maxUses: form.maxUses ? Number(form.maxUses) : null,
        expiresAt: form.expiresAt || null,
      });
      setShowCreate(false);
      setForm({ code: "", discountType: "PERCENTAGE", discountValue: "", maxUses: "", expiresAt: "" });
      await load();
    } catch (e) {
      setError(String(e));
    }
  };

  const handleToggle = async (id: string, currentActive: boolean) => {
    setProcessingId(id);
    try {
      await updatePromoCode({ id, isActive: !currentActive });
      await load();
    } catch (e) {
      setError(String(e));
    } finally {
      setProcessingId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this promo code?")) return;
    setProcessingId(id);
    try {
      await deletePromoCode(id);
      await load();
    } catch (e) {
      setError(String(e));
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Tag className="w-8 h-8 text-primary" />
          <div>
            <h1 className="text-2xl font-bold text-text">Promo Codes</h1>
            <p className="text-sm text-text-muted">{codes.length} codes</p>
          </div>
        </div>
        <button
          onClick={() => setShowCreate(!showCreate)}
          className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90"
        >
          <Plus className="w-4 h-4" />
          New Code
        </button>
      </div>

      {error && (
        <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
          <button onClick={() => setError(null)} className="ml-2 underline">dismiss</button>
        </div>
      )}

      {showCreate && (
        <div className="bg-surface border border-border rounded-lg p-6 mb-6">
          <h2 className="font-semibold text-text mb-4">Create Promo Code</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-text-muted mb-1">Code</label>
              <input
                type="text"
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
                placeholder="e.g. SUMMER25"
                className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
              />
            </div>
            <div>
              <label className="block text-sm text-text-muted mb-1">Type</label>
              <select
                value={form.discountType}
                onChange={(e) => setForm({ ...form, discountType: e.target.value as "PERCENTAGE" | "FIXED" })}
                className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
              >
                <option value="PERCENTAGE">Percentage (%)</option>
                <option value="FIXED">Fixed (EGP)</option>
              </select>
            </div>
            <div>
              <label className="block text-sm text-text-muted mb-1">Value</label>
              <input
                type="number"
                value={form.discountValue}
                onChange={(e) => setForm({ ...form, discountValue: e.target.value })}
                placeholder={form.discountType === "PERCENTAGE" ? "e.g. 25" : "e.g. 100"}
                className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
              />
            </div>
            <div>
              <label className="block text-sm text-text-muted mb-1">Max Uses (optional)</label>
              <input
                type="number"
                value={form.maxUses}
                onChange={(e) => setForm({ ...form, maxUses: e.target.value })}
                placeholder="Unlimited"
                className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
              />
            </div>
            <div>
              <label className="block text-sm text-text-muted mb-1">Expires At (optional)</label>
              <input
                type="datetime-local"
                value={form.expiresAt}
                onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
                className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
              />
            </div>
          </div>
          <div className="flex items-center gap-3 mt-4">
            <button
              onClick={handleCreate}
              disabled={!form.code || !form.discountValue}
              className="px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-50"
            >
              Create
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
      ) : codes.length === 0 ? (
        <div className="text-center py-20">
          <Tag className="w-12 h-12 text-text-muted mx-auto mb-3" />
          <p className="text-text-muted">No promo codes yet</p>
        </div>
      ) : (
        <div className="space-y-3">
          {codes.map((code) => (
            <div key={code.id} className="bg-surface border border-border rounded-lg p-4">
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-mono font-bold text-text">{code.code}</span>
                    <span className={`px-2 py-0.5 text-xs rounded font-medium ${
                      code.discountType === "PERCENTAGE"
                        ? "bg-blue-100 text-blue-700"
                        : "bg-green-100 text-green-700"
                    }`}>
                      {code.discountType === "PERCENTAGE" ? `${code.discountValue}%` : `${code.discountValue} EGP`}
                    </span>
                    {!code.isActive && (
                      <span className="px-2 py-0.5 text-xs rounded font-medium bg-gray-100 text-gray-500">
                        Inactive
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-text-muted">
                    Used: {code.currentUses}{code.maxUses ? ` / ${code.maxUses}` : " (unlimited)"}
                    {code.expiresAt && ` | Expires: ${new Date(code.expiresAt).toLocaleDateString()}`}
                    {code.course && ` | Course: ${code.course.title}`}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleToggle(code.id, code.isActive)}
                    disabled={processingId === code.id}
                    className="p-1.5 rounded-lg hover:bg-surface-muted"
                    title={code.isActive ? "Deactivate" : "Activate"}
                  >
                    {code.isActive ? (
                      <ToggleRight className="w-5 h-5 text-green-600" />
                    ) : (
                      <ToggleLeft className="w-5 h-5 text-gray-400" />
                    )}
                  </button>
                  <button
                    onClick={() => handleDelete(code.id)}
                    disabled={processingId === code.id}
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
