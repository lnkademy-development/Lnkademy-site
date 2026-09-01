"use client";

import { useEffect, useRef, useState } from "react";
import {
  Loader2,
  Plus,
  AlertCircle,
  Pencil,
  Trash2,
  Upload,
  CheckCircle2,
  X,
  Image as ImageIcon,
  Star,
  ListPlus,
  Package,
} from "lucide-react";
import { useTranslations } from "next-intl";
import {
  listPartners,
  createPartner,
  updatePartner,
  setPartnerActive,
  deletePartner,
  uploadPartnerLogo,
  getPartnerOffersForEdit,
  savePartnerOffers,
  type AdminPartnerView,
  type PartnerOfferEditRow,
} from "@/actions/partner-services";

type Mode = "API" | "MANUAL" | "DEEP_LINK";

interface PartnerForm {
  name: string;
  description: string;
  bio: string;
  keywordsCsv: string;
  portfolioCsv: string;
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
  bio: "",
  keywordsCsv: "",
  portfolioCsv: "",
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

function portfolioToCsv(portfolio: AdminPartnerView["portfolio"]): string {
  return (portfolio ?? [])
    .map((i) => [i.title, i.url ?? "", i.description ?? ""].join(" | "))
    .join("\n");
}

function csvToPortfolio(csv: string): Array<{ title: string; url?: string; description?: string }> {
  return csv
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line.split("|").map((s) => s.trim());
      const title = parts[0] ?? "";
      const url = parts[1] || undefined;
      const description = parts[2] || undefined;
      return { title, url, description };
    })
    .filter((i) => i.title);
}

function formToInput(f: PartnerForm) {
  return {
    name: f.name,
    description: f.description || undefined,
    bio: f.bio || undefined,
    keywords: f.keywordsCsv
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    portfolio: csvToPortfolio(f.portfolioCsv),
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
    integrationMode: "MANUAL",
    apiEndpointUrl: "",
    apiSharedSecret: undefined,
    isActive: f.isActive,
  };
}

interface OfferRow {
  serviceTypeId: string;
  serviceTypeName: string;
  serviceTypeActive: boolean;
  isActive: boolean;
  sortOrder: number;
  cost: string;
  description: string;
  deliveryNote: string;
  requestCount: number;
}

