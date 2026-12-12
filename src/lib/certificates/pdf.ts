import jsPDF from "jspdf";
import { sanitizePdfText } from "@/lib/certificates/security";

export interface CertificatePdfData {
  recipientName: string;
  mainLine: string;
  details: { label: string; value: string }[];
  message?: string | null;
  code: string;
  dateIssued: string;
  verifyUrl: string;
  instructorLogoDataUrl?: string | null;
  organizationLogoDataUrl?: string | null;
  organizationName?: string | null;
  /** Chapter/module titles (course cert) or component course titles (diploma cert). */
  syllabus?: string[];
  /** Computed grade or completion text, e.g. "87%" or "Completed with Distinction". */
  gradeText?: string | null;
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
  logoDataUrl?: string | null;
}

const FONT_FALLBACK: Record<string, { family: string; style: "normal" | "bold" }> = {
  Inter: { family: "helvetica", style: "normal" },
  Poppins: { family: "helvetica", style: "normal" },
  "Playfair Display": { family: "times", style: "normal" },
  Cairo: { family: "helvetica", style: "normal" },
};

const SYLLABUS_MAX_VISIBLE = 20;
const SYLLABUS_COL_WIDTH = 85;
const SYLLABUS_ROW_HEIGHT = 5;

function hexToRgb(hex: string): [number, number, number] {
  if (!/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(hex)) {
    return [26, 58, 143];
  }
  const clean = hex.replace("#", "");
  const full =
    clean.length === 3
      ? clean.split("").map((c) => c + c).join("")
      : clean;
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function safeLogoDataUrl(dataUrl: string | null | undefined): string | null {
  if (!dataUrl) return null;
  return /^data:image\/(?:png|jpe?g|webp);base64,[A-Za-z0-9+/=]+$/.test(
    dataUrl,
  )
    ? dataUrl
    : null;
}

function resolveJsFont(fontFamily: string): { family: string; style: "normal" | "bold" } {
  return FONT_FALLBACK[fontFamily] ?? FONT_FALLBACK.Inter!;
}

function detectImageFormat(dataUrl: string): "PNG" | "JPEG" | "WEBP" {
  if (dataUrl.startsWith("data:image/png")) return "PNG";
  if (dataUrl.startsWith("data:image/webp")) return "WEBP";
  return "JPEG";
}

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

function drawDecorativeCorner(
  pdf: jsPDF,
  x: number,
  y: number,
  size: number,
  r: number,
  g: number,
  b: number,
  flipX: boolean,
  flipY: boolean,
) {
  pdf.setDrawColor(r, g, b);
  pdf.setLineWidth(0.8);
  const sx = flipX ? -1 : 1;
  const sy = flipY ? -1 : 1;
  pdf.line(x, y, x + sx * size, y);
  pdf.line(x, y, x, y + sy * size);
  pdf.setLineWidth(0.4);
  pdf.line(x + sx * 2, y + sy * 1, x + sx * (size * 0.4), y + sy * 1);
  pdf.line(x + sx * 1, y + sy * 2, x + sx * 1, y + sy * (size * 0.4));
}

/**
 * Draws a two-column syllabus list (chapter titles or course titles).
 * Returns the Y position after the last row.
 */
function drawSyllabusSection(
  pdf: jsPDF,
  items: string[],
  startY: number,
  width: number,
  r: number,
  g: number,
  b: number,
  fontFamily: string,
  label: string,
): number {
  const cx = width / 2;
  let y = startY;

  // Section label
  pdf.setFont(fontFamily, "bold");
  pdf.setFontSize(9);
  pdf.setTextColor(r, g, b);
  pdf.text(label.toUpperCase(), cx, y, { align: "center" });
  y += 5;

  // Thin divider
  pdf.setDrawColor(r, g, b);
  pdf.setLineWidth(0.3);
  pdf.line(cx - 40, y, cx + 40, y);
  y += 5;

  const visibleItems = items.slice(0, SYLLABUS_MAX_VISIBLE);
  const overflow = items.length - SYLLABUS_MAX_VISIBLE;
  const cols = items.length <= 6 ? 1 : 2;
  const colStartX = cols === 2 ? cx - SYLLABUS_COL_WIDTH / 2 : cx;

  pdf.setFont(fontFamily, "normal");
  pdf.setFontSize(8);
  pdf.setTextColor(50, 50, 60);

  for (let i = 0; i < visibleItems.length; i++) {
    const col = cols === 2 ? i % 2 : 0;
    const row = cols === 2 ? Math.floor(i / 2) : i;
    const x = cols === 2
      ? col === 0
        ? cx - SYLLABUS_COL_WIDTH / 2
        : cx + 4
      : cx - SYLLABUS_COL_WIDTH / 2;

    const num = `${i + 1}. `;
    const numW = pdf.getTextWidth(num);
    const textMaxW = cols === 2 ? SYLLABUS_COL_WIDTH - 4 - numW : SYLLABUS_COL_WIDTH * 2 - numW;

    const itemY = y + row * SYLLABUS_ROW_HEIGHT;

    // Number
    pdf.setFont(fontFamily, "bold");
    pdf.text(num, x, itemY);

    // Text (truncated with ellipsis if too long)
    pdf.setFont(fontFamily, "normal");
    const text = visibleItems[i];
    let displayText = pdf.splitTextToSize(text, textMaxW)[0] ?? text;
    if (displayText.length < text.length) {
      displayText = displayText.slice(0, -3) + "...";
    }
    pdf.text(displayText, x + numW, itemY);
  }

  const totalRows = cols === 2 ? Math.ceil(visibleItems.length / 2) : visibleItems.length;
  y += totalRows * SYLLABUS_ROW_HEIGHT + 2;

  if (overflow > 0) {
    pdf.setFont(fontFamily, "italic");
    pdf.setFontSize(7.5);
    pdf.setTextColor(120, 120, 130);
    pdf.text(`...and ${overflow} more`, cx, y, { align: "center" });
    y += 5;
  }

  return y;
}

/**
 * Renders a certificate to an A4 landscape jsPDF document.
 * Professional layout with decorative corners, logo row, syllabus, and grade.
 */
export function buildCertificatePdf(template: CertificateTemplateLike, data: CertificatePdfData): jsPDF {
  // All text and image inputs are untrusted (course/org/user fields). Normalize
  // them here so every renderer call site shares one safety boundary.
  template = {
    ...template,
    organizationName: sanitizePdfText(template.organizationName, 80) || "LNKADEMY",
    title: sanitizePdfText(template.title, 120) || "Certificate",
    recipientLabel: sanitizePdfText(template.recipientLabel, 120),
    achievementLabel: sanitizePdfText(template.achievementLabel, 120),
    message: template.message ? sanitizePdfText(template.message, 500) : null,
    accentColor: /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(template.accentColor)
      ? template.accentColor
      : "#1a3a8f",
    fontFamily: Object.prototype.hasOwnProperty.call(FONT_FALLBACK, template.fontFamily)
      ? template.fontFamily
      : "Inter",
    logoDataUrl: safeLogoDataUrl(template.logoDataUrl),
  };
  data = {
    ...data,
    recipientName: sanitizePdfText(data.recipientName, 120) || "Recipient",
    mainLine: sanitizePdfText(data.mainLine, 160),
    details: data.details.map((detail) => ({
      label: sanitizePdfText(detail.label, 60),
      value: sanitizePdfText(detail.value, 300),
    })),
    message: data.message ? sanitizePdfText(data.message, 500) : undefined,
    code: sanitizePdfText(data.code, 64),
    dateIssued: sanitizePdfText(data.dateIssued, 80),
    verifyUrl: sanitizePdfText(data.verifyUrl, 300),
    syllabus: data.syllabus?.map((item) => sanitizePdfText(item, 160)),
    gradeText: data.gradeText ? sanitizePdfText(data.gradeText, 160) : null,
    instructorLogoDataUrl: safeLogoDataUrl(data.instructorLogoDataUrl),
    organizationLogoDataUrl: safeLogoDataUrl(data.organizationLogoDataUrl),
  };

  const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });

  const width = pdf.internal.pageSize.getWidth();
  const height = pdf.internal.pageSize.getHeight();
  const [r, g, b] = hexToRgb(template.accentColor);
  const baseFont = resolveJsFont(template.fontFamily);
  const cx = width / 2;

  // ─── Background ────────────────────────────────────────────────
  pdf.setFillColor(250, 250, 252);
  pdf.rect(0, 0, width, height, "F");

  // ─── Outer decorative border ───────────────────────────────────
  pdf.setDrawColor(r, g, b);
  pdf.setLineWidth(1.5);
  pdf.rect(10, 10, width - 20, height - 20);
  pdf.setLineWidth(0.3);
  pdf.rect(14, 14, width - 28, height - 28);

  // ─── Decorative corners ────────────────────────────────────────
  drawDecorativeCorner(pdf, 16, 16, 14, r, g, b, false, false);
  drawDecorativeCorner(pdf, width - 16, 16, 14, r, g, b, true, false);
  drawDecorativeCorner(pdf, 16, height - 16, 14, r, g, b, false, true);
  drawDecorativeCorner(pdf, width - 16, height - 16, 14, r, g, b, true, true);

  // ─── Top logo row: org (left) ─ center ─ instructor (right) ───
  const logoY = 20;
  const logoMaxH = 10;

  if (data.organizationLogoDataUrl) {
    addScaledLogo(pdf, data.organizationLogoDataUrl, 22, logoY, 20, logoMaxH, "left");
  }
  if (data.instructorLogoDataUrl) {
    addScaledLogo(pdf, data.instructorLogoDataUrl, width - 22, logoY, 20, logoMaxH, "right");
  }

  // Platform logo centered
  let textStartY = 32;
  if (template.logoDataUrl) {
    const logoSize = addScaledLogo(pdf, template.logoDataUrl, cx, logoY - 1, 28, 13, "center");
    if (logoSize) textStartY = logoY + logoSize.h + 5;
  }

  // ─── Org name text ─────────────────────────────────────────────
  pdf.setTextColor(100, 116, 139);
  pdf.setFont(baseFont.family, baseFont.style);
  pdf.setFontSize(11);
  pdf.text(template.organizationName.toUpperCase(), cx, textStartY, { align: "center" });
  textStartY += 4;

  // ─── Decorative divider under org name ─────────────────────────
  const divW = 50;
  pdf.setDrawColor(r, g, b);
  pdf.setLineWidth(0.8);
  pdf.line(cx - divW, textStartY, cx + divW, textStartY);
  const dY = textStartY;
  pdf.setFillColor(r, g, b);
  pdf.triangle(cx - 2, dY, cx, dY - 2, cx + 2, dY, "F");
  pdf.triangle(cx - 2, dY, cx, dY + 2, cx + 2, dY, "F");
  textStartY += 6;

  // ─── Certificate title ─────────────────────────────────────────
  pdf.setFont(baseFont.family, "bold");
  pdf.setFontSize(28);
  pdf.setTextColor(r, g, b);
  const titleLines = pdf.splitTextToSize(template.title, width - 70);
  pdf.text(titleLines, cx, textStartY, { align: "center" });
  textStartY += titleLines.length * 10 + 4;

  // ─── Recipient label ───────────────────────────────────────────
  pdf.setFont(baseFont.family, baseFont.style);
  pdf.setFontSize(11);
  pdf.setTextColor(120, 120, 130);
  pdf.text(template.recipientLabel, cx, textStartY, { align: "center" });
  textStartY += 7;

  // ─── Recipient name ────────────────────────────────────────────
  pdf.setFont(baseFont.family, "bold");
  pdf.setFontSize(26);
  pdf.setTextColor(20, 20, 30);
  const nameLines = pdf.splitTextToSize(data.recipientName, width - 100);
  pdf.text(nameLines, cx, textStartY, { align: "center" });
  textStartY += nameLines.length * 10 + 2;

  // ─── Underline below name ──────────────────────────────────────
  const nameW = Math.min(pdf.getTextWidth(data.recipientName) + 10, width - 120);
  pdf.setDrawColor(r, g, b);
  pdf.setLineWidth(0.4);
  pdf.line(cx - nameW / 2, textStartY, cx + nameW / 2, textStartY);
  textStartY += 6;

  // ─── Achievement label ─────────────────────────────────────────
  pdf.setFont(baseFont.family, baseFont.style);
  pdf.setFontSize(11);
  pdf.setTextColor(120, 120, 130);
  pdf.text(template.achievementLabel, cx, textStartY, { align: "center" });
  textStartY += 7;

  // ─── Course / diploma title (mainLine) ─────────────────────────
  pdf.setFont(baseFont.family, "bold");
  pdf.setFontSize(16);
  pdf.setTextColor(r, g, b);
  const mainLines = pdf.splitTextToSize(data.mainLine, width - 80);
  pdf.text(mainLines, cx, textStartY, { align: "center" });
  textStartY += mainLines.length * 8 + 4;

  // ─── Grade / completion text ───────────────────────────────────
  if (data.gradeText) {
    pdf.setFont(baseFont.family, "bold");
    pdf.setFontSize(11);
    pdf.setTextColor(40, 120, 80);
    pdf.text(data.gradeText, cx, textStartY, { align: "center" });
    textStartY += 7;
  }

  // ─── "Certified by" badge ──────────────────────────────────────
  if (data.organizationName) {
    const badgeText = `Certified by ${data.organizationName}`;
    pdf.setFont(baseFont.family, "bold");
    pdf.setFontSize(9);
    const badgeTextW = pdf.getTextWidth(badgeText);
    const badgePad = 6;
    const badgeW = badgeTextW + badgePad * 2;
    const badgeH = 7;
    const badgeX = cx - badgeW / 2;

    pdf.setFillColor(r, g, b);
    pdf.roundedRect(badgeX, textStartY - 3.5, badgeW, badgeH, 1.5, 1.5, "F");
    pdf.setTextColor(255, 255, 255);
    pdf.text(badgeText, cx, textStartY, { align: "center" });
    textStartY += badgeH + 4;
  }

  // ─── Syllabus section (chapter titles or course list) ──────────
  const hasSyllabus = data.syllabus && data.syllabus.length > 0;
  const bottomReserve = 42; // space for details + footer
  const syllabusMaxH = height - textStartY - bottomReserve;

  if (hasSyllabus) {
    const syllabusLabel = data.syllabus!.length > 10 ? "Included Courses" : "Course Syllabus";
    const syllabusEndY = drawSyllabusSection(
      pdf,
      data.syllabus!,
      textStartY,
      width,
      r, g, b,
      baseFont.family,
      syllabusLabel,
    );
    textStartY = syllabusEndY + 2;
  }

  // ─── Detail rows ───────────────────────────────────────────────
  const detailStartY = Math.max(textStartY, height - 80);
  let rowY = detailStartY;
  const labelX = cx - 60;
  const valueX = cx + 15;

  for (const detail of data.details) {
    if (detail.label === "Certified by") continue;

    pdf.setFont(baseFont.family, baseFont.style);
    pdf.setFontSize(9);
    pdf.setTextColor(120, 120, 130);
    pdf.text(`${detail.label}:`, labelX, rowY, { align: "right" });

    pdf.setFont(baseFont.family, "bold");
    pdf.setFontSize(9);
    pdf.setTextColor(30, 30, 40);
    const valLines = pdf.splitTextToSize(detail.value, 95);
    pdf.text(valLines, valueX, rowY);
    rowY += Math.max(valLines.length, 1) * 5.5 + 2;
  }

  // ─── Bottom decorative divider ─────────────────────────────────
  const bottomY = height - 30;
  pdf.setDrawColor(r, g, b);
  pdf.setLineWidth(0.6);
  pdf.line(cx - 55, bottomY, cx - 5, bottomY);
  pdf.line(cx + 5, bottomY, cx + 55, bottomY);
  pdf.setFillColor(r, g, b);
  pdf.triangle(cx - 3, bottomY, cx, bottomY - 2, cx + 3, bottomY, "F");
  pdf.triangle(cx - 3, bottomY, cx, bottomY + 2, cx + 3, bottomY, "F");

  // ─── Message ───────────────────────────────────────────────────
  if (data.message) {
    pdf.setFont(baseFont.family, baseFont.style);
    pdf.setFontSize(8);
    pdf.setTextColor(100, 100, 110);
    pdf.text(pdf.splitTextToSize(data.message, width - 100), cx, bottomY + 8, {
      align: "center",
      maxWidth: width - 100,
    });
  }

  // ─── Verification footer ───────────────────────────────────────
  pdf.setFont(baseFont.family, baseFont.style);
  pdf.setFontSize(7.5);
  pdf.setTextColor(150, 150, 160);
  pdf.text(`Verification Code: ${data.code}`, cx, height - 16, { align: "center" });
  pdf.text(data.verifyUrl, cx, height - 12, { align: "center" });

  return pdf;
}

export function certificatePdfBuffer(template: CertificateTemplateLike, data: CertificatePdfData): Buffer {
  const pdf = buildCertificatePdf(template, data);
  return Buffer.from(pdf.output("arraybuffer"));
}
