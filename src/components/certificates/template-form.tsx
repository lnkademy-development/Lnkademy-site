"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, Save, Eye } from "lucide-react";
import { buildCertificatePdf } from "@/lib/certificates/pdf";
import { ALLOWED_COLORS, ALLOWED_FONTS } from "@/lib/validations/profile-layout";
import type { CertificateTemplateInput } from "@/lib/validations/certificates";

const TYPE_LABELS: Record<string, string> = {
  COURSE: "Course Completion",
  VOLUNTEER: "Volunteer Service",
  HUB: "Instructor Program",
  DIPLOMA: "Diploma",
};

export function CertificateTemplateForm({
  title,
  backHref,
  initial,
  onSubmit,
}: {
  title: string;
  backHref: string;
  initial: Partial<CertificateTemplateInput> & { name?: string };
  onSubmit: (input: CertificateTemplateInput) => Promise<void>;
}) {
  const [form, setForm] = useState<CertificateTemplateInput>({
    type: "COURSE",
    name: "",
    isActive: true,
    organizationName: "LNKADEMY",
    title: "Certificate of Completion",
    recipientLabel: "This is to certify that",
    achievementLabel: "has successfully completed",
    message: "",
    accentColor: "#1a3a8f",
    fontFamily: "Inter",
    isDefault: false,
    ...initial,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const set = <K extends keyof CertificateTemplateInput>(key: K, value: CertificateTemplateInput[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const handleSubmit = async () => {
    setSaving(true);
    setError(null);
    setSuccess(false);
    try {
      await onSubmit(form);
      setSuccess(true);
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(false);
    }
  };

  const handlePreview = () => {
    const pdf = buildCertificatePdf(form, {
      recipientName: "Sample Recipient",
      mainLine: "Sample Program / Course Title",
      details: [
        { label: "Instructor", value: "Jane Doe" },
        { label: "Date Issued", value: new Date().toLocaleDateString("en-US") },
      ],
      code: "A1B2C3D4",
      dateIssued: new Date().toLocaleDateString("en-US"),
      verifyUrl: "https://lnkademy.com/verify/A1B2C3D4",
    });
    pdf.save("certificate-preview.pdf");
  };

  return (
    <div className="p-6 max-w-3xl mx-auto">
      <Link
        href={backHref}
        className="flex items-center gap-2 text-sm text-text-muted hover:text-text mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Templates
      </Link>

      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-text">{title}</h1>
          <p className="text-sm text-text-muted mt-1">
            Design the certificate style shown on every {TYPE_LABELS[form.type]} certificate.
          </p>
        </div>
        <button
          onClick={handlePreview}
          className="flex items-center gap-2 px-4 py-2 border border-border rounded-lg text-sm font-medium hover:bg-surface-muted"
        >
          <Eye className="w-4 h-4" />
          Preview PDF
        </button>
      </div>

      {error && (
        <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
          <button onClick={() => setError(null)} className="ml-2 underline">dismiss</button>
        </div>
      )}
      {success && (
        <div className="p-3 mb-4 bg-green-50 border border-green-200 rounded-lg text-sm text-green-700">
          Template saved successfully.
        </div>
      )}

      <div className="bg-surface border border-border rounded-lg p-6 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm text-text-muted mb-1">Certificate Type</label>
            <select
              value={form.type}
              onChange={(e) => set("type", e.target.value as CertificateTemplateInput["type"])}
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
            >
              <option value="COURSE">Course Completion</option>
              <option value="VOLUNTEER">Volunteer Service</option>
              <option value="HUB">Instructor Program</option>
              <option value="DIPLOMA">Diploma</option>
            </select>
          </div>
          <div>
            <label className="block text-sm text-text-muted mb-1">Template Name (unique)</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="e.g. Default Course Certificate"
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm text-text-muted mb-1">Organization Name</label>
          <input
            type="text"
            value={form.organizationName}
            onChange={(e) => set("organizationName", e.target.value)}
            className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
          />
        </div>

        <div>
          <label className="block text-sm text-text-muted mb-1">Title</label>
          <input
            type="text"
            value={form.title}
            onChange={(e) => set("title", e.target.value)}
            placeholder="e.g. Certificate of Completion"
            className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm text-text-muted mb-1">Recipient Label</label>
            <input
              type="text"
              value={form.recipientLabel}
              onChange={(e) => set("recipientLabel", e.target.value)}
              placeholder="e.g. This is to certify that"
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
            />
          </div>
          <div>
            <label className="block text-sm text-text-muted mb-1">Achievement Label</label>
            <input
              type="text"
              value={form.achievementLabel}
              onChange={(e) => set("achievementLabel", e.target.value)}
              placeholder="e.g. has successfully completed"
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm text-text-muted mb-1">Message (optional)</label>
          <textarea
            value={form.message ?? ""}
            onChange={(e) => set("message", e.target.value)}
            rows={3}
            placeholder="Optional footer message shown above the verification code"
            className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm text-text-muted mb-1">Accent Color</label>
            <div className="flex flex-wrap gap-2">
              {ALLOWED_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  onClick={() => set("accentColor", color)}
                  title={color}
                  className={`w-7 h-7 rounded-full border ${
                    form.accentColor === color ? "ring-2 ring-offset-2 ring-text" : "border-border"
                  }`}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </div>
          <div>
            <label className="block text-sm text-text-muted mb-1">Font Family</label>
            <select
              value={form.fontFamily}
              onChange={(e) =>
                set("fontFamily", e.target.value as CertificateTemplateInput["fontFamily"])
              }
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
            >
              {ALLOWED_FONTS.map((font) => (
                <option key={font} value={font}>{font}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-6 pt-2">
          <label className="flex items-center gap-2 text-sm text-text">
            <input
              type="checkbox"
              checked={form.isDefault}
              onChange={(e) => set("isDefault", e.target.checked)}
              className="w-4 h-4 accent-primary"
            />
            Use as default for this type
          </label>
          <label className="flex items-center gap-2 text-sm text-text">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => set("isActive", e.target.checked)}
              className="w-4 h-4 accent-primary"
            />
            Active (used for new certificates)
          </label>
        </div>
      </div>

      <div className="flex items-center gap-3 mt-6">
        <button
          onClick={handleSubmit}
          disabled={saving || !form.name || !form.title}
          className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-50"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          Save Template
        </button>
        <Link href={backHref} className="px-4 py-2 text-sm text-text-muted hover:text-text">
          Cancel
        </Link>
      </div>
    </div>
  );
}
