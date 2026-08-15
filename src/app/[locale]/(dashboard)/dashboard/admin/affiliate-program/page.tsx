"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Settings2, Loader2, Save, Check } from "lucide-react";
import { getAffiliateProgramConfig, updateAffiliateProgramConfig } from "@/actions/affiliate";

export default function AffiliateProgramPage() {
  const t = useTranslations("dashboard.admin");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enabled, setEnabled] = useState(true);
  const [windowDays, setWindowDays] = useState(7);
  const [rate, setRate] = useState(0.05);

  useEffect(() => {
    getAffiliateProgramConfig()
      .then((cfg) => {
        setEnabled(cfg.enabled);
        setWindowDays(cfg.windowDays);
        setRate(cfg.rate);
      })
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      await updateAffiliateProgramConfig({ enabled, windowDays, rate });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      setError(String(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <Settings2 className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-text">{t("affiliateProgramTitle")}</h1>
          <p className="text-sm text-text-muted">{t("affiliateProgramSubtitle")}</p>
        </div>
      </div>

      {error && (
        <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">{error}</div>
      )}

      <form onSubmit={handleSave} className="space-y-6">
        <div className="bg-surface border border-border rounded-2xl p-6 space-y-6">
          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <p className="font-medium text-text">{t("affiliateProgramEnabled")}</p>
              <p className="text-sm text-text-muted">{t("affiliateProgramEnabledHint")}</p>
            </div>
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              className="w-10 h-6 accent-primary"
            />
          </label>

          <div>
            <label className="block text-sm font-medium text-text mb-1">
              {t("affiliateWindowDays")}
            </label>
            <input
              type="number"
              min={1}
              max={365}
              value={windowDays}
              onChange={(e) => setWindowDays(parseInt(e.target.value, 10) || 7)}
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary"
            />
            <p className="text-xs text-text-muted mt-1">{t("affiliateWindowDaysHint")}</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-text mb-1">
              {t("affiliateRate")} ({Math.round(rate * 100)}%)
            </label>
            <input
              type="number"
              min={0}
              max={1}
              step={0.01}
              value={rate}
              onChange={(e) => {
                const v = parseFloat(e.target.value);
                setRate(Number.isNaN(v) ? 0 : Math.min(1, Math.max(0, v)));
              }}
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary"
            />
            <p className="text-xs text-text-muted mt-1">{t("affiliateRateHint")}</p>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="flex items-center gap-2 px-6 py-3 bg-primary text-white rounded-xl font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : saved ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
          {saving ? t("saving") : saved ? t("saved") : t("saveChanges")}
        </button>
      </form>
    </div>
  );
}
