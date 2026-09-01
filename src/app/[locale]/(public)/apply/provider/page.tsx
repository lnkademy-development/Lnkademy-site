"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Store,
  Building2,
  Loader2,
  CheckCircle,
  ArrowLeft,
  AlertCircle,
} from "lucide-react";
import { useTranslations } from "next-intl";
import {
  applyAsProvider,
  getMyProviderApplication,
  type ProviderApplicationView,
} from "@/actions/provider-application";

const inputCls =
  "w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary";

export default function ApplyProviderPage() {
  const t = useTranslations("applyProvider");
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [existing, setExisting] = useState<ProviderApplicationView | null>(null);

  const [companyName, setCompanyName] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [bio, setBio] = useState("");
  const [categories, setCategories] = useState("");
  const [serviceTypes, setServiceTypes] = useState("");
  const [portfolioUrl, setPortfolioUrl] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    getMyProviderApplication()
      .then((app) => setExisting(app))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const splitList = (v: string) =>
    v
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const res = await applyAsProvider({
        companyName,
        contactName,
        contactEmail,
        phone,
        websiteUrl,
        bio,
        categories: splitList(categories),
        serviceTypes: splitList(serviceTypes),
        portfolioUrl,
        notes,
      });
      if (res && res.ok === false) {
        if (res.error === "ALREADY_PENDING" || res.error === "ALREADY_PROVIDER") {
          const app = await getMyProviderApplication();
          if (app) setExisting(app);
          setError(res.error === "ALREADY_PROVIDER" ? t("errAlreadyProvider") : t("errAlreadyPending"));
          setSubmitting(false);
          return;
        }
        setError(t("errGeneric"));
        setSubmitting(false);
        return;
      }
      setSuccess(true);
    } catch {
      setError(t("errUnauthorized"));
    } finally {
      setSubmitting(false);
    }
  };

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
        <Store className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-text">{t("pageTitle")}</h1>
          <p className="text-sm text-text-muted">{t("pageSubtitle")}</p>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="w-6 h-6 animate-spin text-text-muted" />
        </div>
      ) : existing?.status === "PENDING" ? (
        <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg flex items-start gap-2">
          <AlertCircle className="w-5 h-5 text-blue-500 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-blue-700">{t("statusPending")}</p>
            <p className="text-sm text-blue-600 mt-1">{t("statusPendingHint")}</p>
          </div>
        </div>
      ) : existing?.status === "APPROVED" ? (
        <div className="p-4 bg-green-50 border border-green-200 rounded-lg flex items-start gap-2">
          <CheckCircle className="w-5 h-5 text-green-500 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-green-700">{t("statusApproved")}</p>
            <p className="text-sm text-green-600 mt-1">
              <Link href="/dashboard" className="underline">
                {t("statusApprovedGoDashboard")}
              </Link>
            </p>
          </div>
        </div>
      ) : success ? (
        <div className="p-4 bg-green-50 border border-green-200 rounded-lg flex items-start gap-2">
          <CheckCircle className="w-5 h-5 text-green-500 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-green-700">{t("successTitle")}</p>
            <p className="text-sm text-green-600 mt-1">{t("successBody")}</p>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-text mb-1">
                {t("companyName")} <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                required
                minLength={2}
                maxLength={200}
                className={inputCls}
                placeholder={t("companyNamePlaceholder")}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-text mb-1">{t("contactName")}</label>
              <input
                type="text"
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                maxLength={200}
                className={inputCls}
                placeholder={t("contactNamePlaceholder")}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-text mb-1">{t("contactEmail")}</label>
              <input
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                maxLength={254}
                className={inputCls}
                placeholder={t("contactEmailPlaceholder")}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-text mb-1">{t("phone")}</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                maxLength={60}
                className={inputCls}
                placeholder={t("phonePlaceholder")}
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-text mb-1">{t("websiteUrl")}</label>
            <input
              type="url"
              value={websiteUrl}
              onChange={(e) => setWebsiteUrl(e.target.value)}
              maxLength={500}
              className={inputCls}
              placeholder={t("websiteUrlPlaceholder")}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-text mb-1">{t("bio")}</label>
            <textarea
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              maxLength={3000}
              rows={4}
              className={inputCls}
              placeholder={t("bioPlaceholder")}
            />
            <p className="text-xs text-text-muted mt-1">{t("bioCount", { count: bio.length })}</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-text mb-1">{t("categories")}</label>
            <input
              type="text"
              value={categories}
              onChange={(e) => setCategories(e.target.value)}
              className={inputCls}
              placeholder={t("categoriesPlaceholder")}
            />
            <p className="text-xs text-text-muted mt-1">{t("categoriesHint")}</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-text mb-1">{t("serviceTypes")}</label>
            <input
              type="text"
              value={serviceTypes}
              onChange={(e) => setServiceTypes(e.target.value)}
              className={inputCls}
              placeholder={t("serviceTypesPlaceholder")}
            />
            <p className="text-xs text-text-muted mt-1">{t("serviceTypesHint")}</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-text mb-1">{t("portfolioUrl")}</label>
            <input
              type="url"
              value={portfolioUrl}
              onChange={(e) => setPortfolioUrl(e.target.value)}
              maxLength={500}
              className={inputCls}
              placeholder={t("portfolioUrlPlaceholder")}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-text mb-1">{t("notes")}</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={2000}
              rows={3}
              className={inputCls}
              placeholder={t("notesPlaceholder")}
            />
          </div>

          <div className="flex items-center gap-3">
            <Building2 className="w-4 h-4 text-text-muted" />
            <p className="text-xs text-text-muted">{t("hint")}</p>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full px-4 py-3 bg-primary text-white rounded-lg font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Store className="w-5 h-5" />}
            {submitting ? t("submitting") : t("submitApplication")}
          </button>
        </form>
      )}
    </div>
  );
}
