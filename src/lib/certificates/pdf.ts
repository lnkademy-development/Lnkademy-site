import jsPDF from "jspdf";

export interface CertificatePdfData {
  recipientName: string;
  mainLine: string;
  details: { label: string; value: string }[];
  message?: string | null;
  code: string;
  dateIssued: string;
  verifyUrl: string;
}

export interface CertificateTemplateLike {
  id?: string | null;
  organizationName: string;
  title: string;
  recipientLabel: string;
  achievementLabel: string;
  message?: string | null;
  accentColor: string;
  fontFamily: string;
}

const FONT_FALLBACK: Record<string, { family: string; style: "normal" | "bold" }> = {
  Inter: { family: "helvetica", style: "normal" },
  Poppins: { family: "helvetica", style: "normal" },
  "Playfair Display": { family: "times", style: "normal" },
  Cairo: { family: "helvetica", style: "normal" },
};

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const full =
    clean.length === 3
      ? clean.split("").map((c) => c + c).join("")
      : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [26, 58, 143];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function resolveJsFont(fontFamily: string): { family: string; style: "normal" | "bold" } {
  return FONT_FALLBACK[fontFamily] ?? FONT_FALLBACK.Inter!;
}

/**
 * Renders a certificate to an A4 landscape jsPDF document using a template.
 * Pure function — safe to call from both client (save) and server (buffer).
 */
export function buildCertificatePdf(template: CertificateTemplateLike, data: CertificatePdfData): jsPDF {
  const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });

  const width = pdf.internal.pageSize.getWidth();
  const height = pdf.internal.pageSize.getHeight();
  const [r, g, b] = hexToRgb(template.accentColor);
  const baseFont = resolveJsFont(template.fontFamily);

  pdf.setFillColor(248, 250, 252);
  pdf.rect(0, 0, width, height, "F");

  pdf.setDrawColor(r, g, b);
  pdf.setLineWidth(2);
  pdf.rect(8, 8, width - 16, height - 16);
  pdf.setLineWidth(0.5);
  pdf.rect(12, 12, width - 24, height - 24);

  pdf.setTextColor(100, 116, 139);
  pdf.setFont(baseFont.family, baseFont.style);
  pdf.setFontSize(13);
  pdf.text(template.organizationName.toUpperCase(), width / 2, 30, { align: "center" });

  pdf.setDrawColor(r, g, b);
  pdf.setLineWidth(1);
  pdf.line(width / 2 - 45, 35, width / 2 + 45, 35);

  pdf.setFont(baseFont.family, "bold");
  pdf.setFontSize(26);
  pdf.setTextColor(r, g, b);
  pdf.text(pdf.splitTextToSize(template.title, width - 60), width / 2, 46, {
    align: "center",
  });

  pdf.setFont(baseFont.family, baseFont.style);
  pdf.setFontSize(12);
  pdf.setTextColor(100, 116, 139);
  pdf.text(template.recipientLabel, width / 2, 58, { align: "center" });

  pdf.setFont(baseFont.family, "bold");
  pdf.setFontSize(24);
  pdf.setTextColor(15, 23, 42);
  pdf.text(pdf.splitTextToSize(data.recipientName, width - 80), width / 2, 69, {
    align: "center",
  });

  pdf.setFont(baseFont.family, baseFont.style);
  pdf.setFontSize(12);
  pdf.setTextColor(100, 116, 139);
  pdf.text(template.achievementLabel, width / 2, 79, { align: "center" });

  pdf.setFont(baseFont.family, "bold");
  pdf.setFontSize(15);
  pdf.setTextColor(r, g, b);
  pdf.text(pdf.splitTextToSize(data.mainLine, width - 70), width / 2, 88, {
    align: "center",
  });

  let y = 112;
  pdf.setFontSize(10);
  pdf.setTextColor(100, 116, 139);
  for (const detail of data.details) {
    pdf.setFont(baseFont.family, baseFont.style);
    pdf.text(detail.label, 45, y);
    pdf.setFont(baseFont.family, "bold");
    pdf.setTextColor(15, 23, 42);
    pdf.text(pdf.splitTextToSize(detail.value, 90), 120, y);
    pdf.setTextColor(100, 116, 139);
    y += 8;
  }

  pdf.setDrawColor(r, g, b);
  pdf.setLineWidth(0.5);
  pdf.line(width / 2 - 60, height - 34, width / 2 + 60, height - 34);

  if (data.message) {
    pdf.setFont(baseFont.family, baseFont.style);
    pdf.setFontSize(9);
    pdf.setTextColor(71, 85, 105);
    pdf.text(pdf.splitTextToSize(data.message, width - 80), width / 2, height - 24, {
      align: "center",
      maxWidth: width - 80,
    });
  }

  pdf.setFont(baseFont.family, baseFont.style);
  pdf.setFontSize(9);
  pdf.setTextColor(120, 120, 120);
  pdf.text(`Verification Code: ${data.code}`, width / 2, height - 16, {
    align: "center",
  });
  pdf.text(`Verify at: ${data.verifyUrl}`, width / 2, height - 11, {
    align: "center",
  });

  return pdf;
}

export function certificatePdfBuffer(template: CertificateTemplateLike, data: CertificatePdfData): Buffer {
  const pdf = buildCertificatePdf(template, data);
  return Buffer.from(pdf.output("arraybuffer"));
}
