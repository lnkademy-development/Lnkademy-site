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
  Wallet,
} from "lucide-react";
import {
  getHubServicesWithFormFields,
  requestHubServiceWithFields,
  getInstructorWalletBalance,
  type ServiceWithFormFields,
} from "@/actions/hub-service-form";
import { useTranslations } from "next-intl";

export default function HubServicesPage() {
  const t = useTranslations("instructorHub");
  const [services, setServices] = useState<ServiceWithFormFields[] | null>(null);
  const [walletBalance, setWalletBalance] = useState<number>(0);
  const [error, setError] = useState<string | null>(null);
  const [highlighted, setHighlighted] = useState<string | null>(null);
  const [selectedPartner, setSelectedPartner] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<Record<string, string>>({});
  const [fieldValues, setFieldValues] = useState<Record<string, Record<string, string>>>({});
  const [requestingId, setRequestingId] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<Record<string, { requestNumber: string; costCharged: number | null }>>({});
  const highlightedRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    Promise.all([
      getHubServicesWithFormFields(),
      getInstructorWalletBalance(),
    ])
      .then(([servicesData, wallet]) => {
        setServices(servicesData);
        setWalletBalance(wallet.balance);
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

  const handleFieldChange = (serviceId: string, fieldKey: string, value: string) => {
    setFieldValues((prev) => ({
      ...prev,
      [serviceId]: { ...(prev[serviceId] ?? {}), [fieldKey]: value },
    }));
  };

  const handleRequest = async (service: ServiceWithFormFields) => {
    const partnerId = selectedPartner[service.id] ?? service.partners[0]?.id ?? "";
    if (!partnerId) return;

    setRequestingId(service.id);
    setError(null);

    const result = await requestHubServiceWithFields(
      service.id,
      partnerId,
      message[service.id] || undefined,
      fieldValues[service.id] || undefined,
    );

    setRequestingId(null);
    if (result.ok) {
      setConfirm((prev) => ({
        ...prev,
        [service.id]: { requestNumber: result.requestNumber, costCharged: result.costCharged },
      }));
      if (result.costCharged) {
        setWalletBalance((b) => b - result.costCharged!);
      }
    } else {
      setError(result.error);
    }
  };

  if (error) {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <div className="flex items-center gap-2 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
          <AlertCircle className="w-5 h-5" />
          <span className="flex-1">{error}</span>
          <button onClick={() => setError(null)} className="underline text-xs">Dismiss</button>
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

      <div className="flex items-center justify-between mb-6 gap-3 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-hot/10 flex items-center justify-center">
            <Puzzle className="w-5 h-5 text-hot" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-text">{t("services.title")}</h1>
            <p className="text-sm text-text-muted">{t("services.subtitle")}</p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 px-3 py-1.5 bg-surface border border-border rounded-lg text-sm">
            <Wallet className="w-4 h-4 text-primary" />
            <span className="font-medium text-text">{walletBalance.toLocaleString()} EGP</span>
          </div>
          <Link
            href="/dashboard/instructor/hub/requests"
            className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:text-primary-light transition-colors shrink-0"
          >
            <CheckCircle2 className="w-4 h-4" />
            {t("services.viewMyRequests")}
          </Link>
        </div>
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
          const isRequested = confirm[service.id];
          const hasCost = service.cost != null && service.cost > 0;
          const insufficientBalance = hasCost && walletBalance < service.cost!;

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
                {hasCost && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-text bg-primary/10 border border-primary/20 rounded-full px-2.5 py-1">
                    <BadgeDollarSign className="w-3.5 h-3.5 text-primary" />
                    {service.cost} EGP
                  </span>
                )}
                {service.pricingInfo && !hasCost && (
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
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {/* Dynamic Form Fields */}
              {!isRequested && service.formFields.length > 0 && (
                <div className="space-y-3 mb-3">
                  {service.formFields.map((field) => (
                    <div key={field.id}>
                      <label className="block text-xs font-medium text-text-muted mb-1">
                        {field.label}
                        {field.required && <span className="text-red-500 ml-0.5">*</span>}
                      </label>
                      {field.fieldType === "SELECT" ? (
                        <select
                          value={fieldValues[service.id]?.[field.fieldKey] ?? ""}
                          onChange={(e) => handleFieldChange(service.id, field.fieldKey, e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary"
                        >
                          <option value="">{field.placeholder || "Select..."}</option>
                          {field.options.map((opt) => (
                            <option key={opt} value={opt}>{opt}</option>
                          ))}
                        </select>
                      ) : field.fieldType === "TEXTAREA" ? (
                        <textarea
                          value={fieldValues[service.id]?.[field.fieldKey] ?? ""}
                          onChange={(e) => handleFieldChange(service.id, field.fieldKey, e.target.value)}
                          placeholder={field.placeholder ?? ""}
                          rows={3}
                          className="w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary resize-none"
                        />
                      ) : (
                        <input
                          type={field.fieldType === "NUMBER" ? "number" : field.fieldType === "EMAIL" ? "email" : field.fieldType === "PHONE" ? "tel" : "text"}
                          value={fieldValues[service.id]?.[field.fieldKey] ?? ""}
                          onChange={(e) => handleFieldChange(service.id, field.fieldKey, e.target.value)}
                          placeholder={field.placeholder ?? ""}
                          className="w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary"
                        />
                      )}
                    </div>
                  ))}
                </div>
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
                  {isRequested.costCharged && (
                    <p className="text-xs text-text-muted">
                      {isRequested.costCharged} EGP deducted from your wallet.
                    </p>
                  )}
                  <p className="text-xs text-text-muted">{t("services.requestUnderReview")}</p>
                </div>
              ) : (
                <>
                  {insufficientBalance && (
                    <p className="text-xs text-red-600 mb-2">
                      Insufficient wallet balance. You need {service.cost} EGP but have {walletBalance.toLocaleString()} EGP.
                    </p>
                  )}
                  <button
                    onClick={() => void handleRequest(service)}
                    disabled={
                      requestingId === service.id ||
                      service.partners.length === 0 ||
                      !selectedId ||
                      insufficientBalance
                    }
                    className="w-full px-4 py-2 text-sm font-medium bg-hot text-white rounded-lg hover:bg-hot/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {requestingId === service.id ? (
                      <span className="inline-flex items-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        {t("services.requesting")}
                      </span>
                    ) : (
                      hasCost ? `Request & Pay ${service.cost} EGP` : t("services.request")
                    )}
                  </button>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
