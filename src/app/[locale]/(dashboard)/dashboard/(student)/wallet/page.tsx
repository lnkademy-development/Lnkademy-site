"use client";

import { useEffect, useState } from "react";
import {
  Wallet,
  ArrowUpCircle,
  Clock,
  CheckCircle,
  XCircle,
  Loader2,
  Send,
  Banknote,
} from "lucide-react";
import { getMyWalletBalance, getTopUpRequestsByUser, submitTopUpRequest } from "@/actions/wallet";
import { getMyWalletLedger } from "@/actions/wallet";
import { getMyPayoutRequests, requestPayout } from "@/actions/payout";
import { getActivePaymentMethods } from "@/actions/payment-methods";
import { formatPrice, formatTransferNumber } from "@/lib/format";
import { usePermission } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";

interface WalletBalance {
  balance: number;
  withdrawableBalance: number;
  currency: string;
}

interface TopUpRequest {
  id: string;
  amount: number;
  paymentMethod: string;
  transactionRef: string;
  status: string;
  createdAt: Date;
  rejectionReason?: string | null;
}

interface LedgerEntry {
  id: string;
  amount: number;
  balanceAfter: number;
  type: string;
  description: string;
  createdAt: Date;
}

interface PayoutRequest {
  id: string;
  amount: number;
  paymentMethod: string;
  paymentDetails: string | null;
  status: string;
  createdAt: Date;
}

interface PaymentMethod {
  code: string;
  label: string;
  transferNumber: string;
  instructions: string | null;
  isActive: boolean;
  sortOrder: number;
}

