"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { ToggleLeft, Loader2, Check } from "lucide-react";
import { listFeatureFlags, updateFeatureFlag } from "@/actions/feature-flags";

interface FeatureFlagState {
  key: string;
  label: string;
  description: string;
  enabled: boolean;
  defaultValue: boolean;
  updatedAt: Date | null;
}

export default function FeatureFlagsPage() {
  const t = useTranslations("dashboard.admin");
  const [flags, setFlags] = useState<FeatureFlagState[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [togglingKey, setTogglingKey] = useState<string | null>(null);
  const [updatedKey, setUpdatedKey] = useState<string | null>(null);

  const load = async () => {
    try {
      const data = await listFeatureFlags();
      setFlags(data);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleToggle = async (flag: FeatureFlagState, enabled: boolean) => {
    setTogglingKey(flag.key);
    setError(null);
    try {
      await updateFeatureFlag({ key: flag.key, enabled });
      setUpdatedKey(flag.key);
      setTimeout(() => setUpdatedKey(null), 2000);
      await load();
    } catch (e) {
      setError(String(e));
    } finally {
      setTogglingKey(null);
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
        <ToggleLeft className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-text">{t("featureFlagsTitle")}</h1>
          <p className="text-sm text-text-muted">{t("featureFlagsSubtitle")}</p>
        </div>
      </div>

      {error && (
        <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
          <button onClick={() => setError(null)} className="ml-2 underline">dismiss</button>
        </div>
      )}

      <div className="space-y-4">
        {flags.map((flag) => (
          <div key={flag.key} className="bg-surface border border-border rounded-2xl p-6">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="font-medium text-text">{flag.label}</p>
                  {flag.enabled === flag.defaultValue && (
                    <span className="px-2 py-0.5 text-[10px] rounded bg-surface-muted text-text-muted font-medium">
                      {t("featureFlagsDefaultBadge")}
                    </span>
                  )}
                </div>
                <p className="text-sm text-text-muted mt-1">{flag.description}</p>
                <p className="text-xs text-text-muted mt-2">
                  <code className="bg-surface-muted px-1 rounded">{flag.key}</code>
                  {flag.updatedAt && (
                    <span className="ml-2">
                      Updated {new Date(flag.updatedAt).toLocaleDateString()}
                    </span>
                  )}
                </p>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                {togglingKey === flag.key ? (
                  <Loader2 className="w-5 h-5 animate-spin text-primary" />
                ) : updatedKey === flag.key ? (
                  <Check className="w-5 h-5 text-success" />
                ) : null}
                <label className="flex items-center gap-2 cursor-pointer">
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                      flag.enabled ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"
                    }`}
                  >
                    {flag.enabled ? t("featureFlagsOn") : t("featureFlagsOff")}
                  </span>
                  <input
                    type="checkbox"
                    checked={flag.enabled}
                    disabled={togglingKey === flag.key}
                    onChange={(e) => handleToggle(flag, e.target.checked)}
                    className="w-10 h-6 accent-primary"
                  />
                </label>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
