"use client";

import { useEffect, useState } from "react";
import {
  Loader2,
  Plus,
  AlertCircle,
  Pencil,
  Trash2,
  X,
  CheckCircle2,
} from "lucide-react";
import { useTranslations } from "next-intl";
import {
  listServiceTypes,
  createServiceType,
  updateServiceType,
  setServiceTypeActive,
  deleteServiceType,
  listPartners,
  type AdminServiceTypeView,
  type AdminPartnerView,
} from "@/actions/partner-services";

interface ServiceForm {
  name: string;
  description: string;
  pricingInfo: string;
  deliveryNote: string;
  isActive: boolean;
  partnerIds: string[];
}

const emptyForm: ServiceForm = {
  name: "",
  description: "",
  pricingInfo: "",
  deliveryNote: "",
  isActive: true,
  partnerIds: [],
};

export default function AdminServiceTypesPage() {
  const t = useTranslations("partnerAdmin");
  const st = useTranslations("partnerAdmin.serviceTypes");
  const [services, setServices] = useState<AdminServiceTypeView[] | null>(null);
  const [partners, setPartners] = useState<AdminPartnerView[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<AdminServiceTypeView | null>(null);
  const [form, setForm] = useState<ServiceForm>(emptyForm);
  const [saving, setSaving] = useState(false);

  const reload = () => {
    listServiceTypes()
      .then(setServices)
      .catch((e) => setError(String(e)));
  };

  useEffect(() => {
    listPartners()
      .then(setPartners)
      .catch((e) => setError(String(e)));
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openNew = () => {
    setEditing(null);
    setForm(emptyForm);
    setShowForm(true);
  };

  const openEdit = (s: AdminServiceTypeView) => {
    setEditing(s);
    setForm({
      name: s.name,
      description: s.description ?? "",
      pricingInfo: s.pricingInfo ?? "",
      deliveryNote: s.deliveryNote ?? "",
      isActive: s.isActive,
      partnerIds: s.partners.map((p) => p.id),
    });
    setShowForm(true);
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const input = {
        name: form.name,
        description: form.description || undefined,
        pricingInfo: form.pricingInfo || undefined,
        deliveryNote: form.deliveryNote || undefined,
        isActive: form.isActive,
        partnerIds: form.partnerIds,
      };
      if (editing) {
        await updateServiceType(editing.id, input);
      } else {
        await createServiceType(input);
      }
      setShowForm(false);
      reload();
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(false);
    }
  };

  const togglePartner = (id: string) => {
    setForm((f) => ({
      ...f,
      partnerIds: f.partnerIds.includes(id)
        ? f.partnerIds.filter((x) => x !== id)
        : [...f.partnerIds, id],
    }));
  };

  if (!services) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6 gap-3">
        <div>
          <h1 className="text-2xl font-bold text-text">{st("title")}</h1>
          <p className="text-sm text-text-muted">{st("subtitle")}</p>
        </div>
        <button
          onClick={openNew}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-primary text-white rounded-lg hover:bg-primary-light transition-colors"
        >
          <Plus className="w-4 h-4" />
          {st("new")}
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-4 mb-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
          <AlertCircle className="w-5 h-5" />
          {error}
        </div>
      )}

      {services.length === 0 && (
        <p className="text-sm text-text-muted text-center py-16">{st("empty")}</p>
      )}

      <div className="space-y-3">
        {services.map((s) => (
          <div key={s.id} className="bg-surface border border-border rounded-xl p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-semibold text-text">{s.name}</h3>
                  <span
                    className={`text-xs font-medium rounded-full px-2 py-0.5 ${
                      s.isActive
                        ? "text-accent bg-accent/10"
                        : "text-text-muted bg-surface-muted"
                    }`}
                  >
                    {s.isActive ? t("active") : t("inactive")}
                  </span>
                </div>
                {s.description && (
                  <p className="text-sm text-text-muted mt-1 line-clamp-2">{s.description}</p>
                )}
                <p className="text-xs text-text-muted mt-1.5">
                  {s.partners.map((p) => p.name).join(", ") || "—"} · {s.requestCount}{" "}
                  {t("requests")}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => openEdit(s)}
                  className="p-2 rounded-lg hover:bg-surface-muted transition-colors"
                  title={st("edit")}
                >
                  <Pencil className="w-4 h-4 text-text-muted" />
                </button>
                <button
                  onClick={async () => {
                    await setServiceTypeActive(s.id, !s.isActive);
                    reload();
                  }}
                  className="p-2 rounded-lg hover:bg-surface-muted transition-colors"
                  title={s.isActive ? t("inactive") : t("active")}
                >
                  <CheckCircle2
                    className={`w-4 h-4 ${s.isActive ? "text-accent" : "text-text-muted"}`}
                  />
                </button>
                <button
                  onClick={async () => {
                    if (!window.confirm(st("deleteConfirm"))) return;
                    const res = await deleteServiceType(s.id);
                    if (!res.ok) setError(res.error);
                    reload();
                  }}
                  className="p-2 rounded-lg hover:bg-red-50 transition-colors"
                  title={t("delete")}
                >
                  <Trash2 className="w-4 h-4 text-red-500" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 overflow-y-auto">
          <div className="bg-surface rounded-2xl border border-border w-full max-w-lg my-8 p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-text">
                {editing ? st("edit") : st("new")}
              </h2>
              <button
                onClick={() => setShowForm(false)}
                className="p-1.5 rounded-lg hover:bg-surface-muted"
              >
                <X className="w-4 h-4 text-text-muted" />
              </button>
            </div>

            <div className="space-y-3">
              <label className="block">
                <span className="text-xs font-medium text-text-muted">{st("fieldName")}</span>
                <input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="mt-1 w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-text-muted">
                  {st("fieldDescription")}
                </span>
                <textarea
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  rows={2}
                  className="mt-1 w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary resize-none"
                />
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs font-medium text-text-muted">
                    {st("fieldPricing")}
                  </span>
                  <input
                    value={form.pricingInfo}
                    onChange={(e) => setForm({ ...form, pricingInfo: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-text-muted">
                    {st("fieldDelivery")}
                  </span>
                  <input
                    value={form.deliveryNote}
                    onChange={(e) => setForm({ ...form, deliveryNote: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary"
                  />
                </label>
              </div>

              <div>
                <span className="text-xs font-medium text-text-muted">{st("fieldPartners")}</span>
                <p className="text-xs text-text-muted mb-2">{st("fieldPartnersHint")}</p>
                <div className="space-y-1.5 max-h-56 overflow-y-auto">
                  {partners.map((p) => {
                    const checked = form.partnerIds.includes(p.id);
                    return (
                      <label
                        key={p.id}
                        className={`flex items-center gap-2 p-2.5 rounded-lg border transition-colors cursor-pointer ${
                          checked
                            ? "border-primary bg-primary/5"
                            : "border-border hover:border-primary/40"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => togglePartner(p.id)}
                          className="rounded border-border"
                        />
                        <span className="text-sm text-text">{p.name}</span>
                        <span className="ml-auto text-xs text-text-muted">
                          {p.isActive ? t("active") : t("inactive")}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                  className="rounded border-border"
                />
                <span className="text-sm text-text">{st("fieldActive")}</span>
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 mt-6">
              <button
                onClick={() => setShowForm(false)}
                className="px-4 py-2 text-sm font-medium text-text-muted hover:text-text transition-colors"
              >
                {t("cancel")}
              </button>
              <button
                onClick={() => void handleSave()}
                disabled={saving || !form.name.trim() || form.partnerIds.length === 0}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-primary text-white rounded-lg hover:bg-primary-light disabled:opacity-50 transition-colors"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {t("save")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
