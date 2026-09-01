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
  Search,
  Star,
  Info,
  X,
  Globe,
  Building2,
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
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [selectedPartner, setSelectedPartner] = useState<Record<string, string>>({});
  const [fieldValues, setFieldValues] = useState<Record<string, Record<string, string>>>({});
  const [requestingId, setRequestingId] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<Record<string, { requestNumber: string; costCharged: number | null }>>({});
  const highlightedRef = useRef<HTMLDivElement>(null);

  // Client-side filters + sorting (search stays server-side).
  const [providerFilter, setProviderFilter] = useState("all");
  const [minRating, setMinRating] = useState(0);
  const [maxPrice, setMaxPrice] = useState("");
  const [sortBy, setSortBy] = useState("rating");
  const [detailsFor, setDetailsFor] = useState<ServiceWithFormFields | null>(null);
  const [detailsPartnerId, setDetailsPartnerId] = useState<string | null>(null);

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

  const applySearch = () => {
    setQuery(search.trim());
    setServices(null);
    getHubServicesWithFormFields(search.trim() || undefined)
      .then(setServices)
      .catch((e) => setError(String(e)));
  };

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

  // Flat list of all partner names across services (for the provider filter dropdown).
  const allPartners = Array.from(
    new Set((services ?? []).flatMap((s) => s.partners.map((p) => p.name))),
  ).sort();

  // A service's effective price (lowest partner offer cost, else global cost).
  const serviceEffectivePrice = (s: ServiceWithFormFields): number | null => {
    const partnerPrices = s.partners.map((p) => p.price).filter((p): p is number => p != null && p > 0);
    const prices = [...partnerPrices];
    if (s.cost != null && s.cost > 0) prices.push(s.cost);
    return prices.length ? Math.min(...prices) : null;
  };

  const visibleServices = (services ?? []).filter((s) => {
    if (providerFilter !== "all" && !s.partners.some((p) => p.name === providerFilter)) return false;
    const eff = serviceEffectivePrice(s);
    if (eff != null) {
      const max = Number(maxPrice);
      if (maxPrice && !Number.isNaN(max) && eff > max) return false;
    }
    if (minRating > 0 && s.rating.average != null && s.rating.average < minRating) return false;
    return true;
  });

  if (sortBy === "priceAsc") {
    visibleServices.sort((a, b) => (serviceEffectivePrice(a) ?? Infinity) - (serviceEffectivePrice(b) ?? Infinity));
  } else if (sortBy === "priceDesc") {
    visibleServices.sort((a, b) => (serviceEffectivePrice(b) ?? -Infinity) - (serviceEffectivePrice(a) ?? -Infinity));
  } else if (sortBy === "newest") {
    visibleServices.sort((a, b) => (b.createdAt ? new Date(b.createdAt).getTime() : 0) - (a.createdAt ? new Date(a.createdAt).getTime() : 0));
  } else {
    visibleServices.sort(
      (a, b) => (b.rating.average ?? 0) - (a.rating.average ?? 0) || b.rating.count - a.rating.count,
    );
  }

  const handleRequest = async (service: ServiceWithFormFields) => {
    const partnerId = selectedPartner[service.id] ?? service.partners[0]?.id ?? "";
    if (!partnerId) return;

    setRequestingId(service.id);
    setError(null);

    const result = await requestHubServiceWithFields(
      service.id,
      partnerId,
      undefined,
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

      <div className="flex flex-col sm:flex-row gap-3 mb-5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") applySearch();
            }}
            placeholder={t("services.searchPlaceholder")}
            className="w-full pl-9 pr-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary"
          />
        </div>
        <button
          onClick={applySearch}
          className="px-4 py-2 text-sm font-medium bg-primary text-white rounded-lg hover:bg-primary-light transition-colors"
        >
          {t("services.search")}
        </button>
      </div>

      {query && (
        <p className="text-xs text-text-muted mb-4">
          {t("services.resultsFor", { query })}{" "}
          <button
            onClick={() => {
              setSearch("");
              setQuery("");
              setServices(null);
              getHubServicesWithFormFields()
                .then(setServices)
                .catch((e) => setError(String(e)));
            }}
            className="underline text-primary"
          >
            {t("services.clear")}
          </button>
        </p>
      )}

      {!services && (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      )}

      {services && services.length === 0 && (
        <p className="text-sm text-text-muted text-center py-16">{t("services.empty")}</p>
      )}

      {services && services.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mb-5">
          <label className="flex flex-col gap-1 text-xs font-medium text-text-muted">
            <span>{t("services.filters.provider")}</span>
            <select
              value={providerFilter}
              onChange={(e) => setProviderFilter(e.target.value)}
              className="w-full px-2.5 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary"
            >
              <option value="all">{t("services.filters.allProviders")}</option>
              {allPartners.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs font-medium text-text-muted">
            <span>{t("services.filters.minRating")}</span>
            <select
              value={minRating}
              onChange={(e) => setMinRating(Number(e.target.value))}
              className="w-full px-2.5 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary"
            >
              <option value={0}>{t("services.filters.anyRating")}</option>
              <option value={4}>4+</option>
              <option value={4.5}>4.5+</option>
            </select>
          </label>

          <label className="flex flex-col gap-1 text-xs font-medium text-text-muted">
            <span>{t("services.filters.maxPrice")}</span>
            <input
              type="number"
              min="0"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              placeholder={t("services.filters.maxPricePlaceholder")}
              className="w-full px-2.5 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary"
            />
          </label>

          <label className="flex flex-col gap-1 text-xs font-medium text-text-muted">
            <span>{t("services.filters.sortBy")}</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="w-full px-2.5 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary"
            >
              <option value="rating">{t("services.filters.sortRating")}</option>
              <option value="newest">{t("services.filters.sortNewest")}</option>
              <option value="priceAsc">{t("services.filters.sortPriceAsc")}</option>
              <option value="priceDesc">{t("services.filters.sortPriceDesc")}</option>
            </select>
          </label>
        </div>
      )}

      {services && services.length > 0 && visibleServices.length === 0 && (
        <p className="text-sm text-text-muted text-center py-16">{t("services.filters.empty")}</p>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {visibleServices.map((service) => {
          const isHighlighted = highlighted === service.id;
          const selectedId = selectedPartner[service.id] ?? service.partners[0]?.id ?? "";
          const selectedPartnerObj = service.partners.find((p) => p.id === selectedId);
          const isRequested = confirm[service.id];
          // Effective price uses the selected partner's per-offer price when set,
          // otherwise falls back to the service's global cost.
          const effectiveCost = selectedPartnerObj?.price ?? service.cost ?? null;
          const hasCost = effectiveCost != null && effectiveCost > 0;
          const insufficientBalance = hasCost && walletBalance < effectiveCost!;
          // A request form must be configured by the admin and all required fields filled.
          const noForm = service.formFields.length === 0;
          const missingRequired = service.formFields.some(
            (f) => f.required && !(fieldValues[service.id]?.[f.fieldKey] ?? "").trim(),
          );
          const formReady = !noForm && !missingRequired;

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
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-semibold text-text leading-snug">{service.name}</h3>
                    {service.rating.count > 0 && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-yellow-600 bg-yellow-50 border border-yellow-200 rounded-full px-2 py-0.5 shrink-0">
                        <Star className="w-3 h-3 fill-yellow-500 text-yellow-500" />
                        {service.rating.average?.toFixed(1)}
                        <span className="text-text-muted">({service.rating.count})</span>
                      </span>
                    )}
                  </div>
                  {service.description && (
                    <p className="text-sm text-text-muted leading-relaxed mt-0.5">{service.description}</p>
                  )}
                </div>
                <button
                  onClick={() => {
                    setDetailsFor(service);
                    setDetailsPartnerId(
                      service.partners.find((p) => p.id === selectedId)?.id ??
                        service.partners[0]?.id ??
                        null,
                    );
                  }}
                  className="p-2 rounded-lg hover:bg-surface-muted transition-colors shrink-0"
                  title={t("services.moreDetails")}
                >
                  <Info className="w-4 h-4 text-text-muted" />
                </button>
              </div>

              <div className="flex flex-wrap gap-2 mb-4">
                {serviceEffectivePrice(service) != null ? (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-text bg-primary/10 border border-primary/20 rounded-full px-2.5 py-1">
                    <BadgeDollarSign className="w-3.5 h-3.5 text-primary" />
                    {t("services.fromPrice", { price: serviceEffectivePrice(service)!.toLocaleString() })}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-text bg-surface-muted border border-border rounded-full px-2.5 py-1">
                    {t("services.pricingOnRequest")}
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
                          className={`w-full text-start rounded-lg border px-3 py-2 transition-colors flex items-center gap-3 ${
                            isSelected
                              ? "border-primary bg-primary/5"
                              : "border-border hover:border-primary/40 bg-surface-muted"
                          }`}
                        >
                          {partner.logoUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={partner.logoUrl}
                              alt={partner.name}
                              className="w-9 h-9 rounded-lg object-cover bg-surface shrink-0"
                            />
                          ) : (
                            <span className="w-9 h-9 rounded-lg bg-surface-muted flex items-center justify-center shrink-0">
                              <Building2 className="w-4 h-4 text-text-muted" />
                            </span>
                          )}
                          <span className="min-w-0">
                            <span className="block text-sm font-medium text-text">
                              {partner.name}
                              {partner.price != null && partner.price > 0 && (
                                <span className="ml-2 text-xs font-semibold text-primary">
                                  {partner.price} EGP
                                </span>
                              )}
                            </span>
                            <span className="block text-xs text-text-muted mt-0.5">
                              {partner.rating.count > 0 ? (
                                <span className="inline-flex items-center gap-1 text-yellow-600">
                                  <Star className="w-3 h-3 fill-yellow-500 text-yellow-500" />
                                  {partner.rating.average?.toFixed(1)}
                                  <span className="text-text-muted">({partner.rating.count})</span>
                                </span>
                              ) : (
                                t("services.noRatings")
                              )}
                              {partner.categories.length > 0 && (
                                <span className="ml-2 text-text-muted">
                                  {partner.categories.slice(0, 2).join(", ")}
                                </span>
                              )}
                            </span>
                          </span>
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
                          required={field.required}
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
                          required={field.required}
                          className="w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary resize-none"
                        />
                      ) : (
                        <input
                          type={field.fieldType === "NUMBER" ? "number" : field.fieldType === "EMAIL" ? "email" : field.fieldType === "PHONE" ? "tel" : "text"}
                          value={fieldValues[service.id]?.[field.fieldKey] ?? ""}
                          onChange={(e) => handleFieldChange(service.id, field.fieldKey, e.target.value)}
                          placeholder={field.placeholder ?? ""}
                          required={field.required}
                          className="w-full px-3 py-2 text-sm bg-surface-alt border border-border rounded-lg outline-none focus:border-primary"
                        />
                      )}
                    </div>
                  ))}
                </div>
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
                  {noForm && (
                    <p className="flex items-center gap-2 text-xs text-text-muted bg-surface-muted border border-border rounded-lg px-3 py-2 mb-2">
                      <AlertCircle className="w-4 h-4 shrink-0 text-primary" />
                      {t("services.noFormConfigured")}
                    </p>
                  )}
                  {!noForm && !formReady && (
                    <p className="text-xs text-red-600 mb-2">{t("services.requiredFieldsHint")}</p>
                  )}
                  {insufficientBalance && (
                    <p className="text-xs text-red-600 mb-2">
                      {t("services.insufficientBalance", { cost: effectiveCost, balance: walletBalance.toLocaleString() })}
                    </p>
                  )}
                  <button
                    onClick={() => void handleRequest(service)}
                    disabled={
                      requestingId === service.id ||
                      service.partners.length === 0 ||
                      !selectedId ||
                      insufficientBalance ||
                      noForm ||
                      !formReady
                    }
                    className="w-full px-4 py-2 text-sm font-medium bg-hot text-white rounded-lg hover:bg-hot/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {requestingId === service.id ? (
                      <span className="inline-flex items-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        {t("services.requesting")}
                      </span>
                    ) : (
                      hasCost
                        ? t("services.requestAndPay", { cost: effectiveCost })
                        : t("services.request")
                    )}
                  </button>
                </>
              )}
            </div>
          );
        })}
      </div>

      {detailsFor && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 overflow-y-auto">
          <div className="bg-surface rounded-2xl border border-border w-full max-w-2xl my-8 p-6">
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-lg bg-hot/10 flex items-center justify-center shrink-0">
                  <Wrench className="w-5 h-5 text-hot" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-text">{detailsFor.name}</h2>
                  {detailsFor.rating.count > 0 && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-yellow-600">
                      <Star className="w-3 h-3 fill-yellow-500 text-yellow-500" />
                      {detailsFor.rating.average?.toFixed(1)}
                      <span className="text-text-muted">({detailsFor.rating.count})</span>
                    </span>
                  )}
                </div>
              </div>
              <button
                onClick={() => setDetailsFor(null)}
                className="p-1.5 rounded-lg hover:bg-surface-muted"
              >
                <X className="w-4 h-4 text-text-muted" />
              </button>
            </div>

            {detailsFor.description && (
              <p className="text-sm text-text leading-relaxed mb-2">{detailsFor.description}</p>
            )}
            {detailsFor.deliveryNote && (
              <p className="flex items-center gap-1.5 text-xs text-text-muted mb-4">
                <Clock className="w-3.5 h-3.5" />
                {detailsFor.deliveryNote}
              </p>
            )}

            {detailsFor.partners.length > 0 && (
              <div className="mb-4">
                <p className="text-xs font-medium text-text-muted uppercase tracking-wide mb-2">
                  {t("services.selectPartner")}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {detailsFor.partners.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => setDetailsPartnerId(p.id)}
                      className={`inline-flex items-center gap-1.5 text-xs font-medium rounded-full border px-2.5 py-1 transition-colors ${
                        detailsPartnerId === p.id
                          ? "border-primary bg-primary/5 text-primary"
                          : "border-border bg-surface-muted text-text hover:border-primary/40"
                      }`}
                    >
                      {p.logoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={p.logoUrl} alt="" className="w-4 h-4 rounded-full object-cover" />
                      ) : null}
                      {p.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {(() => {
              const p = detailsFor.partners.find((x) => x.id === detailsPartnerId);
              if (!p) return null;
              return (
                <div className="rounded-xl border border-border p-4">
                  <div className="flex items-center gap-3 mb-3">
                    {p.logoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={p.logoUrl}
                        alt={p.name}
                        className="w-12 h-12 rounded-lg object-cover bg-surface-muted"
                      />
                    ) : (
                      <span className="w-12 h-12 rounded-lg bg-surface-muted flex items-center justify-center">
                        <Building2 className="w-5 h-5 text-text-muted" />
                      </span>
                    )}
                    <div>
                      <h3 className="font-semibold text-text">{p.name}</h3>
                      <p className="text-xs text-text-muted">
                        {t("services.partnerRating", {
                          rating: p.rating.average != null ? p.rating.average.toFixed(1) : "—",
                          count: p.rating.count,
                        })}
                      </p>
                    </div>
                  </div>

                  {p.bio && <p className="text-sm text-text leading-relaxed mb-3">{p.bio}</p>}

                  <div className="flex flex-wrap gap-1.5 mb-3">
                    {p.categories.map((c) => (
                      <span
                        key={c}
                        className="text-xs font-medium text-text bg-surface-muted border border-border rounded-full px-2.5 py-0.5"
                      >
                        {c}
                      </span>
                    ))}
                  </div>

                  {p.price != null && p.price > 0 && (
                    <p className="text-sm font-medium text-text mb-1">
                      {t("services.partnerPrice", { price: p.price.toLocaleString() })}
                    </p>
                  )}
                  {p.deliveryNote && (
                    <p className="text-xs text-text-muted mb-1">
                      {t("services.partnerDelivery", { note: p.deliveryNote })}
                    </p>
                  )}
                  {p.slaText && (
                    <p className="text-xs text-text-muted mb-1">
                      {t("services.partnerSla", { sla: p.slaText })}
                    </p>
                  )}
                  {p.averageTurnaroundDays != null && (
                    <p className="text-xs text-text-muted mb-1">
                      {t("services.turnaroundDays", { count: p.averageTurnaroundDays })}
                    </p>
                  )}
                  {p.websiteUrl && (
                    <a
                      href={p.websiteUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                    >
                      <Globe className="w-3.5 h-3.5" />
                      {t("services.partnerWebsite")}
                    </a>
                  )}

                  {p.portfolio && p.portfolio.length > 0 && (
                    <div className="mt-3">
                      <p className="text-xs font-medium text-text-muted uppercase tracking-wide mb-2">
                        {t("services.portfolio")}
                      </p>
                      <div className="space-y-2">
                        {p.portfolio.map((item) => (
                          <div key={item.title} className="rounded-lg bg-surface-muted border border-border p-3">
                            <p className="text-sm font-medium text-text">{item.title}</p>
                            {item.description && (
                              <p className="text-xs text-text-muted mt-0.5">{item.description}</p>
                            )}
                            {item.url && (
                              <a
                                href={item.url}
                                target="_blank"
                                rel="noreferrer"
                                className="text-xs text-primary hover:underline inline-block mt-1"
                              >
                                {t("services.partnerWebsite")}
                              </a>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}
