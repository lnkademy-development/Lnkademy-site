"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Loader2,
  AlertCircle,
  Inbox,
  Clock,
  History,
  XCircle,
  CheckCircle2,
} from "lucide-react";
import {
  getMyServiceRequests,
  cancelMyServiceRequest,
  type MyServiceRequestView,
} from "@/actions/hub-assistant";
import { PARTNER_MODE_LABELS } from "@/lib/services/partner-integrations";
import { useTranslations } from "next-intl";

export default function MyServiceRequestsPage() {
  const t = useTranslations("instructorHub");
  const [requests, setRequests] = useState<MyServiceRequestView[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cancelBusy, setCancelBusy] = useState<string | null>(null);
  const [cancelNote, setCancelNote] = useState<string | null>(null);

  const reload = () => getMyServiceRequests().then(setRequests).catch((e) => setError(String(e)));

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleCancel = async (id: string) => {
    setCancelBusy(id);
    setError(null);
    const result = await cancelMyServiceRequest(id, cancelNote ?? undefined);
    setCancelBusy(null);
    if (result.ok) {
      setCancelNote(null);
      reload();
    } else {
      setError(result.error);
    }
  };

  if (error) {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <div className="flex items-center gap-2 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
          <AlertCircle className="w-5 h-5" />
          {error}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <Link
        href="/dashboard/instructor/hub/services"
        className="flex items-center gap-2 text-sm text-text-muted hover:text-text mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        {t("requests.back")}
      </Link>

      <div className="flex items-center gap-3 mb-6">
        <div className="w-10 h-10 rounded-full bg-hot/10 flex items-center justify-center">
          <Inbox className="w-5 h-5 text-hot" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-text">{t("requests.title")}</h1>
          <p className="text-sm text-text-muted">{t("requests.subtitle")}</p>
        </div>
      </div>

      {!requests && (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      )}

      {requests && requests.length === 0 && (
        <div className="text-center py-16">
          <p className="text-sm text-text-muted mb-4">{t("requests.empty")}</p>
          <Link
            href="/dashboard/instructor/hub/services"
            className="inline-flex px-4 py-2 text-sm font-medium bg-hot text-white rounded-lg hover:bg-hot/90 transition-colors"
          >
            {t("requests.browse")}
          </Link>
        </div>
      )}

      <div className="space-y-3">
        {requests?.map((r) => {
          const canCancel = r.status === "REQUESTED" || r.status === "UNDER_REVIEW";
          return (
            <div key={r.id} className="bg-surface border border-border rounded-xl p-4">
              <div className="flex items-center justify-between gap-3 mb-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-text font-mono">{r.requestNumber}</span>
                  <span className="text-xs font-semibold text-primary bg-primary/10 rounded-full px-2.5 py-1">
                    {t(`requests.status.${r.status}` as never)}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-text-muted bg-surface-muted border border-border rounded-full px-2.5 py-1">
                    {t(`requests.handoff.${r.handoffStatus}` as never)}
                  </span>
                </div>
              </div>

              <p className="text-sm text-text font-medium">{r.serviceName}</p>
              <p className="text-xs text-text-muted">{r.partnerName}</p>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-3 text-xs text-text-muted">
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  {t("requests.createdOn", { date: new Date(r.createdAt).toLocaleDateString() })}
                </span>
                <span>{PARTNER_MODE_LABELS[r.integrationMode]}</span>
                {r.externalReferenceId && <span className="font-mono">{r.externalReferenceId}</span>}
                <span>
                  {t("requests.lastUpdate", {
                    date: new Date(r.updatedAt).toLocaleDateString(),
                  })}
                </span>
                {r.expectedDeliveryAt && (
                  <span>
                    {t("requests.expectedDelivery", {
                      date: new Date(r.expectedDeliveryAt).toLocaleDateString(),
                    })}
                  </span>
                )}
              </div>

              {r.partnerSlaText && (
                <p className="text-xs text-text-muted mt-2">{r.partnerSlaText}</p>
              )}

              {r.message && (
                <p className="text-sm text-text bg-surface-muted border border-border rounded-lg p-3 mt-3">
                  {r.message}
                </p>
              )}

              {canCancel && (
                <div className="flex flex-wrap items-center gap-2 mt-3">
                  <input
                    value={cancelNote ?? ""}
                    onChange={(e) => setCancelNote(e.target.value)}
                    placeholder={t("requests.cancelNotePlaceholder")}
                    className="px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary"
                  />
                  <button
                    onClick={() => void handleCancel(r.id)}
                    disabled={cancelBusy === r.id}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium bg-red-600 text-white rounded-lg hover:bg-red-500 disabled:opacity-50 transition-colors"
                  >
                    {cancelBusy === r.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <XCircle className="w-4 h-4" />
                    )}
                    {t("requests.cancel")}
                  </button>
                </div>
              )}

              <div className="mt-4 pt-3 border-t border-border">
                <p className="text-xs font-medium text-text-muted mb-2 flex items-center gap-1">
                  <History className="w-3.5 h-3.5" />
                  {t("requests.history")}
                </p>
                {r.changeLog.length === 0 ? (
                  <p className="text-xs text-text-muted">{t("requests.historyEmpty")}</p>
                ) : (
                  <div className="space-y-1">
                    {r.changeLog.map((c) => (
                      <div key={c.id} className="flex items-center gap-2 text-xs text-text-muted flex-wrap">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        <span className="font-medium">
                          {c.statusFrom ? t(`requests.status.${c.statusFrom}` as never) : "—"}
                        </span>
                        <span>→</span>
                        <span className="font-medium">{t(`requests.status.${c.statusTo}` as never)}</span>
                        {c.note && <span>· {c.note}</span>}
                        <span className="ml-auto shrink-0">
                          {c.changedByName ?? "—"} · {c.createdAt.toLocaleString()}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
