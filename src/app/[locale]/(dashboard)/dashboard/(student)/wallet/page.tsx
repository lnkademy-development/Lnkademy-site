"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import {
  Wallet,
  ArrowUpCircle,
  Clock,
  CheckCircle,
  XCircle,
  Loader2,
  Send,
  Banknote,
  ArrowDownToLine,
} from "lucide-react";
import { getMyWalletBalance, getTopUpRequestsByUser, submitTopUpRequest, getTopUpInfoText } from "@/actions/wallet";
import { getMyWalletLedger } from "@/actions/wallet";
import { getMyPayoutRequests, requestPayout } from "@/actions/payout";
import { getActivePaymentMethods } from "@/actions/payment-methods";
import { formatPrice, formatTransferNumber } from "@/lib/format";
import { usePermission } from "@/lib/hooks";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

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
  receiptUrl?: string | null;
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

type PaymentMethodCode = "VODAFONE_CASH" | "INSTAPAY" | "BANK_TRANSFER" | "QNB" | "BANQUE_MISR" | "OTHER";

interface PaymentMethod {
  code: string;
  label: string;
  transferNumber: string;
  instructions: string | null;
  isActive: boolean;
  sortOrder: number;
}

type TabKey = "topup" | "withdraw";

export default function WalletPage() {
  const t = useTranslations("wallet");
  const { can } = usePermission();
  const canRequestPayout = can("payout.request");
  const [activeTab, setActiveTab] = useState<TabKey>("topup");

  const [wallet, setWallet] = useState<WalletBalance | null>(null);
  const [requests, setRequests] = useState<TopUpRequest[]>([]);
  const [ledger, setLedger] = useState<LedgerEntry[]>([]);
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [loading, setLoading] = useState(true);
  const [topupInfoText, setTopupInfoText] = useState("");

  // Top-up state
  const [submitting, setSubmitting] = useState(false);
  const [formAmount, setFormAmount] = useState("");
  const [formMethod, setFormMethod] = useState<PaymentMethodCode | "">("");
  const [formRef, setFormRef] = useState("");
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [formPhone, setFormPhone] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState(false);
  const [showTopUpConfirm, setShowTopUpConfirm] = useState(false);
  // A ref, not the submitting state: two clicks can land before React re-renders,
  // and the state would still read false for the second one.
  const topUpInFlight = useRef(false);

  // Withdrawal state
  const [canWithdraw, setCanWithdraw] = useState(false);
  const [payouts, setPayouts] = useState<PayoutRequest[]>([]);
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [withdrawMethod, setWithdrawMethod] = useState<"BANK_TRANSFER" | "VODAFONE_CASH" | "INSTAPAY">("BANK_TRANSFER");
  const [withdrawDetails, setWithdrawDetails] = useState("");
  const [withdrawSubmitting, setWithdrawSubmitting] = useState(false);
  const [withdrawError, setWithdrawError] = useState<string | null>(null);
  const [withdrawSuccess, setWithdrawSuccess] = useState(false);
  const [showWithdrawConfirm, setShowWithdrawConfirm] = useState(false);
  const withdrawInFlight = useRef(false);

  const loadData = useCallback(() => {
    return Promise.all([
      getMyWalletBalance().catch(() => null),
      getTopUpRequestsByUser().catch(() => []),
      getMyWalletLedger().catch(() => []),
      getActivePaymentMethods().catch(() => []),
      canRequestPayout ? getMyPayoutRequests().catch(() => null) : Promise.resolve(null),
      getTopUpInfoText().catch(() => ""),
    ]).then(([w, r, l, pm, p, infoText]) => {
      setWallet(w);
      setRequests(r);
      setLedger(l);
      setPaymentMethods(pm);
      // Only methods that actually have a transfer number reach this list, so the
      // default must follow the list rather than assume a method is configured.
      setFormMethod((current) =>
        pm.some((method) => method.code === current)
          ? current
          : ((pm[0]?.code ?? "") as PaymentMethodCode | "")
      );
      setPayouts((p ?? []).map((pr) => ({ ...pr, amount: Number(pr.amount) })));
      setCanWithdraw(p !== null);
      if (infoText) setTopupInfoText(infoText);
    });
  }, [canRequestPayout]);

  useEffect(() => {
    loadData().finally(() => setLoading(false));
  }, [loadData]);

  const doTopUp = async () => {
    setFormError(null);
    setFormSuccess(false);
    const amount = parseFloat(formAmount);
    if (isNaN(amount) || amount <= 0) {
      setFormError(t("enterValidAmount"));
      return;
    }
    if (!formMethod || !paymentMethods.some((method) => method.code === formMethod)) {
      setFormError(t("noPaymentMethods"));
      return;
    }
    if (!formRef.trim()) {
      setFormError(t("refRequired"));
      return;
    }
    // Approving a transfer the admin cannot see is what we are fixing, so the
    // screenshot is required here as well as on the server.
    if (!receiptFile) {
      setFormError(t("receiptRequired"));
      return;
    }
    if (!formPhone.trim()) {
      setFormError(t("phoneRequired"));
      return;
    }
    if (topUpInFlight.current) return;
    topUpInFlight.current = true;
    setSubmitting(true);
    try {
      // Upload first, then reference the stored file from the request.
      const uploadData = new FormData();
      uploadData.append("file", receiptFile);
      const uploadResponse = await fetch("/api/topup-receipt/upload", {
        method: "POST",
        body: uploadData,
      });
      if (!uploadResponse.ok) {
        const body = (await uploadResponse.json().catch(() => null)) as { error?: string } | null;
        setFormError(
          body?.error === "FILE_TOO_LARGE"
            ? t("receiptTooLarge")
            : body?.error === "UNSUPPORTED_FILE_TYPE"
              ? t("receiptWrongType")
              : t("receiptUploadFailed")
        );
        return;
      }
      const uploaded = (await uploadResponse.json()) as { key?: string };
      if (!uploaded.key) {
        setFormError(t("receiptUploadFailed"));
        return;
      }

      await submitTopUpRequest({
        amount,
        paymentMethod: formMethod as PaymentMethodCode,
        transactionRef: formRef.trim(),
        phoneNumber: formPhone.trim(),
        receiptUrl: uploaded.key,
      });
      // Close the dialog before the form is cleared: it renders the amount from
      // the form, so clearing first leaves it on screen saying "0 EGP" while the
      // request it already sent is being processed.
      setShowTopUpConfirm(false);
      setFormSuccess(true);
      setFormAmount("");
      setFormRef("");
      setFormPhone("");
      setReceiptFile(null);
      await loadData();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : t("submitFailed"));
    } finally {
      setSubmitting(false);
      topUpInFlight.current = false;
      setShowTopUpConfirm(false);
    }
  };

  const doWithdraw = async () => {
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
    if (withdrawInFlight.current) return;
    withdrawInFlight.current = true;
    setWithdrawSubmitting(true);
    try {
      await requestPayout({
        amount,
        paymentMethod: withdrawMethod,
        paymentDetails: withdrawDetails.trim(),
      });
      setShowWithdrawConfirm(false);
      setWithdrawSuccess(true);
      setWithdrawAmount("");
      setWithdrawDetails("");
      await loadData();
    } catch (err) {
      setWithdrawError(err instanceof Error ? err.message : t("withdrawFailed"));
    } finally {
      setWithdrawSubmitting(false);
      withdrawInFlight.current = false;
      setShowWithdrawConfirm(false);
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

  const methodLabel = (method: PaymentMethod) => {
    switch (method.code) {
      case "VODAFONE_CASH":
        return t("vodafoneCash");
      case "INSTAPAY":
        return t("instapay");
      case "BANK_TRANSFER":
        return t("bankTransfer");
      case "QNB":
        return t("qnb");
      case "BANQUE_MISR":
        return t("banqueMisr");
      case "OTHER":
        return t("other");
      default:
        return method.label;
    }
  };

  const payoutStatusStyle = (status: string) => {
    switch (status) {
      case "COMPLETED": return "bg-success/10 text-success";
      case "APPROVED": case "PROCESSING": return "bg-accent/10 text-accent";
      case "REJECTED": return "bg-error/10 text-error";
      default: return "bg-warning/10 text-warning";
    }
  };

  const payoutStatusLabel = (status: string) => {
    switch (status) {
      case "COMPLETED": return t("completed");
      case "APPROVED": return t("approved");
      case "PROCESSING": return t("processing");
      case "REJECTED": return t("rejected");
      default: return t("pendingApproval");
    }
  };

  const payoutStatusIcon = (status: string) => {
    switch (status) {
      case "COMPLETED": case "APPROVED":
        return <CheckCircle className="w-5 h-5 text-success flex-shrink-0" />;
      case "REJECTED":
        return <XCircle className="w-5 h-5 text-error flex-shrink-0" />;
      default:
        return <Clock className="w-5 h-5 text-warning flex-shrink-0" />;
    }
  };

  const topUpAmount = parseFloat(formAmount) || 0;
  const withdrawAmountNum = parseFloat(withdrawAmount) || 0;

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

      {/* Tab Navigation */}
      <div className="flex border-b border-border mb-6">
        <button
          onClick={() => setActiveTab("topup")}
          className={cn(
            "flex items-center gap-2 px-5 py-3 text-sm font-medium border-b-2 transition-colors",
            activeTab === "topup"
              ? "border-primary text-primary"
              : "border-transparent text-text-muted hover:text-text"
          )}
        >
          <ArrowDownToLine className="w-4 h-4" />
          {t("tabTopUp")}
        </button>
        <button
          onClick={() => setActiveTab("withdraw")}
          className={cn(
            "flex items-center gap-2 px-5 py-3 text-sm font-medium border-b-2 transition-colors",
            activeTab === "withdraw"
              ? "border-primary text-primary"
              : "border-transparent text-text-muted hover:text-text"
          )}
        >
          <Banknote className="w-4 h-4" />
          {t("tabWithdraw")}
        </button>
      </div>

      {/* ── Top-Up Tab ── */}
      {activeTab === "topup" && (
        <div className="space-y-6">
          {/* Info Text */}
          {topupInfoText && (
            <div className="p-4 rounded-lg bg-accent/5 border border-accent/20">
              <p className="text-sm text-text">{topupInfoText}</p>
            </div>
          )}

          {/* Top-Up Form */}
          <div className="bg-surface border border-border rounded-lg p-6">
            <h2 className="text-lg font-semibold text-text mb-4">{t("requestTopUpTitle")}</h2>
            <form onSubmit={(e) => { e.preventDefault(); setShowTopUpConfirm(true); }} className="space-y-4">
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
                    onChange={(e) => setFormMethod(e.target.value as PaymentMethodCode | "")}
                    disabled={paymentMethods.length === 0}
                    className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary disabled:opacity-60"
                  >
                    {paymentMethods.length === 0 ? (
                      <option value="">{t("noPaymentMethods")}</option>
                    ) : (
                      paymentMethods.map((method) => (
                        <option key={method.code} value={method.code}>
                          {methodLabel(method)}
                        </option>
                      ))
                    )}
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
                <label className="block text-sm font-medium text-text mb-1">{t("phoneNumber")}</label>
                <input
                  type="tel"
                  value={formPhone}
                  onChange={(e) => setFormPhone(e.target.value)}
                  className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary"
                  placeholder={t("phoneNumberPlaceholder")}
                  required
                />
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
                <label className="block text-sm font-medium text-text mb-1">{t("receiptUploadLabel")}</label>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif,application/pdf"
                  onChange={(e) => setReceiptFile(e.target.files?.[0] ?? null)}
                  className="w-full text-sm text-text-muted file:mr-3 file:px-3 file:py-2 file:rounded-lg file:border-0 file:bg-primary file:text-white file:text-sm"
                  required
                />
                <p className="text-xs text-text-muted mt-1">{t("receiptUploadHint")}</p>
                {receiptFile && (
                  <p className="text-xs text-success mt-1">
                    {t("receiptAttached")}: {receiptFile.name}
                  </p>
                )}
              </div>

              {formError && <p className="text-sm text-error">{formError}</p>}
              {formSuccess && <p className="text-sm text-success">{t("topUpSubmitted")}</p>}

              <button
                type="submit"
                disabled={submitting}
                className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-light transition-colors disabled:opacity-50"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                {t("submitRequest")}
              </button>
            </form>
          </div>

          {/* Pending Top-Up Requests */}
          {pendingRequests.length > 0 && (
            <div className="bg-surface border border-border rounded-lg p-6">
              <h2 className="text-lg font-semibold text-text mb-4">{t("pendingRequests")}</h2>
              <div className="space-y-3">
                {pendingRequests.map((req) => (
                  <div key={req.id} className="flex items-start gap-3 p-3 rounded-lg bg-surface-alt">
                    <Clock className="w-5 h-5 text-warning flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-text break-words">
                        {formatPrice(req.amount)} {t("via", { method: req.paymentMethod.replace("_", " ") })}
                      </p>
                      <p className="text-xs text-text-muted break-words">
                        {t("ref", { ref: req.transactionRef, date: new Date(req.createdAt).toLocaleDateString() })}
                      </p>
                      {req.receiptUrl && (
                        <a
                          href={req.receiptUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-block mt-1 text-xs font-medium text-primary hover:underline"
                        >
                          {t("viewReceipt")}
                        </a>
                      )}
                    </div>
                    <span className="shrink-0 px-2 py-1 text-xs font-medium rounded-full bg-warning/10 text-warning">
                      {t("pending")}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Processed Top-Up Requests */}
          {processedRequests.length > 0 && (
            <div className="bg-surface border border-border rounded-lg p-6">
              <h2 className="text-lg font-semibold text-text mb-4">{t("pastRequests")}</h2>
              <div className="space-y-2">
                {processedRequests.map((req) => (
                  <div key={req.id} className="flex items-start gap-3 p-3 rounded-lg bg-surface-alt">
                    {req.status === "APPROVED" ? (
                      <CheckCircle className="w-5 h-5 text-success flex-shrink-0" />
                    ) : (
                      <XCircle className="w-5 h-5 text-error flex-shrink-0" />
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-text break-words">
                        {formatPrice(req.amount)} {t("via", { method: req.paymentMethod.replace("_", " ") })}
                      </p>
                      <p className="text-xs text-text-muted break-words">
                        {t("ref", { ref: req.transactionRef, date: new Date(req.createdAt).toLocaleDateString() })}
                        {req.rejectionReason && ` — ${req.rejectionReason}`}
                      </p>
                      {req.receiptUrl && (
                        <a
                          href={req.receiptUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-block mt-1 text-xs font-medium text-primary hover:underline"
                        >
                          {t("viewReceipt")}
                        </a>
                      )}
                    </div>
                    <span className={cn("shrink-0 px-2 py-1 text-xs font-medium rounded-full", req.status === "APPROVED" ? "bg-success/10 text-success" : "bg-error/10 text-error")}>
                      {req.status === "APPROVED" ? t("approved") : t("rejected")}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Withdraw Tab ── */}
      {activeTab === "withdraw" && (
        <div className="space-y-6">
          {canWithdraw ? (
            <div className="bg-surface border border-border rounded-lg p-6">
              <h2 className="text-lg font-semibold text-text mb-4">{t("withdrawFunds")}</h2>
              <form onSubmit={(e) => { e.preventDefault(); setShowWithdrawConfirm(true); }} className="space-y-4">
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

                {withdrawError && <p className="text-sm text-error">{withdrawError}</p>}
                {withdrawSuccess && <p className="text-sm text-success">{t("withdrawSuccess")}</p>}

                <button
                  type="submit"
                  disabled={withdrawSubmitting}
                  className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-light transition-colors disabled:opacity-50"
                >
                  {withdrawSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Banknote className="w-4 h-4" />}
                  {t("withdrawSubmit")}
                </button>
              </form>
            </div>
          ) : (
            <div className="bg-surface border border-border rounded-lg p-6">
              <h2 className="text-lg font-semibold text-text mb-2">{t("withdrawFunds")}</h2>
              <p className="text-sm text-text-muted">{t("withdrawEligibility")}</p>
            </div>
          )}

          {/* Withdrawal History */}
          {payouts.length > 0 && (
            <div className="bg-surface border border-border rounded-lg p-6">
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
        </div>
      )}

      {/* ── Transaction History (always visible) ── */}
      <div className="bg-surface border border-border rounded-lg p-6 mt-6">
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
                  <p className="text-sm font-medium text-text break-words">{entry.description}</p>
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

      {/* Confirm Dialogs */}
      <ConfirmDialog
        open={showTopUpConfirm}
        title={t("confirmTopUpTitle")}
        description={t("confirmTopUpDesc", { amount: formatPrice(topUpAmount) })}
        confirmLabel={t("submitRequest")}
        confirmDisabled={submitting}
        onConfirm={doTopUp}
        onCancel={() => setShowTopUpConfirm(false)}
      />
      <ConfirmDialog
        open={showWithdrawConfirm}
        title={t("confirmWithdrawTitle")}
        description={t("confirmWithdrawDesc", { amount: formatPrice(withdrawAmountNum) })}
        confirmLabel={t("withdrawSubmit")}
        confirmDisabled={withdrawSubmitting}
        danger
        onConfirm={doWithdraw}
        onCancel={() => setShowWithdrawConfirm(false)}
      />
    </div>
  );
}