export default function WalletPage() {
  const t = useTranslations("wallet");
  const { can } = usePermission();
  const canRequestPayout = can("payout.request");
  const [wallet, setWallet] = useState<WalletBalance | null>(null);
  const [requests, setRequests] = useState<TopUpRequest[]>([]);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formAmount, setFormAmount] = useState("");
  const [formMethod, setFormMethod] = useState<"VODAFONE_CASH" | "INSTAPAY" | "BANK_TRANSFER" | "OTHER">("VODAFONE_CASH");
  const [formRef, setFormRef] = useState("");
  const [formReceipt, setFormReceipt] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState(false);

  // Withdrawal state
  const [canWithdraw, setCanWithdraw] = useState(false);
  const [payouts, setPayouts] = useState<PayoutRequest[]>([]);
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [withdrawMethod, setWithdrawMethod] = useState<"BANK_TRANSFER" | "VODAFONE_CASH" | "INSTAPAY">("BANK_TRANSFER");
  const [withdrawDetails, setWithdrawDetails] = useState("");
  const [withdrawSubmitting, setWithdrawSubmitting] = useState(false);
  const [withdrawError, setWithdrawError] = useState<string | null>(null);
  const [withdrawSuccess, setWithdrawSuccess] = useState(false);

  const loadData = () => {
    return Promise.all([
      getMyWalletBalance().catch(() => null),
      getTopUpRequestsByUser().catch(() => []),
      getMyWalletLedger().catch(() => []),
      getActivePaymentMethods().catch(() => []),
      canRequestPayout ? getMyPayoutRequests().catch(() => null) : Promise.resolve(null),
    ]).then(([w, r, l, pm, p]) => {
      setWallet(w);
      setRequests(r);
      setLedger(l);
      setPaymentMethods(pm);
      setPayouts((p ?? []).map((pr) => ({ ...pr, amount: Number(pr.amount) })));
      setCanWithdraw(p !== null);
    });
  };

  useEffect(() => {
    loadData().finally(() => setLoading(false));
  }, [canRequestPayout]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(false);

    const amount = parseFloat(formAmount);
    if (isNaN(amount) || amount <= 0) {
      setFormError(t("enterValidAmount"));
      return;
    }
    if (!formRef.trim()) {
      setFormError(t("refRequired"));
      return;
    }
    if (!formReceipt.trim()) {
      setFormError(t("receiptRequired"));
      return;
    }

    setSubmitting(true);
    try {
      await submitTopUpRequest({
        amount,
        paymentMethod: formMethod,
        transactionRef: formRef.trim(),
        receiptUrl: formReceipt.trim(),
      });
      setFormSuccess(true);
      setFormAmount("");
      setFormRef("");
      setFormReceipt("");
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : t("submitFailed"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    setWithdrawError(null);
    setWithdrawSuccess(false);

    const amount = parseFloat(withdrawAmount);
    if (isNaN(amount) || amount <= 0) {
      setWithdrawError(t("enterValidWithdrawAmount"));
      return;
    }
    if (!withdrawDetails.trim()) {
      setWithdrawError(t("paymentDetailsRequired"));
      return;
    }

    setWithdrawSubmitting(true);
    try {
      await requestPayout({
        amount,
        paymentMethod: withdrawMethod,
        paymentDetails: withdrawDetails.trim(),
      });
      setWithdrawSuccess(true);
      setWithdrawAmount("");
      setWithdrawDetails("");
      await loadData();
    } catch (err) {
      setWithdrawError(err instanceof Error ? err.message : t("withdrawFailed"));
    } finally {
      setWithdrawSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  const pendingRequests = requests.filter((r) => r.status === "PENDING_APPROVAL");
  const processedRequests = requests.filter((r) => r.status !== "PENDING_APPROVAL");
  const nonWithdrawable = wallet ? Math.max(0, wallet.balance - wallet.withdrawableBalance) : 0;
  const selectedMethod = paymentMethods.find((m) => m.code === formMethod);

  const payoutStatusStyle = (status: string) => {
    switch (status) {
      case "COMPLETED":
        return "bg-success/10 text-success";
      case "APPROVED":
      case "PROCESSING":
        return "bg-accent/10 text-accent";
      case "REJECTED":
        return "bg-error/10 text-error";
      default:
        return "bg-warning/10 text-warning";
    }
  };

  const payoutStatusLabel = (status: string) => {
    switch (status) {
      case "COMPLETED":
        return t("completed");
      case "APPROVED":
        return t("approved");
      case "PROCESSING":
        return t("processing");
      case "REJECTED":
        return t("rejected");
      default:
        return t("pendingApproval");
    }
  };

  const payoutStatusIcon = (status: string) => {
    switch (status) {
      case "COMPLETED":
      case "APPROVED":
        return <CheckCircle className="w-5 h-5 text-success flex-shrink-0" />;
      case "REJECTED":
        return <XCircle className="w-5 h-5 text-error flex-shrink-0" />;
      default:
        return <Clock className="w-5 h-5 text-warning flex-shrink-0" />;
    }
  };

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center gap-3 mb-8">
        <Wallet className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-text">{t("title")}</h1>
          <p className="text-sm text-text-muted">{t("manageWallet")}</p>
        </div>
      </div>

      {/* Balance Card */}
      <div className="bg-surface border border-border rounded-lg p-6 mb-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="text-sm text-text-muted mb-1">{t("totalBalance")}</p>
            <p className="text-3xl font-bold text-text">
              {wallet ? formatPrice(wallet.balance) : "0 EGP"}
            </p>
          </div>
          <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
            <Wallet className="w-6 h-6 text-primary" />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-3 rounded-lg bg-success/10">
            <p className="text-xs font-medium text-text-muted mb-1">{t("withdrawableBalance")}</p>
            <p className="text-lg font-bold text-success">
              {wallet ? formatPrice(wallet.withdrawableBalance) : "0 EGP"}
            </p>
            <p className="text-[10px] text-text-muted mt-0.5">{t("nonWithdrawableHint")}</p>
          </div>
          <div className="p-3 rounded-lg bg-surface-alt">
            <p className="text-xs font-medium text-text-muted mb-1">{t("nonWithdrawable")}</p>
            <p className="text-lg font-bold text-text">{formatPrice(nonWithdrawable)}</p>
          </div>
        </div>
      </div>

      {/* Withdraw Funds */}
      {canWithdraw ? (
        <div className="bg-surface border border-border rounded-lg p-6 mb-6">
          <h2 className="text-lg font-semibold text-text mb-4">{t("withdrawFunds")}</h2>
          <form onSubmit={handleWithdraw} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-text mb-1">{t("amountEGP")}</label>
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                  className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary"
                  placeholder={t("amountPlaceholder")}
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-text mb-1">{t("paymentMethod")}</label>
                <select
                  value={withdrawMethod}
                  onChange={(e) => setWithdrawMethod(e.target.value as typeof withdrawMethod)}
                  className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="BANK_TRANSFER">{t("bankTransfer")}</option>
                  <option value="VODAFONE_CASH">{t("vodafoneCash")}</option>
                  <option value="INSTAPAY">{t("instapay")}</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-text mb-1">{t("paymentDetails")}</label>
              <input
                type="text"
                value={withdrawDetails}
                onChange={(e) => setWithdrawDetails(e.target.value)}
                className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary"
                placeholder={t("paymentDetailsPlaceholder")}
                required
              />
            </div>

            {withdrawError && (
              <p className="text-sm text-error">{withdrawError}</p>
            )}
            {withdrawSuccess && (
              <p className="text-sm text-success">{t("withdrawSuccess")}</p>
            )}

            <button
              type="submit"
              disabled={withdrawSubmitting}
              className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-light transition-colors disabled:opacity-50"
            >
              {withdrawSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Banknote className="w-4 h-4" />
              )}
              {t("withdrawSubmit")}
            </button>
          </form>
        </div>
      ) : (
        <div className="bg-surface border border-border rounded-lg p-6 mb-6">
          <h2 className="text-lg font-semibold text-text mb-2">{t("withdrawFunds")}</h2>
          <p className="text-sm text-text-muted">{t("withdrawEligibility")}</p>
        </div>
      )}

      {/* Withdrawal History */}
      {payouts.length > 0 && (
        <div className="bg-surface border border-border rounded-lg p-6 mb-6">
          <h2 className="text-lg font-semibold text-text mb-4">{t("withdrawalHistory")}</h2>
          <div className="space-y-2">
            {payouts.map((pr) => (
              <div key={pr.id} className="flex items-center gap-3 p-3 rounded-lg bg-surface-alt">
                {payoutStatusIcon(pr.status)}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-text">
                    {formatPrice(pr.amount)} {t("via", { method: pr.paymentMethod.replace("_", " ") })}
                  </p>
                  <p className="text-xs text-text-muted">
                    {new Date(pr.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <span className={cn("px-2 py-1 text-xs font-medium rounded-full", payoutStatusStyle(pr.status))}>
                  {payoutStatusLabel(pr.status)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Top-Up Form */}
      <div className="bg-surface border border-border rounded-lg p-6 mb-6">
        <h2 className="text-lg font-semibold text-text mb-4">{t("requestTopUpTitle")}</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-text mb-1">{t("amountEGP")}</label>
              <input
                type="number"
                min="1"
                step="0.01"
                value={formAmount}
                onChange={(e) => setFormAmount(e.target.value)}
                className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary"
                placeholder={t("amountPlaceholder")}
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-text mb-1">{t("paymentMethod")}</label>
              <select
                value={formMethod}
                onChange={(e) => setFormMethod(e.target.value as typeof formMethod)}
                className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="VODAFONE_CASH">{t("vodafoneCash")}</option>
                <option value="INSTAPAY">{t("instapay")}</option>
                <option value="BANK_TRANSFER">{t("bankTransfer")}</option>
                <option value="OTHER">{t("other")}</option>
              </select>
            </div>
          </div>
          {selectedMethod && (
            <div className="p-3 rounded-lg bg-primary/5 border border-primary/20">
              <p className="text-sm text-text">
                {t("sendMoneyTo")}:{" "}
                <span className="font-mono font-bold text-primary">
                  {formatTransferNumber(selectedMethod.transferNumber)}
                </span>
              </p>
              {selectedMethod.instructions && (
                <p className="text-xs text-text-muted mt-1">{selectedMethod.instructions}</p>
              )}
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-text mb-1">{t("transactionReference")}</label>
            <input
              type="text"
              value={formRef}
              onChange={(e) => setFormRef(e.target.value)}
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary"
              placeholder={t("transactionRefPlaceholder")}
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-text mb-1">{t("receiptUrl")}</label>
            <input
              type="url"
              value={formReceipt}
              onChange={(e) => setFormReceipt(e.target.value)}
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary"
              placeholder={t("receiptUrlPlaceholder")}
              required
            />
          </div>

          {formError && (
            <p className="text-sm text-error">{formError}</p>
          )}
          {formSuccess && (
            <p className="text-sm text-success">{t("topUpSubmitted")}</p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-light transition-colors disabled:opacity-50"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
            {t("submitRequest")}
          </button>
        </form>
      </div>

      {/* Pending Requests */}
      {pendingRequests.length > 0 && (
        <div className="bg-surface border border-border rounded-lg p-6 mb-6">
          <h2 className="text-lg font-semibold text-text mb-4">{t("pendingRequests")}</h2>
          <div className="space-y-3">
            {pendingRequests.map((req) => (
              <div key={req.id} className="flex items-center gap-3 p-3 rounded-lg bg-surface-alt">
                <Clock className="w-5 h-5 text-warning flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-text">
                    {formatPrice(req.amount)} {t("via", { method: req.paymentMethod.replace("_", " ") })}
                  </p>
                  <p className="text-xs text-text-muted">
                    {t("ref", { ref: req.transactionRef, date: new Date(req.createdAt).toLocaleDateString() })}
                  </p>
                </div>
                <span className="px-2 py-1 text-xs font-medium rounded-full bg-warning/10 text-warning">
                  {t("pending")}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Transaction History */}
      <div className="bg-surface border border-border rounded-lg p-6">
        <h2 className="text-lg font-semibold text-text mb-4">{t("transactionHistory")}</h2>
        {ledger.length === 0 ? (
          <p className="text-sm text-text-muted text-center py-4">{t("noTransactions")}</p>
        ) : (
          <div className="space-y-2">
            {ledger.map((entry) => (
              <div key={entry.id} className="flex items-center gap-3 p-3 rounded-lg bg-surface-alt">
                {entry.amount >= 0 ? (
                  <ArrowUpCircle className="w-5 h-5 text-success flex-shrink-0" />
                ) : (
                  <ArrowUpCircle className="w-5 h-5 text-error flex-shrink-0 rotate-180" />
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-text">{entry.description}</p>
                  <p className="text-xs text-text-muted">
                    {entry.type.replace(/_/g, " ")} — {new Date(entry.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className={cn("text-sm font-medium", entry.amount >= 0 ? "text-success" : "text-error")}>
                    {entry.amount >= 0 ? "+" : ""}{formatPrice(entry.amount)}
                  </p>
                  <p className="text-xs text-text-muted">
                    Balance: {formatPrice(entry.balanceAfter)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Processed Requests History */}
      {processedRequests.length > 0 && (
        <div className="bg-surface border border-border rounded-lg p-6 mt-6">
          <h2 className="text-lg font-semibold text-text mb-4">{t("pastRequests")}</h2>
          <div className="space-y-2">
            {processedRequests.map((req) => (
              <div key={req.id} className="flex items-center gap-3 p-3 rounded-lg bg-surface-alt">
                {req.status === "APPROVED" ? (
                  <CheckCircle className="w-5 h-5 text-success flex-shrink-0" />
                ) : (
                  <XCircle className="w-5 h-5 text-error flex-shrink-0" />
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-text">
                    {formatPrice(req.amount)} {t("via", { method: req.paymentMethod.replace("_", " ") })}
                  </p>
                  <p className="text-xs text-text-muted">
                    {t("ref", { ref: req.transactionRef, date: new Date(req.createdAt).toLocaleDateString() })}
                    {req.rejectionReason && ` — ${req.rejectionReason}`}
                  </p>
                </div>
                <span
                  className={cn(
                    "px-2 py-1 text-xs font-medium rounded-full",
                    req.status === "APPROVED"
                      ? "bg-success/10 text-success"
                      : "bg-error/10 text-error"
                  )}
                >
                  {req.status === "APPROVED" ? t("approved") : t("rejected")}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
