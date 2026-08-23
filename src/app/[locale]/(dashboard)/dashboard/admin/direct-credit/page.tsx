"use client";

import { useState } from "react";
import { adminDirectCredit, adminDirectDebit } from "@/actions/wallet";
import { Wallet, ArrowUpCircle, ArrowDownCircle, Loader2, CheckCircle2, AlertTriangle } from "lucide-react";
import Link from "next/link";
import { usePermission } from "@/lib/hooks";
import { Forbidden } from "@/components/dashboard/forbidden";

export default function DirectCreditPage() {
  const { can, ready } = usePermission();
  const [action, setAction] = useState<"credit" | "debit">("credit");
  const [userId, setUserId] = useState("");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  if (!ready) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  const canCredit = can("wallet.credit.admin");
  const canDebit = can("wallet.debit.admin");

  if (!canCredit && !canDebit) return <Forbidden />;

  const isDebit = action === "debit";
  const parsedAmount = Number(amount);

  const validateForm = (): string | null => {
    if (!userId.trim()) return "User ID is required";
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) return "Enter a positive amount";
    if (!reason.trim()) return "A reason is required";
    return null;
  };

  const handleSubmit = () => {
    const validationError = validateForm();
    if (validationError) {
      setError(validationError);
      return;
    }
    setError("");
    setConfirmOpen(true);
  };

  const handleConfirm = async () => {
    setError("");
    setSuccess(null);
    setConfirmOpen(false);
    setLoading(true);
    try {
      if (action === "credit") {
        const ledger = await adminDirectCredit({
          userId: userId.trim(),
          amount: parsedAmount,
          reason: reason.trim(),
        });
        setSuccess(
          `Credited ${parsedAmount.toLocaleString()} EGP to ${userId.trim()}. Ledger entry: ${ledger.id}`
        );
      } else {
        const ledger = await adminDirectDebit({
          userId: userId.trim(),
          amount: parsedAmount,
          reason: reason.trim(),
        });
        setSuccess(
          `Debited ${parsedAmount.toLocaleString()} EGP from ${userId.trim()}. Ledger entry: ${ledger.id}`
        );
      }
      setUserId("");
      setAmount("");
      setReason("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to adjust wallet");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <Wallet className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-text">Wallet Adjustment</h1>
          <p className="text-sm text-text-muted">
            Credit or debit any user&apos;s wallet directly. Every adjustment is
            recorded as a ledger entry with an audit log.
          </p>
        </div>
      </div>

      <div className="mb-4">
        <Link
          href="/dashboard/admin/bulk-credit"
          className="text-sm text-primary hover:underline inline-flex items-center gap-1"
        >
          Need to fund many users at once? Use Bulk Credit →
        </Link>
      </div>

      {error && (
        <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

      {success && (
        <div className="p-3 mb-4 bg-green-50 border border-green-200 rounded-lg text-sm text-green-700 flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      <div className="bg-surface border border-border rounded-2xl p-6 space-y-4">
        {/* Action Toggle */}
        <div>
          <label className="text-xs text-text-muted mb-2 block">Action</label>
          <div className="flex gap-2">
            <button
              onClick={() => setAction("credit")}
              disabled={!canCredit}
              className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium border transition-colors ${
                action === "credit"
                  ? "bg-green-50 border-green-300 text-green-700"
                  : "bg-surface border-border text-text-muted hover:bg-accent"
              } ${!canCredit ? "opacity-40 cursor-not-allowed" : "cursor-pointer"}`}
            >
              <ArrowUpCircle className="w-4 h-4" />
              Increase
            </button>
            <button
              onClick={() => setAction("debit")}
              disabled={!canDebit}
              className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium border transition-colors ${
                action === "debit"
                  ? "bg-red-50 border-red-300 text-red-700"
                  : "bg-surface border-border text-text-muted hover:bg-accent"
              } ${!canDebit ? "opacity-40 cursor-not-allowed" : "cursor-pointer"}`}
            >
              <ArrowDownCircle className="w-4 h-4" />
              Decrease
            </button>
          </div>
        </div>

        {isDebit && (
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-700 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>
              Debits draw down non-withdrawable (admin-granted) funds first,
              then self-funded funds only if needed. The debit will never push
              the balance below zero.
            </span>
          </div>
        )}

        <div>
          <label className="text-xs text-text-muted mb-1 block">User ID</label>
          <input
            type="text"
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            placeholder="Target user ID"
            className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
          />
        </div>
        <div>
          <label className="text-xs text-text-muted mb-1 block">Amount (EGP)</label>
          <input
            type="number"
            step="0.01"
            min="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0.00"
            className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
          />
        </div>
        <div>
          <label className="text-xs text-text-muted mb-1 block">Reason</label>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder={`Required reason for the ${action}`}
            rows={3}
            className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
          />
        </div>
        <button
          onClick={handleSubmit}
          disabled={loading}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-white disabled:opacity-50 ${
            isDebit
              ? "bg-red-600 hover:bg-red-700"
              : "bg-primary hover:bg-primary/90"
          }`}
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : isDebit ? (
            <ArrowDownCircle className="w-4 h-4" />
          ) : (
            <ArrowUpCircle className="w-4 h-4" />
          )}
          {isDebit ? "Debit Wallet" : "Credit Wallet"}
        </button>
      </div>

      {/* Confirmation Modal */}
      {confirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setConfirmOpen(false)}>
          <div className="bg-surface border border-border rounded-2xl p-6 max-w-md w-full mx-4 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-bold text-text mb-2">
              {isDebit ? "Confirm Wallet Debit" : "Confirm Wallet Credit"}
            </h2>
            <p className="text-sm text-text-muted mb-4">
              You are about to {isDebit ? "debit" : "credit"}{" "}
              <span className="font-semibold text-text">{parsedAmount.toLocaleString()} EGP</span>{" "}
              {isDebit ? "from" : "to"} user{" "}
              <span className="font-semibold text-text">{userId.trim()}</span>.
            </p>

            <div className="bg-accent rounded-lg p-3 mb-4 text-sm space-y-1">
              <div className="flex justify-between">
                <span className="text-text-muted">Action:</span>
                <span className={`font-medium ${isDebit ? "text-red-600" : "text-green-600"}`}>
                  {isDebit ? "DEBIT (Decrease)" : "CREDIT (Increase)"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Amount:</span>
                <span className="font-medium text-text">{parsedAmount.toLocaleString()} EGP</span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-muted">Reason:</span>
                <span className="font-medium text-text text-right max-w-[200px] truncate">{reason.trim()}</span>
              </div>
            </div>

            {isDebit && (
              <p className="text-xs text-amber-600 mb-4">
                Non-withdrawable (admin-granted) funds will be debited first.
                This action cannot be undone.
              </p>
            )}

            <div className="flex gap-3">
              <button
                onClick={() => setConfirmOpen(false)}
                className="flex-1 px-4 py-2 border border-border rounded-lg text-text-muted hover:bg-accent text-sm font-medium"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirm}
                className={`flex-1 px-4 py-2 rounded-lg text-sm font-medium text-white ${
                  isDebit
                    ? "bg-red-600 hover:bg-red-700"
                    : "bg-primary hover:bg-primary/90"
                }`}
              >
                {isDebit ? "Confirm Debit" : "Confirm Credit"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
