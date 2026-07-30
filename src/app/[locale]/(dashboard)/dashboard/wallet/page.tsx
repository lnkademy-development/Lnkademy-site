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
} from "lucide-react";
import { getMyWalletBalance, getTopUpRequestsByUser, submitTopUpRequest } from "@/actions/wallet";
import { getMyWalletLedger } from "@/actions/wallet";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";

interface WalletBalance {
  balance: number;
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

export default function WalletPage() {
  const t = useTranslations("wallet");
  const [wallet, setWallet] = useState<WalletBalance | null>(null);
  const [requests, setRequests] = useState<TopUpRequest[]>([]);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formAmount, setFormAmount] = useState("");
  const [formMethod, setFormMethod] = useState<"VODAFONE_CASH" | "INSTAPAY" | "BANK_TRANSFER" | "OTHER">("VODAFONE_CASH");
  const [formRef, setFormRef] = useState("");
  const [formReceipt, setFormReceipt] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState(false);

  const loadData = () => {
    return Promise.all([
      getMyWalletBalance().catch(() => null),
      getTopUpRequestsByUser().catch(() => []),
      getMyWalletLedger().catch(() => []),
    ]).then(([w, r, l]) => {
      setWallet(w);
      setRequests(r);
      setLedger(l);
    });
  };

  useEffect(() => {
    loadData().finally(() => setLoading(false));
  }, []);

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

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  const pendingRequests = requests.filter((r) => r.status === "PENDING_APPROVAL");
  const processedRequests = requests.filter((r) => r.status !== "PENDING_APPROVAL");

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
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm text-text-muted mb-1">{t("currentBalance")}</p>
            <p className="text-3xl font-bold text-text">
              {wallet ? formatPrice(wallet.balance) : "0 EGP"}
            </p>
          </div>
          <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
            <Wallet className="w-6 h-6 text-primary" />
          </div>
        </div>
      </div>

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
