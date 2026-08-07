"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Loader2,
  AlertCircle,
  Puzzle,
  Clock,
  BadgeDollarSign,
  Wrench,
  CheckCircle2,
} from "lucide-react";
import {
  getHubServices,
  requestHubService,
  type HubServiceBrowseView,
} from "@/actions/hub-assistant";
import { useTranslations } from "next-intl";

export default function HubServicesPage() {
  const t = useTranslations("instructorHub");
  const [services, setServices] = useState<HubServiceBrowseView[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [highlighted, setHighlighted] = useState<string | null>(null);
  const [selectedPartner, setSelectedPartner] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<Record<string, string>>({});
  const [requestingId, setRequestingId] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<Record<string, { requestNumber: string }>>({});
  const highlightedRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    getHubServices()
      .then((d) => {
        setServices(d);
        const typeId = new URLSearchParams(window.location.search).get("type");
        if (typeId) setHighlighted(typeId);
      })
      .catch((e) => setError(String(e)));
  }, []);

  useEffect(() => {
    if (highlighted && highlightedRef.current) {
      setTimeout(() => highlightedRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 150);
    }
  }, [highlighted, services]);

  const handleRequest = async (serviceId: string, partnerId: string) => {
    setRequestingId(serviceId);
    const result = await requestHubService(serviceId, partnerId, message[serviceId] || undefined);
    setRequestingId(null);
    if (result.ok) {
      setConfirm((prev) => ({
        ...prev,
        [serviceId]: { requestNumber: result.requestNumber },
      }));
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
    <div className="p-6 max-w-5xl mx-auto">
      <Link
        href="/dashboard/instructor/hub"
        className="flex items-center gap-2 text-sm text-text-muted hover:text-text mb-6"
      >
        <ArrowLeft className="w-4 h-4" />
        {t("backToHub")}
      </Link>

      <div className="flex items-center justify-between mb-6 gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-hot/10 flex items-center justify-center">
            <Puzzle className="w-5 h-5 text-hot" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-text">{t("services.title")}</h1>
            <p className="text-sm text-text-muted">{t("services.subtitle")}</p>
          </div>
        </div>
        <Link
          href="/dashboard/instructor/hub/requests"
          className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:text-primary-light transition-colors shrink-0"
        >
          <CheckCircle2 className="w-4 h-4" />
          {t("services.viewMyRequests")}
        </Link>
      </div>

      {!services && (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      )}

      {services && services.length === 0 && (
        <p className="text-sm text-text-muted text-center py-16">{t("services.empty")}</p>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {services?.map((service) => {
          const isHighlighted = highlighted === service.id;
          const selectedId = selectedPartner[service.id] ?? service.partners[0]?.id ?? "";
          const selectedPartnerObj = service.partners.find((p) => p.id === selectedId);
          const isRequested = confirm[service.id];
          return (
            <div
              key={service.id}
              ref={isHighlighted ? highlightedRef : undefined}
              className={`bg-surface border rounded-xl p-5 transition-all ${
                isHighlighted
                  ? "border-hot ring-2 ring-hot/30 shadow-md"
                  : "border-border hover:border-hot/40"
              }`}
            >
              <div className="flex items-start gap-3 mb-3">
                <div className="w-10 h-10 rounded-lg bg-hot/10 flex items-center justify-center shrink-0">
                  <Wrench className="w-5 h-5 text-hot" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-semibold text-text leading-snug">{service.name}</h3>
                  {service.description && (
                    <p className="text-sm text-text-muted leading-relaxed mt-0.5">{service.description}</p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-2 mb-4">
                {service.pricingInfo && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-text bg-surface-muted border border-border rounded-full px-2.5 py-1">
                    <BadgeDollarSign className="w-3.5 h-3.5 text-primary" />
                    {service.pricingInfo}
                  </span>
                )}
                {service.deliveryNote && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-text-muted bg-surface-muted border border-border rounded-full px-2.5 py-1">
                    <Clock className="w-3.5 h-3.5" />
                    {service.deliveryNote}
                  </span>
                )}
              </div>

              {service.partners.length === 0 ? (
                <p className="text-sm text-text-muted mb-4">{t("services.noPartners")}</p>
              ) : (
                <>
                  <p className="text-xs font-medium text-text-muted uppercase tracking-wide mb-2">
                    {t("services.selectPartner")}
                  </p>
                  <div className="space-y-2 mb-3">
                    {service.partners.map((partner) => {
                      const isSelected = selectedId === partner.id;
                      return (
                        <button
                          key={partner.id}
                          onClick={() =>
                            setSelectedPartner((prev) => ({ ...prev, [service.id]: partner.id }))
                          }
                          className={`w-full text-start rounded-lg border px-3 py-2 transition-colors ${
                            isSelected
                              ? "border-primary bg-primary/5"
                              : "border-border hover:border-primary/40 bg-surface-muted"
                          }`}
                        >
                          <span className="block text-sm font-medium text-text">{partner.name}</span>
                          <span className="block text-xs text-text-muted mt-0.5">
                            {partner.averageTurnaroundDays
                              ? `${t("services.turnaroundDays", { count: partner.averageTurnaroundDays })}`
                              : ""}
                            {partner.slaText ? ` — ${partner.slaText}` : ""}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {!isRequested && service.partners.length > 0 && (
                <textarea
                  value={message[service.id] ?? ""}
                  onChange={(e) => setMessage((prev) => ({ ...prev, [service.id]: e.target.value }))}
                  placeholder={t("services.messagePlaceholder")}
                  rows={2}
                  className="w-full mb-3 px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 placeholder:text-text-muted resize-none"
                />
              )}

              {isRequested ? (
                <div className="space-y-2 p-3 bg-accent/10 border border-accent/30 rounded-lg text-sm text-text">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-accent shrink-0" />
                    {t("services.requestNote", { requestNumber: isRequested.requestNumber })}
                  </div>
                  <p className="text-xs text-text-muted">{t("services.requestUnderReview")}</p>
                </div>
              ) : (
                <button
                  onClick={() => void handleRequest(service.id, selectedId)}
                  disabled={requestingId === service.id || service.partners.length === 0 || !selectedId}
                  className="w-full px-4 py-2 text-sm font-medium bg-hot text-white rounded-lg hover:bg-hot/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  {requestingId === service.id ? (
                    <span className="inline-flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {t("services.requesting")}
                    </span>
                  ) : (
                    t("services.request")
                  )}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
