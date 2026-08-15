"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Tag, Plus, Loader2, ExternalLink, CheckCircle, XCircle, Clock } from "lucide-react";
import { getMyPromoPurchases } from "@/actions/promo-purchase";
import { getFeatureFlagStatus } from "@/actions/feature-flags";
import { formatPrice } from "@/lib/format";
import { useTranslations } from "next-intl";

interface PromoPurchase {
  id: string;
  studentCount: number;
  packagePrice: number;
  proposedCode: string | null;
  activatedCode: string | null;
  status: string;
  createdAt: Date;
  reviewedAt: Date | null;
  course: { id: string; title: string; slug: string };
  validityTier: { id: string; label: string; months: number };
  reviewedBy: { id: string; name: string } | null;
}

export default function PromoCodesPage() {
  const t = useTranslations("dashboard.instructor");
  const [purchases, setPurchases] = useState<PromoPurchase[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [enabled, setEnabled] = useState(true);

  useEffect(() => {
    getFeatureFlagStatus("promo_codes")
      .then(setEnabled)
      .catch(() => {});
    getMyPromoPurchases()
      .then(setPurchases)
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

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4">
        {error}
      </div>
    );
  }

  if (!enabled) {
    return (
      <div className="max-w-5xl mx-auto flex flex-col items-center justify-center py-20 text-center">
        <Tag className="w-12 h-12 text-text-muted mb-3" />
        <h2 className="text-xl font-bold text-text mb-2">{t("promoCodesUnavailable")}</h2>
        <p className="text-sm text-text-muted max-w-md">{t("promoCodesUnavailableDesc")}</p>
      </div>
    );
  }

  const statusIcon = (status: string) => {
    switch (status) {
      case "APPROVED": return <CheckCircle className="w-5 h-5 text-success" />;
      case "REJECTED": return <XCircle className="w-5 h-5 text-red-500" />;
      default: return <Clock className="w-5 h-5 text-warning" />;
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-text">{t("promoCodesTitle")}</h1>
          <p className="text-sm text-text-muted mt-1">{t("promoCodesDesc")}</p>
        </div>
        <Link
          href="/dashboard/instructor/promo-codes/new"
          className="inline-flex items-center gap-2 bg-primary text-white px-4 py-2 rounded-xl text-sm font-semibold hover:bg-primary/90 transition-colors"
        >
          <Plus className="w-4 h-4" />
          {t("createPromoCode")}
        </Link>
      </div>

      {purchases.length === 0 ? (
        <div className="bg-surface border border-border rounded-2xl p-12 text-center">
          <Tag className="w-16 h-16 text-text-muted mx-auto mb-4" />
          <h2 className="text-xl font-bold text-text mb-2">{t("noPromoPurchases")}</h2>
          <p className="text-sm text-text-muted mb-6">{t("noPromoDesc")}</p>
          <Link
            href="/dashboard/instructor/promo-codes/new"
            className="inline-flex items-center gap-2 bg-primary text-white px-6 py-3 rounded-xl text-sm font-semibold hover:bg-primary/90 transition-colors"
          >
            <Plus className="w-4 h-4" />
            {t("createFirstPromo")}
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
                <div className="flex items-center gap-3 mt-1 text-xs text-text-muted">
                  <span>{p.validityTier.label}</span>
                  <span>&middot;</span>
                  <span>{p.studentCount} student{p.studentCount !== 1 ? "s" : ""}</span>
                  <span>&middot;</span>
                  <span>{formatPrice(p.packagePrice)}</span>
                  {p.activatedCode && (
                    <>
                      <span>&middot;</span>
                      <span className="font-mono text-primary">{p.activatedCode}</span>
                    </>
                  )}
                </div>
              </div>
              <div className="text-right flex-shrink-0">
                <span className={`inline-block px-2.5 py-1 rounded-full text-xs font-medium ${
                  p.status === "APPROVED" ? "bg-success/10 text-success" :
                  p.status === "REJECTED" ? "bg-red-50 text-red-600" :
                  "bg-warning/10 text-warning"
                }`}>
                  {p.status.replace(/_/g, " ")}
                </span>
                <p className="text-xs text-text-muted mt-1">{new Date(p.createdAt).toLocaleDateString()}</p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
