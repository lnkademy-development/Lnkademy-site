"use client";

import { useState } from "react";
import { actionFailureMessage } from "@/lib/action-message";
import { useTranslations } from "next-intl";
import { Upload, Loader2, CheckCircle, Pencil } from "lucide-react";
import { submitProject, updateSubmission } from "@/actions/submission";

interface ExistingSubmission {
  id: string;
  title: string;
  description: string;
  submissionUrl: string;
}

interface SubmissionFormProps {
  courseId: string;
  lessonId?: string;
  existingSubmission?: ExistingSubmission | null;
  onSubmit?: () => void;
}

export function SubmissionForm({ courseId, lessonId, existingSubmission, onSubmit }: SubmissionFormProps) {
  const t = useTranslations("course.peer");
  const [title, setTitle] = useState(existingSubmission?.title ?? "");
  const [description, setDescription] = useState(existingSubmission?.description ?? "");
  const [submissionUrl, setSubmissionUrl] = useState(existingSubmission?.submissionUrl ?? "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isEditing, setIsEditing] = useState(!existingSubmission);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      if (existingSubmission) {
        await updateSubmission({ submissionId: existingSubmission.id, title, description, submissionUrl });
      } else {
        await submitProject({ courseId, lessonId, title, description, submissionUrl });
      }
      setSuccess(true);
      setIsEditing(false);
      onSubmit?.();
    } catch (err) {
      setError(
        actionFailureMessage(err, {
          rateLimited: t("errors.actions.rateLimited"),
          fallback: t("reviewFailed"),
        })
      );
    } finally {
      setLoading(false);
    }
  };

  if (success && !existingSubmission) {
    return (
      <div role="status" aria-live="polite" className="bg-success/10 border border-success/20 rounded-lg p-4 text-center">
        <CheckCircle className="w-8 h-8 text-success mx-auto mb-2" aria-hidden="true" />
        <p className="text-sm font-medium text-success">{t("submitSuccess")}</p>
      </div>
    );
  }

  if (existingSubmission && !isEditing && !success) {
    return (
      <div className="space-y-3">
        <div className="bg-success/10 border border-success/20 rounded-lg p-3 text-sm text-success flex items-center gap-2">
          <CheckCircle className="w-4 h-4 shrink-0" />
          {t("assignmentAlreadySubmitted")}
        </div>
        <div className="bg-surface-muted rounded-lg p-3 space-y-1 text-sm">
          <p className="text-text font-medium">{existingSubmission.title}</p>
          <p className="text-text-muted truncate">{existingSubmission.submissionUrl}</p>
        </div>
        <button
          type="button"
          onClick={() => setIsEditing(true)}
          className="flex items-center gap-1.5 text-sm text-primary hover:text-primary/80 transition-colors"
        >
          <Pencil className="w-3.5 h-3.5" />
          {t("editSubmission")}
        </button>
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

      {success && existingSubmission && (
        <div role="status" aria-live="polite" className="bg-success/10 border border-success/20 rounded-lg p-3 text-sm text-success">
          {t("updateSuccess")}
        </div>
      )}

      <div className="flex gap-2">
        {existingSubmission && (
          <button
            type="button"
            onClick={() => { setIsEditing(false); setTitle(existingSubmission.title); setDescription(existingSubmission.description); setSubmissionUrl(existingSubmission.submissionUrl); setError(null); setSuccess(false); }}
            className="px-4 py-2.5 bg-surface-muted text-text rounded-lg text-sm font-medium hover:bg-surface-muted/80 transition-colors"
          >
            {t("cancel")}
          </button>
        )}
        <button
          type="submit"
          disabled={loading || !title.trim() || !description.trim() || !submissionUrl.trim()}
          className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Upload className="w-4 h-4" aria-hidden="true" />}
          {loading ? t("submitLoading") : existingSubmission ? t("updateSubmission") : t("submitButton")}
        </button>
      </div>
    </form>
  );
}
