"use client";

import { useState } from "react";
import { adminDirectCredit } from "@/actions/wallet";
import { Wallet, Loader2, CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { usePermission } from "@/lib/hooks";
import { Forbidden } from "@/components/dashboard/forbidden";

export default function DirectCreditPage() {
  const { can, ready } = usePermission();
  const [userId, setUserId] = useState("");
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState<string | null>(null);

  if (!ready) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!can("wallet.credit.admin")) return <Forbidden />;

  const handleSubmit = async () => {
    const parsedAmount = Number(amount);
    if (!userId.trim()) {
      setError("User ID is required");
      return;
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount === 0) {
      setError("Enter a non-zero amount");
      return;
    }
    if (!reason.trim()) {
      setError("A reason is required");
      return;
    }

    setError("");
    setSuccess(null);
    setLoading(true);
    try {
      const ledger = await adminDirectCredit({
        userId: userId.trim(),
        amount: parsedAmount,
        reason: reason.trim(),
      });
      setSuccess(
        `Credited ${parsedAmount.toLocaleString()} to ${userId.trim()}. Ledger entry: ${ledger.id}`
      );
      setUserId("");
      setAmount("");
      setReason("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to credit wallet");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <Wallet className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-text">Wallet Funding</h1>
          <p className="text-sm text-text-muted">
            Credit any user wallet directly. Every credit is recorded as an ADMIN_ADJUSTMENT ledger
            entry with an audit log.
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
          <label className="text-xs text-text-muted mb-1 block">Amount</label>
          <input
            type="number"
            step="0.01"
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
            placeholder="Required reason for the credit"
            rows={3}
            className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
          />
        </div>
        <button
          onClick={handleSubmit}
          disabled={loading}
          className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-50"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wallet className="w-4 h-4" />}
          Credit Wallet
        </button>
      </div>
    </div>
  );
}
