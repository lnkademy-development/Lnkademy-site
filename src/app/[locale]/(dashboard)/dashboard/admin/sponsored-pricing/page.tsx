"use client";

import { useEffect, useState } from "react";
import {
  Megaphone,
  Loader2,
  Save,
  Plus,
  Trash2,
} from "lucide-react";
import { listSponsoredRates, updateSponsoredRate } from "@/actions/sponsored";
import { useTranslations } from "next-intl";

interface SponsoredRate {
  id: string;
  sectionKey: string;
  pricePerDay: number;
  isActive: boolean;
  updatedAt: Date;
}

export default function AdminSponsoredPricingPage() {
  const t = useTranslations("dashboard.admin");
  const [rates, setRates] = useState<SponsoredRate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);

  const [newSection, setNewSection] = useState("");
  const [newPrice, setNewPrice] = useState("");

  const load = async () => {
    try {
      const data = await listSponsoredRates();
      setRates(data.map((r: Record<string, unknown>) => ({
        ...r,
        pricePerDay: Number(r.pricePerDay),
      })) as unknown as SponsoredRate[]);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSave = async (rate: SponsoredRate) => {
    setSaving(rate.id);
    try {
      await updateSponsoredRate({
        sectionKey: rate.sectionKey,
        pricePerDay: rate.pricePerDay,
        isActive: rate.isActive,
      });
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(null);
    }
  };

  const handleToggle = async (rate: SponsoredRate) => {
    setSaving(rate.id);
    try {
      await updateSponsoredRate({
        sectionKey: rate.sectionKey,
        pricePerDay: rate.pricePerDay,
        isActive: !rate.isActive,
      });
      await load();
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(null);
    }
  };

  const handleAdd = async () => {
    if (!newSection || !newPrice) return;
    try {
      await updateSponsoredRate({
        sectionKey: newSection,
        pricePerDay: Number(newPrice),
        isActive: true,
      });
      setNewSection("");
      setNewPrice("");
      await load();
    } catch (e) {
      setError(String(e));
    }
  };

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <Megaphone className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-text">{t("sponsoredTitle")}</h1>
          <p className="text-sm text-text-muted">{t("sponsoredSubtitle")}</p>
        </div>
      </div>

      {error && (
        <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
          <button onClick={() => setError(null)} className="ml-2 underline">{t("dismiss")}</button>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : (
        <>
          <div className="bg-surface border border-border rounded-lg p-6 mb-6">
            <h2 className="font-semibold text-text mb-4">{t("addNewRate")}</h2>
            <div className="flex items-end gap-4">
              <div className="flex-1">
                <label className="block text-sm text-text-muted mb-1">{t("sectionKey")}</label>
                <input
                  type="text"
                  value={newSection}
                  onChange={(e) => setNewSection(e.target.value)}
                  placeholder={t("placeholderSectionKey")}
                  className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
                />
              </div>
              <div className="w-40">
                <label className="block text-sm text-text-muted mb-1">{t("pricePerDay")}</label>
                <input
                  type="number"
                  value={newPrice}
                  onChange={(e) => setNewPrice(e.target.value)}
                  placeholder={t("placeholderPrice")}
                  className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
                />
              </div>
              <button
                onClick={handleAdd}
                disabled={!newSection || !newPrice}
                className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
                {t("add")}
              </button>
            </div>
          </div>

          {rates.length === 0 ? (
            <div className="text-center py-20">
              <Megaphone className="w-12 h-12 text-text-muted mx-auto mb-3" />
              <p className="text-text-muted">{t("noRateCards")}</p>
            </div>
          ) : (
            <div className="space-y-3">
              {rates.map((rate) => (
                <RateRow
                  key={rate.id}
                  rate={rate}
                  saving={saving === rate.id}
                  onSave={handleSave}
                  onToggle={handleToggle}
                  onChange={(updated) =>
                    setRates((prev) => prev.map((r) => (r.id === rate.id ? updated : r)))
                  }
                  t={t}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function RateRow({
  rate,
  saving,
  onSave,
  onToggle,
  onChange,
  t,
}: {
  rate: SponsoredRate;
  saving: boolean;
  onSave: (rate: SponsoredRate) => void;
  onToggle: (rate: SponsoredRate) => void;
  onChange: (rate: SponsoredRate) => void;
  t: (key: string) => string;
}) {
  return (
    <div className="bg-surface border border-border rounded-lg p-4">
      <div className="flex items-center gap-4">
        <div className="flex-1">
          <p className="font-mono font-medium text-text">{rate.sectionKey}</p>
        </div>
        <div className="w-40">
          <input
            type="number"
            value={rate.pricePerDay}
            onChange={(e) => onChange({ ...rate, pricePerDay: Number(e.target.value) })}
            className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
          />
        </div>
        <span className="text-sm text-text-muted">EGP/day</span>
        <button
          onClick={() => onToggle(rate)}
          disabled={saving}
          className={`px-3 py-1.5 text-xs rounded-lg font-medium ${
            rate.isActive
              ? "bg-green-100 text-green-700 hover:bg-green-200"
              : "bg-gray-100 text-gray-500 hover:bg-gray-200"
          }`}
        >
          {rate.isActive ? t("active") : t("inactive")}
        </button>
        <button
          onClick={() => onSave(rate)}
          disabled={saving}
          className="flex items-center gap-1 px-3 py-1.5 bg-primary text-white rounded-lg text-xs font-medium hover:bg-primary/90 disabled:opacity-50"
        >
          {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Save className="w-3 h-3" />}
          {t("save")}
        </button>
      </div>
    </div>
  );
}
