"use client";

import { useRouter } from "next/navigation";
import { CertificateTemplateForm } from "@/components/certificates/template-form";
import type { CertificateTemplateInput } from "@/lib/validations/certificates";

export default function NewCertificateTemplatePage() {
  const router = useRouter();

  const onSubmit = async (input: CertificateTemplateInput) => {
    const { createCertificateTemplate } = await import("@/actions/certificate-templates");
    await createCertificateTemplate(input);
    router.push("/dashboard/admin/certificate-templates");
    router.refresh();
  };

  return (
    <CertificateTemplateForm
      title="New Certificate Template"
      backHref="/dashboard/admin/certificate-templates"
      initial={{ name: "" }}
      onSubmit={onSubmit}
    />
  );
}
