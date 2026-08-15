"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  Check,
  X,
  Eye,
  Filter,
  Clock,
  ArrowRight,
  Loader2,
} from "lucide-react";
import { getUnifiedApprovalQueue, approvePromoPurchase, rejectPromoPurchase } from "@/actions/admin";
import { approveTopUpRequest, rejectTopUpRequest } from "@/actions/wallet";
import { approvePayoutRequest, rejectPayoutRequest } from "@/actions/payout";
import { publishCourse } from "@/actions/course";
import { publishDiploma } from "@/actions/diploma";
import { reviewInstructorApplication } from "@/actions/instructor";
import { reviewAffiliateApplication } from "@/actions/affiliate";
import { approveAdvertisingPurchase, rejectAdvertisingPurchase } from "@/actions/advertising";
import { useTranslations } from "next-intl";

interface QueueItem {
  type: string;
  id: string;
  title: string;
  description: string;
  requesterName: string;
  requesterEmail: string;
  amount: number | null;
  createdAt: Date;
  meta: Record<string, unknown>;
}

type FilterType = "ALL" | "TOP_UP" | "PAYOUT" | "COURSE_REVIEW" | "DIPLOMA_REVIEW" | "INSTRUCTOR_APPLICATION" | "AFFILIATE_APPLICATION" | "PROMO_PURCHASE" | "ADVERTISING_PURCHASE";

const TYPE_LABELS: Record<string, string> = {
  TOP_UP: "Top-Up",
  PAYOUT: "Payout",
  COURSE_REVIEW: "Course",
  DIPLOMA_REVIEW: "Diploma",
  INSTRUCTOR_APPLICATION: "Instructor",
  AFFILIATE_APPLICATION: "Affiliate",
  PROMO_PURCHASE: "Promo",
  ADVERTISING_PURCHASE: "Advertising",
};

const TYPE_BADGE_COLORS: Record<string, string> = {
  TOP_UP: "bg-green-100 text-green-700",
  PAYOUT: "bg-blue-100 text-blue-700",
  COURSE_REVIEW: "bg-purple-100 text-purple-700",
  DIPLOMA_REVIEW: "bg-amber-100 text-amber-700",
  INSTRUCTOR_APPLICATION: "bg-orange-100 text-orange-700",
  AFFILIATE_APPLICATION: "bg-teal-100 text-teal-700",
  PROMO_PURCHASE: "bg-pink-100 text-pink-700",
  ADVERTISING_PURCHASE: "bg-indigo-100 text-indigo-700",
};

const TYPE_ACTION_CONTEXT: Record<string, string> = {
  TOP_UP: "/dashboard/admin/topup-requests",
  PAYOUT: "/dashboard/admin/payouts",
  COURSE_REVIEW: "/dashboard/admin/courses",
  DIPLOMA_REVIEW: "/dashboard/admin/diplomas",
  INSTRUCTOR_APPLICATION: "/dashboard/admin/instructor-applications",
  AFFILIATE_APPLICATION: "/dashboard/admin/affiliates",
  PROMO_PURCHASE: "/dashboard/admin/promo-codes",
  ADVERTISING_PURCHASE: "/dashboard/admin/advertising-purchases",
};

