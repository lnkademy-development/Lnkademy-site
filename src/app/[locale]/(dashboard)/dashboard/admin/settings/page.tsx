"use client";

import { useEffect, useState } from "react";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Settings,
  Loader2,
  Save,
  Check,
  AlertTriangle,
  Bot,
  Sparkles,
  Shield,
} from "lucide-react";
import { getPlatformSettings, updatePlatformSetting } from "@/actions/admin";
import { getAiSettings, updateAiSetting } from "@/actions/ai-admin";
import { useTranslations } from "next-intl";

interface Setting {
  id: string;
  key: string;
  value: string;
  valueType: "NUMBER" | "BOOLEAN" | "STRING" | "JSON";
  description: string;
  updatedAt: Date;
}

interface AiSettings {
  enabled: boolean;
  instructorToggle: boolean;
  studentVisible: boolean;
  provider: string;
  dailyMessageLimit: number;
}

const AI_SETTING_META: {
  key: keyof AiSettings;
  label: string;
  description: string;
  type: "boolean" | "string" | "number";
}[] = [
  {
    key: "enabled",
    label: "AI Enabled (Global)",
    description:
      "Master switch for Course AI Assistant. When disabled, all AI features are off.",
    type: "boolean",
  },
  {
    key: "instructorToggle",
    label: "Instructor Toggle",
    description:
      "Allow instructors to enable/disable AI assistant per course.",
    type: "boolean",
  },
  {
    key: "studentVisible",
    label: "Student UI Visible",
    description:
      "Show AI assistant panel in the course player for eligible students.",
    type: "boolean",
  },
  {
    key: "provider",
    label: "AI Provider",
    description:
      "Connected AI provider name (e.g. 'openai', 'anthropic'). Empty = not connected.",
    type: "string",
  },
  {
    key: "dailyMessageLimit",
    label: "Daily Message Limit",
    description:
      "Maximum AI messages per user per day across all enrolled courses. Set to 0 to disable chat.",
    type: "number",
  },
];

