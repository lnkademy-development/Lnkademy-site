"use client";

import { useEffect, useState, useCallback } from "react";
import {
  Megaphone,
  Loader2,
  Check,
  X,
  Filter,
  Clock,
} from "lucide-react";
import {
  listAdvertisingPurchases,
  approveAdvertisingPurchase,
  rejectAdvertisingPurchase,
} from "@/actions/advertising";
import { useTranslations } from "next-intl";
import { formatPrice } from "@/lib/format";

interface AdvertisingPurchaseRow {
  id: string;
  price: number;
  status: "PENDING_APPROVAL" | "APPROVED" | "REJECTED" | "EXPIRED";
  startDate: string | null;
  endDate: string | null;
  rejectionReason: string | null;
  createdAt: string;
  instructor: { id: string; name: string; email: string };
  course: { id: string; title: string; slug: string };
  plan: {
    id: string;
    name: string;
    adType: "TOP_PLACEMENT" | "EMAIL_BLAST" | "BOTH";
    durationDays: number;
    price: number;
  };
  reviewedBy: { id: string; name: string } | null;
}

type FilterType = "ALL" | "PENDING_APPROVAL" | "APPROVED" | "REJECTED" | "EXPIRED";

const AD_TYPE_LABELS: Record<string, string> = {
  TOP_PLACEMENT: "Top Placement",
  EMAIL_BLAST: "Email Blast",
  BOTH: "Both",
};

