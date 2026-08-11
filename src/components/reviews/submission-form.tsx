"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Upload, Loader2, CheckCircle } from "lucide-react";
import { submitProject } from "@/actions/submission";

interface SubmissionFormProps {
  courseId: string;
  onSubmit?: () => void;
}

export function SubmissionForm({ courseId, onSubmit }: SubmissionFormProps) {
  const t = useTranslations("course.peer");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [submissionUrl, setSubmissionUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      await submitProject({ courseId, title, description, submissionUrl });
      setSuccess(true);
      onSubmit?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("reviewFailed"));
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div role="status" aria-live="polite" className="bg-success/10 border border-success/20 rounded-lg p-4 text-center">
        <CheckCircle className="w-8 h-8 text-success mx-auto mb-2" aria-hidden="true" />
        <p className="text-sm font-medium text-success">{t("submitSuccess")}</p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div>
        <label htmlFor="peer-submission-title" className="block text-sm font-medium text-text mb-1">
          {t("projectTitleLabel")}
        </label>
        <input
          id="peer-submission-title"
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          maxLength={200}
          className="w-full px-3 py-2 bg-surface-muted border border-border rounded-lg text-sm text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary/30"
          placeholder={t("projectTitlePlaceholder")}
        />
      </div>

      <div>
        <label htmlFor="peer-submission-description" className="block text-sm font-medium text-text mb-1">
          {t("descriptionLabel")}
        </label>
        <textarea
          id="peer-submission-description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          required
          maxLength={5000}
          rows={4}
          className="w-full px-3 py-2 bg-surface-muted border border-border rounded-lg text-sm text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
          placeholder={t("descriptionPlaceholder")}
        />
      </div>

      <div>
        <label htmlFor="peer-submission-url" className="block text-sm font-medium text-text mb-1">
          {t("urlLabel")}
        </label>
        <input
          id="peer-submission-url"
          type="url"
          value={submissionUrl}
          onChange={(e) => setSubmissionUrl(e.target.value)}
          required
          className="w-full px-3 py-2 bg-surface-muted border border-border rounded-lg text-sm text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary/30"
          placeholder={t("urlPlaceholder")}
        />
      </div>

      {error && (
        <div role="alert" className="bg-error/10 border border-error/20 rounded-lg p-3 text-sm text-error">
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={loading || !title.trim() || !description.trim() || !submissionUrl.trim()}
        className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {loading ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Upload className="w-4 h-4" aria-hidden="true" />}
        {loading ? t("submitLoading") : t("submitButton")}
      </button>
    </form>
  );
}
