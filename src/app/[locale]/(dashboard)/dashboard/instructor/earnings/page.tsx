"use client";

import { useEffect, useState } from "react";
import {
  DollarSign,
  Loader2,
  ArrowUpRight,
  ArrowDownRight,
  Send,
  Clock,
  CheckCircle,
  XCircle,
} from "lucide-react";
import { getInstructorEarnings } from "@/actions/instructor";
import { requestPayout } from "@/actions/payout";
import { useTranslations } from "next-intl";

interface EarningsData {
  balance: number;
  netEarnings: number;
  grossEarnings: number;
  commissionTotal: number;
  totalEarnings: number;
  totalPaidOut: number;
  availableForPayout: number;
  pendingPayoutAmount: number;
  approvedPayoutAmount: number;
  completedPayoutAmount: number;
  ledgerEntries: {
    id: string;
    amount: number;
    type: string;
    description: string | null;
    createdAt: Date;
  }[];
  payoutRequests: {
    id: string;
    amount: number;
    status: string;
    paymentMethod: string;
    createdAt: Date;
    reviewedAt: Date | null;
  }[];
}

export default function InstructorEarningsPage() {
  const t = useTranslations("dashboard.instructor");
  const [data, setData] = useState<EarningsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [payoutAmount, setPayoutAmount] = useState("");
  const [payoutMethod, setPayoutMethod] = useState("BANK_TRANSFER");
  const [payoutDetails, setPayoutDetails] = useState("");
  const [payoutSubmitting, setPayoutSubmitting] = useState(false);

  const loadData = async () => {
    try {
      const raw = await getInstructorEarnings();
      setData({
        ...raw,
        balance: Number(raw.balance),
        ledgerEntries: raw.ledgerEntries.map((e) => ({
          ...e,
          amount: Number(e.amount),
        })),
        payoutRequests: raw.payoutRequests.map((pr) => ({
          ...pr,
          amount: Number(pr.amount),
        })),
      } as EarningsData);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleRequestPayout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payoutDetails.trim()) {
      setError("Payment details are required");
      return;
    }
    setPayoutSubmitting(true);
    try {
      await requestPayout({
        amount: parseFloat(payoutAmount),
        paymentMethod: payoutMethod,
        paymentDetails: payoutDetails.trim(),
      });
      setPayoutAmount("");
      setPayoutDetails("");
      await loadData();
    } catch (err) {
      setError(String(err));
    } finally {
      setPayoutSubmitting(false);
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

  const statusIcon = (status: string) => {
    switch (status) {
      case "APPROVED":
      case "COMPLETED":
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      case "PENDING":
      case "SUBMITTED":
        return <Clock className="w-4 h-4 text-yellow-500" />;
      case "REJECTED":
        return <XCircle className="w-4 h-4 text-red-500" />;
      default:
        return null;
    }
  };

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center gap-3 mb-8">
        <DollarSign className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-text">{t("earningsAndPayoutsTitle")}</h1>
          <p className="text-sm text-text-muted">{t("trackEarnings")}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <div className="bg-surface border border-border rounded-lg p-4">
          <p className="text-xs font-medium text-text-muted uppercase mb-1">
            Net Earnings (Gross − Commission)
          </p>
          <p className="text-2xl font-bold text-green-600">{data?.netEarnings.toFixed(2)} EGP</p>
          <p className="text-[10px] text-text-muted mt-0.5">
            Gross: {data?.grossEarnings.toFixed(2)} − Commission: {data?.commissionTotal.toFixed(2)}
          </p>
          <p className="text-[10px] text-text-muted mt-0.5">
            {t("availableBalance")}: {data?.availableForPayout.toFixed(2)} EGP
          </p>
        </div>
        <div className="bg-surface border border-border rounded-lg p-4">
          <p className="text-xs font-medium text-text-muted uppercase mb-1">{t("pendingApproval")}</p>
          <p className="text-2xl font-bold text-yellow-600">{data?.pendingPayoutAmount.toFixed(2)} EGP</p>
          <p className="text-[10px] text-text-muted mt-0.5">{t("awaitingAdminApproval")}</p>
        </div>
        <div className="bg-surface border border-border rounded-lg p-4">
          <p className="text-xs font-medium text-text-muted uppercase mb-1">{t("approvedProcessing")}</p>
          <p className="text-2xl font-bold text-blue-600">{data?.approvedPayoutAmount.toFixed(2)} EGP</p>
          <p className="text-[10px] text-text-muted mt-0.5">{t("approvedInProgress")}</p>
        </div>
        <div className="bg-surface border border-border rounded-lg p-4">
          <p className="text-xs font-medium text-text-muted uppercase mb-1">{t("totalPaidOut")}</p>
          <p className="text-2xl font-bold text-text">{data?.completedPayoutAmount.toFixed(2)} EGP</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-surface border border-border rounded-lg p-6">
          <h2 className="text-lg font-semibold text-text mb-4">{t("requestPayout")}</h2>
          <form onSubmit={handleRequestPayout} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-text mb-1">{t("amountEgp")}</label>
              <input
                type="number"
                value={payoutAmount}
                onChange={(e) => setPayoutAmount(e.target.value)}
                min="100"
                step="0.01"
                required
                className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                placeholder={t("minimumPayout")}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-text mb-1">{t("paymentMethod")}</label>
              <select
                value={payoutMethod}
                onChange={(e) => setPayoutMethod(e.target.value)}
                className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="BANK_TRANSFER">{t("bankTransfer")}</option>
                <option value="VODAFONE_CASH">{t("vodafoneCash")}</option>
                <option value="INSTAPAY">{t("instapay")}</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-text mb-1">{t("paymentDetailsLabel")}</label>
              <input
                type="text"
                value={payoutDetails}
                onChange={(e) => setPayoutDetails(e.target.value)}
                className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                placeholder={t("paymentDetailsPlaceholder")}
                required
              />
            </div>
            <button
              type="submit"
              disabled={payoutSubmitting || !payoutAmount}
              className="w-full px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {payoutSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              {t("requestPayoutBtn")}
            </button>
          </form>
        </div>

        <div className="bg-surface border border-border rounded-lg p-6">
          <h2 className="text-lg font-semibold text-text mb-4">{t("recentTransactions")}</h2>
          <div className="space-y-2 max-h-80 overflow-y-auto">
            {data?.ledgerEntries.length === 0 ? (
              <p className="text-sm text-text-muted text-center py-4">{t("noTransactionsYet")}</p>
            ) : (
              data?.ledgerEntries.map((entry) => (
                <div key={entry.id} className="flex items-center gap-3 p-2 rounded-lg bg-surface-alt">
                  {Number(entry.amount) > 0 ? (
                    <ArrowDownRight className="w-4 h-4 text-green-500" />
                  ) : (
                    <ArrowUpRight className="w-4 h-4 text-red-500" />
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-text">{entry.description ?? entry.type}</p>
                    <p className="text-xs text-text-muted">
                      {new Date(entry.createdAt).toLocaleDateString()}
                    </p>
                  </div>
                  <span
                    className={`text-sm font-medium ${
                      Number(entry.amount) > 0 ? "text-green-600" : "text-red-600"
                    }`}
                  >
                    {Number(entry.amount) > 0 ? "+" : ""}
                    {Number(entry.amount).toFixed(2)} EGP
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {data?.payoutRequests && data.payoutRequests.length > 0 && (
        <div className="mt-6 bg-surface border border-border rounded-lg p-6">
          <h2 className="text-lg font-semibold text-text mb-4">{t("payoutHistory")}</h2>
          <div className="space-y-2">
            {data.payoutRequests.map((pr) => (
              <div key={pr.id} className="flex items-center gap-3 p-3 rounded-lg bg-surface-alt">
                {statusIcon(pr.status)}
                <div className="flex-1">
                  <p className="text-sm text-text">{pr.amount.toFixed(2)} EGP</p>
                  <p className="text-xs text-text-muted">{pr.paymentMethod}</p>
                </div>
                <span className="text-xs text-text-muted">
                  {new Date(pr.createdAt).toLocaleDateString()}
                </span>
                <span
                  className={`text-xs px-2 py-0.5 rounded ${
                    pr.status === "APPROVED"
                      ? "bg-green-50 text-green-700"
                      : pr.status === "REJECTED"
                      ? "bg-red-50 text-red-700"
                      : "bg-yellow-50 text-yellow-700"
                  }`}
                >
                  {pr.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
