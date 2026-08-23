"use client";

import { useEffect, useRef, useState } from "react";
import {
  Loader2,
  Plus,
  AlertCircle,
  Pencil,
  Trash2,
  X,
  CheckCircle2,
  Upload,
  MapPin,
} from "lucide-react";
import { useTranslations } from "next-intl";
import {
  listRecordingPlaces,
  createRecordingPlace,
  updateRecordingPlace,
  setRecordingPlaceActive,
  deleteRecordingPlace,
  importRecordingPlacesCsv,
  type RecordingPlaceView,
  type CsvPlaceRow,
} from "@/actions/recording-places";

interface PlaceForm {
  name: string;
  address: string;
  phone: string;
  whatsapp: string;
  email: string;
  latitude: string;
  longitude: string;
  facilities: string;
  partnershipOffer: string;
  discountPercent: string;
  isActive: boolean;
}

const emptyForm: PlaceForm = {
  name: "",
  address: "",
  phone: "",
  whatsapp: "",
  email: "",
  latitude: "",
  longitude: "",
  facilities: "",
  partnershipOffer: "",
  discountPercent: "",
  isActive: true,
};

export default function AdminRecordingPlacesPage() {
  const t = useTranslations("partnerAdmin");
  const rt = useTranslations("partnerAdmin.recordingPlaces");
  const [places, setPlaces] = useState<RecordingPlaceView[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<RecordingPlaceView | null>(null);
  const [form, setForm] = useState<PlaceForm>(emptyForm);
  const [saving, setSaving] = useState(false);

  const [showImport, setShowImport] = useState(false);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const reload = () => {
    listRecordingPlaces()
      .then(setPlaces)
      .catch((e) => setError(String(e)));
  };

  useEffect(() => {
    reload();
  }, []);

  const openNew = () => {
    setEditing(null);
    setForm(emptyForm);
    setShowForm(true);
  };

  const openEdit = (p: RecordingPlaceView) => {
    setEditing(p);
    setForm({
      name: p.name,
      address: p.address,
      phone: p.phone ?? "",
      whatsapp: p.whatsapp ?? "",
      email: p.email ?? "",
      latitude: p.latitude != null ? String(p.latitude) : "",
      longitude: p.longitude != null ? String(p.longitude) : "",
      facilities: p.facilities ?? "",
      partnershipOffer: p.partnershipOffer ?? "",
      discountPercent: p.discountPercent != null ? String(p.discountPercent) : "",
      isActive: p.isActive,
    });
    setShowForm(true);
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const input: Record<string, unknown> = {
        name: form.name,
        address: form.address,
        phone: form.phone || null,
        whatsapp: form.whatsapp || null,
        email: form.email || null,
        latitude: form.latitude ? parseFloat(form.latitude) : null,
        longitude: form.longitude ? parseFloat(form.longitude) : null,
        facilities: form.facilities || null,
        partnershipOffer: form.partnershipOffer || null,
        discountPercent: form.discountPercent ? parseFloat(form.discountPercent) : null,
        isActive: form.isActive,
        sortOrder: editing?.sortOrder ?? places?.length ?? 0,
      };

      if (editing) {
        const res = await updateRecordingPlace(editing.id, input);
        if (!res.ok) throw new Error(res.error);
      } else {
        const res = await createRecordingPlace(input);
        if (!res.ok) throw new Error(res.error);
      }
      setShowForm(false);
      reload();
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(false);
    }
  };

  // ─── CSV Import ─────────────────────────────────────

  const CSV_HEADERS = [
    "name",
    "address",
    "phone",
    "whatsapp",
    "email",
    "latitude",
    "longitude",
    "facilities",
    "partnershipoffer",
    "discountpercent",
  ];

  const NUMERIC_FIELDS = new Set(["latitude", "longitude", "discountpercent"]);

  function parseCsvLine(line: string): string[] {
    const result: string[] = [];
    let current = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (inQuotes) {
        if (ch === '"' && line[i + 1] === '"') {
          current += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          current += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === ",") {
          result.push(current.trim());
          current = "";
        } else {
          current += ch;
        }
      }
    }
    result.push(current.trim());
    return result;
  }

  const handleCsvImport = async (file: File) => {
    setImporting(true);
    setImportResult(null);
    setError(null);
    try {
      const text = await file.text();
      const lines = text.split(/\r?\n/).filter((l) => l.trim());
      if (lines.length < 2) {
        throw new Error(rt("csvNoData"));
      }

      const headerLine = parseCsvLine(lines[0]);
      const headerMap: Record<string, number> = {};
      headerLine.forEach((h, i) => {
        const key = h.toLowerCase().replace(/[^a-z0-9]/g, "");
        if (CSV_HEADERS.includes(key)) {
          headerMap[key] = i;
        }
      });

      if (headerMap["name"] == null || headerMap["address"] == null) {
        throw new Error(rt("csvMissingColumns"));
      }

      const rows: CsvPlaceRow[] = [];
      for (let i = 1; i < lines.length; i++) {
        const cells = parseCsvLine(lines[i]);
        const get = (key: string): string => {
          const idx = headerMap[key];
          if (idx == null || idx >= cells.length) return "";
          let val = cells[idx];
          val = val.replace(/^["']|["']$/g, "");
          return val;
        };
        const getNum = (key: string): number | undefined => {
          const raw = get(key);
          if (!raw) return undefined;
          const n = parseFloat(raw);
          return isNaN(n) ? undefined : n;
        };

        const row: CsvPlaceRow = {
          name: get("name"),
          address: get("address"),
        };
        if (get("phone")) row.phone = get("phone");
        if (get("whatsapp")) row.whatsapp = get("whatsapp");
        if (get("email")) row.email = get("email");
        if (getNum("latitude") != null) row.latitude = getNum("latitude");
        if (getNum("longitude") != null) row.longitude = getNum("longitude");
        if (get("facilities")) row.facilities = get("facilities");
        if (get("partnershipoffer")) row.partnershipOffer = get("partnershipoffer");
        if (getNum("discountpercent") != null) row.discountPercent = getNum("discountpercent");

        if (row.name?.trim() && row.address?.trim()) {
          rows.push(row);
        }
      }

      if (rows.length === 0) {
        throw new Error(rt("csvNoValidRows"));
      }

      const result = await importRecordingPlacesCsv(rows);
      if (!result.ok) throw new Error(result.error);

      setImportResult(rt("csvImported", { count: result.imported }));
      setShowImport(false);
      reload();
    } catch (e) {
      setError(String(e));
    } finally {
      setImporting(false);
    }
  };

  if (!places) {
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
          <h1 className="text-2xl font-bold text-text">{rt("title")}</h1>
          <p className="text-sm text-text-muted">{rt("subtitle")}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setImportResult(null);
              setShowImport(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium border border-border text-text rounded-lg hover:bg-surface-muted transition-colors"
          >
            <Upload className="w-4 h-4" />
            {rt("importCsv")}
          </button>
          <button
            onClick={openNew}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-primary text-white rounded-lg hover:bg-primary-light transition-colors"
          >
            <Plus className="w-4 h-4" />
            {rt("new")}
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-4 mb-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
          <AlertCircle className="w-5 h-5" />
          <span className="flex-1">{error}</span>
          <button onClick={() => setError(null)} className="underline text-xs">
            Dismiss
          </button>
        </div>
      )}

      {importResult && (
        <div className="flex items-center gap-2 p-4 mb-4 bg-green-50 border border-green-200 rounded-lg text-green-700">
          <CheckCircle2 className="w-5 h-5" />
          <span className="flex-1">{importResult}</span>
          <button onClick={() => setImportResult(null)} className="underline text-xs">
            Dismiss
          </button>
        </div>
      )}

      {places.length === 0 && (
        <p className="text-sm text-text-muted text-center py-16">{rt("empty")}</p>
      )}

      <div className="space-y-3">
        {places.map((p) => (
          <div key={p.id} className="bg-surface border border-border rounded-xl p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="font-semibold text-text">{p.name}</h3>
                  <span
                    className={`text-xs font-medium rounded-full px-2 py-0.5 ${
                      p.isActive
                        ? "text-accent bg-accent/10"
                        : "text-text-muted bg-surface-muted"
                    }`}
                  >
                    {p.isActive ? t("active") : t("inactive")}
                  </span>
                  {p.discountPercent != null && p.discountPercent > 0 && (
                    <span className="text-xs font-medium rounded-full px-2 py-0.5 text-primary bg-primary/10">
                      {p.discountPercent}%
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1 mt-1">
                  <MapPin className="w-3.5 h-3.5 text-text-muted shrink-0" />
                  <p className="text-sm text-text-muted truncate">{p.address}</p>
                </div>
                <div className="flex items-center gap-3 mt-1.5 text-xs text-text-muted flex-wrap">
                  {p.phone && <span>{p.phone}</span>}
                  {p.email && <span>{p.email}</span>}
                  {p.facilities && (
                    <span className="truncate max-w-xs" title={p.facilities}>
                      {p.facilities}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => openEdit(p)}
                  className="p-2 rounded-lg hover:bg-surface-muted transition-colors"
                  title={rt("edit")}
                >
                  <Pencil className="w-4 h-4 text-text-muted" />
                </button>
                <button
                  onClick={async () => {
                    await setRecordingPlaceActive(p.id, !p.isActive);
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
                    if (!window.confirm(rt("deleteConfirm"))) return;
                    const res = await deleteRecordingPlace(p.id);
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

      {/* Create / Edit Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 overflow-y-auto">
          <div className="bg-surface rounded-2xl border border-border w-full max-w-lg my-8 p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-text">
                {editing ? rt("edit") : rt("new")}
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
                <span className="text-xs font-medium text-text-muted">{rt("fieldName")}</span>
                <input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="mt-1 w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-text-muted">{rt("fieldAddress")}</span>
                <input
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                  className="mt-1 w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs font-medium text-text-muted">{rt("fieldPhone")}</span>
                  <input
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-text-muted">{rt("fieldWhatsapp")}</span>
                  <input
                    value={form.whatsapp}
                    onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary"
                  />
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-text-muted">{rt("fieldEmail")}</span>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="mt-1 w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-xs font-medium text-text-muted">{rt("fieldLat")}</span>
                  <input
                    type="number"
                    step="any"
                    value={form.latitude}
                    onChange={(e) => setForm({ ...form, latitude: e.target.value })}
                    placeholder="e.g. 30.0444"
                    className="mt-1 w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-text-muted">{rt("fieldLng")}</span>
                  <input
                    type="number"
                    step="any"
                    value={form.longitude}
                    onChange={(e) => setForm({ ...form, longitude: e.target.value })}
                    placeholder="e.g. 31.2357"
                    className="mt-1 w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary"
                  />
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-text-muted">{rt("fieldFacilities")}</span>
                <textarea
                  value={form.facilities}
                  onChange={(e) => setForm({ ...form, facilities: e.target.value })}
                  rows={2}
                  placeholder={rt("fieldFacilitiesHint")}
                  className="mt-1 w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary resize-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-text-muted">{rt("fieldPartnershipOffer")}</span>
                <textarea
                  value={form.partnershipOffer}
                  onChange={(e) => setForm({ ...form, partnershipOffer: e.target.value })}
                  rows={2}
                  className="mt-1 w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary resize-none"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-text-muted">{rt("fieldDiscount")}</span>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="1"
                  value={form.discountPercent}
                  onChange={(e) => setForm({ ...form, discountPercent: e.target.value })}
                  placeholder="0 - 100"
                  className="mt-1 w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary"
                />
              </label>

              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                  className="rounded border-border"
                />
                <span className="text-sm text-text">{rt("fieldActive")}</span>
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
                disabled={saving || !form.name.trim() || !form.address.trim()}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-primary text-white rounded-lg hover:bg-primary-light disabled:opacity-50 transition-colors"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {t("save")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CSV Import Modal */}
      {showImport && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 overflow-y-auto">
          <div className="bg-surface rounded-2xl border border-border w-full max-w-lg my-8 p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-text">{rt("importCsv")}</h2>
              <button
                onClick={() => setShowImport(false)}
                className="p-1.5 rounded-lg hover:bg-surface-muted"
              >
                <X className="w-4 h-4 text-text-muted" />
              </button>
            </div>

            <p className="text-sm text-text-muted mb-4">{rt("csvDescription")}</p>

            <div className="text-xs text-text-muted space-y-1 mb-4">
              <p className="font-medium">{rt("csvColumnsLabel")}</p>
              <p className="break-all">
                name, address, phone, whatsapp, email, latitude, longitude, facilities,
                partnershipOffer, discountPercent
              </p>
            </div>

            <input
              ref={fileRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleCsvImport(file);
                if (fileRef.current) fileRef.current.value = "";
              }}
            />

            <button
              onClick={() => fileRef.current?.click()}
              disabled={importing}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium border-2 border-dashed border-border rounded-xl hover:border-primary/50 hover:bg-surface-alt transition-colors"
            >
              {importing ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin text-primary" />
                  {rt("csvUploading")}
                </>
              ) : (
                <>
                  <Upload className="w-5 h-5 text-text-muted" />
                  {rt("csvChooseFile")}
                </>
              )}
            </button>

            <div className="flex items-center justify-end gap-2 mt-6">
              <button
                onClick={() => setShowImport(false)}
                className="px-4 py-2 text-sm font-medium text-text-muted hover:text-text transition-colors"
              >
                {t("cancel")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
