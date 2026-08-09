"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  Share2,
  Users,
  DollarSign,
  Copy,
  Check,
  Loader2,
} from "lucide-react";
import { getMyReferralLink, getInstructorReferralStats } from "@/actions/instructor";
import { formatPrice } from "@/lib/format";

interface ReferralStats {
  totalReferralEnrollments: number;
  totalReferralRevenue: number;
  enrollments: {
    id: string;
    enrolledAt: Date;
    courseTitle: string;
    courseSlug: string;
    studentName: string;
    amount: number;
  }[];
}

export default function ReferralPage() {
  const t = useTranslations("dashboard.instructor");
  const [link, setLink] = useState<string | null>(null);
  const [stats, setStats] = useState<ReferralStats | null>(null);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      getMyReferralLink().catch(() => null),
      getInstructorReferralStats().catch(() => null),
    ])
      .then(([l, s]) => {
        setLink(l);
        setStats(s);
      })
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  const copyLink = async () => {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable — ignore
    }
  };

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex items-center gap-4">
        <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center">
          <Share2 className="w-7 h-7 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-text">{t("referralTitle")}</h1>
          <p className="text-sm text-text-muted mt-0.5">{t("referralSubtitle")}</p>
        </div>
      </div>

      {/* Copyable link */}
      <div className="bg-surface border border-border rounded-2xl p-6">
        <p className="text-xs font-medium text-text-muted uppercase tracking-wide mb-3">
          {t("referralLinkLabel")}
        </p>
        {link ? (
          <div className="flex items-center gap-2">
            <div className="flex-1 min-w-0 px-4 py-2.5 rounded-xl bg-surface-alt border border-border text-sm text-text truncate" dir="ltr">
              {link}
            </div>
            <button
              onClick={copyLink}
              className="flex items-center gap-2 px-4 py-2.5 bg-primary text-white rounded-xl text-sm font-medium hover:bg-primary/90 transition-colors shrink-0"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? t("referralCopied") : t("referralCopy")}
            </button>
          </div>
        ) : (
          <p className="text-sm text-text-muted">{t("referralNoLink")}</p>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4">
        <div className="bg-surface border border-border rounded-2xl p-6">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-accent/10 flex items-center justify-center">
              <Users className="w-5 h-5 text-accent" />
            </div>
            <span className="text-xs font-medium text-text-muted uppercase tracking-wide">
              {t("referralTotalEnrollments")}
            </span>
          </div>
          <p className="text-3xl font-bold text-text">{stats?.totalReferralEnrollments ?? 0}</p>
        </div>
        <div className="bg-surface border border-border rounded-2xl p-6">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-success/10 flex items-center justify-center">
              <DollarSign className="w-5 h-5 text-success" />
            </div>
            <span className="text-xs font-medium text-text-muted uppercase tracking-wide">
              {t("referralTotalRevenue")}
            </span>
          </div>
          <p className="text-3xl font-bold text-text">
            {formatPrice(stats?.totalReferralRevenue ?? 0)}
          </p>
        </div>
      </div>

      {/* Referred enrollments */}
      <div className="bg-surface border border-border rounded-2xl p-6">
        <h2 className="text-lg font-bold text-text mb-4">{t("referralEnrollmentsTitle")}</h2>
        {!stats || stats.enrollments.length === 0 ? (
          <p className="text-sm text-text-muted text-center py-8">{t("referralNoEnrollments")}</p>
        ) : (
          <div className="space-y-2">
            {stats.enrollments.map((enrollment) => (
              <div key={enrollment.id} className="flex items-center gap-3 p-3 rounded-xl bg-surface-alt">
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <span className="text-xs font-bold text-primary">
                    {enrollment.studentName.charAt(0).toUpperCase()}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-text truncate">{enrollment.studentName}</p>
                  <Link
                    href={`/courses/${enrollment.courseSlug}`}
                    className="text-xs text-primary hover:underline truncate block"
                  >
                    {enrollment.courseTitle}
                  </Link>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-sm font-semibold text-text">
                    {enrollment.amount > 0 ? formatPrice(enrollment.amount) : "—"}
                  </p>
                  <p className="text-xs text-text-muted">
                    {new Date(enrollment.enrolledAt).toLocaleDateString()}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