export default function AdminPartnerServicesPage() {
  const t = useTranslations("partnerAdmin");
  const [partners, setPartners] = useState<AdminPartnerView[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<AdminPartnerView | null>(null);
  const [form, setForm] = useState<PartnerForm>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [logoStatus, setLogoStatus] = useState<Record<string, string>>({});
  const fileRef = useRef<HTMLInputElement>(null);

  // Per-partner services editor state
  const [offersPartner, setOffersPartner] = useState<AdminPartnerView | null>(null);
  const [offerRows, setOfferRows] = useState<OfferRow[]>([]);
  const [offersSaving, setOffersSaving] = useState(false);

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
      bio: p.bio ?? "",
      keywordsCsv: (p.keywords ?? []).join(", "),
      portfolioCsv: portfolioToCsv(p.portfolio),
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

  const openOffers = async (p: AdminPartnerView) => {
    setError(null);
    setOffersPartner(p);
    setOfferRows([]);
    try {
      const res = await getPartnerOffersForEdit(p.id);
      setOfferRows(
        res.offers.map((o: PartnerOfferEditRow) => ({
          serviceTypeId: o.serviceTypeId,
          serviceTypeName: o.serviceTypeName,
          serviceTypeActive: o.serviceTypeActive,
          isActive: o.isActive,
          sortOrder: o.sortOrder,
          cost: o.cost != null ? String(o.cost) : "",
          description: o.description ?? "",
          deliveryNote: o.deliveryNote ?? "",
          requestCount: o.requestCount,
        })),
      );
    } catch (e) {
      setError(String(e));
      setOffersPartner(null);
    }
  };

  const updateOfferRow = (serviceTypeId: string, updates: Partial<OfferRow>) => {
    setOfferRows((prev) =>
      prev.map((r) => (r.serviceTypeId === serviceTypeId ? { ...r, ...updates } : r)),
    );
  };

  const saveOffers = async () => {
    if (!offersPartner) return;
    setOffersSaving(true);
    setError(null);
    try {
      const result = await savePartnerOffers(
        offersPartner.id,
        offerRows.map((r, i) => ({
          serviceTypeId: r.serviceTypeId,
          isActive: r.isActive,
          sortOrder: r.isActive ? offerRows.filter((x) => x.isActive).indexOf(r) : 0,
          cost: r.cost.trim() === "" ? null : parseFloat(r.cost),
          description: r.description || null,
          deliveryNote: r.deliveryNote || null,
        })),
      );
      if (!result.ok) throw new Error(result.error);
      setOffersPartner(null);
      reload();
    } catch (e) {
      setError(String(e));
    } finally {
      setOffersSaving(false);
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
          <span className="flex-1">{error}</span>
          <button onClick={() => setError(null)} className="underline text-xs">
            {t("cancel")}
          </button>
        </div>
      )}

      {partners.length === 0 && (
        <p className="text-sm text-text-muted text-center py-16">{t("empty")}</p>
      )}

      <div className="space-y-3">
        {partners.map((p) => {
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
                    {p.rating.count > 0 && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-yellow-600 bg-yellow-50 border border-yellow-200 rounded-full px-2 py-0.5">
                        <Star className="w-3 h-3 fill-yellow-500 text-yellow-500" />
                        {p.rating.average?.toFixed(1)}
                        <span className="text-text-muted">({p.rating.count})</span>
                      </span>
                    )}
                  </div>
                  {p.description && (
                    <p className="text-sm text-text-muted mt-1 line-clamp-2">{p.description}</p>
                  )}
                  <p className="text-xs text-text-muted mt-1.5">
                    {p.offers.length} {t("offers")} · {p.requestCount} {t("requestsLabel")}
                    {p.categoriesServed.length > 0 && ` · ${p.categoriesServed.join(", ")}`}
                    {p.keywords.length > 0 && (
                      <span className="ml-1 text-text-muted/70">
                        #{p.keywords.slice(0, 4).join(" #")}
                      </span>
                    )}
                  </p>
                  {p.offers.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {p.offers.slice(0, 4).map((o) => (
                        <span
                          key={o.serviceTypeId}
                          className="inline-flex items-center gap-1 text-xs font-medium text-text bg-surface-muted border border-border rounded-full px-2 py-0.5"
                        >
                          {o.name}
                          {o.cost != null && o.cost > 0 && (
                            <span className="text-primary font-semibold">{o.cost} EGP</span>
                          )}
                          {!o.isActive && (
                            <span className="text-text-muted">{t("inactive")}</span>
                          )}
                        </span>
                      ))}
                      {p.offers.length > 4 && (
                        <span className="inline-flex items-center text-xs text-text-muted">
                          +{p.offers.length - 4}
                        </span>
                      )}
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                  <button
                    onClick={() => void openOffers(p)}
                    className="p-2 rounded-lg hover:bg-surface-muted transition-colors"
                    title={t("manageServices")}
                  >
                    <ListPlus className="w-4 h-4 text-primary" />
                  </button>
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
              <label className="block">
                <span className="text-xs font-medium text-text-muted">
                  {t("fieldBio")}
                  <span className="text-text-muted/60 font-normal"> — {t("fieldBioHint")}</span>
                </span>
                <textarea
                  value={form.bio}
                  onChange={(e) => setForm({ ...form, bio: e.target.value })}
                  rows={3}
                  className="mt-1 w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary resize-none"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-text-muted">{t("fieldKeywords")}</span>
                <input
                  value={form.keywordsCsv}
                  onChange={(e) => setForm({ ...form, keywordsCsv: e.target.value })}
                  className="mt-1 w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary"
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
                <span className="text-xs font-medium text-text-muted">{t("fieldPortfolio")}</span>
                <textarea
                  value={form.portfolioCsv}
                  onChange={(e) => setForm({ ...form, portfolioCsv: e.target.value })}
                  rows={3}
                  placeholder="Title | URL | Description"
                  className="mt-1 w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary resize-none"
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
                <input
                  value={t("mode_MANUAL")}
                  readOnly
                  disabled
                  className="mt-1 w-full px-3 py-2 text-sm bg-surface-muted border border-border rounded-lg outline-none cursor-not-allowed text-text-muted"
                />
              </label>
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

      {offersPartner && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 overflow-y-auto">
          <div className="bg-surface rounded-2xl border border-border w-full max-w-3xl my-8 p-6">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-lg font-semibold text-text">
                <span className="inline-flex items-center gap-2">
                  <Package className="w-5 h-5 text-primary" />
                  {t("offersEditorTitle", { name: offersPartner.name })}
                </span>
              </h2>
              <button
                onClick={() => setOffersPartner(null)}
                className="p-1.5 rounded-lg hover:bg-surface-muted"
              >
                <X className="w-4 h-4 text-text-muted" />
              </button>
            </div>
            <p className="text-xs text-text-muted mb-4">{t("offerHint")}</p>

            {offerRows.length === 0 ? (
              <p className="text-sm text-text-muted text-center py-10">{t("offerNoneCatalog")}</p>
            ) : (
              <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-1">
                {offerRows.map((row) => (
                  <div
                    key={row.serviceTypeId}
                    className={`rounded-lg border p-3 transition-colors ${
                      row.isActive
                        ? "border-primary bg-primary/5"
                        : "border-border bg-surface-muted opacity-80"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <label className="flex items-center gap-2 min-w-0 flex-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={row.isActive}
                          onChange={(e) =>
                            updateOfferRow(row.serviceTypeId, { isActive: e.target.checked })
                          }
                          disabled={!row.serviceTypeActive}
                          className="rounded border-border shrink-0"
                        />
                        <span className="text-sm font-medium text-text truncate">
                          {row.serviceTypeName}
                          {!row.serviceTypeActive && (
                            <span className="text-text-muted font-normal"> ({t("inactive")})</span>
                          )}
                        </span>
                      </label>
                      <span className="text-xs text-text-muted shrink-0">
                        {row.requestCount} {t("offerRequests")}
                      </span>
                    </div>
                    {row.isActive && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-3">
                        <label className="block">
                          <span className="text-[10px] font-medium uppercase tracking-wide text-text-muted">
                            {t("offerPrice")}
                          </span>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={row.cost}
                            placeholder={t("offerPricePlaceholder")}
                            onChange={(e) =>
                              updateOfferRow(row.serviceTypeId, { cost: e.target.value })
                            }
                            className="mt-1 w-full px-3 py-2 text-sm bg-surface border border-border rounded-lg outline-none focus:border-primary"
                          />
                        </label>
                        <label className="block col-span-1 sm:col-span-2">
                          <span className="text-[10px] font-medium uppercase tracking-wide text-text-muted">
                            {t("offerDescription")}
                          </span>
                          <input
                            value={row.description}
                            onChange={(e) =>
                              updateOfferRow(row.serviceTypeId, { description: e.target.value })
                            }
                            className="mt-1 w-full px-3 py-2 text-sm bg-surface border border-border rounded-lg outline-none focus:border-primary"
                          />
                        </label>
                        <label className="block col-span-1 sm:col-span-3">
                          <span className="text-[10px] font-medium uppercase tracking-wide text-text-muted">
                            {t("offerDeliveryNote")}
                          </span>
                          <input
                            value={row.deliveryNote}
                            onChange={(e) =>
                              updateOfferRow(row.serviceTypeId, {
                                deliveryNote: e.target.value,
                              })
                            }
                            className="mt-1 w-full px-3 py-2 text-sm bg-surface border border-border rounded-lg outline-none focus:border-primary"
                          />
                        </label>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 mt-6">
              <button
                onClick={() => setOffersPartner(null)}
                className="px-4 py-2 text-sm font-medium text-text-muted hover:text-text transition-colors"
              >
                {t("cancel")}
              </button>
              <button
                onClick={() => void saveOffers()}
                disabled={offersSaving || offerRows.length === 0}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-primary text-white rounded-lg hover:bg-primary-light disabled:opacity-50 transition-colors"
              >
                {offersSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                {t("offerSave")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
