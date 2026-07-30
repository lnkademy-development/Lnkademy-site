"use client";

import { useEffect, useState } from "react";
import {
  Settings,
  Loader2,
  Save,
  Check,
  AlertTriangle,
} from "lucide-react";
import { getPlatformSettings, updatePlatformSetting } from "@/actions/admin";
import { useTranslations } from "next-intl";

interface Setting {
  id: string;
  key: string;
  value: string;
  valueType: "NUMBER" | "BOOLEAN" | "STRING" | "JSON";
  description: string;
  updatedAt: Date;
}

export default function AdminSettingsPage() {
  const t = useTranslations("dashboard.admin");
  const [settings, setSettings] = useState<Setting[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedKey, setSavedKey] = useState<string | null>(null);

  useEffect(() => {
    getPlatformSettings()
      .then((data) => setSettings(data as Setting[]))
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
  }, []);

  const startEdit = (setting: Setting) => {
    setEditingKey(setting.key);
    setEditValue(setting.valueType === "JSON" ? JSON.stringify(JSON.parse(setting.value), null, 2) : setting.value);
    setEditDescription(setting.description);
    setSavedKey(null);
  };

  const handleSave = async (key: string, valueType: string) => {
    setSaving(true);
    try {
      await updatePlatformSetting({
        key,
        value: editValue,
        valueType: valueType as Setting["valueType"],
        description: editDescription,
      });
      setSavedKey(key);
      setEditingKey(null);
      const updated = await getPlatformSettings();
      setSettings(updated as Setting[]);
      setTimeout(() => setSavedKey(null), 2000);
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(false);
    }
  };

  const renderInput = (setting: Setting) => {
    switch (setting.valueType) {
      case "BOOLEAN":
        return (
          <div className="flex items-center gap-2">
            <button
              onClick={() => setEditValue(editValue === "true" ? "false" : "true")}
              className={`relative w-12 h-6 rounded-full transition-colors ${
                editValue === "true" ? "bg-primary" : "bg-surface-muted"
              }`}
            >
              <div
                className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-transform ${
                  editValue === "true" ? "left-7" : "left-1"
                }`}
              />
            </button>
            <span className="text-sm text-text">{editValue === "true" ? t("enabled") : t("disabled")}</span>
          </div>
        );
      case "NUMBER":
        return (
          <input
            type="number"
            value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
          />
        );
      case "JSON":
        return (
          <textarea
            value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            rows={6}
            className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm font-mono"
          />
        );
      default:
        return (
          <input
            type="text"
            value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
          />
        );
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
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center gap-3 mb-8">
        <Settings className="w-8 h-8 text-primary" />
        <div>
            <h1 className="text-2xl font-bold text-text">{t("settingsTitle")}</h1>
          <p className="text-sm text-text-muted">{t("settingsSubtitle")}</p>
        </div>
      </div>

      {error && (
        <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
          <button onClick={() => setError(null)} className="ml-2 underline">{t("dismiss")}</button>
        </div>
      )}

      <div className="space-y-3">
        {settings.map((setting) => (
          <div key={setting.key} className="bg-surface border border-border rounded-lg p-4">
            {editingKey === setting.key ? (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <h3 className="font-mono text-sm font-medium text-primary">{setting.key}</h3>
                    <span className="text-xs text-text-muted">{setting.valueType}</span>
                  </div>
                  {savedKey === setting.key && (
                    <span className="flex items-center gap-1 text-xs text-green-600">
                      <Check className="w-3 h-3" /> {t("saved")}
                    </span>
                  )}
                </div>
                <div className="mb-2">{renderInput(setting)}</div>
                <input
                  type="text"
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  placeholder={t("description")}
                  className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm mb-3"
                />
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleSave(setting.key, setting.valueType)}
                    disabled={saving}
                    className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-50"
                  >
                    {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    {t("save")}
                  </button>
                  <button
                    onClick={() => setEditingKey(null)}
                    className="px-3 py-2 text-sm text-text-muted hover:text-text"
                  >
                    {t("cancel")}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-mono text-sm font-medium text-text">{setting.key}</h3>
                    <span className="px-2 py-0.5 bg-surface-muted text-text-muted text-xs rounded">
                      {setting.valueType}
                    </span>
                  </div>
                  <p className="text-xs text-text-muted mt-1">{setting.description}</p>
                  <p className="text-sm text-text mt-1 font-mono">
                    {setting.valueType === "JSON"
                      ? JSON.stringify(JSON.parse(setting.value)).slice(0, 80) + (JSON.stringify(JSON.parse(setting.value)).length > 80 ? "..." : "")
                      : setting.value}
                  </p>
                </div>
                <button
                  onClick={() => startEdit(setting)}
                  className="px-3 py-1.5 text-sm text-primary hover:bg-primary/10 rounded-lg"
                >
                  {t("edit")}
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
