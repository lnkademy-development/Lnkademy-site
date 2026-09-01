"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Loader2,
  AlertCircle,
  ChevronDown,
  ChevronRight,
  CheckCircle2,
  History,
  Send,
  MessageSquare,
  ShieldCheck,
} from "lucide-react";
import { useTranslations } from "next-intl";
import {
  getServiceRequestQueue,
  reviewServiceRequest,
  advanceServiceRequestStatus,
  type ServiceRequestAdminView,
  type ServiceRequestQueueFilters,
} from "@/actions/partner-services";
import {
  listServiceRequestMessages,
  sendServiceRequestMessage,
  type ServiceRequestMessageView,
} from "@/actions/hub-service-form";
import { getAllowedTransitions } from "@/lib/services/service-request-state";
import type { ServiceRequestStatus } from "@prisma/client";

type FilterValue = ServiceRequestStatus | "ALL";

export default function AdminServiceRequestsPage() {
  const r = useTranslations("partnerAdmin.requests");
  const [requests, setRequests] = useState<ServiceRequestAdminView[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<FilterValue>("ALL");
  const [filterPartner, setFilterPartner] = useState<string>("ALL");
  const [filterService, setFilterService] = useState<string>("ALL");
  const [partners, setPartners] = useState<{ id: string; name: string }[]>([]);
  const [services, setServices] = useState<{ id: string; name: string }[]>([]);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [transitionTarget, setTransitionTarget] = useState<Record<string, string>>({});
  const [transitionNote, setTransitionNote] = useState<Record<string, string>>({});
  const [threads, setThreads] = useState<Record<string, ServiceRequestMessageView[]>>({});
  const [threadText, setThreadText] = useState<Record<string, string>>({});
  const [threadBusy, setThreadBusy] = useState<string | null>(null);
  const [threadLoading, setThreadLoading] = useState<string | null>(null);

  const load = useCallback((filters: ServiceRequestQueueFilters) => {
    getServiceRequestQueue(filters)
      .then(setRequests)
      .catch((e) => setError(String(e)));
  }, []);

  useEffect(() => {
    load({});
    Promise.all([
      import("@/actions/partner-services").then((m) => m.listPartners()),
      import("@/actions/partner-services").then((m) => m.listServiceTypes()),
    ])
      .then(([p, s]) => {
        setPartners(p.map((x) => ({ id: x.id, name: x.name })));
        setServices(s.map((x) => ({ id: x.id, name: x.name })));
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!requests) return;
    load({
      status: filterStatus,
      partnerId: filterPartner,
      serviceTypeId: filterService,
    });
  }, [filterStatus, filterPartner, filterService, load]);

  const filtered = useMemo(() => {
    if (!requests) return [];
    return requests.filter((x) => {
      if (filterStatus !== "ALL" && x.status !== filterStatus) return false;
      if (filterPartner !== "ALL" && x.partner?.id !== filterPartner) return false;
      if (filterService !== "ALL" && x.serviceType?.id !== filterService) return false;
      return true;
    });
  }, [requests, filterStatus, filterPartner, filterService]);

  const run = async (id: string, fn: () => Promise<unknown>) => {
    setBusy(id);
    setError(null);
    try {
      const res = (await fn()) as { ok?: boolean; error?: string };
      if (res && res.ok === false) setError(res.error ?? "FAILED");
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(null);
    }
  };

  const reloadCurrent = () =>
    load({ status: filterStatus, partnerId: filterPartner, serviceTypeId: filterService });

  const toggle = (id: string) => {
    const willOpen = !expanded[id];
    setExpanded((e) => ({ ...e, [id]: !e[id] }));
    if (willOpen && !threads[id]) {
      setThreadLoading(id);
      listServiceRequestMessages(id)
        .then((msgs) => setThreads((s) => ({ ...s, [id]: msgs })))
        .catch((e) => setError(String(e)))
        .finally(() => setThreadLoading(null));
    }
  };

  const reloadThread = async (id: string) => {
    const msgs = await listServiceRequestMessages(id);
    setThreads((s) => ({ ...s, [id]: msgs }));
  };

  const sendThreadMsg = async (id: string) => {
    const body = (threadText[id] ?? "").trim();
    if (!body) return;
    setThreadBusy(id);
    setError(null);
    const res = await sendServiceRequestMessage(id, body);
    setThreadBusy(null);
    if (res.ok) {
      await reloadThread(id);
      setThreadText((s) => ({ ...s, [id]: "" }));
    } else {
      setError(res.error);
    }
  };

  if (!requests) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-text">{r("title")}</h1>
        <p className="text-sm text-text-muted">{r("subtitle")}</p>
      </div>

      <div className="mb-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value as FilterValue)}
          className="px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary"
        >
          <option value="ALL">{r("filterStatusAll")}</option>
          {(["REQUESTED", "UNDER_REVIEW", "SENT_TO_PARTNER", "ACCEPTED", "IN_PROGRESS", "WAITING_FOR_CUSTOMER", "COMPLETED", "CLOSED", "REJECTED", "CANCELLED"] as const).map((s) => (
            <option key={s} value={s}>
              {r(`status_${s}` as never)}
            </option>
          ))}
        </select>
        <select
          value={filterPartner}
          onChange={(e) => setFilterPartner(e.target.value)}
          className="px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary"
        >
          <option value="ALL">{r("filterPartnerAll")}</option>
          {partners.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <select
          value={filterService}
          onChange={(e) => setFilterService(e.target.value)}
          className="px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary"
        >
          <option value="ALL">{r("filterServiceAll")}</option>
          {services.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="flex items-center gap-2 p-4 mb-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
          <AlertCircle className="w-5 h-5" />
          {error}
        </div>
      )}

      {filtered.length === 0 && <p className="text-sm text-text-muted text-center py-16">{r("empty")}</p>}

      <div className="space-y-3">
        {filtered.map((req) => {
          const isOpen = expanded[req.id];
          const busyThis = busy === req.id;
          const allowed = getAllowedTransitions(req.status);
          const canSend = req.status === "REQUESTED" || req.status === "UNDER_REVIEW";
          const canDone = ["SENT_TO_PARTNER", "ACCEPTED", "IN_PROGRESS", "WAITING_FOR_CUSTOMER"].includes(
            req.status,
          );
          return (
            <div key={req.id} className="bg-surface border border-border rounded-xl">
              <div className="flex items-center gap-3 p-4 cursor-pointer" onClick={() => toggle(req.id)}>
                <div className="shrink-0">
                  {isOpen ? (
                    <ChevronDown className="w-4 h-4 text-text-muted" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-text-muted" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-xs text-text-muted">{req.requestNumber}</span>
                    <span className="text-sm font-medium text-text">{req.serviceType?.name}</span>
                    <span className="text-xs text-text-muted">· {req.partner?.name}</span>
                  </div>
                  <p className="text-xs text-text-muted mt-0.5">
                    {req.instructor?.name} · {new Date(req.createdAt).toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {threads[req.id] && threads[req.id].length > 0 && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-text-muted bg-surface-muted rounded-full px-2 py-0.5">
                      <MessageSquare className="w-3 h-3" />
                      {threads[req.id].length}
                    </span>
                  )}
                  <span className="text-xs font-semibold rounded-full px-2 py-0.5 bg-primary/10 text-primary">
                    {r(`status_${req.status}` as never)}
                  </span>
                </div>
              </div>

              {isOpen && (
                <div className="border-t border-border px-4 py-4 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                    <p className="text-text-muted">
                      <span className="font-medium text-text">{r("instructor")}: </span>
                      {req.instructor?.name ?? "—"} ({req.instructor?.email ?? "—"})
                    </p>
                    <p className="text-text-muted">
                      <span className="font-medium text-text">{r("partner")}: </span>
                      {req.partner?.name ?? "—"}
                    </p>
                    <p className="text-text-muted">
                      <span className="font-medium text-text">{r("service")}: </span>
                      {req.serviceType?.name ?? "—"}
                    </p>
                    <p className="text-text-muted">
                      <span className="font-medium text-text">{r("expectedDelivery")}: </span>
                      {req.expectedDeliveryAt ? req.expectedDeliveryAt.toLocaleDateString() : "—"}
                    </p>
                    <p className="text-text-muted">
                      <span className="font-medium text-text">{r("lastUpdate")}: </span>
                      {req.updatedAt.toLocaleString()}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs font-medium text-text-muted mb-1">{r("message")}</p>
                    <p className="text-sm text-text bg-surface-muted border border-border rounded-lg p-3">
                      {req.message || r("noMessage")}
                    </p>
                  </div>

                  <div>
                    <p className="flex items-center gap-1.5 text-xs font-medium text-text-muted mb-2">
                      <MessageSquare className="w-3.5 h-3.5" />
                      {r("threadTitle")}
                    </p>
                    {threadLoading === req.id ? (
                      <div className="flex items-center gap-2 text-xs text-text-muted py-2">
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        {r("threadLoading")}
                      </div>
                    ) : (threads[req.id] ?? []).length === 0 ? (
                      <p className="text-xs text-text-muted py-2">{r("threadEmpty")}</p>
                    ) : (
                      <div className="space-y-2 max-h-64 overflow-y-auto mb-3 pr-1">
                        {(threads[req.id] ?? []).map((m) => {
                          const mine = m.senderRole === "ADMIN";
                          return (
                            <div
                              key={m.id}
                              className={`max-w-[85%] rounded-xl px-3 py-2 text-sm ${
                                mine
                                  ? "bg-accent/10 border border-accent/20 text-text ml-auto"
                                  : "bg-hot/10 border border-hot/20 text-text"
                              }`}
                            >
                              <p className="whitespace-pre-wrap break-words">{m.body}</p>
                              <p className="text-[10px] text-text-muted mt-1">
                                {mine
                                  ? r("threadYou")
                                  : m.authorName ?? r("threadInstructor")}
                                {" · "}
                                {new Date(m.createdAt).toLocaleString()}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    <div className="flex items-end gap-2">
                      <textarea
                        value={threadText[req.id] ?? ""}
                        onChange={(e) => setThreadText((s) => ({ ...s, [req.id]: e.target.value }))}
                        rows={2}
                        placeholder={r("threadPlaceholder")}
                        className="flex-1 px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary resize-none"
                      />
                      <button
                        onClick={() => void sendThreadMsg(req.id)}
                        disabled={threadBusy === req.id || !(threadText[req.id] ?? "").trim()}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium bg-primary text-white rounded-lg hover:bg-primary-light disabled:opacity-50 transition-colors"
                      >
                        {threadBusy === req.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Send className="w-4 h-4" />
                        )}
                        {r("threadSend")}
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-end gap-3">
                    {req.status === "REQUESTED" && (
                      <button
                        onClick={() => void run(req.id, () => reviewServiceRequest(req.id).then(() => reloadCurrent()))}
                        disabled={busyThis}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium bg-surface-muted text-text border border-border rounded-lg hover:bg-surface-alt disabled:opacity-50 transition-colors"
                      >
                        {busyThis && <Loader2 className="w-4 h-4 animate-spin" />}
                        <ShieldCheck className="w-4 h-4" />
                        {r("review")}
                      </button>
                    )}

                    {canSend && (
                      <button
                        onClick={() =>
                          void run(req.id, () =>
                            advanceServiceRequestStatus(req.id, { status: "SENT_TO_PARTNER" }).then(() => reloadCurrent()),
                          )
                        }
                        disabled={busyThis}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium bg-hot text-white rounded-lg hover:bg-hot/90 disabled:opacity-50 transition-colors"
                      >
                        {busyThis && <Loader2 className="w-4 h-4 animate-spin" />}
                        <Send className="w-4 h-4" />
                        {r("sendToProvider")}
                      </button>
                    )}

                    {canDone && (
                      <button
                        onClick={() =>
                          void run(req.id, () =>
                            advanceServiceRequestStatus(req.id, { status: "COMPLETED" }).then(() => reloadCurrent()),
                          )
                        }
                        disabled={busyThis}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium bg-accent text-white rounded-lg hover:bg-accent/90 disabled:opacity-50 transition-colors"
                      >
                        {busyThis && <Loader2 className="w-4 h-4 animate-spin" />}
                        <CheckCircle2 className="w-4 h-4" />
                        {r("markDone")}
                      </button>
                    )}

                    {allowed.length > 0 && (
                      <div className="flex items-end gap-2 flex-wrap">
                        <select
                          value={transitionTarget[req.id] ?? ""}
                          onChange={(e) => setTransitionTarget((n) => ({ ...n, [req.id]: e.target.value }))}
                          className="px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary"
                        >
                          <option value="">{r("selectStatus")}</option>
                          {allowed.map((s) => (
                            <option key={s} value={s}>
                              {r(`status_${s}` as never)}
                            </option>
                          ))}
                        </select>
                        <input
                          value={transitionNote[req.id] ?? ""}
                          onChange={(e) => setTransitionNote((n) => ({ ...n, [req.id]: e.target.value }))}
                          placeholder={r("note")}
                          className="px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary"
                        />
                        <button
                          onClick={() =>
                            void run(req.id, () =>
                              advanceServiceRequestStatus(req.id, {
                                status: transitionTarget[req.id],
                                note: transitionNote[req.id],
                              }).then(() => reloadCurrent()),
                            )
                          }
                          disabled={busyThis || !transitionTarget[req.id]}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium bg-surface-muted text-text border border-border rounded-lg hover:bg-surface-alt disabled:opacity-50 transition-colors"
                        >
                          {r("changeStatus")}
                        </button>
                      </div>
                    )}
                  </div>

                  <div>
                    <p className="text-xs font-medium text-text-muted mb-1">{r("logTitle")}</p>
                    {req.changeLog.length === 0 ? (
                      <p className="text-xs text-text-muted">{r("logEmpty")}</p>
                    ) : (
                      <div className="space-y-1">
                        {req.changeLog.map((c) => (
                          <div key={c.id} className="flex items-center gap-2 text-xs text-text-muted">
                            <History className="w-3.5 h-3.5 shrink-0" />
                            <span className="font-medium">
                              {c.statusFrom ? r(`status_${c.statusFrom}` as never) : "—"}
                            </span>
                            <span>→</span>
                            <span className="font-medium">{r(`status_${c.statusTo}` as never)}</span>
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
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
