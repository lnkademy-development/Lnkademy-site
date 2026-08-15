"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Share2, Loader2, CheckCircle, ArrowLeft, AlertCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import { applyAsAffiliate, getMyAffiliateApplication } from "@/actions/affiliate";
import { getFeatureFlagStatus } from "@/actions/feature-flags";

interface Application {
  id: string;
  status: string;
  rejectionReason: string | null;
  createdAt: Date;
  reviewedAt: Date | null;
}

export default function ApplyAffiliatePage() {
  const t = useTranslations("applyAffiliate");
  const router = useRouter();
  const [existingApplication, setExistingApplication] = useState<Application | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [motivation, setMotivation] = useState("");
  const [programEnabled, setProgramEnabled] = useState(true);

  useEffect(() => {
    Promise.all([
      getFeatureFlagStatus("affiliate_program").catch(() => true),
      getMyAffiliateApplication().catch(() => null),
    ])
      .then(([enabled, app]) => {
        setProgramEnabled(enabled);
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
      await applyAsAffiliate({ motivation });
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

  if (!programEnabled) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <div className="text-center max-w-md px-4">
          <Share2 className="w-12 h-12 text-text-muted mx-auto mb-3" />
          <h2 className="text-xl font-bold text-text mb-2">{t("programUnavailable")}</h2>
          <p className="text-text-muted">{t("programUnavailableDesc")}</p>
        </div>
      </div>
    );
  }

  if (existingApplication?.status === "APPROVED") {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <div className="text-center">
          <CheckCircle className="w-12 h-12 text-green-500 mx-auto mb-3" />
          <h2 className="text-xl font-bold text-text mb-2">{t("alreadyAffiliate")}</h2>
          <p className="text-text-muted mb-4">{t("approved")}</p>
          <button
            onClick={() => router.push("/dashboard/affiliate")}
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
          <Share2 className="w-12 h-12 text-yellow-500 mx-auto mb-3" />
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
        <Share2 className="w-8 h-8 text-primary" />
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
            {t("motivation")} <span className="text-red-500">*</span>
          </label>
          <textarea
            value={motivation}
            onChange={(e) => setMotivation(e.target.value)}
            required
            minLength={10}
            maxLength={2000}
            rows={5}
            className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary"
            placeholder={t("motivationPlaceholder")}
          />
          <p className="text-xs text-text-muted mt-1">{t("motivationCount", { count: motivation.length })}</p>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full px-4 py-3 bg-primary text-white rounded-lg font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Share2 className="w-5 h-5" />}
          {submitting ? t("submitting") : t("submitApplication")}
        </button>
      </form>
    </div>
  );
}
