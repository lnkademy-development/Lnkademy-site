"use client";

import { useEffect, useRef, useState } from "react";
import {
  Loader2,
  Plus,
  AlertCircle,
  Pencil,
  Trash2,
  Upload,
  TestTube2,
  CheckCircle2,
  X,
  Image as ImageIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import {
  listPartners,
  createPartner,
  updatePartner,
  setPartnerActive,
  deletePartner,
  uploadPartnerLogo,
  testPartnerIntegration,
  type AdminPartnerView,
  type IntegrationTestResult,
} from "@/actions/partner-services";

type Mode = "API" | "MANUAL" | "DEEP_LINK";

interface PartnerForm {
  name: string;
  description: string;
  websiteUrl: string;
  contactName: string;
  contactEmail: string;
  categoriesServed: string;
  slaText: string;
  averageTurnaroundDays: string;
  integrationMode: Mode;
  apiEndpointUrl: string;
  apiSharedSecret: string;
  isActive: boolean;
}

const emptyForm: PartnerForm = {
  name: "",
  description: "",
  websiteUrl: "",
  contactName: "",
  contactEmail: "",
  categoriesServed: "",
  slaText: "",
  averageTurnaroundDays: "",
  integrationMode: "MANUAL",
  apiEndpointUrl: "",
  apiSharedSecret: "",
  isActive: true,
};

function formToInput(f: PartnerForm) {
  return {
    name: f.name,
    description: f.description || undefined,
    websiteUrl: f.websiteUrl || "",
    contactName: f.contactName || undefined,
    contactEmail: f.contactEmail || "",
    categoriesServed: f.categoriesServed
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    slaText: f.slaText || undefined,
    averageTurnaroundDays: f.averageTurnaroundDays
      ? Number(f.averageTurnaroundDays)
      : null,
    integrationMode: f.integrationMode,
    apiEndpointUrl: f.apiEndpointUrl || "",
    apiSharedSecret: f.apiSharedSecret === "" ? undefined : f.apiSharedSecret,
    isActive: f.isActive,
  };
}

export default function AdminPartnerServicesPage() {
  const t = useTranslations("partnerAdmin");
  const [partners, setPartners] = useState<AdminPartnerView[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<AdminPartnerView | null>(null);
  const [form, setForm] = useState<PartnerForm>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [testResult, setTestResult] = useState<Record<string, IntegrationTestResult>>({});
  const [testingId, setTestingId] = useState<string | null>(null);
  const [logoStatus, setLogoStatus] = useState<Record<string, string>>({});
  const fileRef = useRef<HTMLInputElement>(null);

  const reload = () => {
    listPartners().then(setPartners).catch((e) => setError(String(e)));
  };

  useEffect(reload, []);

  const openNew = () => {
    setEditing(null);
    setForm(emptyForm);
    setShowForm(true);
  };

  const openEdit = (p: AdminPartnerView) => {
    setEditing(p);
    setForm({
      name: p.name,
      description: p.description ?? "",
      websiteUrl: p.websiteUrl ?? "",
      contactName: p.contactName ?? "",
      contactEmail: p.contactEmail ?? "",
      categoriesServed: (p.categoriesServed ?? []).join(", "),
      slaText: p.slaText ?? "",
      averageTurnaroundDays: p.averageTurnaroundDays ? String(p.averageTurnaroundDays) : "",
      integrationMode: p.integrationMode,
      apiEndpointUrl: p.apiEndpointUrl ?? "",
      apiSharedSecret: "",
      isActive: p.isActive,
    });
    setShowForm(true);
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const input = formToInput(form);
      if (editing) {
        await updatePartner(editing.id, input);
      } else {
        await createPartner(input);
      }
      setShowForm(false);
      reload();
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(false);
    }
  };

  const handleLogo = async (id: string, file: File) => {
    setLogoStatus((s) => ({ ...s, [id]: "uploading" }));
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result ?? "");
        resolve(result.split(",")[1] ?? "");
      };
      reader.onerror = () => reject(new Error("READ_ERROR"));
      reader.readAsDataURL(file);
    });
    const res = await uploadPartnerLogo(id, {
      data: dataUrl,
      contentType: file.type,
    });
    setLogoStatus((s) => ({ ...s, [id]: res.ok ? "done" : "failed" }));
    if (res.ok) reload();
    setTimeout(() => {
      setLogoStatus((s) => ({ ...s, [id]: "" }));
    }, 2000);
  };

  const handleTest = async (id: string) => {
    setTestingId(id);
    try {
      const result = await testPartnerIntegration(id);
      setTestResult((r) => ({ ...r, [id]: result }));
    } catch (e) {
      setError(String(e));
    } finally {
      setTestingId(null);
    }
  };

  if (!partners) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6 gap-3">
        <div>
          <h1 className="text-2xl font-bold text-text">{t("title")}</h1>
          <p className="text-sm text-text-muted">{t("subtitle")}</p>
        </div>
        <button
          onClick={openNew}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-primary text-white rounded-lg hover:bg-primary-light transition-colors"
        >
          <Plus className="w-4 h-4" />
          {t("newPartner")}
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-4 mb-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
          <AlertCircle className="w-5 h-5" />
          {error}
        </div>
      )}

      {partners.length === 0 && (
        <p className="text-sm text-text-muted text-center py-16">{t("empty")}</p>
      )}

      <div className="space-y-3">
        {partners.map((p) => {
          const result = testResult[p.id];
          const logo = logoStatus[p.id];
          return (
            <div key={p.id} className="bg-surface border border-border rounded-xl p-4">
              <div className="flex items-start gap-4">
                {p.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={p.logoUrl}
                    alt={p.name}
                    className="w-12 h-12 rounded-lg object-cover bg-surface-muted"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-lg bg-surface-muted flex items-center justify-center">
                    <ImageIcon className="w-5 h-5 text-text-muted" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-semibold text-text">{p.name}</h3>
                    <span className="text-xs font-medium text-primary bg-primary/10 rounded-full px-2 py-0.5">
                      {t(`mode_${p.integrationMode}` as never)}
                    </span>
                    <span
                      className={`text-xs font-medium rounded-full px-2 py-0.5 ${
                        p.isActive
                          ? "text-accent bg-accent/10"
                          : "text-text-muted bg-surface-muted"
                      }`}
                    >
                      {p.isActive ? t("active") : t("inactive")}
                    </span>
                  </div>
                  {p.description && (
                    <p className="text-sm text-text-muted mt-1 line-clamp-2">{p.description}</p>
                  )}
                  <p className="text-xs text-text-muted mt-1.5">
                    {p.offers.length} {t("offers")} · {p.requestCount} {t("requests")}
                    {p.categoriesServed.length > 0 && ` · ${p.categoriesServed.join(", ")}`}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => fileRef.current?.click()}
                    className="p-2 rounded-lg hover:bg-surface-muted transition-colors"
                    title={t("uploadLogo")}
                  >
                    <Upload className="w-4 h-4 text-text-muted" />
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleLogo(p.id, f);
                      e.target.value = "";
                    }}
                  />
                  <button
                    onClick={() => void handleTest(p.id)}
                    disabled={testingId === p.id}
                    className="p-2 rounded-lg hover:bg-surface-muted transition-colors disabled:opacity-50"
                    title={t("testIntegration")}
                  >
                    {testingId === p.id ? (
                      <Loader2 className="w-4 h-4 animate-spin text-text-muted" />
                    ) : (
                      <TestTube2 className="w-4 h-4 text-text-muted" />
                    )}
                  </button>
                  <button
                    onClick={() => openEdit(p)}
                    className="p-2 rounded-lg hover:bg-surface-muted transition-colors"
                    title={t("editPartner")}
                  >
                    <Pencil className="w-4 h-4 text-text-muted" />
                  </button>
                  <button
                    onClick={async () => {
                      await setPartnerActive(p.id, !p.isActive);
                      reload();
                    }}
                    className="p-2 rounded-lg hover:bg-surface-muted transition-colors"
                    title={p.isActive ? t("inactive") : t("active")}
                  >
                    <CheckCircle2
                      className={`w-4 h-4 ${p.isActive ? "text-accent" : "text-text-muted"}`}
                    />
                  </button>
                  <button
                    onClick={async () => {
                      if (!window.confirm(t("deleteConfirm"))) return;
                      const res = await deletePartner(p.id);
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

              {logo === "done" && (
                <p className="mt-2 text-xs text-accent">{t("logoUploaded")}</p>
              )}
              {logo === "failed" && (
                <p className="mt-2 text-xs text-red-500">{t("generalError")}</p>
              )}
              {logo === "uploading" && (
                <p className="mt-2 text-xs text-text-muted">{t("uploadLogoHint")}</p>
              )}

              {result && (
                <div
                  className={`mt-3 flex items-start gap-2 p-3 rounded-lg text-sm ${
                    result.ok
                      ? "bg-accent/10 border border-accent/30 text-text"
                      : "bg-red-50 border border-red-200 text-red-700"
                  }`}
                >
                  {result.ok ? (
                    <CheckCircle2 className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  )}
                  <div>
                    <p className="font-medium">
                      {result.ok ? t("testOk") : t("testFail")}
                    </p>
                    {result.externalReferenceId && (
                      <p className="font-mono text-xs">{result.externalReferenceId}</p>
                    )}
                    {result.externalStatus && (
                      <p className="text-xs opacity-80">{result.externalStatus}</p>
                    )}
                    <p className="text-xs opacity-80">{result.note}</p>
                    {result.error && <p className="text-xs opacity-80">{result.error}</p>}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 overflow-y-auto">
          <div className="bg-surface rounded-2xl border border-border w-full max-w-xl my-8 p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-text">
                {editing ? t("editPartner") : t("newPartner")}
              </h2>
              <button onClick={() => setShowForm(false)} className="p-1.5 rounded-lg hover:bg-surface-muted">
                <X className="w-4 h-4 text-text-muted" />
              </button>
            </div>

            <div className="space-y-3">
              <label className="block">
                <span className="text-xs font-medium text-text-muted">{t("fieldName")}</span>
                <input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="mt-1 w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-text-muted">{t("fieldDescription")}</span>
                <textarea
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  rows={2}
                  className="mt-1 w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary resize-none"
                />
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs font-medium text-text-muted">{t("fieldWebsite")}</span>
                  <input
                    value={form.websiteUrl}
                    onChange={(e) => setForm({ ...form, websiteUrl: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-text-muted">{t("fieldContactName")}</span>
                  <input
                    value={form.contactName}
                    onChange={(e) => setForm({ ...form, contactName: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-text-muted">{t("fieldContactEmail")}</span>
                  <input
                    type="email"
                    value={form.contactEmail}
                    onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-text-muted">{t("fieldTurnaround")}</span>
                  <input
                    type="number"
                    min={1}
                    value={form.averageTurnaroundDays}
                    onChange={(e) => setForm({ ...form, averageTurnaroundDays: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary"
                  />
                </label>
              </div>
              <label className="block">
                <span className="text-xs font-medium text-text-muted">{t("fieldCategories")}</span>
                <input
                  value={form.categoriesServed}
                  onChange={(e) => setForm({ ...form, categoriesServed: e.target.value })}
                  className="mt-1 w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-text-muted">{t("fieldSla")}</span>
                <input
                  value={form.slaText}
                  onChange={(e) => setForm({ ...form, slaText: e.target.value })}
                  className="mt-1 w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-text-muted">{t("fieldMode")}</span>
                <select
                  value={form.integrationMode}
                  onChange={(e) =>
                    setForm({ ...form, integrationMode: e.target.value as Mode })
                  }
                  className="mt-1 w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary"
                >
                  {(["API", "MANUAL", "DEEP_LINK"] as const).map((m) => (
                    <option key={m} value={m}>
                      {t(`mode_${m}` as never)}
                    </option>
                  ))}
                </select>
              </label>
              {form.integrationMode === "API" && (
                <>
                  <label className="block">
                    <span className="text-xs font-medium text-text-muted">{t("fieldEndpoint")}</span>
                    <input
                      value={form.apiEndpointUrl}
                      onChange={(e) => setForm({ ...form, apiEndpointUrl: e.target.value })}
                      className="mt-1 w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary"
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-medium text-text-muted">{t("fieldSecret")}</span>
                    <input
                      type="password"
                      value={form.apiSharedSecret}
                      onChange={(e) => setForm({ ...form, apiSharedSecret: e.target.value })}
                      className="mt-1 w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary"
                    />
                  </label>
                </>
              )}
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                  className="rounded border-border"
                />
                <span className="text-sm text-text">{t("fieldActive")}</span>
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
                disabled={saving || !form.name.trim()}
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
