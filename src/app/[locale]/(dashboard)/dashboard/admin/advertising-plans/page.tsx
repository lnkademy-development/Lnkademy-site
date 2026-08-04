"use client";

import { useEffect, useState } from "react";
import {
  Megaphone,
  Loader2,
  Plus,
  Trash2,
  ToggleLeft,
  ToggleRight,
  Pencil,
  X,
} from "lucide-react";
import {
  listAdvertisingPlans,
  createAdvertisingPlan,
  updateAdvertisingPlan,
  deleteAdvertisingPlan,
} from "@/actions/advertising";
import { useTranslations } from "next-intl";

interface AdvertisingPlan {
  id: string;
  name: string;
  description: string | null;
  adType: "TOP_PLACEMENT" | "EMAIL_BLAST" | "BOTH";
  durationDays: number;
  price: number;
  isActive: boolean;
  sortOrder: number;
  _count?: { purchases: number };
}

type AdType = "TOP_PLACEMENT" | "EMAIL_BLAST" | "BOTH";

const AD_TYPE_LABELS: Record<AdType, string> = {
  TOP_PLACEMENT: "Top Placement",
  EMAIL_BLAST: "Email Blast",
  BOTH: "Both",
};

export default function AdminAdvertisingPlansPage() {
  const t = useTranslations("dashboard.admin");
  const [plans, setPlans] = useState<AdvertisingPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<AdvertisingPlan | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    description: "",
    adType: "TOP_PLACEMENT" as AdType,
    durationDays: "7",
    price: "",
    isActive: true,
    sortOrder: "0",
  });

  const load = async () => {
    try {
      const data = await listAdvertisingPlans();
      setPlans((data as unknown as AdvertisingPlan[]).map((p) => ({ ...p, price: Number(p.price) })));
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const resetForm = () => {
    setForm({ name: "", description: "", adType: "TOP_PLACEMENT", durationDays: "7", price: "", isActive: true, sortOrder: "0" });
    setEditing(null);
    setShowForm(false);
  };

  const openEdit = (plan: AdvertisingPlan) => {
    setEditing(plan);
    setForm({
      name: plan.name,
      description: plan.description ?? "",
      adType: plan.adType,
      durationDays: String(plan.durationDays),
      price: String(plan.price),
      isActive: plan.isActive,
      sortOrder: String(plan.sortOrder),
    });
    setShowForm(true);
  };

  const handleSubmit = async () => {
    if (!form.name || !form.price) {
      setError("Name and price are required");
      return;
    }
    setProcessingId("form");
    setError(null);
    try {
      const payload = {
        name: form.name,
        description: form.description || undefined,
        adType: form.adType,
        durationDays: Number(form.durationDays),
        price: Number(form.price),
        isActive: form.isActive,
        sortOrder: Number(form.sortOrder),
      };
      if (editing) {
        await updateAdvertisingPlan({ id: editing.id, ...payload });
      } else {
        await createAdvertisingPlan(payload);
      }
      resetForm();
      await load();
    } catch (e) {
      setError(String(e));
    } finally {
      setProcessingId(null);
    }
  };

  const handleToggle = async (id: string, currentActive: boolean) => {
    setProcessingId(id);
    try {
      await updateAdvertisingPlan({ id, isActive: !currentActive });
      await load();
    } catch (e) {
      setError(String(e));
    } finally {
      setProcessingId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this plan?")) return;
    setProcessingId(id);
    setError(null);
    try {
      await deleteAdvertisingPlan({ id });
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
          <Megaphone className="w-8 h-8 text-primary" />
          <div>
            <h1 className="text-2xl font-bold text-text">{t("advertisingPlansTitle")}</h1>
            <p className="text-sm text-text-muted">{t("advertisingPlansDesc")}</p>
          </div>
        </div>
        <button
          onClick={() => {
            resetForm();
            setShowForm(true);
          }}
          className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90"
        >
          <Plus className="w-4 h-4" />
          {t("newPlan")}
        </button>
      </div>

      {error && (
        <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
          <button onClick={() => setError(null)} className="ml-2 underline">dismiss</button>
        </div>
      )}

      {showForm && (
        <div className="bg-surface border border-border rounded-lg p-6 mb-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-text">{editing ? t("editPlan") : t("newPlan")}</h2>
            <button onClick={resetForm} className="text-text-muted hover:text-text">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-text-muted mb-1">{t("planName")}</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. Top Placement 7 Days"
                className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
              />
            </div>
            <div>
              <label className="block text-sm text-text-muted mb-1">{t("planAdType")}</label>
              <select
                value={form.adType}
                onChange={(e) => setForm({ ...form, adType: e.target.value as AdType })}
                className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
              >
                <option value="TOP_PLACEMENT">{AD_TYPE_LABELS.TOP_PLACEMENT}</option>
                <option value="EMAIL_BLAST">{AD_TYPE_LABELS.EMAIL_BLAST}</option>
                <option value="BOTH">{AD_TYPE_LABELS.BOTH}</option>
              </select>
            </div>
            <div>
              <label className="block text-sm text-text-muted mb-1">{t("planDurationDays")}</label>
              <input
                type="number"
                min={1}
                value={form.durationDays}
                onChange={(e) => setForm({ ...form, durationDays: e.target.value })}
                className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
              />
            </div>
            <div>
              <label className="block text-sm text-text-muted mb-1">{t("planPrice")}</label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
                placeholder="e.g. 250"
                className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
              />
            </div>
            <div>
              <label className="block text-sm text-text-muted mb-1">{t("planSortOrder")}</label>
              <input
                type="number"
                value={form.sortOrder}
                onChange={(e) => setForm({ ...form, sortOrder: e.target.value })}
                className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
              />
            </div>
            <div className="flex items-end">
              <label className="flex items-center gap-2 text-sm text-text pb-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                  className="w-4 h-4"
                />
                {t("planActive")}
              </label>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm text-text-muted mb-1">{t("planDescription")}</label>
              <input
                type="text"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Optional"
                className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
              />
            </div>
          </div>
          <div className="flex items-center gap-3 mt-4">
            <button
              onClick={handleSubmit}
              disabled={!form.name || !form.price || processingId === "form"}
              className="px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-50"
            >
              {processingId === "form" ? <Loader2 className="w-4 h-4 animate-spin" /> : t("save")}
            </button>
            <button onClick={resetForm} className="px-4 py-2 text-sm text-text-muted hover:text-text">
              {t("cancel")}
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : plans.length === 0 ? (
        <div className="text-center py-20">
          <Megaphone className="w-12 h-12 text-text-muted mx-auto mb-3" />
          <p className="text-text-muted">{t("noAdvertisingPurchases")}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {plans.map((plan) => (
            <div key={plan.id} className="bg-surface border border-border rounded-lg p-4">
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-semibold text-text">{plan.name}</span>
                    <span className={`px-2 py-0.5 text-xs rounded font-medium ${
                      plan.adType === "TOP_PLACEMENT"
                        ? "bg-purple-100 text-purple-700"
                        : plan.adType === "EMAIL_BLAST"
                        ? "bg-blue-100 text-blue-700"
                        : "bg-green-100 text-green-700"
                    }`}>
                      {AD_TYPE_LABELS[plan.adType]}
                    </span>
                    {!plan.isActive && (
                      <span className="px-2 py-0.5 text-xs rounded font-medium bg-gray-100 text-gray-500">
                        Inactive
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-text-muted">
                    {plan.durationDays} day(s) · {plan.price.toLocaleString()} EGP
                    {plan._count && ` · ${t("planUsage", { count: plan._count.purchases })}`}
                    {plan.description && ` · ${plan.description}`}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => openEdit(plan)}
                    disabled={processingId === plan.id}
                    className="p-1.5 rounded-lg hover:bg-surface-muted text-text-muted hover:text-text"
                    title="Edit"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleToggle(plan.id, plan.isActive)}
                    disabled={processingId === plan.id}
                    className="p-1.5 rounded-lg hover:bg-surface-muted"
                    title={plan.isActive ? "Deactivate" : "Activate"}
                  >
                    {plan.isActive ? (
                      <ToggleRight className="w-5 h-5 text-green-600" />
                    ) : (
                      <ToggleLeft className="w-5 h-5 text-gray-400" />
                    )}
                  </button>
                  <button
                    onClick={() => handleDelete(plan.id)}
                    disabled={processingId === plan.id}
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
