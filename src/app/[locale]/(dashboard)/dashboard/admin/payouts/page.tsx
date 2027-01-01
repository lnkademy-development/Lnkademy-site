"use client";

import { useEffect, useState, useCallback } from "react";
import {
  DollarSign,
  Loader2,
  ChevronLeft,
  ChevronRight,
  CheckCircle,
  XCircle,
  Clock,
} from "lucide-react";
import { listAllPayoutRequests } from "@/actions/admin";
import {
  approvePayoutRequest,
  rejectPayoutRequest,
  markPayoutProcessing,
  markPayoutCompleted,
  markPayoutFailed,
} from "@/actions/payout";

interface PayoutRequest {
  id: string;
  userId: string;
  amount: number;
  paymentMethod: string;
  paymentDetails: string;
  status: string;
  source: string;
  rejectionReason: string | null;
  transferReference: string | null;
  failureReason: string | null;
  completedAt: Date | null;
  dueBy: Date | null;
  createdAt: Date;
  user: { id: string; name: string; email: string };
}

const STATUS_FILTERS = ["ALL", "PENDING_APPROVAL", "APPROVED", "PROCESSING", "COMPLETED", "REJECTED"];

const STATUS_COLORS: Record<string, string> = {
  PENDING_APPROVAL: "bg-yellow-100 text-yellow-700",
  APPROVED: "bg-green-100 text-green-700",
  PROCESSING: "bg-blue-100 text-blue-700",
  COMPLETED: "bg-green-100 text-green-700",
  REJECTED: "bg-red-100 text-red-700",
};

const SOURCE_LABELS: Record<string, string> = {
  COURSE_SALES: "Course sales",
  AFFILIATE_COMMISSION: "Affiliate commission",
  MIXED: "Course sales + Affiliate commission",
  WALLET_BALANCE: "Wallet top-up",
};

