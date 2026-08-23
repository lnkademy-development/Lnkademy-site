"use client";

import { useState, useTransition, useCallback } from "react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useRouter } from "next/navigation";
import {
  Loader2,
  AlertCircle,
  CheckCircle,
  Upload,
  X,
  Send,
  ArrowLeft,
} from "lucide-react";
import { submitSupportRequest } from "@/actions/support-requests";
import Link from "next/link";

const CATEGORIES = [
  { value: "payment", labelKey: "categoryPayment" },
  { value: "course_content", labelKey: "categoryCourseContent" },
  { value: "technical_bug", labelKey: "categoryTechnicalBug" },
  { value: "account", labelKey: "categoryAccount" },
  { value: "other", labelKey: "categoryOther" },
] as const;

export default function ReportProblemPage() {
  const t = useTranslations("reportProblem");
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);

  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);

  const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (!selected) return;

    if (selected.size > 10 * 1024 * 1024) {
      setResult({ ok: false, message: "File must be under 10MB." });
      return;
    }

    setFile(selected);
    if (selected.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onload = () => setFilePreview(reader.result as string);
      reader.readAsDataURL(selected);
    } else {
      setFilePreview(null);
    }
  }, []);

  const removeFile = useCallback(() => {
    setFile(null);
    setFilePreview(null);
  }, []);

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      setResult(null);

      if (!category) {
        setResult({ ok: false, message: t("errorNoCategory") });
        return;
      }
      if (!description.trim() || description.length > 5000) {
        setResult({ ok: false, message: t("errorNoDescription") });
        return;
      }

      startTransition(async () => {
        try {
          let attachmentUrl: string | undefined;
          let attachmentName: string | undefined;

          if (file) {
            const formData = new FormData();
            formData.append("file", file);
            const uploadRes = await fetch("/api/support-attachments/upload", {
              method: "POST",
              body: formData,
            });
            if (!uploadRes.ok) {
              const err = await uploadRes.json();
              setResult({ ok: false, message: err.error || "Upload failed" });
              return;
            }
            const uploadData = await uploadRes.json();
            attachmentUrl = uploadData.fileUrl;
            attachmentName = file.name;
          }

          const pageContext =
            typeof window !== "undefined" ? window.location.href : undefined;

          await submitSupportRequest({
            category,
            description: description.trim(),
            attachmentUrl,
            attachmentName,
            pageContext,
          });

          setResult({ ok: true, message: t("successMessage") });
          setCategory("");
          setDescription("");
          setFile(null);
          setFilePreview(null);
        } catch (err: any) {
          const msg = err?.message?.startsWith("VALIDATION_FAILED:")
            ? err.message.split(": ").slice(1).join(": ")
            : err?.message?.startsWith("RATE_LIMITED:")
              ? err.message.split(": ").slice(1).join(": ")
              : t("errorGeneric");
          setResult({ ok: false, message: msg });
        }
      });
    },
    [category, description, file, t]
  );

  return (
    <div className="min-h-screen bg-surface-alt">
      {/* Hero */}
      <section className="bg-gradient-to-br from-primary-dark to-primary text-white py-16">
        <div className="max-w-3xl mx-auto px-6 text-center">
          <h1 className="text-4xl font-bold mb-4">{t("title")}</h1>
          <p className="text-white/80 text-lg">{t("subtitle")}</p>
        </div>
      </section>

      {/* Form */}
      <section className="max-w-2xl mx-auto px-6 py-12">
        <div className="bg-surface border border-border rounded-xl p-8">
          {result && (
            <div
              className={`mb-6 p-4 rounded-lg flex items-start gap-3 ${
                result.ok
                  ? "bg-green-50 border border-green-200 text-green-800"
                  : "bg-red-50 border border-red-200 text-red-800"
              }`}
            >
              {result.ok ? (
                <CheckCircle className="w-5 h-5 mt-0.5 shrink-0" />
              ) : (
                <AlertCircle className="w-5 h-5 mt-0.5 shrink-0" />
              )}
              <p className="text-sm">{result.message}</p>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Category */}
            <div>
              <label className="block text-sm font-medium text-text mb-2">
                {t("categoryLabel")}
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full border border-border rounded-lg px-4 py-2.5 bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary/40"
              >
                <option value="">{t("categoryPlaceholder")}</option>
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {t(c.labelKey)}
                  </option>
                ))}
              </select>
            </div>

            {/* Description */}
            <div>
              <label className="block text-sm font-medium text-text mb-2">
                {t("descriptionLabel")}
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={6}
                maxLength={5000}
                placeholder={t("descriptionPlaceholder")}
                className="w-full border border-border rounded-lg px-4 py-2.5 bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary/40 resize-y"
              />
              <p className="text-xs text-text-muted mt-1">
                {description.length}/5000
              </p>
            </div>

            {/* File upload */}
            <div>
              <label className="block text-sm font-medium text-text mb-2">
                {t("attachmentLabel")}
              </label>
              <p className="text-xs text-text-muted mb-3">{t("attachmentHint")}</p>
              {file ? (
                <div className="flex items-center gap-3 p-3 bg-surface-alt border border-border rounded-lg">
                  {filePreview ? (
                    <img
                      src={filePreview}
                      alt="Preview"
                      className="w-12 h-12 rounded object-cover"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded bg-primary/10 flex items-center justify-center">
                      <Upload className="w-5 h-5 text-primary" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-text truncate">{file.name}</p>
                    <p className="text-xs text-text-muted">
                      {(file.size / 1024).toFixed(1)} KB
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={removeFile}
                    className="p-1 hover:bg-red-100 rounded text-red-500"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <label className="flex items-center justify-center gap-2 border-2 border-dashed border-border rounded-lg p-6 cursor-pointer hover:border-primary/40 transition-colors">
                  <Upload className="w-5 h-5 text-text-muted" />
                  <span className="text-sm text-text-muted">
                    {t("attachmentBrowse")}
                  </span>
                  <input
                    type="file"
                    onChange={handleFileChange}
                    accept=".jpg,.jpeg,.png,.gif,.pdf,.txt,.zip"
                    className="hidden"
                  />
                </label>
              )}
            </div>

            {/* Submit */}
            <button
              type="submit"
              disabled={isPending || !category || !description.trim()}
              className="w-full flex items-center justify-center gap-2 bg-primary text-white font-semibold py-3 rounded-lg hover:bg-primary-dark disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {isPending ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {t("submitting")}
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  {t("submit")}
                </>
              )}
            </button>
          </form>
        </div>

        <div className="mt-6 text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm text-text-muted hover:text-primary transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            {t("backToHome")}
          </Link>
        </div>
      </section>
    </div>
  );
}
