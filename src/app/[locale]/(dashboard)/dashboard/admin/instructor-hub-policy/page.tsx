"use client";

import { useEffect, useState } from "react";
import { Loader2, Save, Compass } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  getInstructorHubPolicy,
  updateInstructorHubPolicy,
} from "@/actions/instructor";

interface Policy {
  minYearsForAdvanced: number;
  priorTeachingRequiredForAdvanced: boolean;
  courseCreationRequiredForAdvanced: boolean;
  publishedCoursesForExempt: number;
}

export default function AdminInstructorHubPolicyPage() {
  const t = useTranslations("dashboard.admin");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [policy, setPolicy] = useState<Policy | null>(null);

  useEffect(() => {
    getInstructorHubPolicy()
      .then((p) =>
        setPolicy({
          minYearsForAdvanced: p.minYearsForAdvanced,
          priorTeachingRequiredForAdvanced: p.priorTeachingRequiredForAdvanced,
          courseCreationRequiredForAdvanced: p.courseCreationRequiredForAdvanced,
          publishedCoursesForExempt: p.publishedCoursesForExempt,
        })
      )
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async () => {
    if (!policy) return;
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      await updateInstructorHubPolicy(policy);
      setSaved(true);
    } catch (e) {
      setError(String(e));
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

  if (!policy) {
    return (
      <div className="p-6 max-w-2xl mx-auto">
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">{error}</div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <div className="flex items-center gap-3 mb-8">
        <Compass className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-text">{t("hubPolicyTitle")}</h1>
          <p className="text-sm text-text-muted">{t("hubPolicySubtitle")}</p>
        </div>
      </div>

      {error && (
        <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}
      {saved && (
        <div className="p-3 mb-4 bg-green-50 border border-green-200 rounded-lg text-sm text-green-700">
          {t("saved")}
        </div>
      )}

      <div className="space-y-5">
        <div>
          <label className="block text-sm font-medium text-text mb-1">
            {t("hubPolicyMinYears")}
          </label>
          <input
            type="number"
            min={0}
            max={60}
            value={policy.minYearsForAdvanced}
            onChange={(e) =>
              setPolicy((p) => p && { ...p, minYearsForAdvanced: Number(e.target.value) })
            }
            className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary"
          />
          <p className="text-xs text-text-muted mt-1">{t("hubPolicyMinYearsHint")}</p>
        </div>

        <label className="flex items-start gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={policy.priorTeachingRequiredForAdvanced}
            onChange={(e) =>
              setPolicy((p) => p && { ...p, priorTeachingRequiredForAdvanced: e.target.checked })
            }
            className="mt-1"
          />
          <span className="text-sm text-text">{t("hubPolicyPriorTeachingRequired")}</span>
        </label>

        <label className="flex items-start gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={policy.courseCreationRequiredForAdvanced}
            onChange={(e) =>
              setPolicy((p) => p && { ...p, courseCreationRequiredForAdvanced: e.target.checked })
            }
            className="mt-1"
          />
          <span className="text-sm text-text">{t("hubPolicyCourseCreationRequired")}</span>
        </label>

        <div>
          <label className="block text-sm font-medium text-text mb-1">
            {t("hubPolicyExemptPublished")}
          </label>
          <input
            type="number"
            min={0}
            max={100}
            value={policy.publishedCoursesForExempt}
            onChange={(e) =>
              setPolicy((p) => p && { ...p, publishedCoursesForExempt: Number(e.target.value) })
            }
            className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary"
          />
          <p className="text-xs text-text-muted mt-1">{t("hubPolicyExemptPublishedHint")}</p>
        </div>

        <button
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          {saving ? t("saving") : t("save")}
        </button>
      </div>
    </div>
  );
}
