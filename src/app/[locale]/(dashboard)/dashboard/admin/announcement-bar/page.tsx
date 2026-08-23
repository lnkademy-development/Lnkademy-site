"use client";

import { useEffect, useState } from "react";
import {
  Megaphone,
  Loader2,
  Save,
  Eye,
} from "lucide-react";
import { useTranslations } from "next-intl";
import {
  getAnnouncementBarSettings,
  setAnnouncementBarSettings,
  type AnnouncementBarSettings,
} from "@/actions/announcements";

export default function AdminAnnouncementBarPage() {
  const t = useTranslations("announcements");

  const [settings, setSettings] = useState<AnnouncementBarSettings>({
    enabled: false,
    text: "",
    link: "",
    bgColor: "",
    textColor: "",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    getAnnouncementBarSettings()
      .then(setSettings)
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load"))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      await setAnnouncementBarSettings(settings);
      setSuccess(t("barSaved"));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-accent/10 flex items-center justify-center">
          <Megaphone className="w-5 h-5 text-accent" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-text">{t("announcementBar")}</h1>
          <p className="text-sm text-text-muted">{t("announcementBarDesc")}</p>
        </div>
      </div>

      {error && (
        <div className="p-3 bg-error/10 border border-error/20 rounded-lg text-sm text-error">
          {error}
        </div>
      )}
      {success && (
        <div className="p-3 bg-success/10 border border-success/20 rounded-lg text-sm text-success">
          {success}
        </div>
      )}

      <div className="bg-surface border border-border rounded-xl p-6 space-y-5">
        {/* Toggle */}
        <div className="flex items-center justify-between">
          <label className="text-sm font-medium text-text">{t("barEnabled")}</label>
          <button
            type="button"
            onClick={() => setSettings((s) => ({ ...s, enabled: !s.enabled }))}
            className={`relative w-11 h-6 rounded-full transition-colors ${
              settings.enabled ? "bg-primary" : "bg-surface-muted border border-border"
            }`}
          >
            <span
              className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${
                settings.enabled ? "translate-x-5" : "translate-x-0.5"
              }`}
            />
          </button>
        </div>

        {/* Text */}
        <div>
          <label className="block text-sm font-medium text-text mb-1">{t("barText")}</label>
          <input
            type="text"
            value={settings.text}
            onChange={(e) => setSettings((s) => ({ ...s, text: e.target.value }))}
            className="w-full px-3 py-2 bg-surface-muted border border-border rounded-lg text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary/30"
            placeholder="e.g. 🎉 New courses launching this week!"
          />
        </div>

        {/* Link */}
        <div>
          <label className="block text-sm font-medium text-text mb-1">{t("barLink")} (optional)</label>
          <input
            type="url"
            value={settings.link ?? ""}
            onChange={(e) => setSettings((s) => ({ ...s, link: e.target.value }))}
            className="w-full px-3 py-2 bg-surface-muted border border-border rounded-lg text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary/30"
            placeholder="/courses"
          />
        </div>

        {/* Colors */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-text mb-1">{t("barBgColor")}</label>
            <div className="flex gap-2">
              <input
                type="color"
                value={settings.bgColor ?? "#f97316"}
                onChange={(e) => setSettings((s) => ({ ...s, bgColor: e.target.value }))}
                className="w-10 h-10 rounded border border-border cursor-pointer"
              />
              <input
                type="text"
                value={settings.bgColor ?? ""}
                onChange={(e) => setSettings((s) => ({ ...s, bgColor: e.target.value }))}
                className="flex-1 px-3 py-2 bg-surface-muted border border-border rounded-lg text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary/30"
                placeholder="#f97316"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-text mb-1">{t("barTextColor")}</label>
            <div className="flex gap-2">
              <input
                type="color"
                value={settings.textColor ?? "#ffffff"}
                onChange={(e) => setSettings((s) => ({ ...s, textColor: e.target.value }))}
                className="w-10 h-10 rounded border border-border cursor-pointer"
              />
              <input
                type="text"
                value={settings.textColor ?? ""}
                onChange={(e) => setSettings((s) => ({ ...s, textColor: e.target.value }))}
                className="flex-1 px-3 py-2 bg-surface-muted border border-border rounded-lg text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary/30"
                placeholder="#ffffff"
              />
            </div>
          </div>
        </div>

        {/* Preview */}
        <div>
          <label className="block text-sm font-medium text-text mb-2">
            <Eye className="w-3.5 h-3.5 inline mr-1" />
            {t("barPreview")}
          </label>
          {settings.enabled && settings.text ? (
            <div
              className="rounded-lg px-4 py-2.5 text-sm font-medium text-center"
              style={{
                backgroundColor: settings.bgColor || "#f97316",
                color: settings.textColor || "#ffffff",
              }}
            >
              {settings.text}
            </div>
          ) : (
            <div className="rounded-lg px-4 py-2.5 text-sm text-text-muted bg-surface-muted text-center border border-border border-dashed">
              {settings.enabled ? t("barText") + "..." : t("disabled")}
            </div>
          )}
        </div>

        {/* Save */}
        <button
          onClick={handleSave}
          disabled={saving || !settings.text.trim()}
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors"
        >
          {saving ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Save className="w-4 h-4" />
          )}
          {t("barSaved").replace(" settings saved", "").trim() || "Save"}
        </button>
      </div>
    </div>
  );
}
