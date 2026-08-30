"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Megaphone, Plus, Loader2, ExternalLink, CheckCircle, XCircle, Clock } from "lucide-react";
import { getMyAdvertisingPurchases } from "@/actions/advertising";
import { getFeatureFlagStatus } from "@/actions/feature-flags";
import { formatPrice } from "@/lib/format";
import { useTranslations } from "next-intl";

interface AdvertisingPurchaseRow {
  id: string;
  price: number;
  status: "PENDING_APPROVAL" | "APPROVED" | "REJECTED" | "EXPIRED";
  startDate: string | null;
  endDate: string | null;
  reviewedAt: string | null;
  createdAt: string;
  course: { id: string; title: string; slug: string };
  plan: { id: string; name: string; adType: "TOP_PLACEMENT" | "EMAIL_BLAST" | "BOTH"; durationDays: number };
  reviewedBy: { id: string; name: string } | null;
}

const AD_TYPE_LABELS: Record<string, string> = {
  TOP_PLACEMENT: "Top Placement",
  EMAIL_BLAST: "Email Blast",
  BOTH: "Both",
};

export default function InstructorAdvertisingPage() {
  const t = useTranslations("dashboard.instructor");
  const [purchases, setPurchases] = useState<AdvertisingPurchaseRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [enabled, setEnabled] = useState(true);

  useEffect(() => {
    getFeatureFlagStatus("advertising_purchases")
      .then(setEnabled)
      .catch(() => {});
    getMyAdvertisingPurchases()
      .then((data) => setPurchases(data as unknown as AdvertisingPurchaseRow[]))
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!enabled) {
    return (
      <div className="max-w-5xl mx-auto flex flex-col items-center justify-center py-20 text-center">
        <Megaphone className="w-12 h-12 text-text-muted mb-3" />
        <h2 className="text-xl font-bold text-text mb-2">{t("advertisingUnavailable")}</h2>
        <p className="text-sm text-text-muted max-w-md">{t("advertisingUnavailableDesc")}</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4">
        {error}
      </div>
    );
  }

  const statusIcon = (status: string) => {
    switch (status) {
      case "APPROVED": return <CheckCircle className="w-5 h-5 text-success" />;
      case "REJECTED": return <XCircle className="w-5 h-5 text-red-500" />;
      case "EXPIRED": return <Clock className="w-5 h-5 text-text-muted" />;
      default: return <Clock className="w-5 h-5 text-warning" />;
    }
  };

  const statusBadge = (status: string) => {
    switch (status) {
      case "APPROVED": return "bg-success/10 text-success";
      case "REJECTED": return "bg-red-50 text-red-600";
      case "EXPIRED": return "bg-gray-100 text-gray-500";
      default: return "bg-warning/10 text-warning";
    }
  };

  const statusLabel = (status: string) => {
    switch (status) {
      case "APPROVED": return t("advertisingStatusApproved");
      case "REJECTED": return t("advertisingStatusRejected");
      case "EXPIRED": return t("advertisingStatusExpired");
      default: return t("advertisingStatusPending");
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-text">{t("advertisingTitle")}</h1>
          <p className="text-sm text-text-muted mt-1">{t("advertisingDesc")}</p>
        </div>
        <Link
          href="/dashboard/instructor/advertising/new"
          className="inline-flex items-center gap-2 bg-primary text-white px-4 py-2 rounded-xl text-sm font-semibold hover:bg-primary/90 transition-colors"
        >
          <Plus className="w-4 h-4" />
          {t("createAdvertising")}
        </Link>
      </div>

      {purchases.length === 0 ? (
        <div className="bg-surface border border-border rounded-2xl p-12 text-center">
          <Megaphone className="w-16 h-16 text-text-muted mx-auto mb-4" />
          <h2 className="text-xl font-bold text-text mb-2">{t("noAdvertisingPurchases")}</h2>
          <p className="text-sm text-text-muted mb-6">{t("noAdvertisingDesc")}</p>
          <Link
            href="/dashboard/instructor/advertising/new"
            className="inline-flex items-center gap-2 bg-primary text-white px-6 py-3 rounded-xl text-sm font-semibold hover:bg-primary/90 transition-colors"
          >
            <Plus className="w-4 h-4" />
            {t("createFirstAdvertising")}
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {purchases.map((p) => (
            <div key={p.id} className="bg-surface border border-border rounded-xl p-5 flex items-center gap-4">
              <div className="flex-shrink-0">{statusIcon(p.status)}</div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <Link href={`/courses/${p.course.slug}`} className="font-semibold text-text hover:text-primary truncate">
                    {p.course.title}
                  </Link>
                  <ExternalLink className="w-3 h-3 text-text-muted flex-shrink-0" />
                </div>
                <div className="flex items-center gap-3 mt-1 text-xs text-text-muted flex-wrap">
                  <span className="font-medium text-text">{p.plan.name}</span>
                  <span>&middot;</span>
                  <span>{AD_TYPE_LABELS[p.plan.adType] ?? p.plan.adType}</span>
                  <span>&middot;</span>
                  <span>{p.plan.durationDays} day(s)</span>
                  <span>&middot;</span>
                  <span>{formatPrice(p.price)}</span>
                </div>
              </div>
              <div className="text-right flex-shrink-0">
                <span className={`inline-block px-2.5 py-1 rounded-full text-xs font-medium ${statusBadge(p.status)}`}>
                  {statusLabel(p.status)}
                </span>
                <p className="text-xs text-text-muted mt-1">
                  {p.endDate
                    ? t("advertisingRunsUntil", { date: new Date(p.endDate).toLocaleDateString() })
                    : new Date(p.createdAt).toLocaleDateString()}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
