import jsPDF from "jspdf";

export function createPdfDocument(orientation: "landscape" | "portrait" = "landscape") {
  return new jsPDF({ orientation, unit: "mm", format: "a4" });
}

export function addHeader(
  doc: jsPDF,
  title: string,
  dateRange?: { start: string; end: string }
) {
  const width = doc.internal.pageSize.getWidth();

  doc.setFillColor(59, 130, 246);
  doc.rect(0, 0, width, 20, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.setFont("helvetica", "bold");
  doc.text("LNKADEMY", 14, 9);

  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.text(title, 14, 15);

  if (dateRange) {
    doc.setFontSize(8);
    doc.text(`${dateRange.start} — ${dateRange.end}`, width - 14, 9, { align: "right" });
  }

  doc.setFontSize(7);
  doc.text(`Generated: ${new Date().toLocaleDateString("en-GB")}`, width - 14, 15, { align: "right" });

  doc.setTextColor(0, 0, 0);
  return 26;
}

export function addTable(
  doc: jsPDF,
  headers: string[],
  rows: (string | number)[][],
  startY: number,
  options?: { colWidths?: number[]; alternatingRows?: boolean }
) {
  const width = doc.internal.pageSize.getWidth();
  const margin = 14;
  const availableWidth = width - margin * 2;
  const colCount = headers.length;
  const colWidths = options?.colWidths
    ?? headers.map(() => availableWidth / colCount);
  const rowHeight = 7;
  const cellPadding = 2;

  doc.setFontSize(8);
  doc.setFont("helvetica", "bold");
  doc.setFillColor(241, 245, 249);

  let x = margin;
  headers.forEach((h, i) => {
    doc.rect(x, startY, colWidths[i], rowHeight, "F");
    doc.text(h, x + cellPadding, startY + 5);
    x += colWidths[i];
  });

  doc.setFont("helvetica", "normal");
  let y = startY + rowHeight;

  rows.forEach((row, rowIdx) => {
    if (y > doc.internal.pageSize.getHeight() - 20) {
      doc.addPage();
      y = 14;
    }

    if (options?.alternatingRows !== false && rowIdx % 2 === 0) {
      doc.setFillColor(248, 250, 252);
      doc.rect(margin, y, availableWidth, rowHeight, "F");
    }

    x = margin;
    row.forEach((cell, i) => {
      doc.text(String(cell), x + cellPadding, y + 5);
      x += colWidths[i];
    });
    y += rowHeight;
  });

  return y;
}

export function addBarChart(
  doc: jsPDF,
  data: { label: string; value: number }[],
  startY: number,
  options?: { maxWidth?: number; maxHeight?: number; title?: string }
) {
  const width = options?.maxWidth ?? 120;
  const height = options?.maxHeight ?? 60;
  const margin = 14;
  const maxValue = Math.max(...data.map((d) => d.value), 1);

  if (options?.title) {
    doc.setFontSize(10);
    doc.setFont("helvetica", "bold");
    doc.text(options.title, margin, startY);
    doc.setFont("helvetica", "normal");
  }

  const chartStartY = startY + (options?.title ? 8 : 0);
  const barWidth = Math.min(20, (width - 10) / data.length - 2);
  const chartHeight = height - 12;

  data.forEach((d, i) => {
    const barHeight = (d.value / maxValue) * chartHeight;
    const x = margin + i * (barWidth + 2);
    const y = chartStartY + chartHeight - barHeight;

    doc.setFillColor(59, 130, 246);
    doc.rect(x, y, barWidth, barHeight, "F");

    doc.setFontSize(6);
    doc.text(d.label.slice(0, 6), x, chartStartY + chartHeight + 4);

    if (d.value > 0) {
      doc.text(String(d.value), x + barWidth / 2, y - 1, { align: "center" });
    }
  });

  return chartStartY + height + 8;
}

export function addFooter(doc: jsPDF, pageNumber: number) {
  const width = doc.internal.pageSize.getWidth();
  const height = doc.internal.pageSize.getHeight();

  doc.setFontSize(7);
  doc.setTextColor(128, 128, 128);
  doc.text(`Page ${pageNumber}`, width / 2, height - 6, { align: "center" });
  doc.text("LNKADEMY — Confidential", 14, height - 6);
  doc.setTextColor(0, 0, 0);
}

export function formatCurrency(amount: number): string {
  return `${amount.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} EGP`;
}

export function formatDate(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}
