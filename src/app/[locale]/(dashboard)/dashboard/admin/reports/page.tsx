"use client";

import { useState } from "react";
import {
  generatePlatformOverviewReport,
  generateInstructorReport,
  generateCourseReport,
  generateFinancialReport,
  generateCommunityReport,
} from "@/actions/reports";
import { FileText, Download, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { usePermission } from "@/lib/hooks";
import { Forbidden } from "@/components/dashboard/forbidden";

interface ReportCard {
  id: string;
  title: string;
  description: string;
  needsInstructor?: boolean;
  needsCourse?: boolean;
  generator: () => Promise<{ pdf: string; filename: string }>;
}

export default function ReportsPage() {
  const tc = useTranslations("dashboard.superAdmin");
  const { can, ready } = usePermission();
  const [selectedReport, setSelectedReport] = useState<string | null>(null);
  const [instructorId, setInstructorId] = useState("");
  const [courseId, setCourseId] = useState("");
  const [dateStart, setDateStart] = useState("");
  const [dateEnd, setDateEnd] = useState("");
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [lastFilename, setLastFilename] = useState("");

  const reports: ReportCard[] = [
    {
      id: "platform-overview",
      title: tc("platformOverview"),
      description: "Revenue, enrollments, active users, top courses/instructors",
      generator: () =>
        generatePlatformOverviewReport(
          dateStart && dateEnd ? { start: dateStart, end: dateEnd } : undefined
        ),
    },
    {
      id: "instructor",
      title: tc("perInstructor"),
      description: "Courses, revenue, payout history, ratings, student count",
      needsInstructor: true,
      generator: () =>
        generateInstructorReport(
          instructorId,
          dateStart && dateEnd ? { start: dateStart, end: dateEnd } : undefined
        ),
    },
    {
      id: "course",
      title: tc("perCourse"),
      description: "Enrollment funnel, revenue, ratings distribution, discussion activity",
      needsCourse: true,
      generator: () => generateCourseReport(courseId),
    },
    {
      id: "financial",
      title: tc("internalFinancial"),
      description: "Platform commission, pending payouts, wallet liabilities, promo costs",
      generator: () =>
        generateFinancialReport(
          dateStart && dateEnd ? { start: dateStart, end: dateEnd } : undefined
        ),
    },
    {
      id: "community",
      title: tc("communityModeration"),
      description: "Discussion volume, pinned messages, active channels, top contributors",
      generator: () =>
        generateCommunityReport(
          dateStart && dateEnd ? { start: dateStart, end: dateEnd } : undefined
        ),
    },
  ];

  const handleGenerate = async (report: ReportCard) => {
    if (report.needsInstructor && !instructorId.trim()) {
      setError("Please enter an Instructor ID");
      return;
    }
    if (report.needsCourse && !courseId.trim()) {
      setError("Please enter a Course ID");
      return;
    }

    setSelectedReport(report.id);
    setGenerating(true);
    setError("");
    setPreviewUrl(null);

    try {
      const result = await report.generator();
      const dataUrl = `data:application/pdf;base64,${result.pdf}`;
      setPreviewUrl(dataUrl);
      setLastFilename(result.filename);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to generate report");
    } finally {
      setGenerating(false);
    }
  };

  const handleDownload = () => {
    if (!previewUrl || !lastFilename) return;
    const a = document.createElement("a");
    a.href = previewUrl;
    a.download = lastFilename;
    a.click();
  };

  if (!ready) return <div className="flex items-center justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;
  if (!can("superadmin.reports.generate")) return <Forbidden />;

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold text-text">{tc("reportsPageTitle")}</h1>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">{error}</div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div>
            <label className="text-xs text-text-muted">{tc("startDateLabel")}</label>
            <input
              type="date"
              value={dateStart}
              onChange={(e) => setDateStart(e.target.value)}
              className="block w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm mt-1"
            />
          </div>
          <div>
            <label className="text-xs text-text-muted">{tc("endDateLabel")}</label>
          <input
            type="date"
            value={dateEnd}
            onChange={(e) => setDateEnd(e.target.value)}
            className="block w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm mt-1"
          />
        </div>
        <div>
            <label className="text-xs text-text-muted">{tc("instructorIdLabel")}</label>
            <input
              type="text"
              value={instructorId}
              onChange={(e) => setInstructorId(e.target.value)}
              placeholder={tc("optional")}
            className="block w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm mt-1"
          />
        </div>
        <div>
            <label className="text-xs text-text-muted">{tc("courseIdLabel")}</label>
            <input
              type="text"
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
              placeholder={tc("optional")}
            className="block w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm mt-1"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {reports.map((report) => (
          <div
            key={report.id}
            className={`bg-surface border rounded-xl p-4 cursor-pointer transition-colors ${
              selectedReport === report.id
                ? "border-purple-500 ring-2 ring-purple-200"
                : "border-border hover:border-purple-300"
            }`}
            onClick={() => setSelectedReport(report.id)}
          >
            <FileText className="w-8 h-8 text-purple-600 mb-3" />
            <h3 className="font-semibold text-text">{report.title}</h3>
            <p className="text-xs text-text-muted mt-1">{report.description}</p>
            <button
              onClick={(e) => {
                e.stopPropagation();
                handleGenerate(report);
              }}
              disabled={generating}
              className="mt-3 w-full px-3 py-2 bg-purple-600 text-white rounded-lg text-sm hover:bg-purple-700 disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {generating && selectedReport === report.id ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> {tc("generating")}
                </>
              ) : (
                tc("generateReport")
              )}
            </button>
          </div>
        ))}
      </div>

      {previewUrl && (
        <div className="bg-surface border border-border rounded-xl overflow-hidden">
          <div className="flex items-center justify-between p-3 border-b border-border">
            <span className="text-sm font-medium text-text">{lastFilename}</span>
            <button
              onClick={handleDownload}
              className="flex items-center gap-1 px-3 py-1.5 bg-purple-600 text-white rounded-lg text-sm"
            >
              <Download className="w-4 h-4" /> {tc("download")}
            </button>
          </div>
          <iframe
            src={previewUrl}
            className="w-full h-[600px]"
            title={tc("pdfPreview")}
          />
        </div>
      )}
    </div>
  );
}
