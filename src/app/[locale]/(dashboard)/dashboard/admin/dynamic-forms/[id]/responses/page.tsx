"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useLocale } from "next-intl";
import {
  ArrowLeft,
  Loader2,
  Download,
  FileText,
  FileDown,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import type { DynamicFormField } from "@/lib/validations/dynamic-forms";

interface ResponseRow {
  id: string;
  submittedAt: Date;
  answers: Record<string, unknown>;
}

function AnswerCell({ value }: { value: unknown }) {
  if (value == null) return <span className="text-text-muted">—</span>;
  if (Array.isArray(value)) {
    return value.length ? value.join(", ") : <span className="text-text-muted">—</span>;
  }
  if (typeof value === "object") {
    const obj = value as { name?: string; url?: string };
    if (obj.url && obj.name) {
      return (
        <a
          href={obj.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-primary hover:underline"
        >
          <FileText className="w-3.5 h-3.5" />
          {obj.name}
        </a>
      );
    }
    return String(value);
  }
  return String(value);
}

export default function AdminDynamicFormResponses() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const locale = useLocale();

  const [fields, setFields] = useState<DynamicFormField[]>([]);
  const [formTitle, setFormTitle] = useState("");
  const [formPath, setFormPath] = useState("");
  const [rows, setRows] = useState<ResponseRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(20);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState<"csv" | "pdf" | null>(null);

  const load = useCallback(
    async (targetPage: number) => {
      setLoading(true);
      setError(null);
      try {
        const [{ getDynamicForm }, { listFormResponses }] = await Promise.all([
          import("@/actions/dynamic-forms"),
          import("@/actions/dynamic-forms"),
        ]);
        const form = await getDynamicForm(params.id);
        if (!form) {
          setError("Form not found");
          setLoading(false);
          return;
        }
        setFields(form.fields);
        setFormTitle(form.title);
        setFormPath(form.path);
        const data = await listFormResponses(params.id, { page: targetPage, pageSize });
        setRows(data.rows as ResponseRow[]);
        setTotal(data.total);
        setPage(data.page);
      } catch (e) {
        setError(String(e));
      } finally {
        setLoading(false);
      }
    },
    [params.id, pageSize]
  );

  useEffect(() => {
    load(1);
  }, [load]);

  const handleExportCsv = async () => {
    setExporting("csv");
    setError(null);
    try {
      const { exportFormResponsesCsv } = await import("@/actions/dynamic-forms");
      const res = await exportFormResponsesCsv(params.id);
      const blob = new Blob([res.csv], { type: res.contentType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = res.filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(String(e));
    } finally {
      setExporting(null);
    }
  };

  const handleExportPdf = async () => {
    setExporting("pdf");
    setError(null);
    try {
      const { exportFormResponsesPdf } = await import("@/actions/dynamic-forms");
      const res = await exportFormResponsesPdf(params.id);
      const binary = atob(res.data);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      const blob = new Blob([bytes], { type: res.contentType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = res.filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      setError(String(e));
    } finally {
      setExporting(null);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push(`/dashboard/admin/dynamic-forms/${params.id}`)}
            className="p-2 text-text-muted hover:text-text rounded-lg hover:bg-surface-muted"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-text">{formTitle || "Responses"}</h1>
            <p className="text-xs text-text-muted">
              <span className="font-mono text-primary">{formPath}</span> · {total} response
              {total === 1 ? "" : "s"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleExportCsv}
            disabled={exporting !== null}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-text-muted border border-border rounded-lg hover:bg-surface-muted disabled:opacity-50"
          >
            {exporting === "csv" ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            CSV
          </button>
          <button
            onClick={handleExportPdf}
            disabled={exporting !== null}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-text-muted border border-border rounded-lg hover:bg-surface-muted disabled:opacity-50"
          >
            {exporting === "pdf" ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <FileDown className="w-4 h-4" />
            )}
            PDF
          </button>
          <Link
            href={`/${locale}${formPath}`}
            target="_blank"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-primary border border-primary/40 rounded-lg hover:bg-primary/5"
          >
            <ExternalLink className="w-4 h-4" />
            View form
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-sm text-red-600 dark:text-red-400">
          {error}
        </div>
      )}

      <div className="border border-border rounded-xl bg-surface overflow-x-auto">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-text-muted">
            <Loader2 className="w-6 h-6 animate-spin mr-2" /> Loading…
          </div>
        ) : rows.length === 0 ? (
          <div className="py-16 text-center text-text-muted text-sm">
            No responses yet. Share the form URL to start collecting submissions.
          </div>
        ) : (
          <table className="w-full text-sm whitespace-nowrap">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wider text-text-muted border-b border-border">
                <th className="px-4 py-3 font-medium">Submitted</th>
                {fields.map((f) => (
                  <th key={f.id} className="px-4 py-3 font-medium max-w-[240px]">
                    {f.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-b border-border last:border-b-0 hover:bg-surface-muted/50">
                  <td className="px-4 py-3 text-text-muted">
                    {new Date(r.submittedAt).toLocaleString()}
                  </td>
                  {fields.map((f) => (
                    <td key={f.id} className="px-4 py-3 text-text max-w-[240px] truncate">
                      <AnswerCell value={r.answers[f.id]} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <button
            onClick={() => load(page - 1)}
            disabled={page <= 1}
            className="inline-flex items-center gap-1 px-3 py-2 text-sm text-text-muted border border-border rounded-lg hover:bg-surface-muted disabled:opacity-40"
          >
            <ChevronLeft className="w-4 h-4" />
            Previous
          </button>
          <span className="text-sm text-text-muted">
            Page {page} of {totalPages}
          </span>
          <button
            onClick={() => load(page + 1)}
            disabled={page >= totalPages}
            className="inline-flex items-center gap-1 px-3 py-2 text-sm text-text-muted border border-border rounded-lg hover:bg-surface-muted disabled:opacity-40"
          >
            Next
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