export default function AdminSettingsPage() {
  const t = useTranslations("dashboard.admin");
  const [settings, setSettings] = useState<Setting[]>([]);
  const [aiSettings, setAiSettings] = useState<AiSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedKey, setSavedKey] = useState<string | null>(null);
  const [aiSaving, setAiSaving] = useState(false);
  const [aiSavedKey, setAiSavedKey] = useState<string | null>(null);
  const [authSaving, setAuthSaving] = useState(false);
  const [authSaved, setAuthSaved] = useState(false);
  const [signupVerification, setSignupVerification] = useState(true);

  useEffect(() => {
    Promise.all([
      getPlatformSettings().then((data) => {
        setSettings(data as Setting[]);
        const verSetting = (data as Setting[]).find((s) => s.key === "signup_verification_enabled");
        if (verSetting) setSignupVerification(verSetting.value === "true");
      }),
      getAiSettings().then((data) => setAiSettings(data)),
    ])
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
  }, []);

  const startEdit = (setting: Setting) => {
    setEditingKey(setting.key);
    setEditValue(
      setting.valueType === "JSON"
        ? JSON.stringify(JSON.parse(setting.value), null, 2)
        : setting.value,
    );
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

  const handleAiToggle = async (
    key: keyof AiSettings,
    value: string,
    description: string,
  ) => {
    setAiSaving(true);
    setAiSavedKey(null);
    try {
      const settingKey =
        key === "provider"
          ? "ai_provider"
          : key === "dailyMessageLimit"
          ? "ai_daily_msg_limit"
          : key === "instructorToggle"
          ? "ai_instructor_toggle"
          : key === "studentVisible"
          ? "ai_student_visible"
          : `ai_${key}`;
      await updateAiSetting({ key: settingKey, value, description });
      const updated = await getAiSettings();
      setAiSettings(updated);
      setAiSavedKey(key);
      setTimeout(() => setAiSavedKey(null), 2000);
    } catch (e) {
      setError(String(e));
    } finally {
      setAiSaving(false);
    }
  };

  const handleSignupVerificationToggle = async (enabled: boolean) => {
    setAuthSaving(true);
    setAuthSaved(false);
    try {
      await updatePlatformSetting({
        key: "signup_verification_enabled",
        value: String(enabled),
        valueType: "BOOLEAN",
        description: "Require email verification for new sign-ups. When off, new users are auto-verified and can sign in immediately.",
      });
      setSignupVerification(enabled);
      setAuthSaved(true);
      const updated = await getPlatformSettings();
      setSettings(updated as Setting[]);
      setTimeout(() => setAuthSaved(false), 2000);
    } catch (e) {
      setError(String(e));
    } finally {
      setAuthSaving(false);
    }
  };

  const renderInput = (setting: Setting) => {
    switch (setting.valueType) {
      case "BOOLEAN":
        return (
          <div className="flex items-center gap-2">
            <button
              onClick={() =>
                setEditValue(editValue === "true" ? "false" : "true")
              }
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
            <span className="text-sm text-text">
              {editValue === "true" ? t("enabled") : t("disabled")}
            </span>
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
          <h1 className="text-2xl font-bold text-text">
            {t("settingsTitle")}
          </h1>
          <p className="text-sm text-text-muted">{t("settingsSubtitle")}</p>
        </div>
      </div>

      {error && (
        <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
          <button onClick={() => setError(null)} className="ml-2 underline">
            {t("dismiss")}
          </button>
        </div>
      )}

      {/* ─── AI Assistant Controls ─────────────────────────── */}
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-4">
          <Bot className="w-5 h-5 text-primary" />
          <h2 className="text-lg font-semibold text-text">
            Course AI Assistant
          </h2>
          {!aiSettings?.enabled && (
            <span className="px-2 py-0.5 bg-amber-100 text-amber-700 text-xs rounded-full font-medium">
              OFF
            </span>
          )}
        </div>
        <p className="text-xs text-text-muted mb-4">
          Controls the Course AI Assistant feature. The AI system is disabled
          until a provider is connected and the global toggle is turned on.
        </p>

        {aiSettings && (
          <div className="space-y-3">
            {AI_SETTING_META.map((meta) => {
              const currentValue =
                meta.type === "boolean"
                  ? String(aiSettings[meta.key])
                  : String(aiSettings[meta.key]);
              return (
                <div
                  key={meta.key}
                  className="bg-surface border border-border rounded-lg p-4 flex items-center justify-between"
                >
                  <div className="flex-1 mr-4">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-medium text-text">
                        {meta.label}
                      </h3>
                      {aiSavedKey === meta.key && (
                        <span className="flex items-center gap-1 text-xs text-green-600">
                          <Check className="w-3 h-3" /> Saved
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-text-muted mt-0.5">
                      {meta.description}
                    </p>
                  </div>
                  {meta.type === "boolean" ? (
                    <button
                      onClick={() =>
                        handleAiToggle(
                          meta.key,
                          currentValue === "true" ? "false" : "true",
                          meta.description,
                        )
                      }
                      disabled={aiSaving}
                      className={`relative w-12 h-6 rounded-full transition-colors flex-shrink-0 ${
                        currentValue === "true"
                          ? "bg-primary"
                          : "bg-surface-muted"
                      } ${aiSaving ? "opacity-50" : ""}`}
                    >
                      <div
                        className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-transform ${
                          currentValue === "true" ? "left-7" : "left-1"
                        }`}
                      />
                    </button>
                  ) : meta.type === "number" ? (
                    <input
                      type="number"
                      value={currentValue}
                      min="0"
                      onChange={(e) => {
                        const newVal = e.target.value;
                        setAiSettings((prev) =>
                          prev ? { ...prev, [meta.key]: Number(newVal) } : prev,
                        );
                      }}
                      onBlur={() =>
                        handleAiToggle(
                          meta.key,
                          String(currentValue),
                          meta.description,
                        )
                      }
                      className="w-24 px-3 py-1.5 border border-border rounded-lg bg-surface text-text text-sm flex-shrink-0"
                    />
                  ) : (
                    <input
                      type="text"
                      value={currentValue}
                      onChange={(e) => {
                        const newVal = e.target.value;
                        setAiSettings((prev) =>
                          prev ? { ...prev, [meta.key]: newVal } : prev,
                        );
                      }}
                      onBlur={() =>
                        handleAiToggle(
                          meta.key,
                          currentValue,
                          meta.description,
                        )
                      }
                      placeholder="e.g. openai"
                      className="w-40 px-3 py-1.5 border border-border rounded-lg bg-surface text-text text-sm flex-shrink-0"
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ─── Divider ──────────────────────────────────────── */}
      <div className="border-t border-border my-8" />

      {/* ─── Authentication Controls ──────────────────────── */}
      <div className="mb-8">
        <div className="flex items-center gap-2 mb-4">
          <Shield className="w-5 h-5 text-primary" />
          <h2 className="text-lg font-semibold text-text">
            Authentication
          </h2>
        </div>
        <p className="text-xs text-text-muted mb-4">
          Controls sign-up and authentication behavior. Changes take effect
          immediately for new sign-ups.
        </p>

        <div className="bg-surface border border-border rounded-lg p-4 flex items-center justify-between">
          <div className="flex-1 mr-4">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-medium text-text">
                Require Email Verification
              </h3>
              {authSaved && (
                <span className="flex items-center gap-1 text-xs text-green-600">
                  <Check className="w-3 h-3" /> Saved
                </span>
              )}
            </div>
            <p className="text-xs text-text-muted mt-0.5">
              When enabled, new users must verify their email before signing in.
              When disabled, new users are auto-verified and can sign in immediately.
            </p>
          </div>
          <button
            onClick={() => handleSignupVerificationToggle(!signupVerification)}
            disabled={authSaving}
            className={`relative w-12 h-6 rounded-full transition-colors flex-shrink-0 ${
              signupVerification
                ? "bg-primary"
                : "bg-surface-muted"
            } ${authSaving ? "opacity-50" : ""}`}
          >
            <div
              className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-transform ${
                signupVerification ? "left-7" : "left-1"
              }`}
            />
          </button>
        </div>
      </div>

      {/* ─── Divider ──────────────────────────────────────── */}
      <div className="border-t border-border my-8" />

      {/* ─── Platform Settings ─────────────────────────────── */}
      <div className="mb-4">
        <h2 className="text-lg font-semibold text-text mb-1">
          Platform Settings
        </h2>
        <p className="text-xs text-text-muted">
          All platform configuration keys. Settings added by the system appear
          here automatically.
        </p>
      </div>

      <div className="space-y-3">
        {settings.length === 0 ? (
          <EmptyState
            title="No settings yet"
            description="Configuration keys appear here as soon as the system or an admin creates one."
          />
        ) : null}
        {settings.map((setting) => (
          <div
            key={setting.key}
            className="bg-surface border border-border rounded-lg p-4"
          >
            {editingKey === setting.key ? (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <h3 className="font-mono text-sm font-medium text-primary">
                      {setting.key}
                    </h3>
                    <span className="text-xs text-text-muted">
                      {setting.valueType}
                    </span>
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
                    {saving ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4" />
                    )}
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
                    <h3 className="font-mono text-sm font-medium text-text">
                      {setting.key}
                    </h3>
                    <span className="px-2 py-0.5 bg-surface-muted text-text-muted text-xs rounded">
                      {setting.valueType}
                    </span>
                  </div>
                  <p className="text-xs text-text-muted mt-1">
                    {setting.description}
                  </p>
                  <p className="text-sm text-text mt-1 font-mono">
                    {setting.valueType === "JSON"
                      ? JSON.stringify(JSON.parse(setting.value)).slice(0, 80) +
                        (JSON.stringify(JSON.parse(setting.value)).length > 80
                          ? "..."
                          : "")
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
