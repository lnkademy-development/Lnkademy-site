"use client";

import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { buildCertificatePdf } from "@/lib/certificates/pdf";
import type { CertificatePdfData, CertificateTemplateLike } from "@/lib/certificates/pdf";

interface PdfDownloadButtonProps {
  template: CertificateTemplateLike;
  data: CertificatePdfData;
  filename?: string;
  label?: string;
  variant?: "primary" | "outline";
}

export function PdfDownloadButton({
  template,
  data,
  filename,
  label = "Download PDF",
  variant = "primary",
}: PdfDownloadButtonProps) {
  const [loading, setLoading] = useState(false);

  const handleDownload = async () => {
    setLoading(true);
    try {
      const pdf = buildCertificatePdf(template, data);
      pdf.save(filename ?? `LNKADEMY-Certificate-${data.code}.pdf`);
    } catch (err) {
      console.error("PDF generation failed:", err);
    } finally {
      setLoading(false);
    }
  };

  const styles =
    variant === "primary"
      ? "bg-primary text-white hover:bg-primary/90"
      : "border border-border text-text hover:bg-surface-muted";

  return (
    <button
      onClick={handleDownload}
      disabled={loading}
      className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 ${styles}`}
    >
      {loading ? (
        <Loader2 className="w-4 h-4 animate-spin" />
      ) : (
        <Download className="w-4 h-4" />
      )}
      {loading ? "Generating..." : label}
    </button>
  );
}
