"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Loader2, Save, Library } from "lucide-react";
import { createLearningProgram } from "@/actions/learning-center";
import { useTranslations } from "next-intl";

export default function NewHubProgramPage() {
  const t = useTranslations("instructorHubAdmin");
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    slug: "",
    title: "",
    description: "",
    track: "BEGINNER",
    status: "DRAFT",
    isCore: true,
    thumbnailUrl: "",
    sortOrder: 0,
  });

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const program = await createLearningProgram({
        slug: form.slug.trim(),
        title: form.title.trim(),
        description: form.description.trim(),
        track: form.track as "BEGINNER" | "ADVANCED" | "EXEMPT",
        status: form.status as "DRAFT" | "PUBLISHED" | "ARCHIVED",
        isCore: form.isCore,
        thumbnailUrl: form.thumbnailUrl.trim() || "",
        sortOrder: form.sortOrder,
      });
      router.push(`/dashboard/admin/instructor-hub-programs/${program.id}`);
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    "w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary text-sm";

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <Link
        href="/dashboard/admin/instructor-hub-programs"
        className="flex items-center gap-2 text-sm text-text-muted hover:text-text mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        {t("backToList")}
      </Link>

      <div className="flex items-center gap-3 mb-8">
        <Library className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-text">{t("newProgramTitle")}</h1>
          <p className="text-sm text-text-muted">{t("newProgramSubtitle")}</p>
        </div>
      </div>

      {error && (
        <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">{error}</div>
      )}

      <div className="space-y-5 bg-surface border border-border rounded-lg p-6">
        <div>
          <label className="block text-sm font-medium text-text mb-1">{t("fieldTitle")}</label>
          <input
            type="text"
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            className={inputCls}
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-text mb-1">{t("fieldSlug")}</label>
          <input
            type="text"
            value={form.slug}
            onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-") }))}
            className={inputCls}
          />
          <p className="text-xs text-text-muted mt-1">{t("fieldSlugHint")}</p>
        </div>

        <div>
          <label className="block text-sm font-medium text-text mb-1">{t("fieldDescription")}</label>
          <textarea
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            rows={4}
            className={`${inputCls} resize-y`}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-text mb-1">{t("fieldTrack")}</label>
            <select
              value={form.track}
              onChange={(e) => setForm((f) => ({ ...f, track: e.target.value }))}
              className={inputCls}
            >
              <option value="BEGINNER">{t("track_BEGINNER")}</option>
              <option value="ADVANCED">{t("track_ADVANCED")}</option>
              <option value="EXEMPT">{t("track_EXEMPT")}</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-text mb-1">{t("fieldStatus")}</label>
            <select
              value={form.status}
              onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}
              className={inputCls}
            >
              <option value="DRAFT">{t("status_DRAFT")}</option>
              <option value="PUBLISHED">{t("status_PUBLISHED")}</option>
              <option value="ARCHIVED">{t("status_ARCHIVED")}</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-text mb-1">{t("fieldThumbnail")}</label>
            <input
              type="url"
              value={form.thumbnailUrl}
              onChange={(e) => setForm((f) => ({ ...f, thumbnailUrl: e.target.value }))}
              className={inputCls}
              placeholder="https://..."
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-text mb-1">{t("fieldSortOrder")}</label>
            <input
              type="number"
              min={0}
              value={form.sortOrder}
              onChange={(e) => setForm((f) => ({ ...f, sortOrder: Number(e.target.value) }))}
              className={inputCls}
            />
            <p className="text-xs text-text-muted mt-1">{t("fieldSortOrderHint")}</p>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-text mb-2">{t("fieldTag")}</label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setForm((f) => ({ ...f, isCore: true }))}
              className={`flex-1 px-3 py-2 rounded-lg border text-sm font-medium transition-colors ${
                form.isCore
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border bg-surface text-text-muted hover:bg-surface-muted"
              }`}
            >
              {t("tagCore")}
            </button>
            <button
              type="button"
              onClick={() => setForm((f) => ({ ...f, isCore: false }))}
              className={`flex-1 px-3 py-2 rounded-lg border text-sm font-medium transition-colors ${
                !form.isCore
                  ? "border-accent bg-accent/10 text-accent"
                  : "border-border bg-surface text-text-muted hover:bg-surface-muted"
              }`}
            >
              {t("tagAdditional")}
            </button>
          </div>
          <p className="text-xs text-text-muted mt-1">{t("fieldTagHint")}</p>
        </div>

        <div className="flex items-center gap-3 pt-2">
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {saving ? t("saving") : t("save")}
          </button>
          <Link
            href="/dashboard/admin/instructor-hub-programs"
            className="flex items-center gap-1 px-4 py-2 border border-border rounded-lg text-sm font-medium text-text-muted hover:text-text hover:bg-surface transition-colors"
          >
            {t("cancel")}
          </Link>
        </div>
      </div>
    </div>
  );
}
