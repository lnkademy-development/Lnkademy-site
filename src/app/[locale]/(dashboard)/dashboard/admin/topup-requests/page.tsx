"use client";

import { useEffect, useState } from "react";
import {
  CreditCard,
  Loader2,
  CheckCircle,
  XCircle,
  Clock,
} from "lucide-react";
import {
  getPendingTopUpRequests,
  approveTopUpRequest,
  rejectTopUpRequest,
} from "@/actions/wallet";
import { useTranslations } from "next-intl";

interface TopUpRequest {
  id: string;
  userId: string;
  amount: number;
  paymentMethod: string;
  transactionRef: string;
  receiptUrl: string | null;
  phoneNumber: string | null;
  status: string;
  createdAt: Date;
  user: { id: string; name: string; email: string; username: string | null };
}

export default function AdminTopUpRequestsPage() {
  const t = useTranslations("dashboard.admin");
  const [requests, setRequests] = useState<TopUpRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectingId, setRejectingId] = useState<string | null>(null);

  const load = async () => {
    try {
      const data = await getPendingTopUpRequests();
      setRequests(data.map((r: Record<string, unknown>) => ({
        ...r,
        amount: Number(r.amount),
      })) as unknown as TopUpRequest[]);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleApprove = async (id: string) => {
    setProcessingId(id);
    try {
      await approveTopUpRequest({ topUpRequestId: id });
      await load();
    } catch (e) {
      setError(String(e));
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async (id: string) => {
    setProcessingId(id);
    try {
      await rejectTopUpRequest({ topUpRequestId: id, reason: rejectReason || "Rejected by admin" });
      setRejectingId(null);
      setRejectReason("");
      await load();
    } catch (e) {
      setError(String(e));
    } finally {
      setProcessingId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center gap-3 mb-8">
        <CreditCard className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-text">{t("topupTitle")}</h1>
          <p className="text-sm text-text-muted">{requests.length} {t("pendingRequests")}</p>
        </div>
      </div>

      {error && (
        <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
          <button onClick={() => setError(null)} className="ml-2 underline">{t("dismiss")}</button>
        </div>
      )}

      {requests.length === 0 ? (
        <div className="text-center py-20">
          <CreditCard className="w-12 h-12 text-text-muted mx-auto mb-3" />
          <p className="text-text-muted">{t("noPendingTopups")}</p>
        </div>
      ) : (
        <div className="space-y-4">
          {requests.map((req) => (
            <div key={req.id} className="bg-surface border border-border rounded-lg p-6">
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                    <CreditCard className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <p className="font-medium text-text">{req.user.name}</p>
                    <p className="text-xs text-text-muted">{req.user.email}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-lg font-bold text-primary">{Number(req.amount).toLocaleString()} EGP</p>
                  <p className="text-xs text-text-muted">
                    {req.paymentMethod} | Ref: {req.transactionRef}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-4 text-xs text-text-muted mb-4">
                <span className="flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {new Date(req.createdAt).toLocaleDateString()}
                </span>
                {req.phoneNumber && (
                  <span>Phone: {req.phoneNumber}</span>
                )}
                {req.receiptUrl ? (
                  <a
                    href={req.receiptUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-primary/10 text-primary text-xs font-medium hover:bg-primary/20"
                  >
                    View transfer proof
                  </a>
                ) : (
                  <span className="text-xs font-medium text-error">No proof attached — cannot approve</span>
                )}
              </div>

              <div className="flex items-center gap-3 pt-4 border-t border-border">
                {rejectingId === req.id ? (
                  <div className="flex items-center gap-2 flex-1">
                    <input
                      type="text"
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                      placeholder={t("rejectionPlaceholder")}
                      className="flex-1 px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
                    />
                    <button
                      onClick={() => handleReject(req.id)}
                      disabled={processingId === req.id}
                      className="px-4 py-2 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700 disabled:opacity-50"
                    >
                      {t("confirmReject")}
                    </button>
                    <button
                      onClick={() => { setRejectingId(null); setRejectReason(""); }}
                      className="px-3 py-2 text-sm text-text-muted hover:text-text"
                    >
                      {t("cancel")}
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
                      {t("approve")}
                    </button>
                    <button
                      onClick={() => setRejectingId(req.id)}
                      disabled={processingId === req.id}
                      className="flex items-center gap-2 px-4 py-2 border border-red-200 text-red-600 rounded-lg text-sm font-medium hover:bg-red-50 disabled:opacity-50"
                    >
                      <XCircle className="w-4 h-4" />
                      {t("reject")}
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