export default function ApprovalQueuePage() {
  const t = useTranslations("dashboard.admin");
  const typeLabels: Record<string, string> = {
    TOP_UP: t("typeTopUp"),
    PAYOUT: t("typePayout"),
    COURSE_REVIEW: t("typeCourse"),
    DIPLOMA_REVIEW: t("typeDiploma"),
    INSTRUCTOR_APPLICATION: t("typeInstructor"),
    AFFILIATE_APPLICATION: t("typeAffiliate"),
    PROMO_PURCHASE: t("typePromo"),
    ADVERTISING_PURCHASE: t("typeAdvertising"),
  };
  const [items, setItems] = useState<QueueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [activeFilter, setActiveFilter] = useState<FilterType>("ALL");

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await getUnifiedApprovalQueue();
      setItems(data as QueueItem[]);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const counts = items.reduce<Record<string, number>>((acc, item) => {
    acc[item.type] = (acc[item.type] || 0) + 1;
    return acc;
  }, {});

  const filtered = activeFilter === "ALL" ? items : items.filter((i) => i.type === activeFilter);

  const handleApprove = async (item: QueueItem) => {
    setProcessingId(item.id);
    try {
      switch (item.type) {
        case "TOP_UP":
          await approveTopUpRequest({ topUpRequestId: item.id });
          break;
        case "PAYOUT":
          await approvePayoutRequest({ payoutRequestId: item.id });
          break;
        case "COURSE_REVIEW":
          await publishCourse({ courseId: item.id });
          break;
        case "DIPLOMA_REVIEW":
          await publishDiploma({ diplomaId: item.id });
          break;
        case "INSTRUCTOR_APPLICATION":
          await reviewInstructorApplication({ applicationId: item.id, decision: "APPROVED" });
          break;
        case "AFFILIATE_APPLICATION":
          await reviewAffiliateApplication({ applicationId: item.id, decision: "APPROVED" });
          break;
        case "PROMO_PURCHASE":
          await approvePromoPurchase({ promoPurchaseId: item.id });
          break;
        case "ADVERTISING_PURCHASE":
          await approveAdvertisingPurchase({ advertisingPurchaseId: item.id });
          break;
      }
      await load();
    } catch (e) {
      setError(String(e));
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async (item: QueueItem) => {
    setProcessingId(item.id);
    try {
      switch (item.type) {
        case "TOP_UP":
          await rejectTopUpRequest({ topUpRequestId: item.id, reason: rejectReason || "Rejected by admin" });
          break;
        case "PAYOUT":
          await rejectPayoutRequest({ payoutRequestId: item.id, reason: rejectReason || "Rejected by admin" });
          break;
        case "INSTRUCTOR_APPLICATION":
          await reviewInstructorApplication({ applicationId: item.id, decision: "REJECTED", rejectionReason: rejectReason || undefined });
          break;
        case "AFFILIATE_APPLICATION":
          await reviewAffiliateApplication({ applicationId: item.id, decision: "REJECTED", rejectionReason: rejectReason || undefined });
          break;
        case "PROMO_PURCHASE":
          await rejectPromoPurchase({ promoPurchaseId: item.id, reason: rejectReason || "Rejected by admin" });
          break;
        case "ADVERTISING_PURCHASE":
          await rejectAdvertisingPurchase({ advertisingPurchaseId: item.id, reason: rejectReason || "Rejected by admin" });
          break;
      }
      setRejectingId(null);
      setRejectReason("");
      await load();
    } catch (e) {
      setError(String(e));
    } finally {
      setProcessingId(null);
    }
  };

  const filterTabs: { key: FilterType; label: string; count: number }[] = [
    { key: "ALL", label: t("all"), count: items.length },
    { key: "TOP_UP", label: t("typeTopUp"), count: counts["TOP_UP"] || 0 },
    { key: "PAYOUT", label: t("typePayout"), count: counts["PAYOUT"] || 0 },
    { key: "COURSE_REVIEW", label: t("typeCourse"), count: counts["COURSE_REVIEW"] || 0 },
    { key: "DIPLOMA_REVIEW", label: t("typeDiploma"), count: counts["DIPLOMA_REVIEW"] || 0 },
    { key: "INSTRUCTOR_APPLICATION", label: t("typeInstructor"), count: counts["INSTRUCTOR_APPLICATION"] || 0 },
    { key: "AFFILIATE_APPLICATION", label: t("typeAffiliate"), count: counts["AFFILIATE_APPLICATION"] || 0 },
    { key: "PROMO_PURCHASE", label: t("typePromo"), count: counts["PROMO_PURCHASE"] || 0 },
    { key: "ADVERTISING_PURCHASE", label: t("typeAdvertising"), count: counts["ADVERTISING_PURCHASE"] || 0 },
  ];

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <Filter className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-text">{t("approvalQueueTitle")}</h1>
          <p className="text-sm text-text-muted">{t("approvalQueueSubtitle")}</p>
        </div>
      </div>

      {error && (
        <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="underline text-xs">{t("dismiss")}</button>
        </div>
      )}

      <div className="bg-surface border border-border rounded-lg p-4 mb-6">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-sm text-text-muted">
            <Clock className="w-4 h-4" />
            <span className="font-medium text-text">{items.length}</span> {t("itemsPending")}
          </div>
          <div className="h-4 w-px bg-border hidden sm:block" />
          <div className="flex flex-wrap gap-2">
              {Object.entries(counts).map(([type, count]) => (
              count > 0 && (
                <span key={type} className={`px-2 py-0.5 rounded-full text-xs font-medium ${TYPE_BADGE_COLORS[type] || "bg-gray-100 text-gray-700"}`}>
                  {typeLabels[type] || type}: {count}
                </span>
              )
            ))}
          </div>
        </div>
      </div>

      <div className="flex gap-2 mb-6 overflow-x-auto pb-1">
        {filterTabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveFilter(tab.key)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
              activeFilter === tab.key
                ? "bg-primary text-white"
                : "bg-surface border border-border text-text-muted hover:text-text hover:border-primary/30"
            }`}
          >
            {tab.label}
            <span className={`ml-0.5 px-1.5 py-0.5 rounded-full text-xs ${
              activeFilter === tab.key ? "bg-white/20 text-white" : "bg-surface-muted text-text-muted"
            }`}>
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20 bg-surface border border-border rounded-lg">
          <Check className="w-12 h-12 text-green-500 mx-auto mb-3" />
          <p className="text-lg font-medium text-text">{t("allCaughtUp")}</p>
          <p className="text-sm text-text-muted mt-1">{t("allUpToDate")}</p>
        </div>
      ) : (
        <div className="bg-surface border border-border rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left px-4 py-3 font-medium text-text-muted">{t("type")}</th>
                  <th className="text-left px-4 py-3 font-medium text-text-muted">{t("title")}</th>
                  <th className="text-left px-4 py-3 font-medium text-text-muted">{t("requester")}</th>
                  <th className="text-right px-4 py-3 font-medium text-text-muted">{t("amount")}</th>
                  <th className="text-left px-4 py-3 font-medium text-text-muted">{t("date")}</th>
                  <th className="text-right px-4 py-3 font-medium text-text-muted">{t("actions")}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => (
                  <tr key={item.id} className="border-b border-border last:border-b-0 hover:bg-surface-muted/50 transition-colors">
                    <td className="px-4 py-3">
                      <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${TYPE_BADGE_COLORS[item.type] || "bg-gray-100 text-gray-700"}`}>
                        {typeLabels[item.type] || item.type}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="max-w-xs">
                        <p className="font-medium text-text truncate">{item.title}</p>
                        <p className="text-xs text-text-muted truncate">{item.description}</p>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-text">{item.requesterName}</p>
                      <p className="text-xs text-text-muted">{item.requesterEmail}</p>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {item.amount != null ? (
                        <span className="font-medium text-text">{Number(item.amount).toLocaleString()} EGP</span>
                      ) : (
                        <span className="text-text-muted">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-text-muted whitespace-nowrap">{new Date(item.createdAt).toLocaleDateString()}</span>
                    </td>
                    <td className="px-4 py-3">
                      {rejectingId === item.id ? (
                        <div className="flex items-center gap-2 justify-end">
                          <input
                            type="text"
                            value={rejectReason}
                            onChange={(e) => setRejectReason(e.target.value)}
                            placeholder={t("rejectionPlaceholder")}
                            className="w-36 px-2 py-1 border border-border rounded bg-surface text-text text-xs"
                            autoFocus
                          />
                          <button
                            onClick={() => handleReject(item)}
                            disabled={processingId === item.id}
                            className="px-2 py-1 bg-red-600 text-white rounded text-xs font-medium hover:bg-red-700 disabled:opacity-50"
                          >
                            {processingId === item.id ? <Loader2 className="w-3 h-3 animate-spin" /> : t("confirmReject")}
                          </button>
                          <button
                            onClick={() => { setRejectingId(null); setRejectReason(""); }}
                            className="px-2 py-1 text-xs text-text-muted hover:text-text"
                          >
                            {t("cancel")}
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 justify-end">
                          <Link
                            href={`/dashboard/admin/approval-queue/${item.type}/${item.id}`}
                            className="p-1.5 rounded text-text-muted hover:text-text hover:bg-surface-muted transition-colors"
                            title={t("viewFullDetails")}
                          >
                            <Eye className="w-4 h-4" />
                          </Link>
                          {item.type === "COURSE_REVIEW" || item.type === "DIPLOMA_REVIEW" ? (
                            <button
                              onClick={() => handleApprove(item)}
                              disabled={processingId === item.id}
                              className="flex items-center gap-1 px-2.5 py-1.5 bg-green-600 text-white rounded text-xs font-medium hover:bg-green-700 disabled:opacity-50 transition-colors"
                            >
                              {processingId === item.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                              {t("publish")}
                            </button>
                          ) : (
                            <>
                              <button
                                onClick={() => handleApprove(item)}
                                disabled={processingId === item.id}
                                className="flex items-center gap-1 px-2.5 py-1.5 bg-green-600 text-white rounded text-xs font-medium hover:bg-green-700 disabled:opacity-50 transition-colors"
                              >
                                {processingId === item.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                                {t("approve")}
                              </button>
                              <button
                                onClick={() => { setRejectingId(item.id); setRejectReason(""); }}
                                disabled={processingId === item.id}
                                className="flex items-center gap-1 px-2.5 py-1.5 border border-red-200 text-red-600 rounded text-xs font-medium hover:bg-red-50 disabled:opacity-50 transition-colors"
                              >
                                <X className="w-3 h-3" />
                                {t("reject")}
                              </button>
                            </>
                          )}
                          {item.type === "COURSE_REVIEW" && (
                            <Link
                              href={`/dashboard/admin/approval-queue/${item.type}/${item.id}`}
                              className="flex items-center gap-1 px-2.5 py-1.5 border border-border text-text-muted rounded text-xs font-medium hover:text-text hover:border-primary/30 transition-colors"
                            >
                              {t("viewDetails")}
                              <ArrowRight className="w-3 h-3" />
                            </Link>
                          )}
                          {item.type === "DIPLOMA_REVIEW" && (
                            <Link
                              href={`/dashboard/admin/approval-queue/${item.type}/${item.id}`}
                              className="flex items-center gap-1 px-2.5 py-1.5 border border-border text-text-muted rounded text-xs font-medium hover:text-text hover:border-primary/30 transition-colors"
                            >
                              {t("viewDetails")}
                              <ArrowRight className="w-3 h-3" />
                            </Link>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
