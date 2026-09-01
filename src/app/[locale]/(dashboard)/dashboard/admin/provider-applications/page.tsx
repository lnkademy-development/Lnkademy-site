"use client";

import { useEffect, useState } from "react";
import { Store, Loader2, CheckCircle, XCircle, Clock, User, Building2 } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  listProviderApplications,
  reviewProviderApplication,
  type ProviderApplicationView,
} from "@/actions/provider-application";

export default function AdminProviderApplicationsPage() {
  const t = useTranslations("dashboard.admin.providerApps");
  const [applications, setApplications] = useState<ProviderApplicationView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [partnerNameOverrides, setPartnerNameOverrides] = useState<Record<string, string>>({});

  const load = async () => {
    try {
      const data = await listProviderApplications();
      setApplications(data);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleApprove = async (app: ProviderApplicationView) => {
    setProcessingId(app.id);
    setError(null);
    try {
      const res = await reviewProviderApplication({
        applicationId: app.id,
        decision: "APPROVED",
        partnerName: partnerNameOverrides[app.id] || undefined,
      });
      if (res && res.ok === false) setError(res.error);
      await load();
    } catch (e) {
      setError(String(e));
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async (app: ProviderApplicationView) => {
    setProcessingId(app.id);
    setError(null);
    try {
      const res = await reviewProviderApplication({
        applicationId: app.id,
        decision: "REJECTED",
        reviewNote: rejectReason || undefined,
      });
      if (res && res.ok === false) setError(res.error);
      setRejectingId(null);
      setRejectReason("");
      await load();
    } catch (e) {
      setError(String(e));
    } finally {
      setProcessingId(null);
    }
  };

  const statusBadge = (status: string) => {
    if (status === "APPROVED")
      return <span className="px-2 py-0.5 rounded text-xs font-medium bg-green-100 text-green-700">{t("statusApproved")}</span>;
    if (status === "REJECTED")
      return <span className="px-2 py-0.5 rounded text-xs font-medium bg-red-100 text-red-700">{t("statusRejected")}</span>;
    return <span className="px-2 py-0.5 rounded text-xs font-medium bg-yellow-100 text-yellow-700">{t("statusPending")}</span>;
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
        <Store className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-text">{t("title")}</h1>
          <p className="text-sm text-text-muted">{t("subtitle")}</p>
        </div>
      </div>

      {error && (
        <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

      {applications.length === 0 ? (
        <div className="text-center py-20">
          <Store className="w-12 h-12 text-text-muted mx-auto mb-3" />
          <p className="text-text-muted">{t("empty")}</p>
        </div>
      ) : (
        <div className="space-y-4">
          {applications.map((app) => (
            <div key={app.id} className="bg-surface border border-border rounded-lg p-6">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                    <Building2 className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <p className="font-medium text-text">{app.companyName}</p>
                    <p className="text-xs text-text-muted">
                      {app.applicant.name || app.applicant.email || app.applicant.username}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-text-muted" />
                  {statusBadge(app.status)}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm text-text-muted mb-3">
                {app.contactName && <p><strong>{t("contactName")}:</strong> {app.contactName}</p>}
                {app.contactEmail && <p><strong>{t("contactEmail")}:</strong> {app.contactEmail}</p>}
                {app.phone && <p><strong>{t("phone")}:</strong> {app.phone}</p>}
                {app.websiteUrl && (
                  <p>
                    <strong>{t("websiteUrl")}:</strong>{" "}
                    <a href={app.websiteUrl} target="_blank" rel="noreferrer" className="text-primary underline">
                      {app.websiteUrl}
                    </a>
                  </p>
                )}
                {app.portfolioUrl && (
                  <p>
                    <strong>{t("portfolioUrl")}:</strong>{" "}
                    <a href={app.portfolioUrl} target="_blank" rel="noreferrer" className="text-primary underline">
                      {app.portfolioUrl}
                    </a>
                  </p>
                )}
              </div>

              {app.bio && <p className="text-sm text-text-muted mb-3">{app.bio}</p>}

              {app.categories.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-3">
                  {app.categories.map((c) => (
                    <span key={c} className="px-2 py-0.5 bg-surface-muted text-text-muted text-xs rounded">
                      {c}
                    </span>
                  ))}
                </div>
              )}

              {app.serviceTypes.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-3">
                  <span className="text-xs font-medium text-text">{t("servicesLabel")}:</span>
                  {app.serviceTypes.map((s) => (
                    <span key={s} className="px-2 py-0.5 bg-primary/10 text-primary text-xs rounded">
                      {s}
                    </span>
                  ))}
                </div>
              )}

              {app.notes && (
                <div className="p-3 bg-surface-muted rounded-lg text-sm text-text-muted mb-3">{app.notes}</div>
              )}

              <div className="flex items-center gap-4 text-xs text-text-muted mb-4">
                <span>{t("submitted")}: {new Date(app.createdAt).toLocaleString()}</span>
                {app.reviewer && <span>{t("reviewedByLabel")}: {app.reviewer.name}</span>}
                {app.reviewedAt && <span>{t("reviewedOnLabel")}: {new Date(app.reviewedAt).toLocaleString()}</span>}
              </div>

              {app.reviewNote && app.status === "REJECTED" && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 mb-4">
                  {t("reviewNoteLabel")} {app.reviewNote}
                </div>
              )}
              {app.partnerId && app.status === "APPROVED" && (
                <div className="p-3 bg-green-50 border border-green-200 rounded-lg text-sm text-green-700 mb-4">
                  {t("approvedCreatesPartner")}
                </div>
              )}

              {app.status === "PENDING" && (
                <div className="pt-4 border-t border-border flex flex-col gap-3">
                  <div className="flex items-center gap-2">
                    <label className="text-sm text-text-muted">{t("partnerName")}</label>
                    <input
                      type="text"
                      value={partnerNameOverrides[app.id] ?? ""}
                      onChange={(e) =>
                        setPartnerNameOverrides((prev) => ({ ...prev, [app.id]: e.target.value }))
                      }
                      placeholder={app.companyName}
                      className="flex-1 max-w-xs px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
                    />
                  </div>
                  <div className="flex items-center gap-3">
                    {rejectingId === app.id ? (
                      <div className="flex items-center gap-2 flex-1">
                        <input
                          type="text"
                          value={rejectReason}
                          onChange={(e) => setRejectReason(e.target.value)}
                          placeholder={t("rejectionPlaceholder")}
                          className="flex-1 px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
                        />
                        <button
                          onClick={() => handleReject(app)}
                          disabled={processingId === app.id}
                          className="px-4 py-2 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700 disabled:opacity-50"
                        >
                          {t("confirmReject")}
                        </button>
                        <button
                          onClick={() => {
                            setRejectingId(null);
                            setRejectReason("");
                          }}
                          className="px-3 py-2 text-sm text-text-muted hover:text-text"
                        >
                          {t("cancel")}
                        </button>
                      </div>
                    ) : (
                      <>
                        <button
                          onClick={() => handleApprove(app)}
                          disabled={processingId === app.id}
                          className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 disabled:opacity-50"
                        >
                          {processingId === app.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
                          {t("approve")}
                        </button>
                        <button
                          onClick={() => setRejectingId(app.id)}
                          disabled={processingId === app.id}
                          className="flex items-center gap-2 px-4 py-2 border border-red-200 text-red-600 rounded-lg text-sm font-medium hover:bg-red-50 disabled:opacity-50"
                        >
                          <XCircle className="w-4 h-4" />
                          {t("reject")}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
