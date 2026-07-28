"use client";

import { useState, useRef } from "react";
import { Download, Loader2 } from "lucide-react";
import jsPDF from "jspdf";

interface PdfDownloadButtonProps {
  code: string;
  recipientName: string;
  courseTitle: string;
  instructorName: string;
  dateIssued: string;
  categoryName: string;
  level: string;
}

export function PdfDownloadButton({
  code,
  recipientName,
  courseTitle,
  instructorName,
  dateIssued,
  categoryName,
  level,
}: PdfDownloadButtonProps) {
  const [loading, setLoading] = useState(false);
  const certificateRef = useRef<HTMLDivElement>(null);

  const handleDownload = async () => {
    setLoading(true);
    try {
      const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });

      const width = pdf.internal.pageSize.getWidth();
      const height = pdf.internal.pageSize.getHeight();

      // Background
      pdf.setFillColor(248, 250, 252);
      pdf.rect(0, 0, width, height, "F");

      // Border
      pdf.setDrawColor(59, 130, 246);
      pdf.setLineWidth(2);
      pdf.rect(8, 8, width - 16, height - 16);

      // Inner border
      pdf.setDrawColor(59, 130, 246);
      pdf.setLineWidth(0.5);
      pdf.rect(12, 12, width - 24, height - 24);

      // Header
      pdf.setFontSize(12);
      pdf.setTextColor(100, 116, 139);
      pdf.text("LNKADEMY", width / 2, 28, { align: "center" });

      // Title
      pdf.setFontSize(28);
      pdf.setTextColor(15, 23, 42);
      pdf.text("Certificate of Completion", width / 2, 42, { align: "center" });

      // Divider
      pdf.setDrawColor(59, 130, 246);
      pdf.setLineWidth(1);
      pdf.line(width / 2 - 40, 48, width / 2 + 40, 48);

      // Recipient text
      pdf.setFontSize(12);
      pdf.setTextColor(100, 116, 139);
      pdf.text("This is to certify that", width / 2, 58, { align: "center" });

      // Recipient name
      pdf.setFontSize(22);
      pdf.setTextColor(15, 23, 42);
      pdf.text(recipientName, width / 2, 68, { align: "center" });

      // Course text
      pdf.setFontSize(12);
      pdf.setTextColor(100, 116, 139);
      pdf.text("has successfully completed the course", width / 2, 78, { align: "center" });

      // Course title
      pdf.setFontSize(16);
      pdf.setTextColor(59, 130, 246);
      const truncatedTitle = courseTitle.length > 60 ? courseTitle.substring(0, 57) + "..." : courseTitle;
      pdf.text(truncatedTitle, width / 2, 88, { align: "center" });

      // Details
      pdf.setFontSize(10);
      pdf.setTextColor(100, 116, 139);
      const detailsY = 98;
      pdf.text(`Instructor: ${instructorName}`, width / 2 - 30, detailsY);
      pdf.text(`Level: ${level}`, width / 2 + 30, detailsY);
      if (categoryName) {
        pdf.text(`Category: ${categoryName}`, width / 2 - 30, detailsY + 6);
      }
      pdf.text(`Date: ${dateIssued}`, width / 2 + 30, detailsY + 6);

      // Verification code
      pdf.setFontSize(9);
      pdf.setTextColor(150, 150, 150);
      pdf.text(`Verification Code: ${code}`, width / 2, height - 30, { align: "center" });
      pdf.text("Verify at: lnkademy.com/verify/" + code, width / 2, height - 25, { align: "center" });

      pdf.save(`LNKADEMY-Certificate-${code}.pdf`);
    } catch (err) {
      console.error("PDF generation failed:", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleDownload}
      disabled={loading}
      className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
    >
      {loading ? (
        <Loader2 className="w-4 h-4 animate-spin" />
      ) : (
        <Download className="w-4 h-4" />
      )}
      {loading ? "Generating..." : "Download PDF"}
    </button>
  );
}