export default function AdminPayoutsPage() {
  const [requests, setRequests] = useState<PayoutRequest[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState("PENDING_APPROVAL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectingId, setRejectingId] = useState<string | null>(null);

  const load = useCallback(async (p: number, status: string) => {
    setLoading(true);
    try {
      const data = await listAllPayoutRequests(status === "ALL" ? undefined : status, p);
      setRequests(data.requests);
      setTotal(data.total);
      setTotalPages(data.totalPages);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(page, statusFilter);
  }, [page, statusFilter, load]);

  const handleApprove = async (id: string) => {
    setProcessingId(id);
    try {
      await approvePayoutRequest({ payoutRequestId: id });
      await load(page, statusFilter);
    } catch (e) {
      setError(String(e));
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async (id: string) => {
    setProcessingId(id);
    try {
      await rejectPayoutRequest({ payoutRequestId: id, reason: rejectReason || "Rejected by admin" });
      setRejectingId(null);
      setRejectReason("");
      await load(page, statusFilter);
    } catch (e) {
      setError(String(e));
    } finally {
      setProcessingId(null);
    }
  };

  const handleProcessing = async (id: string) => {
    const reference = window.prompt("Transfer reference (optional, can be added when completed)") ?? "";
    setProcessingId(id);
    try {
      await markPayoutProcessing({ payoutRequestId: id, transferReference: reference || undefined });
      await load(page, statusFilter);
    } catch (e) {
      setError(String(e));
    } finally {
      setProcessingId(null);
    }
  };

  const handleCompleted = async (id: string) => {
    const reference = window.prompt("Transfer reference: the bank or wallet reference of the payment you sent");
    if (!reference) return;
    setProcessingId(id);
    try {
      await markPayoutCompleted({ payoutRequestId: id, transferReference: reference });
      await load(page, statusFilter);
    } catch (e) {
      setError(String(e));
    } finally {
      setProcessingId(null);
    }
  };

  const handleFailed = async (id: string) => {
    const reason = window.prompt("Why did the transfer fail? The amount goes back to the wallet.");
    if (!reason) return;
    setProcessingId(id);
    try {
      await markPayoutFailed({ payoutRequestId: id, reason });
      await load(page, statusFilter);
    } catch (e) {
      setError(String(e));
    } finally {
      setProcessingId(null);
    }
  };

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <DollarSign className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-text">Payout Requests</h1>
          <p className="text-sm text-text-muted">{total} requests</p>
        </div>
      </div>

      {error && (
        <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
          <button onClick={() => setError(null)} className="ml-2 underline">dismiss</button>
        </div>
      )}

      <div className="flex gap-2 mb-6">
        {STATUS_FILTERS.map((s) => (
          <button
            key={s}
            onClick={() => { setStatusFilter(s); setPage(1); }}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              statusFilter === s
                ? "bg-primary text-white"
                : "bg-surface-muted text-text-muted hover:text-text"
            }`}
          >
            {s.replace(/_/g, " ")}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : requests.length === 0 ? (
        <div className="text-center py-20">
          <DollarSign className="w-12 h-12 text-text-muted mx-auto mb-3" />
          <p className="text-text-muted">No payout requests found</p>
        </div>
      ) : (
        <div className="space-y-4">
          {requests.map((req) => (
            <div key={req.id} className="bg-surface border border-border rounded-lg p-6">
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                    <DollarSign className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <p className="font-medium text-text">{req.user.name}</p>
                    <p className="text-xs text-text-muted">{req.user.email}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-lg font-bold text-primary">{req.amount.toLocaleString()} EGP</p>
                  <span className={`px-2 py-0.5 text-xs rounded font-medium ${STATUS_COLORS[req.status] ?? "bg-gray-100 text-gray-700"}`}>
                    {req.status.replace(/_/g, " ")}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-4 text-xs text-text-muted mb-2">
                <span className="flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {new Date(req.createdAt).toLocaleDateString()}
                </span>
                <span>Method: {req.paymentMethod}</span>
                <span>Details: {req.paymentDetails}</span>
              </div>
              <span className="inline-block px-2 py-0.5 text-xs rounded bg-primary/10 text-primary font-medium mb-3">
                Source: {SOURCE_LABELS[req.source] ?? req.source}
              </span>
              {req.dueBy && (
                <p className="text-xs text-text-muted mb-3">
                  Due by: {new Date(req.dueBy).toLocaleDateString()}
                </p>
              )}
              {req.rejectionReason && (
                <p className="text-xs text-red-600 mb-3">Reason: {req.rejectionReason}</p>
              )}
              {req.failureReason && (
                <p className="text-xs text-red-600 mb-3">Transfer failed: {req.failureReason}</p>
              )}
              {req.transferReference && (
                <p className="text-xs text-text-muted mb-3">Transfer reference: {req.transferReference}</p>
              )}
              {req.completedAt && (
                <p className="text-xs text-text-muted mb-3">Paid on: {new Date(req.completedAt).toLocaleDateString()}</p>
              )}
              {(req.status === "APPROVED" || req.status === "PROCESSING") && (
                <div className="flex flex-wrap gap-2 mb-3">
                  {req.status === "APPROVED" && (
                    <button
                      onClick={() => handleProcessing(req.id)}
                      disabled={processingId === req.id}
                      className="px-3 py-1.5 rounded-lg border border-border text-sm text-text hover:bg-surface-alt disabled:opacity-50"
                    >
                      Mark processing
                    </button>
                  )}
                  <button
                    onClick={() => handleCompleted(req.id)}
                    disabled={processingId === req.id}
                    className="px-3 py-1.5 rounded-lg bg-success text-white text-sm hover:opacity-90 disabled:opacity-50"
                  >
                    Mark completed
                  </button>
                  <button
                    onClick={() => handleFailed(req.id)}
                    disabled={processingId === req.id}
                    className="px-3 py-1.5 rounded-lg border border-red-300 text-red-600 text-sm hover:bg-red-50 disabled:opacity-50"
                  >
                    Mark failed
                  </button>
                </div>
              )}

              {req.status === "PENDING_APPROVAL" && (
                <div className="flex items-center gap-3 pt-4 border-t border-border">
                  {rejectingId === req.id ? (
                    <div className="flex items-center gap-2 flex-1">
                      <input
                        type="text"
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                        placeholder="Rejection reason"
                        className="flex-1 px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
                      />
                      <button
                        onClick={() => handleReject(req.id)}
                        disabled={processingId === req.id}
                        className="px-4 py-2 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700 disabled:opacity-50"
                      >
                        Confirm
                      </button>
                      <button
                        onClick={() => { setRejectingId(null); setRejectReason(""); }}
                        className="px-3 py-2 text-sm text-text-muted hover:text-text"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <>
                      <button
                        onClick={() => handleApprove(req.id)}
                        disabled={processingId === req.id}
                        className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 disabled:opacity-50"
                      >
                        {processingId === req.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <CheckCircle className="w-4 h-4" />
                        )}
                        Approve
                      </button>
                      <button
                        onClick={() => setRejectingId(req.id)}
                        disabled={processingId === req.id}
                        className="flex items-center gap-2 px-4 py-2 border border-red-200 text-red-600 rounded-lg text-sm font-medium hover:bg-red-50 disabled:opacity-50"
                      >
                        <XCircle className="w-4 h-4" />
                        Reject
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-4 mt-6">
          <button
            onClick={() => setPage(Math.max(1, page - 1))}
            disabled={page === 1}
            className="flex items-center gap-1 px-3 py-2 text-sm text-text-muted hover:text-text disabled:opacity-50"
          >
            <ChevronLeft className="w-4 h-4" /> Prev
          </button>
          <span className="text-sm text-text-muted">Page {page} of {totalPages}</span>
          <button
            onClick={() => setPage(Math.min(totalPages, page + 1))}
            disabled={page === totalPages}
            className="flex items-center gap-1 px-3 py-2 text-sm text-text-muted hover:text-text disabled:opacity-50"
          >
            Next <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
