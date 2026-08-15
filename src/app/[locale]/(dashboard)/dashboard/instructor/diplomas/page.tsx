"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  Layers,
  Plus,
  Loader2,
  CheckCircle,
  Clock,
  Archive,
  Edit,
  Trash2,
  Send,
  Eye,
} from "lucide-react";
import { getDiplomasForInstructor, deleteDiploma, submitDiplomaForReview } from "@/actions/diploma";
import { getFeatureFlagStatus } from "@/actions/feature-flags";
import { useTranslations } from "next-intl";

interface Diploma {
  id: string;
  title: string;
  slug: string;
  status: string;
  pricingPolicy: string;
  price: number | null;
  createdAt: Date;
  _count: { courses: number };
}

export default function InstructorDiplomasPage() {
  const t = useTranslations("dashboard.instructor");
  const [diplomas, setDiplomas] = useState<Diploma[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [enabled, setEnabled] = useState(true);

  const load = useCallback(() => {
    getDiplomasForInstructor()
      .then((data) => setDiplomas(data as Diploma[]))
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    getFeatureFlagStatus("diplomas")
      .then(setEnabled)
      .catch(() => {});
    load();
  }, [load]);

  const handleDelete = async (diploma: Diploma) => {
    if (!confirm(`Delete "${diploma.title}"? This cannot be undone.`)) return;
    setBusyId(diploma.id);
    try {
      await deleteDiploma({ diplomaId: diploma.id });
      load();
    } catch (e) {
      alert(String(e));
    } finally {
      setBusyId(null);
    }
  };

  const handleSubmitForReview = async (diploma: Diploma) => {
    setBusyId(diploma.id);
    try {
      await submitDiplomaForReview({ diplomaId: diploma.id });
      load();
    } catch (e) {
      alert(String(e));
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <p className="text-text-muted">{error}</p>
      </div>
    );
  }

  if (!enabled) {
    return (
      <div className="min-h-[50vh] flex flex-col items-center justify-center text-center">
        <Layers className="w-12 h-12 text-text-muted mb-3" />
        <h2 className="text-xl font-bold text-text mb-2">{t("diplomasUnavailable")}</h2>
        <p className="text-sm text-text-muted max-w-md">{t("diplomasUnavailableDesc")}</p>
      </div>
    );
  }

  const statusIcon = (status: string) => {
    switch (status) {
      case "PUBLISHED":
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      case "PENDING_REVIEW":
        return <Clock className="w-4 h-4 text-blue-500" />;
      case "DRAFT":
        return <Clock className="w-4 h-4 text-yellow-500" />;
      case "ARCHIVED":
        return <Archive className="w-4 h-4 text-text-muted" />;
      default:
        return null;
    }
  };

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-3">
          <Layers className="w-8 h-8 text-amber-700" />
          <div>
            <h1 className="text-2xl font-bold text-text">{t("myDiplomas")}</h1>
            <p className="text-sm text-text-muted">{t("diplomasTotal", { count: diplomas.length })}</p>
          </div>
        </div>
        <Link
          href="/dashboard/instructor/diplomas/new"
          className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
        >
          <Plus className="w-4 h-4" />
          {t("newDiploma")}
        </Link>
      </div>

      {diplomas.length === 0 ? (
        <div className="text-center py-20">
          <Layers className="w-12 h-12 text-text-muted mx-auto mb-3" />
          <p className="text-text-muted">{t("noDiplomasCreate")}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {diplomas.map((diploma) => (
            <div
              key={diploma.id}
              className="bg-surface border border-border rounded-lg p-4 flex items-center gap-4"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="font-medium text-text truncate">{diploma.title}</h3>
                  {statusIcon(diploma.status)}
                  <span className="text-xs text-text-muted bg-surface-muted px-2 py-0.5 rounded">
                    {diploma.status}
                  </span>
                </div>
                <div className="flex items-center gap-4 text-xs text-text-muted">
                  <span>{t("diplomaCoursesCount", { count: diploma._count.courses })}</span>
                  <span>{diploma.pricingPolicy}</span>
                  <span>
                    {diploma.price === 0 || diploma.price === null
                      ? t("free")
                      : `${Number(diploma.price).toLocaleString()} EGP`}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  href={`/diplomas/${diploma.slug}`}
                  className="flex items-center gap-2 px-3 py-2 border border-border rounded-lg text-sm text-text hover:bg-surface-muted transition-colors"
                >
                  <Eye className="w-4 h-4" />
                  {t("viewPublic")}
                </Link>
                {diploma.status === "DRAFT" && (
                  <button
                    onClick={() => handleSubmitForReview(diploma)}
                    disabled={busyId === diploma.id}
                    className="flex items-center gap-2 px-3 py-2 border border-primary/40 bg-primary/5 rounded-lg text-sm text-primary hover:bg-primary/10 transition-colors disabled:opacity-50"
                  >
                    <Send className="w-4 h-4" />
                    {t("submitForReview")}
                  </button>
                )}
                {diploma.status === "DRAFT" && (
                  <Link
                    href={`/dashboard/instructor/diplomas/${diploma.id}`}
                    className="flex items-center gap-2 px-3 py-2 border border-border rounded-lg text-sm text-text hover:bg-surface-muted transition-colors"
                  >
                    <Edit className="w-4 h-4" />
                    {t("manage")}
                  </Link>
                )}
                {diploma.status === "DRAFT" && (
                  <button
                    onClick={() => handleDelete(diploma)}
                    disabled={busyId === diploma.id}
                    className="flex items-center gap-2 px-3 py-2 border border-error/40 text-error rounded-lg text-sm hover:bg-error/10 transition-colors disabled:opacity-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
