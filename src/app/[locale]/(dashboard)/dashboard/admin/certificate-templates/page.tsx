"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Award,
  Loader2,
  Plus,
  Trash2,
  ToggleLeft,
  ToggleRight,
  Pencil,
} from "lucide-react";
import { PlatformLogoManager } from "@/components/certificates/platform-logo-manager";

interface Template {
  id: string;
  type: "COURSE" | "VOLUNTEER" | "HUB" | "DIPLOMA";
  name: string;
  isActive: boolean;
  isDefault: boolean;
  organizationName: string;
  title: string;
  accentColor: string;
  fontFamily: string;
  updatedAt: Date;
  issuedCount: number;
}

const TYPE_LABELS: Record<string, string> = {
  COURSE: "Course",
  VOLUNTEER: "Volunteer",
  HUB: "Program",
  DIPLOMA: "Diploma",
};

export default function AdminCertificateTemplatesPage() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);

  const load = async () => {
    try {
      const { listCertificateTemplates } = await import("@/actions/certificate-templates");
      setTemplates(await listCertificateTemplates());
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleToggle = async (id: string, current: boolean) => {
    setProcessingId(id);
    try {
      const { setCertificateTemplateActive } = await import("@/actions/certificate-templates");
      await setCertificateTemplateActive(id, !current);
      await load();
    } catch (e) {
      setError(String(e));
    } finally {
      setProcessingId(null);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Delete template "${name}"? Issued certificates keep their stored PDF.`)) return;
    setProcessingId(id);
    try {
      const { deleteCertificateTemplate } = await import("@/actions/certificate-templates");
      await deleteCertificateTemplate(id);
      await load();
    } catch (e) {
      setError(String(e));
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Award className="w-8 h-8 text-primary" />
          <div>
            <h1 className="text-2xl font-bold text-text">Certificate Templates</h1>
            <p className="text-sm text-text-muted">
              Customize the design of every certificate issued on the platform
            </p>
          </div>
        </div>
        <Link
          href="/dashboard/admin/certificate-templates/new"
          className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90"
        >
          <Plus className="w-4 h-4" />
          New Template
        </Link>
      </div>

      {error && (
        <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
          <button onClick={() => setError(null)} className="ml-2 underline">dismiss</button>
        </div>
      )}

      <PlatformLogoManager />

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : templates.length === 0 ? (
        <div className="text-center py-20">
          <Award className="w-12 h-12 text-text-muted mx-auto mb-3" />
          <p className="text-text-muted">
            No templates yet — create one to start customizing certificate design.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {templates.map((template) => (
            <div key={template.id} className="bg-surface border border-border rounded-lg p-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div
                    className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
                    style={{ backgroundColor: `${template.accentColor}1a`, color: template.accentColor }}
                  >
                    <Award className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <span className="font-semibold text-text">{template.name}</span>
                      <span className="px-2 py-0.5 text-xs rounded font-medium bg-surface-muted text-text-muted">
                        {TYPE_LABELS[template.type]}
                      </span>
                      {template.isDefault && (
                        <span className="px-2 py-0.5 text-xs rounded font-medium bg-blue-100 text-blue-700">
                          Default
                        </span>
                      )}
                      {!template.isActive && (
                        <span className="px-2 py-0.5 text-xs rounded font-medium bg-gray-100 text-gray-500">
                          Inactive
                        </span>
                      )}
                      <span className="px-2 py-0.5 text-xs rounded font-medium bg-green-100 text-green-700">
                        {template.issuedCount} issued
                      </span>
                    </div>
                    <p className="text-xs text-text-muted">
                      <span className="font-mono">{template.organizationName}</span>
                      {" · "}{template.title}
                      {" · "}{template.fontFamily}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    href={`/dashboard/admin/certificate-templates/${template.id}`}
                    className="p-1.5 rounded-lg hover:bg-surface-muted"
                    title="Edit"
                  >
                    <Pencil className="w-5 h-5 text-text-muted" />
                  </Link>
                  <button
                    onClick={() => handleToggle(template.id, template.isActive)}
                    disabled={processingId === template.id}
                    className="p-1.5 rounded-lg hover:bg-surface-muted"
                    title={template.isActive ? "Deactivate" : "Activate"}
                  >
                    {template.isActive ? (
                      <ToggleRight className="w-5 h-5 text-green-600" />
                    ) : (
                      <ToggleLeft className="w-5 h-5 text-gray-400" />
                    )}
                  </button>
                  <button
                    onClick={() => handleDelete(template.id, template.name)}
                    disabled={processingId === template.id}
                    className="p-1.5 rounded-lg hover:bg-red-50 text-text-muted hover:text-red-600"
                    title="Delete"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
