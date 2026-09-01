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
  Star,
  Send,
  MessageSquare,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import {
  getMyServiceRequests,
  cancelMyServiceRequest,
  type MyServiceRequestView,
} from "@/actions/hub-assistant";
import {
  submitServiceRating,
  listServiceRequestMessages,
  sendServiceRequestMessage,
  type ServiceRequestMessageView,
} from "@/actions/hub-service-form";
import { PARTNER_MODE_LABELS } from "@/lib/services/partner-integrations";
import { useTranslations } from "next-intl";

export default function MyServiceRequestsPage() {
  const t = useTranslations("instructorHub");
  const [requests, setRequests] = useState<MyServiceRequestView[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cancelBusy, setCancelBusy] = useState<string | null>(null);
  const [cancelNote, setCancelNote] = useState<string | null>(null);
  const [ratingRequestId, setRatingRequestId] = useState<string | null>(null);
  const [ratingValue, setRatingValue] = useState(5);
  const [ratingComment, setRatingComment] = useState("");
  const [ratingBusy, setRatingBusy] = useState(false);

  const [threadOpen, setThreadOpen] = useState<Record<string, boolean>>({});
  const [threads, setThreads] = useState<Record<string, ServiceRequestMessageView[]>>({});
  const [threadText, setThreadText] = useState<Record<string, string>>({});
  const [threadBusy, setThreadBusy] = useState<string | null>(null);
  const [threadLoading, setThreadLoading] = useState<string | null>(null);

  const reload = () => getMyServiceRequests().then(setRequests).catch((e) => setError(String(e)));

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadThread = async (id: string) => {
    if (threads[id]) return;
    setThreadLoading(id);
    setThreads((s) => ({ ...s, [id]: [] }));
    try {
      const msgs = await listServiceRequestMessages(id);
      setThreads((s) => ({ ...s, [id]: msgs }));
    } catch (e) {
      setError(String(e));
    } finally {
      setThreadLoading(null);
    }
  };

  const toggleThread = (id: string) => {
    const next = !threadOpen[id];
    setThreadOpen((s) => ({ ...s, [id]: next }));
    if (next) void loadThread(id);
  };

  const sendThreadMsg = async (id: string) => {
    const body = (threadText[id] ?? "").trim();
    if (!body) return;
    setThreadBusy(id);
    setError(null);
    const res = await sendServiceRequestMessage(id, body);
    setThreadBusy(null);
    if (res.ok) {
      const msgs = await listServiceRequestMessages(id);
      setThreads((s) => ({ ...s, [id]: msgs }));
      setThreadText((s) => ({ ...s, [id]: "" }));
    } else {
      setError(res.error);
    }
  };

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

  const openRating = (id: string, existing: number | null) => {
    setRatingRequestId(id);
    setRatingValue(existing ?? 5);
    setRatingComment("");
  };

  const handleRate = async () => {
    if (!ratingRequestId) return;
    setRatingBusy(true);
    setError(null);
    const result = await submitServiceRating(
      ratingRequestId,
      ratingValue,
      ratingComment || undefined,
    );
    setRatingBusy(false);
    if (result.ok) {
      setRatingRequestId(null);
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

              <div className="mt-3">
                <button
                  onClick={() => toggleThread(r.id)}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:text-primary-light transition-colors"
                >
                  {threadOpen[r.id] ? (
                    <ChevronDown className="w-4 h-4" />
                  ) : (
                    <ChevronRight className="w-4 h-4" />
                  )}
                  <MessageSquare className="w-4 h-4" />
                  {t("requests.threadTitle")}
                  <span className="text-xs text-text-muted">
                    ({threads[r.id]?.length ?? 0})
                  </span>
                </button>

                {threadOpen[r.id] && (
                  <div className="mt-2 rounded-lg border border-border bg-surface-muted/40 p-3">
                    {threadLoading === r.id ? (
                      <div className="flex items-center gap-2 text-xs text-text-muted py-2">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        {t("requests.threadLoading")}
                      </div>
                    ) : (threads[r.id] ?? []).length === 0 ? (
                      <p className="text-xs text-text-muted py-2">{t("requests.threadEmpty")}</p>
                    ) : (
                      <div className="space-y-2 max-h-64 overflow-y-auto mb-3 pr-1">
                        {(threads[r.id] ?? []).map((m) => {
                          const mine = m.senderRole === "INSTRUCTOR";
                          return (
                            <div
                              key={m.id}
                              className={`max-w-[85%] rounded-xl px-3 py-2 text-sm ${
                                mine
                                  ? "bg-hot/10 border border-hot/20 text-text ml-auto"
                                  : "bg-accent/10 border border-accent/20 text-text"
                              }`}
                            >
                              <p className="whitespace-pre-wrap break-words">{m.body}</p>
                              <p className="text-[10px] text-text-muted mt-1">
                                {mine
                                  ? t("requests.threadYou")
                                  : m.authorName ?? t("requests.threadTeam")}
                                {" · "}
                                {new Date(m.createdAt).toLocaleString()}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    <div className="flex items-center gap-2">
                      <textarea
                        value={threadText[r.id] ?? ""}
                        onChange={(e) =>
                          setThreadText((s) => ({ ...s, [r.id]: e.target.value }))
                        }
                        rows={2}
                        placeholder={t("requests.threadPlaceholder")}
                        className="flex-1 px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary resize-none"
                      />
                      <button
                        onClick={() => void sendThreadMsg(r.id)}
                        disabled={threadBusy === r.id || !(threadText[r.id] ?? "").trim()}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium bg-primary text-white rounded-lg hover:bg-primary-light disabled:opacity-50 transition-colors"
                      >
                        {threadBusy === r.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Send className="w-4 h-4" />
                        )}
                        {t("requests.threadSend")}
                      </button>
                    </div>
                  </div>
                )}
              </div>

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

              {r.status === "COMPLETED" || r.status === "CLOSED" ? (
                <div className="mt-3">
                  {r.myRating ? (
                    <p className="inline-flex items-center gap-2 text-sm text-text-muted bg-surface-muted border border-border rounded-lg px-3 py-2">
                      {t("requests.rated")}{" "}
                      <span className="inline-flex items-center gap-0.5">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star
                            key={s}
                            className={`w-4 h-4 ${
                              s <= r.myRating!
                                ? "text-yellow-500 fill-yellow-500"
                                : "text-text-muted"
                            }`}
                          />
                        ))}
                      </span>
                      <span className="text-text-muted ml-1">{r.myRating}/5</span>
                    </p>
                  ) : (
                    <button
                      onClick={() => openRating(r.id, r.myRating)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium bg-primary text-white rounded-lg hover:bg-primary-light transition-colors"
                    >
                      <Star className="w-4 h-4" />
                      {t("requests.rateService")}
                    </button>
                  )}
                </div>
              ) : null}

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

      {ratingRequestId && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 overflow-y-auto">
          <div className="bg-surface rounded-2xl border border-border w-full max-w-lg my-8 p-6">
            <h2 className="text-lg font-semibold text-text mb-4">{t("requests.rateTitle")}</h2>
            <div className="flex items-center gap-1 mb-4">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  onClick={() => setRatingValue(star)}
                  className="p-0.5"
                >
                  <Star
                    className={`w-8 h-8 transition-colors ${
                      star <= ratingValue
                        ? "text-yellow-500 fill-yellow-500"
                        : "text-text-muted"
                    }`}
                  />
                </button>
              ))}
              <span className="text-sm text-text-muted ml-2">{ratingValue}/5</span>
            </div>
            <textarea
              value={ratingComment}
              onChange={(e) => setRatingComment(e.target.value)}
              placeholder={t("requests.rateCommentPlaceholder")}
              rows={3}
              className="w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary resize-none mb-4"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                onClick={() => setRatingRequestId(null)}
                className="px-4 py-2 text-sm font-medium text-text-muted hover:text-text transition-colors"
              >
                {t("requests.cancel")}
              </button>
              <button
                onClick={() => void handleRate()}
                disabled={ratingBusy}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-primary text-white rounded-lg hover:bg-primary-light disabled:opacity-50 transition-colors"
              >
                {ratingBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                {t("requests.submitRating")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
