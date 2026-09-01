"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Library,
  Loader2,
  Plus,
  Pencil,
  Trash2,
  Eye,
  CheckCircle,
  XCircle,
  Clock,
  AlertTriangle,
} from "lucide-react";
import {
  getAdminHubPrograms,
  setLearningProgramStatus,
  deleteLearningProgram,
} from "@/actions/learning-center";
import { useTranslations } from "next-intl";

interface AdminProgram {
  id: string;
  slug: string;
  title: string;
  description: string;
  track: string;
  status: string;
  isCore: boolean;
  sortOrder: number;
  updatedAt: Date;
  _count: { modules: number };
  modules: { _count: { lessons: number } }[];
}

const STATUS_COLORS: Record<string, string> = {
  DRAFT: "bg-yellow-100 text-yellow-800 border-yellow-200",
  PUBLISHED: "bg-green-100 text-green-800 border-green-200",
  ARCHIVED: "bg-red-100 text-red-800 border-red-200",
};

const TRACK_COLORS: Record<string, string> = {
  BEGINNER: "bg-yellow-100 text-yellow-800 border-yellow-200",
  ADVANCED: "bg-blue-100 text-blue-800 border-blue-200",
  EXEMPT: "bg-green-100 text-green-800 border-green-200",
};

export default function AdminHubProgramsPage() {
  const t = useTranslations("instructorHubAdmin");
  const router = useRouter();
  const [programs, setPrograms] = useState<AdminProgram[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setPrograms(await getAdminHubPrograms());
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleStatus = async (id: string, status: "DRAFT" | "PUBLISHED" | "ARCHIVED") => {
    setProcessingId(id);
    setError(null);
    try {
      await setLearningProgramStatus(id, status);
      await load();
    } catch (e) {
      setError(String(e));
    } finally {
      setProcessingId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setProcessingId(id);
    setError(null);
    try {
      await deleteLearningProgram(id);
      setConfirmDelete(null);
      await load();
    } catch (e) {
      setError(String(e));
    } finally {
      setProcessingId(null);
    }
  };

  const lessonCount = (p: AdminProgram) =>
    p.modules.reduce((n, m) => n + m._count.lessons, 0);

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-3">
          <Library className="w-8 h-8 text-primary" />
          <div>
            <h1 className="text-2xl font-bold text-text">{t("title")}</h1>
            <p className="text-sm text-text-muted">{t("subtitle")}</p>
          </div>
        </div>
        <Link
          href="/dashboard/admin/instructor-hub-programs/new"
          className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
        >
          <Plus className="w-4 h-4" />
          {t("newProgram")}
        </Link>
      </div>

      {error && (
        <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
          <button onClick={() => setError(null)} className="ml-2 underline">
            {t("dismiss")}
          </button>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : programs.length === 0 ? (
        <div className="text-center py-20">
          <Library className="w-12 h-12 text-text-muted mx-auto mb-3" />
          <p className="text-text-muted">{t("empty")}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {programs.map((p) => (
            <div key={p.id} className="bg-surface border border-border rounded-lg p-4">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <Link
                      href={`/dashboard/admin/instructor-hub-programs/${p.id}`}
                      className="font-medium text-text hover:text-primary"
                    >
                      {p.title}
                    </Link>
                    <span className={`px-2 py-0.5 text-xs rounded border font-medium ${STATUS_COLORS[p.status] ?? ""}`}>
                      {p.status}
                    </span>
                    <span className={`px-2 py-0.5 text-xs rounded border font-medium ${TRACK_COLORS[p.track] ?? ""}`}>
                      {t(`track_${p.track}`)}
                    </span>
                    <span className={`px-2 py-0.5 text-xs rounded border font-medium ${
                      p.isCore
                        ? "bg-primary/10 text-primary border-primary/20"
                        : "bg-accent/10 text-accent border-accent/20"
                    }`}>
                      {p.isCore ? t("tagCore") : t("tagAdditional")}
                    </span>
                  </div>
                  <p className="text-xs text-text-muted">
                    {p.slug} | {p._count.modules} {t("modulesCount")} | {lessonCount(p)} {t("lessonsCount")} | {t("sortOrder")}: {p.sortOrder}
                  </p>
                  <p className="text-xs text-text-muted mt-1 line-clamp-1">{p.description}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    href={`/dashboard/admin/instructor-hub-programs/${p.id}`}
                    className="p-2 text-text-muted hover:text-primary rounded-lg hover:bg-surface-muted"
                    title={t("edit")}
                  >
                    <Pencil className="w-4 h-4" />
                  </Link>
                  <Link
                    href={`/dashboard/instructor/hub/${p.slug}`}
                    target="_blank"
                    className="p-2 text-text-muted hover:text-primary rounded-lg hover:bg-surface-muted"
                    title={t("preview")}
                  >
                    <Eye className="w-4 h-4" />
                  </Link>

                  {p.status === "DRAFT" && (
                    <button
                      onClick={() => handleStatus(p.id, "PUBLISHED")}
                      disabled={processingId === p.id}
                      className="flex items-center gap-1 px-3 py-1.5 bg-green-600 text-white rounded-lg text-xs font-medium hover:bg-green-700 disabled:opacity-50"
                      title={t("publishHint")}
                    >
                      {processingId === p.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <CheckCircle className="w-3 h-3" />}
                      {t("publish")}
                    </button>
                  )}
                  {p.status === "PUBLISHED" && (
                    <button
                      onClick={() => handleStatus(p.id, "DRAFT")}
                      disabled={processingId === p.id}
                      className="flex items-center gap-1 px-3 py-1.5 border border-amber-200 text-amber-700 rounded-lg text-xs font-medium hover:bg-amber-50 disabled:opacity-50"
                      title={t("lockHint")}
                    >
                      {processingId === p.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Clock className="w-3 h-3" />}
                      {t("lock")}
                    </button>
                  )}
                  <button
                    onClick={() => setConfirmDelete(confirmDelete === p.id ? null : p.id)}
                    className="p-2 text-text-muted hover:text-red-600 rounded-lg hover:bg-red-50"
                    title={t("delete")}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {confirmDelete === p.id && (
                <div className="mt-3 flex items-center gap-3 p-3 bg-red-50 border border-red-200 rounded-lg">
                  <AlertTriangle className="w-4 h-4 text-red-600" />
                  <span className="text-sm text-red-700">{t("deleteConfirm")}</span>
                  <button
                    onClick={() => handleDelete(p.id)}
                    disabled={processingId === p.id}
                    className="ml-auto flex items-center gap-1 px-3 py-1.5 bg-red-600 text-white rounded-lg text-xs font-medium hover:bg-red-700 disabled:opacity-50"
                  >
                    {processingId === p.id && <Loader2 className="w-3 h-3 animate-spin" />}
                    {t("delete")}
                  </button>
                  <button
                    onClick={() => setConfirmDelete(null)}
                    className="flex items-center gap-1 px-3 py-1.5 border border-border rounded-lg text-xs font-medium hover:bg-surface disabled:opacity-50"
                  >
                    <XCircle className="w-3 h-3" />
                    {t("cancel")}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
