"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  GraduationCap,
  Loader2,
  CheckCircle,
  ArrowLeft,
  AlertCircle,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { applyAsInstructor, getMyApplication, getPublicInstructorIntakeConfig } from "@/actions/instructor";
import type { NonFileDynamicFormField } from "@/lib/validations/dynamic-forms";

interface Application {
  id: string;
  status: string;
  rejectionReason: string | null;
  createdAt: Date;
  reviewedAt: Date | null;
}

export default function ApplyInstructorPage() {
  const t = useTranslations("applyInstructor");
  const router = useRouter();
  const [existingApplication, setExistingApplication] = useState<Application | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const [bio, setBio] = useState("");
  const [experience, setExperience] = useState("");
  const [domains, setDomains] = useState("");
  const [cvUrl, setCvUrl] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [intakeConfig, setIntakeConfig] = useState<NonFileDynamicFormField[]>([]);
  const [intakeValues, setIntakeValues] = useState<Record<string, unknown>>({});

  useEffect(() => {
    Promise.all([getMyApplication(), getPublicInstructorIntakeConfig()])
      .then(([app, config]) => {
        if (app) setExistingApplication(app as Application);
        if (config) setIntakeConfig(config);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  function setIntakeValue(fieldId: string, value: unknown) {
    setIntakeValues((prev) => ({ ...prev, [fieldId]: value }));
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const domainsList = domains
        .split(",")
        .map((d) => d.trim())
        .filter(Boolean);

      for (const field of intakeConfig) {
        if (!field.required) continue;
        const v = intakeValues[field.id];
        const empty =
          v == null ||
          (typeof v === "string" && !v.trim()) ||
          (Array.isArray(v) && v.length === 0);
        if (empty || (field.type === "boolean" && v !== true)) {
          setError(t("intakeRequired"));
          setSubmitting(false);
          return;
        }
      }

      const hubIntake: Record<string, unknown> = {};
      for (const field of intakeConfig) {
        const v = intakeValues[field.id];
        if (
          v == null ||
          (typeof v === "string" && !v.trim()) ||
          (Array.isArray(v) && v.length === 0)
        ) {
          continue;
        }
        if (field.type === "number" && typeof v === "string") {
          const num = parseFloat(v);
          if (Number.isNaN(num)) {
            setError(t("invalidNumber"));
            setSubmitting(false);
            return;
          }
          hubIntake[field.id] = num;
        } else {
          hubIntake[field.id] = v;
        }
      }

      await applyAsInstructor({
        bio,
        experience: experience || undefined,
        domains: domainsList,
        cvUrl: cvUrl || undefined,
        socialLinks: {
          linkedin: linkedinUrl || undefined,
          website: websiteUrl || undefined,
        },
        hubIntake,
      });
      setSuccess(true);
    } catch (err) {
      setError(String(err));
    } finally {
      setSubmitting(false);
    }
  };

  function renderIntakeField(field: NonFileDynamicFormField) {
    const v = intakeValues[field.id];
    const common = {
      id: `intake-${field.id}`,
      disabled: submitting,
      className:
        "w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary",
    };

    switch (field.type) {
      case "short_text":
      case "email":
        return (
          <input
            {...common}
            type={field.type === "email" ? "email" : "text"}
            value={(v as string) ?? ""}
            onChange={(e) => setIntakeValue(field.id, e.target.value)}
            placeholder={field.placeholder ?? ""}
            maxLength={field.type === "short_text" ? field.maxLength : 254}
          />
        );
      case "long_text":
        return (
          <textarea
            {...common}
            rows={3}
            value={(v as string) ?? ""}
            onChange={(e) => setIntakeValue(field.id, e.target.value)}
            placeholder={field.placeholder ?? ""}
            maxLength={field.maxLength}
          />
        );
      case "number":
        return (
          <input
            {...common}
            type="number"
            value={(v as string) ?? ""}
            onChange={(e) => setIntakeValue(field.id, e.target.value)}
            placeholder={field.placeholder ?? ""}
            min={field.min}
            max={field.max}
            step={field.step}
          />
        );
      case "single_select":
        return (
          <select
            {...common}
            value={(v as string) ?? ""}
            onChange={(e) => setIntakeValue(field.id, e.target.value)}
          >
            <option value="">{t("selectChannel")}</option>
            {field.options.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        );
      case "multi_select":
        return (
          <div className="space-y-2">
            {field.options.map((opt) => {
              const selected = ((v as string[]) ?? []).includes(opt);
              return (
                <label key={opt} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selected}
                    onChange={(e) => {
                      const current = (v as string[]) ?? [];
                      const next = e.target.checked
                        ? [...current, opt]
                        : current.filter((x) => x !== opt);
                      setIntakeValue(field.id, next);
                    }}
                    className="accent-primary"
                  />
                  <span className="text-sm text-text">{opt}</span>
                </label>
              );
            })}
          </div>
        );
      case "boolean":
        return (
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={v === true}
              onChange={(e) => setIntakeValue(field.id, e.target.checked)}
              className="accent-primary"
            />
            <span className="text-sm text-text">{field.helperText ?? t("yes")}</span>
          </label>
        );
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (existingApplication?.status === "APPROVED") {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <div className="text-center">
          <CheckCircle className="w-12 h-12 text-green-500 mx-auto mb-3" />
          <h2 className="text-xl font-bold text-text mb-2">{t("alreadyInstructor")}</h2>
          <p className="text-text-muted mb-4">{t("approved")}</p>
          <button
            onClick={() => router.push("/dashboard/instructor")}
            className="px-4 py-2 bg-primary text-white rounded-lg text-sm"
          >
            {t("goToDashboard")}
          </button>
        </div>
      </div>
    );
  }

  if (existingApplication?.status === "APPLIED") {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <div className="text-center">
          <GraduationCap className="w-12 h-12 text-yellow-500 mx-auto mb-3" />
          <h2 className="text-xl font-bold text-text mb-2">{t("pending")}</h2>
          <p className="text-text-muted">{t("pendingDesc")}</p>
        </div>
      </div>
    );
  }

  if (success) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <div className="text-center">
          <CheckCircle className="w-12 h-12 text-green-500 mx-auto mb-3" />
          <h2 className="text-xl font-bold text-text mb-2">{t("submitted")}</h2>
          <p className="text-text-muted mb-4">{t("submittedDesc")}</p>
          <button
            onClick={() => router.push("/dashboard")}
            className="px-4 py-2 bg-primary text-white rounded-lg text-sm"
          >
            {t("backToDashboard")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <button
        onClick={() => router.back()}
        className="flex items-center gap-2 text-sm text-text-muted hover:text-text mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        {t("back")}
      </button>

      <div className="flex items-center gap-3 mb-8">
        <GraduationCap className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-text">{t("pageTitle")}</h1>
          <p className="text-sm text-text-muted">{t("pageSubtitle")}</p>
        </div>
      </div>

      {existingApplication?.status === "REJECTED" && (
        <div className="p-4 mb-6 bg-red-50 border border-red-200 rounded-lg">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-5 h-5 text-red-500 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-red-700">{t("prevRejected")}</p>
              {existingApplication.rejectionReason && (
                <p className="text-sm text-red-600 mt-1">
                  {t("reason", { reason: existingApplication.rejectionReason })}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
            {error}
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-text mb-1">
            {t("bio")} <span className="text-red-500">*</span>
          </label>
          <textarea
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            required
            minLength={50}
            maxLength={2000}
            rows={4}
            className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary"
            placeholder={t("bioPlaceholder")}
          />
          <p className="text-xs text-text-muted mt-1">{t("bioCount", { count: bio.length })}</p>
        </div>

        <div>
          <label className="block text-sm font-medium text-text mb-1">{t("experience")}</label>
          <textarea
            value={experience}
            onChange={(e) => setExperience(e.target.value)}
            maxLength={1000}
            rows={3}
            className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary"
            placeholder={t("experiencePlaceholder")}
          />
        </div>

        <div className="p-4 bg-surface-muted rounded-lg">
          <h3 className="text-sm font-semibold text-text mb-3">{t("hubIntakeTitle")}</h3>
          <p className="text-xs text-text-muted mb-4">{t("hubIntakeSubtitle")}</p>

          {intakeConfig.length === 0 ? (
            <p className="text-xs text-text-muted">{t("hubIntakeLoading")}</p>
          ) : (
            <div className="space-y-4">
              {intakeConfig.map((field) => (
                <div key={field.id}>
                  <label className="block text-sm font-medium text-text mb-1">
                    {field.label}
                    {field.required && <span className="text-red-500 ml-1">*</span>}
                  </label>
                  {field.helperText && field.type !== "boolean" && (
                    <p className="text-xs text-text-muted mb-2">{field.helperText}</p>
                  )}
                  {renderIntakeField(field)}
                </div>
              ))}
            </div>
          )}
        </div>

        <div>
          <label className="block text-sm font-medium text-text mb-1">
            {t("domains")} <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={domains}
            onChange={(e) => setDomains(e.target.value)}
            required
            className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary"
            placeholder={t("domainsPlaceholder")}
          />
          <p className="text-xs text-text-muted mt-1">{t("domainsHint")}</p>
        </div>

        <p className="text-xs text-text-muted">{t("trackHint")}</p>

        <div>
          <label className="block text-sm font-medium text-text mb-1">{t("cvUrl")}</label>
          <input
            type="url"
            value={cvUrl}
            onChange={(e) => setCvUrl(e.target.value)}
            className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary"
            placeholder={t("cvUrlPlaceholder")}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-text mb-1">{t("linkedin")}</label>
            <input
              type="url"
              value={linkedinUrl}
              onChange={(e) => setLinkedinUrl(e.target.value)}
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary"
              placeholder={t("linkedinPlaceholder")}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-text mb-1">{t("website")}</label>
            <input
              type="url"
              value={websiteUrl}
              onChange={(e) => setWebsiteUrl(e.target.value)}
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary"
              placeholder={t("websitePlaceholder")}
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full px-4 py-3 bg-primary text-white rounded-lg font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <GraduationCap className="w-5 h-5" />}
          {submitting ? t("submitting") : t("submitApplication")}
        </button>
      </form>
    </div>
  );
}
