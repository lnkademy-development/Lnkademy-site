"use client";

import { useState } from "react";
import { Upload, Loader2 } from "lucide-react";
import { submitProject } from "@/actions/submission";

interface SubmissionFormProps {
  courseId: string;
  onSubmit?: () => void;
}

export function SubmissionForm({ courseId, onSubmit }: SubmissionFormProps) {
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
      setError(err instanceof Error ? err.message : "Submission failed");
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="bg-success/10 border border-success/20 rounded-lg p-4 text-center">
        <Upload className="w-8 h-8 text-success mx-auto mb-2" />
        <p className="text-sm font-medium text-success">Project submitted successfully!</p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-text mb-1">Project Title</label>
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          maxLength={200}
          className="w-full px-3 py-2 bg-surface-muted border border-border rounded-lg text-sm text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary/30"
          placeholder="e.g. E-Commerce Dashboard"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-text mb-1">Description</label>
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          required
          maxLength={5000}
          rows={4}
          className="w-full px-3 py-2 bg-surface-muted border border-border rounded-lg text-sm text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
          placeholder="Describe your project, technologies used, key features..."
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-text mb-1">Submission URL</label>
        <input
          type="url"
          value={submissionUrl}
          onChange={(e) => setSubmissionUrl(e.target.value)}
          required
          className="w-full px-3 py-2 bg-surface-muted border border-border rounded-lg text-sm text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary/30"
          placeholder="https://github.com/username/project"
        />
      </div>

      {error && (
        <div className="bg-error/10 border border-error/20 rounded-lg p-3 text-sm text-error">
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={loading || !title.trim() || !description.trim() || !submissionUrl.trim()}
        className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
      >
        {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
        {loading ? "Submitting..." : "Submit Project"}
      </button>
    </form>
  );
}
