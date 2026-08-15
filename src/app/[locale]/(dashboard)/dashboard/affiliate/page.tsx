"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  Share2,
  Users,
  MousePointerClick,
  DollarSign,
  Copy,
  Check,
  Loader2,
  Clock,
  Wallet,
  ExternalLink,
} from "lucide-react";
import { getMyAffiliateDashboard } from "@/actions/affiliate";
import { formatPrice } from "@/lib/format";

interface DashboardData {
  profile: {
    id: string;
    referralCode: string;
    link: string;
    clicks: number;
    totalReferrals: number;
    totalCommission: number;
  };
  stats: {
    pendingCount: number;
    pendingAmount: number;
    paidCount: number;
    paidAmount: number;
    withdrawable: number;
  };
  recent: {
    id: string;
    status: string;
    commissionAmount: number;
    createdAt: Date;
    referredUser: { name: string | null } | null;
  }[];
  program: {
    enabled: boolean;
    windowDays: number;
    rate: number;
  };
}

export default function AffiliateDashboardPage() {
  const t = useTranslations("dashboard.affiliate");
  const [data, setData] = useState<DashboardData | null>(null);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getMyAffiliateDashboard()
      .then((d) => setData(d as DashboardData))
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
      <div className="p-6 max-w-5xl mx-auto">
        <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">{error}</div>
      </div>
    );
  }

  if (!data) return null;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(data.profile.link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable — ignore
    }
  };

  const statusLabel = (status: string) => {
    switch (status) {
      case "PAID":
        return t("statusPaid");
      case "PENDING":
        return t("statusPending");
      case "EXPIRED":
        return t("statusExpired");
      default:
        return status;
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
          <h1 className="text-2xl font-bold text-text">{t("pageTitle")}</h1>
          <p className="text-sm text-text-muted mt-0.5">{t("pageSubtitle")}</p>
        </div>
      </div>

      {!data.program.enabled && (
        <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-xl text-sm text-yellow-800">
          {t("programPaused")}
        </div>
      )}

      {/* Program info */}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 p-4 bg-surface border border-border rounded-xl text-sm text-text-muted">
        <span>
          {t("rateLabel")}: <b className="text-text">{Math.round(data.program.rate * 100)}%</b>
        </span>
        <span>
          {t("windowLabel")}: <b className="text-text">{data.program.windowDays} {t("days")}</b>
        </span>
        <span>
          {t("statusLabel")}:{" "}
          <b className={data.program.enabled ? "text-success" : "text-red-500"}>
            {data.program.enabled ? t("active") : t("paused")}
          </b>
        </span>
      </div>

      {/* Copyable link */}
      <div className="bg-surface border border-border rounded-2xl p-6">
        <p className="text-xs font-medium text-text-muted uppercase tracking-wide mb-3">
          {t("affiliateLinkLabel")}
        </p>
        <div className="flex items-center gap-2">
          <div className="flex-1 min-w-0 px-4 py-2.5 rounded-xl bg-surface-alt border border-border text-sm text-text truncate" dir="ltr">
            {data.profile.link}
          </div>
          <button
            onClick={copyLink}
            className="flex items-center gap-2 px-4 py-2.5 bg-primary text-white rounded-xl text-sm font-medium hover:bg-primary/90 transition-colors shrink-0"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? t("copied") : t("copy")}
          </button>
          <a
            href={data.profile.link}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-border text-sm font-medium text-text hover:bg-surface-muted transition-colors shrink-0"
          >
            <ExternalLink className="w-4 h-4" />
            {t("open")}
          </a>
        </div>
        <p className="text-xs text-text-muted mt-3">{t("linkHint")}</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-surface border border-border rounded-2xl p-6">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <MousePointerClick className="w-5 h-5 text-primary" />
            </div>
            <span className="text-xs font-medium text-text-muted uppercase tracking-wide">{t("clicks")}</span>
          </div>
          <p className="text-3xl font-bold text-text">{data.profile.clicks}</p>
        </div>
        <div className="bg-surface border border-border rounded-2xl p-6">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-accent/10 flex items-center justify-center">
              <Users className="w-5 h-5 text-accent" />
            </div>
            <span className="text-xs font-medium text-text-muted uppercase tracking-wide">{t("conversions")}</span>
          </div>
          <p className="text-3xl font-bold text-text">{data.profile.totalReferrals}</p>
        </div>
        <div className="bg-surface border border-border rounded-2xl p-6">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-yellow-500/10 flex items-center justify-center">
              <Clock className="w-5 h-5 text-yellow-600" />
            </div>
            <span className="text-xs font-medium text-text-muted uppercase tracking-wide">{t("pending")}</span>
          </div>
          <p className="text-3xl font-bold text-text">{data.stats.pendingAmount.toFixed(2)} EGP</p>
          <p className="text-xs text-text-muted mt-1">{t("pendingCount", { count: data.stats.pendingCount })}</p>
        </div>
        <div className="bg-surface border border-border rounded-2xl p-6">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 rounded-xl bg-success/10 flex items-center justify-center">
              <DollarSign className="w-5 h-5 text-success" />
            </div>
            <span className="text-xs font-medium text-text-muted uppercase tracking-wide">{t("paid")}</span>
          </div>
          <p className="text-3xl font-bold text-text">{data.stats.paidAmount.toFixed(2)} EGP</p>
          <p className="text-xs text-text-muted mt-1">{t("paidCount", { count: data.stats.paidCount })}</p>
        </div>
      </div>

      {/* Wallet / payout CTA */}
      <div className="bg-surface border border-border rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-success/10 flex items-center justify-center">
            <Wallet className="w-5 h-5 text-success" />
          </div>
          <div>
            <p className="text-xs font-medium text-text-muted uppercase tracking-wide">{t("withdrawable")}</p>
            <p className="text-2xl font-bold text-text">{data.stats.withdrawable.toFixed(2)} EGP</p>
          </div>
        </div>
        <Link
          href="/dashboard/wallet"
          className="flex items-center gap-2 px-4 py-2.5 bg-primary text-white rounded-xl text-sm font-medium hover:bg-primary/90 transition-colors"
        >
          <Wallet className="w-4 h-4" />
          {t("requestPayout")}
        </Link>
      </div>

      {/* Recent conversions */}
      <div className="bg-surface border border-border rounded-2xl p-6">
        <h2 className="text-lg font-bold text-text mb-4">{t("recentTitle")}</h2>
        {data.recent.length === 0 ? (
          <p className="text-sm text-text-muted text-center py-8">{t("noActivity")}</p>
        ) : (
          <div className="space-y-2">
            {data.recent.map((item) => (
              <div key={item.id} className="flex items-center gap-3 p-3 rounded-xl bg-surface-alt">
                <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <span className="text-xs font-bold text-primary">
                    {(item.referredUser?.name ?? "?").charAt(0).toUpperCase()}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-text truncate">{item.referredUser?.name ?? t("anonymous")}</p>
                  <p className="text-xs text-text-muted">
                    {new Date(item.createdAt).toLocaleDateString()} • {statusLabel(item.status)}
                  </p>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-sm font-semibold text-text">
                    {item.status === "PAID" ? `${Number(item.commissionAmount).toFixed(2)} EGP` : "—"}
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
