"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { CertificateTemplateForm } from "@/components/certificates/template-form";
import type { CertificateTemplateInput } from "@/lib/validations/certificates";

export default function EditCertificateTemplatePage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [initial, setInitial] = useState<CertificateTemplateInput | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const { getCertificateTemplate } = await import("@/actions/certificate-templates");
        const template = await getCertificateTemplate(id);
        setInitial({
          type: template.type,
          name: template.name,
          isActive: template.isActive,
          organizationName: template.organizationName,
          title: template.title,
          recipientLabel: template.recipientLabel,
          achievementLabel: template.achievementLabel,
          message: template.message ?? "",
          accentColor: template.accentColor as CertificateTemplateInput["accentColor"],
          fontFamily: template.fontFamily as CertificateTemplateInput["fontFamily"],
          isDefault: template.isDefault,
        });
      } catch (e) {
        setError(String(e));
      }
    })();
  }, [id]);

  const onSubmit = async (input: CertificateTemplateInput) => {
    const { updateCertificateTemplate } = await import("@/actions/certificate-templates");
    await updateCertificateTemplate(id, input);
    router.push("/dashboard/admin/certificate-templates");
    router.refresh();
  };

  if (error) {
    return (
      <div className="p-6 max-w-3xl mx-auto">
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">{error}</div>
      </div>
    );
  }

  if (!initial) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <CertificateTemplateForm
      title="Edit Certificate Template"
      backHref="/dashboard/admin/certificate-templates"
      initial={initial}
      onSubmit={onSubmit}
    />
  );
}
