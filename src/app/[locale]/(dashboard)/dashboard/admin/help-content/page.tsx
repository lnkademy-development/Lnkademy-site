"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  HelpCircle,
  Loader2,
  Save,
  Plus,
  Trash2,
  Check,
  Play,
  ExternalLink,
} from "lucide-react";
import { useTranslations } from "next-intl";
import {
  getHelpContentForAdmin,
  saveHelpContent,
  type HelpContent,
  type HelpArticle,
  type HelpLanguageContent,
  type HelpRoleKey,
  type PerRoleHelpContent,
} from "@/actions/help-content";

const ALL_ROLES: HelpRoleKey[] = ["student", "instructor", "volunteer", "affiliate"];

const EMPTY_LANG: HelpLanguageContent = { videoUrl: "", videoTitle: "", articles: [] };
const EMPTY_HELP: HelpContent = { en: EMPTY_LANG, ar: EMPTY_LANG };

function extractYouTubeId(url: string): string | null {
  if (!url) return null;
  const patterns = [
    /(?:youtube\.com\/watch\?v=)([a-zA-Z0-9_-]{11})/,
    /(?:youtu\.be\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/v\/)([a-zA-Z0-9_-]{11})/,
  ];
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }
  return null;
}

function LanguageTab({
  lang,
  data,
  onChange,
  t,
}: {
  lang: "en" | "ar";
  data: HelpLanguageContent;
  onChange: (data: HelpLanguageContent) => void;
  t: (key: string) => string;
}) {
  const videoId = extractYouTubeId(data.videoUrl);

  const updateArticle = (i: number, field: keyof HelpArticle, value: string) => {
    const updated = data.articles.map((a, idx) =>
      idx === i ? { ...a, [field]: value } : a,
    );
    onChange({ ...data, articles: updated });
  };

  const addArticle = () => {
    if (data.articles.length >= 10) return;
    onChange({
      ...data,
      articles: [...data.articles, { title: "", url: "", description: "" }],
    });
  };

  const removeArticle = (i: number) => {
    onChange({
      ...data,
      articles: data.articles.filter((_, idx) => idx !== i),
    });
  };

  const inputCls =
    "w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm";

  return (
    <div className="space-y-6">
      {/* Video Section */}
      <div className="bg-surface border border-border rounded-xl p-6">
        <h3 className="text-sm font-bold text-text flex items-center gap-2 mb-4">
          <Play className="w-4 h-4 text-primary" />
          {t("dashboard.admin.helpContent.videoUrl")}
        </h3>
        <div className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-text-muted mb-1">
              {t("dashboard.admin.helpContent.videoUrl")}
            </label>
            <input
              value={data.videoUrl}
              onChange={(e) => onChange({ ...data, videoUrl: e.target.value })}
              placeholder="https://www.youtube.com/watch?v=..."
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-text-muted mb-1">
              {t("dashboard.admin.helpContent.videoTitle")}
            </label>
            <input
              value={data.videoTitle}
              onChange={(e) => onChange({ ...data, videoTitle: e.target.value })}
              placeholder={lang === "en" ? "Getting Started with LNKADEMY" : "البدء في استخدام LNKADEMY"}
              className={inputCls}
            />
          </div>
        </div>
        {videoId && (
          <div className="mt-4 rounded-xl overflow-hidden border border-border bg-black aspect-video max-w-md">
            <iframe
              src={`https://www.youtube.com/embed/${videoId}`}
              title={data.videoTitle || "Video preview"}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              className="w-full h-full"
            />
          </div>
        )}
        {data.videoUrl && !videoId && (
          <p className="text-xs text-warning mt-2 flex items-center gap-1">
            <ExternalLink className="w-3 h-3" />
            Could not parse YouTube video ID. Make sure the URL is a valid YouTube link.
          </p>
        )}
      </div>

      {/* Articles Section */}
      <div className="bg-surface border border-border rounded-xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-text flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-primary" />
            {t("dashboard.admin.helpContent.articles")} ({data.articles.length}/10)
          </h3>
          <button
            onClick={addArticle}
            disabled={data.articles.length >= 10}
            className="flex items-center gap-1 text-xs text-primary hover:text-primary/80 disabled:opacity-50"
          >
            <Plus className="w-3 h-3" /> {t("dashboard.admin.helpContent.addArticle")}
          </button>
        </div>
        {data.articles.length === 0 ? (
          <p className="text-xs text-text-muted text-center py-6">
            No articles added yet. Click &quot;Add Article&quot; to create one.
          </p>
        ) : (
          <div className="space-y-3">
            {data.articles.map((article, i) => (
              <div key={i} className="bg-surface-muted rounded-lg p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono text-text-muted">
                    Article {i + 1}
                  </span>
                  <button
                    onClick={() => removeArticle(i)}
                    className="p-1 text-text-muted hover:text-red-600 rounded"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <input
                  value={article.title}
                  onChange={(e) => updateArticle(i, "title", e.target.value)}
                  placeholder={t("dashboard.admin.helpContent.articleTitle")}
                  className={inputCls}
                />
                <input
                  value={article.url}
                  onChange={(e) => updateArticle(i, "url", e.target.value)}
                  placeholder={t("dashboard.admin.helpContent.articleUrl")}
                  className={inputCls}
                />
                <textarea
                  value={article.description}
                  onChange={(e) => updateArticle(i, "description", e.target.value)}
                  placeholder={t("dashboard.admin.helpContent.articleDescription")}
                  rows={2}
                  className={`${inputCls} resize-y`}
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default function AdminHelpContentPage() {
  const t = useTranslations();
  const [content, setContent] = useState<PerRoleHelpContent>({
    student: { ...EMPTY_HELP },
    instructor: { ...EMPTY_HELP },
    volunteer: { ...EMPTY_HELP },
    affiliate: { ...EMPTY_HELP },
  });
  const [activeRole, setActiveRole] = useState<HelpRoleKey>("student");
  const [activeLang, setActiveLang] = useState<"en" | "ar">("en");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getHelpContentForAdmin()
      .then(setContent)
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      await saveHelpContent(content);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(false);
    }
  };

  const updateLang = (role: HelpRoleKey, lang: "en" | "ar", data: HelpLanguageContent) => {
    setContent((prev) => ({
      ...prev,
      [role]: { ...prev[role], [lang]: data },
    }));
  };

  const roleLabel = (role: HelpRoleKey) => {
    switch (role) {
      case "student":
        return t("nav.student");
      case "instructor":
        return t("nav.instructor");
      case "volunteer":
        return t("nav.volunteer");
      case "affiliate":
        return t("nav.affiliates");
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  const currentLangData = content[activeRole][activeLang];

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <Link
        href="/dashboard/admin"
        className="inline-flex items-center gap-1 text-sm text-text-muted hover:text-text mb-4"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Admin
      </Link>

      <div className="flex items-center gap-3 mb-6">
        <HelpCircle className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-text">
            {t("dashboard.admin.helpContent.title")}
          </h1>
          <p className="text-sm text-text-muted">
            {t("dashboard.admin.helpContent.subtitle")}
          </p>
        </div>
      </div>

      {error && (
        <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="underline text-xs">
            Dismiss
          </button>
        </div>
      )}

      {saved && (
        <div className="p-3 mb-4 bg-green-50 border border-green-200 rounded-lg text-sm text-green-700 flex items-center gap-1">
          <Check className="w-4 h-4" />
          {t("dashboard.admin.helpContent.saved")}
        </div>
      )}

      {/* Role Tabs */}
      <div className="flex items-center gap-1.5 mb-4 bg-surface-muted rounded-xl p-1.5 overflow-x-auto">
        {ALL_ROLES.map((role) => (
          <button
            key={role}
            onClick={() => setActiveRole(role)}
            className={`flex-1 px-4 py-2.5 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${
              activeRole === role
                ? "bg-primary text-white shadow-sm"
                : "text-text-muted hover:text-text"
            }`}
          >
            {roleLabel(role)}
          </button>
        ))}
      </div>

      {/* Language Tabs */}
      <div className="flex items-center gap-1 mb-6 bg-surface-muted rounded-lg p-1">
        <button
          onClick={() => setActiveLang("en")}
          className={`flex-1 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
            activeLang === "en"
              ? "bg-white text-text shadow-sm"
              : "text-text-muted hover:text-text"
          }`}
        >
          English
        </button>
        <button
          onClick={() => setActiveLang("ar")}
          className={`flex-1 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
            activeLang === "ar"
              ? "bg-white text-text shadow-sm"
              : "text-text-muted hover:text-text"
          }`}
        >
          Arabic
        </button>
      </div>

      {/* Language Editor for Active Role */}
      <LanguageTab
        lang={activeLang}
        data={currentLangData}
        onChange={(data) => updateLang(activeRole, activeLang, data)}
        t={(key) => t(key as any)}
      />

      {/* Save Button */}
      <div className="mt-6 flex items-center gap-3">
        <button
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-2 px-6 py-2.5 bg-primary text-white rounded-xl text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          {t("dashboard.admin.helpContent.saved").replace(" saved.", " Save")}
        </button>
      </div>
    </div>
  );
}
