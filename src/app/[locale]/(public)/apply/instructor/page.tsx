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
import { applyAsInstructor, getMyApplication } from "@/actions/instructor";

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
  const [priorTeachingYears, setPriorTeachingYears] = useState("");
  const [priorTeachingDetail, setPriorTeachingDetail] = useState("");
  const [hasPriorCourseCreation, setHasPriorCourseCreation] = useState(false);
  const [priorCourseCreationDetail, setPriorCourseCreationDetail] = useState("");
  const [teachingChannel, setTeachingChannel] = useState("ONLINE");
  const [portfolioUrl, setPortfolioUrl] = useState("");
  const [hasPriorStudentTraining, setHasPriorStudentTraining] = useState(false);
  const [priorStudentTrainingDetail, setPriorStudentTrainingDetail] = useState("");

  useEffect(() => {
    getMyApplication()
      .then((app) => {
        if (app) setExistingApplication(app as Application);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const domainsList = domains
        .split(",")
        .map((d) => d.trim())
        .filter(Boolean);

      await applyAsInstructor({
        bio,
        experience: experience || undefined,
        domains: domainsList,
        cvUrl: cvUrl || undefined,
        socialLinks: {
          linkedin: linkedinUrl || undefined,
          website: websiteUrl || undefined,
        },
        hubIntake: {
          priorTeachingYears: Number(priorTeachingYears) || 0,
          priorTeachingDetail: priorTeachingDetail || undefined,
          hasPriorCourseCreation,
          priorCourseCreationDetail: priorCourseCreationDetail || undefined,
          teachingChannel: teachingChannel as
            | "PLATFORM"
            | "ONLINE"
            | "IN_PERSON"
            | "CORPORATE"
            | "NONE",
          portfolioUrl: portfolioUrl || undefined,
          hasPriorStudentTraining,
          priorStudentTrainingDetail: priorStudentTrainingDetail || undefined,
        },
      });
      setSuccess(true);
    } catch (err) {
      setError(String(err));
    } finally {
      setSubmitting(false);
    }
  };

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

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-text mb-1">
                {t("priorTeachingYears")}
              </label>
              <input
                type="number"
                min={0}
                max={60}
                value={priorTeachingYears}
                onChange={(e) => setPriorTeachingYears(e.target.value)}
                className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary"
                placeholder={t("priorTeachingYearsPlaceholder")}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-text mb-1">
                {t("priorTeachingDetail")}
              </label>
              <textarea
                value={priorTeachingDetail}
                onChange={(e) => setPriorTeachingDetail(e.target.value)}
                maxLength={1000}
                rows={2}
                className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary"
                placeholder={t("priorTeachingDetailPlaceholder")}
              />
            </div>

            <label className="flex items-start gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={hasPriorCourseCreation}
                onChange={(e) => setHasPriorCourseCreation(e.target.checked)}
                className="mt-1"
              />
              <span className="text-sm text-text">{t("hasPriorCourseCreation")}</span>
            </label>

            {hasPriorCourseCreation && (
              <div>
                <label className="block text-sm font-medium text-text mb-1">
                  {t("priorCourseCreationDetail")}
                </label>
                <textarea
                  value={priorCourseCreationDetail}
                  onChange={(e) => setPriorCourseCreationDetail(e.target.value)}
                  maxLength={1000}
                  rows={2}
                  className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary"
                  placeholder={t("priorCourseCreationDetailPlaceholder")}
                />
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-text mb-1">
                {t("teachingChannel")}
              </label>
              <select
                value={teachingChannel}
                onChange={(e) => setTeachingChannel(e.target.value)}
                className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary"
              >
                {(["PLATFORM", "ONLINE", "IN_PERSON", "CORPORATE", "NONE"] as const).map((c) => (
                  <option key={c} value={c}>
                    {t(`channel_${c}`)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-text mb-1">{t("portfolioUrl")}</label>
              <input
                type="url"
                value={portfolioUrl}
                onChange={(e) => setPortfolioUrl(e.target.value)}
                className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary"
                placeholder={t("portfolioUrlPlaceholder")}
              />
            </div>

            <label className="flex items-start gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={hasPriorStudentTraining}
                onChange={(e) => setHasPriorStudentTraining(e.target.checked)}
                className="mt-1"
              />
              <span className="text-sm text-text">{t("hasPriorStudentTraining")}</span>
            </label>

            {hasPriorStudentTraining && (
              <div>
                <label className="block text-sm font-medium text-text mb-1">
                  {t("priorStudentTrainingDetail")}
                </label>
                <textarea
                  value={priorStudentTrainingDetail}
                  onChange={(e) => setPriorStudentTrainingDetail(e.target.value)}
                  maxLength={1000}
                  rows={2}
                  className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary"
                  placeholder={t("priorStudentTrainingDetailPlaceholder")}
                />
              </div>
            )}
          </div>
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