export default function AdminAdvertisingPurchasesPage() {
  const t = useTranslations("dashboard.admin");
  const [rows, setRows] = useState<AdvertisingPurchaseRow[]>([]);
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
      const data = await listAdvertisingPurchases();
      setRows(data as unknown as AdvertisingPurchaseRow[]);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const pendingCount = rows.filter((r) => r.status === "PENDING_APPROVAL").length;
  const filtered = activeFilter === "ALL" ? rows : rows.filter((r) => r.status === activeFilter);

  const handleApprove = async (row: AdvertisingPurchaseRow) => {
    setProcessingId(row.id);
    try {
      await approveAdvertisingPurchase({ advertisingPurchaseId: row.id });
      await load();
    } catch (e) {
      setError(String(e));
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async (row: AdvertisingPurchaseRow) => {
    setProcessingId(row.id);
    try {
      await rejectAdvertisingPurchase({
        advertisingPurchaseId: row.id,
        reason: rejectReason || "Rejected by admin",
      });
      setRejectingId(null);
      setRejectReason("");
      await load();
    } catch (e) {
      setError(String(e));
    } finally {
      setProcessingId(null);
    }
  };

  const statusBadge = (status: AdvertisingPurchaseRow["status"]) => {
    switch (status) {
      case "APPROVED":
        return "bg-green-100 text-green-700";
      case "REJECTED":
        return "bg-red-50 text-red-600";
      case "EXPIRED":
        return "bg-gray-100 text-gray-500";
      default:
        return "bg-warning/10 text-warning";
    }
  };

  const statusLabel = (status: AdvertisingPurchaseRow["status"]) => {
    switch (status) {
      case "APPROVED":
        return t("purchaseStatusApproved");
      case "REJECTED":
        return t("purchaseStatusRejected");
      case "EXPIRED":
        return t("purchaseStatusExpired");
      default:
        return t("purchaseStatusPending");
    }
  };

  const filterTabs: { key: FilterType; label: string; count: number }[] = [
    { key: "ALL", label: t("all"), count: rows.length },
    { key: "PENDING_APPROVAL", label: t("purchaseStatusPending"), count: pendingCount },
    { key: "APPROVED", label: t("purchaseStatusApproved"), count: rows.filter((r) => r.status === "APPROVED").length },
    { key: "REJECTED", label: t("purchaseStatusRejected"), count: rows.filter((r) => r.status === "REJECTED").length },
    { key: "EXPIRED", label: t("purchaseStatusExpired"), count: rows.filter((r) => r.status === "EXPIRED").length },
  ];

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <Megaphone className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-text">{t("advertisingPurchasesTitle")}</h1>
          <p className="text-sm text-text-muted">{t("advertisingPurchasesDesc")}</p>
        </div>
      </div>

      {error && (
        <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="underline text-xs">{t("dismiss")}</button>
        </div>
      )}

      <div className="bg-surface border border-border rounded-lg p-4 mb-6 flex items-center gap-2 text-sm text-text-muted">
        <Clock className="w-4 h-4" />
        <span className="font-medium text-text">{pendingCount}</span> pending approval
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
          <Filter className="w-12 h-12 text-text-muted mx-auto mb-3" />
          <p className="text-lg font-medium text-text">{t("noAdvertisingPurchases")}</p>
        </div>
      ) : (
        <div className="bg-surface border border-border rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left px-4 py-3 font-medium text-text-muted">{t("plan")}</th>
                  <th className="text-left px-4 py-3 font-medium text-text-muted">{t("requester")}</th>
                  <th className="text-left px-4 py-3 font-medium text-text-muted">Course</th>
                  <th className="text-right px-4 py-3 font-medium text-text-muted">{t("amount")}</th>
                  <th className="text-left px-4 py-3 font-medium text-text-muted">{t("date")}</th>
                  <th className="text-left px-4 py-3 font-medium text-text-muted">Status</th>
                  <th className="text-right px-4 py-3 font-medium text-text-muted">{t("actions")}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((row) => (
                  <tr key={row.id} className="border-b border-border last:border-b-0 hover:bg-surface-muted/50 transition-colors">
                    <td className="px-4 py-3">
                      <div className="max-w-xs">
                        <p className="font-medium text-text">{row.plan.name}</p>
                        <p className="text-xs text-text-muted">
                          {AD_TYPE_LABELS[row.plan.adType] ?? row.plan.adType} · {row.plan.durationDays} day(s)
                        </p>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-text">{row.instructor.name}</p>
                      <p className="text-xs text-text-muted">{row.instructor.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-text">{row.course.title}</p>
                      <p className="text-xs text-text-muted">{t("currentPlanPrice")}: {formatPrice(row.plan.price)}</p>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span className="font-medium text-text">{formatPrice(row.price)}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-text-muted whitespace-nowrap">{new Date(row.createdAt).toLocaleDateString()}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${statusBadge(row.status)}`}>
                        {statusLabel(row.status)}
                      </span>
                      {row.endDate && (
                        <p className="text-xs text-text-muted mt-1 whitespace-nowrap">
                          {t("advertisingRunsUntil", { date: new Date(row.endDate).toLocaleDateString() })}
                        </p>
                      )}
                      {row.rejectionReason && (
                        <p className="text-xs text-text-muted mt-1">{row.rejectionReason}</p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {rejectingId === row.id ? (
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
                            onClick={() => handleReject(row)}
                            disabled={processingId === row.id}
                            className="px-2 py-1 bg-red-600 text-white rounded text-xs font-medium hover:bg-red-700 disabled:opacity-50"
                          >
                            {processingId === row.id ? <Loader2 className="w-3 h-3 animate-spin" /> : t("confirmReject")}
                          </button>
                          <button
                            onClick={() => { setRejectingId(null); setRejectReason(""); }}
                            className="px-2 py-1 text-xs text-text-muted hover:text-text"
                          >
                            {t("cancel")}
                          </button>
                        </div>
                      ) : row.status === "PENDING_APPROVAL" ? (
                        <div className="flex items-center gap-2 justify-end">
                          <button
                            onClick={() => handleApprove(row)}
                            disabled={processingId === row.id}
                            className="flex items-center gap-1 px-2.5 py-1.5 bg-green-600 text-white rounded text-xs font-medium hover:bg-green-700 disabled:opacity-50 transition-colors"
                          >
                            {processingId === row.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                            {t("adApprove")}
                          </button>
                          <button
                            onClick={() => { setRejectingId(row.id); setRejectReason(""); }}
                            disabled={processingId === row.id}
                            className="flex items-center gap-1 px-2.5 py-1.5 border border-red-200 text-red-600 rounded text-xs font-medium hover:bg-red-50 disabled:opacity-50 transition-colors"
                          >
                            <X className="w-3 h-3" />
                            {t("reject")}
                          </button>
                        </div>
                      ) : (
                        <span className="text-text-muted">—</span>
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
