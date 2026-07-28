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
import { applyAsInstructor, getMyApplication } from "@/actions/instructor";

interface Application {
  id: string;
  status: string;
  rejectionReason: string | null;
  createdAt: Date;
  reviewedAt: Date | null;
}

export default function ApplyInstructorPage() {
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
          <h2 className="text-xl font-bold text-text mb-2">Already an Instructor</h2>
          <p className="text-text-muted mb-4">Your application was approved.</p>
          <button
            onClick={() => router.push("/dashboard/instructor")}
            className="px-4 py-2 bg-primary text-white rounded-lg text-sm"
          >
            Go to Dashboard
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
          <h2 className="text-xl font-bold text-text mb-2">Application Pending</h2>
          <p className="text-text-muted">
            Your instructor application is under review. We&apos;ll notify you once a decision is
            made.
          </p>
        </div>
      </div>
    );
  }

  if (success) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <div className="text-center">
          <CheckCircle className="w-12 h-12 text-green-500 mx-auto mb-3" />
          <h2 className="text-xl font-bold text-text mb-2">Application Submitted</h2>
          <p className="text-text-muted mb-4">
            Your instructor application has been submitted for review.
          </p>
          <button
            onClick={() => router.push("/dashboard")}
            className="px-4 py-2 bg-primary text-white rounded-lg text-sm"
          >
            Back to Dashboard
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
        Back
      </button>

      <div className="flex items-center gap-3 mb-8">
        <GraduationCap className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-text">Apply as Instructor</h1>
          <p className="text-sm text-text-muted">
            Tell us about your experience and expertise
          </p>
        </div>
      </div>

      {existingApplication?.status === "REJECTED" && (
        <div className="p-4 mb-6 bg-red-50 border border-red-200 rounded-lg">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-5 h-5 text-red-500 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-red-700">Previous Application Rejected</p>
              {existingApplication.rejectionReason && (
                <p className="text-sm text-red-600 mt-1">
                  Reason: {existingApplication.rejectionReason}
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
            Bio <span className="text-red-500">*</span>
          </label>
          <textarea
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            required
            minLength={50}
            maxLength={2000}
            rows={4}
            className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary"
            placeholder="Tell us about your teaching experience and areas of expertise (minimum 50 characters)..."
          />
          <p className="text-xs text-text-muted mt-1">{bio.length}/2000</p>
        </div>

        <div>
          <label className="block text-sm font-medium text-text mb-1">
            Experience
          </label>
          <textarea
            value={experience}
            onChange={(e) => setExperience(e.target.value)}
            maxLength={1000}
            rows={3}
            className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary"
            placeholder="Years of experience, notable projects, certifications..."
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-text mb-1">
            Domains of Expertise <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={domains}
            onChange={(e) => setDomains(e.target.value)}
            required
            className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary"
            placeholder="e.g. Web Development, React, Node.js (comma-separated)"
          />
          <p className="text-xs text-text-muted mt-1">Separate domains with commas</p>
        </div>

        <div>
          <label className="block text-sm font-medium text-text mb-1">CV URL</label>
          <input
            type="url"
            value={cvUrl}
            onChange={(e) => setCvUrl(e.target.value)}
            className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary"
            placeholder="https://..."
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-text mb-1">LinkedIn</label>
            <input
              type="url"
              value={linkedinUrl}
              onChange={(e) => setLinkedinUrl(e.target.value)}
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary"
              placeholder="https://linkedin.com/in/..."
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-text mb-1">Website</label>
            <input
              type="url"
              value={websiteUrl}
              onChange={(e) => setWebsiteUrl(e.target.value)}
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary"
              placeholder="https://..."
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full px-4 py-3 bg-primary text-white rounded-lg font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <GraduationCap className="w-5 h-5" />}
          {submitting ? "Submitting..." : "Submit Application"}
        </button>
      </form>
    </div>
  );
}
