import jsPDF from "jspdf";

export interface CertificatePdfData {
  recipientName: string;
  mainLine: string;
  details: { label: string; value: string }[];
  message?: string | null;
  code: string;
  dateIssued: string;
  verifyUrl: string;
  /** Instructor's own logo (opt-in at course/diploma setup) rendered top-right. */
  instructorLogoDataUrl?: string | null;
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
  /** LNKADEMY platform logo (Super-Admin managed) rendered top-center. */
  logoDataUrl?: string | null;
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

function detectImageFormat(dataUrl: string): "PNG" | "JPEG" | "WEBP" {
  if (dataUrl.startsWith("data:image/png")) return "PNG";
  if (dataUrl.startsWith("data:image/webp")) return "WEBP";
  return "JPEG";
}

/**
 * Draws a logo image scaled to fit within maxW×maxH while preserving aspect
 * ratio. `anchorX` is the horizontal anchor position and `hAlign` controls how
 * the scaled box aligns to it (left edge / centered / right edge). Returns the
 * rendered size in mm, or null when the image cannot be rendered.
 */
function addScaledLogo(
  pdf: jsPDF,
  dataUrl: string,
  anchorX: number,
  y: number,
  maxW: number,
  maxH: number,
  hAlign: "left" | "center" | "right",
): { w: number; h: number } | null {
  try {
    const props = pdf.getImageProperties(dataUrl);
    if (!props || !props.width || !props.height) return null;
    const aspect = props.width / props.height;
    let w = maxW;
    let h = w / aspect;
    if (h > maxH) {
      h = maxH;
      w = h * aspect;
    }
    const x = hAlign === "center" ? anchorX - w / 2 : hAlign === "right" ? anchorX - w : anchorX;
    pdf.addImage(dataUrl, detectImageFormat(dataUrl), x, y, w, h);
    return { w, h };
  } catch {
    return null;
  }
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

  // LNKADEMY platform logo (default branding) — centered below the top frame.
  // When present, the organization header shifts down to keep breathing room.
  let orgY = 30;
  let dividerY = 35;
  if (template.logoDataUrl) {
    if (addScaledLogo(pdf, template.logoDataUrl, width / 2, 17, 34, 11, "center") !== null) {
      orgY = 36;
      dividerY = 41;
    }
  }

  // Instructor's own logo (opt-in at course/diploma setup) — top-right corner,
  // inside the border frame, max ~20mm wide per the brand-safety requirement.
  if (data.instructorLogoDataUrl) {
    const rightEdge = width - 12 - 4;
    addScaledLogo(pdf, data.instructorLogoDataUrl, rightEdge, 17, 20, 9, "right");
  }

  pdf.setTextColor(100, 116, 139);
  pdf.setFont(baseFont.family, baseFont.style);
  pdf.setFontSize(13);
  pdf.text(template.organizationName.toUpperCase(), width / 2, orgY, { align: "center" });

  pdf.setDrawColor(r, g, b);
  pdf.setLineWidth(1);
  pdf.line(width / 2 - 45, dividerY, width / 2 + 45, dividerY);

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
