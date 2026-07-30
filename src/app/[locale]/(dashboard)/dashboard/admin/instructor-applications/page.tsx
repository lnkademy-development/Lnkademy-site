"use client";

import { useEffect, useState } from "react";
import {
  GraduationCap,
  Loader2,
  CheckCircle,
  XCircle,
  Clock,
  User,
} from "lucide-react";
import {
  getInstructorApplications,
  reviewInstructorApplication,
} from "@/actions/instructor";
import { useTranslations } from "next-intl";

interface Application {
  id: string;
  userId: string;
  status: string;
  payload: {
    bio?: string;
    experience?: string;
    domains?: string[];
    cvUrl?: string;
    socialLinks?: Record<string, string>;
  };
  rejectionReason: string | null;
  createdAt: Date;
  reviewedAt: Date | null;
  user: { id: string; name: string; email: string; username: string };
  reviewedBy: { id: string; name: string } | null;
}

export default function AdminInstructorApplicationsPage() {
  const t = useTranslations("dashboard.admin");
  const [applications, setApplications] = useState<Application[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectingId, setRejectingId] = useState<string | null>(null);

  const loadApplications = async () => {
    try {
      const data = await getInstructorApplications();
      setApplications(data as Application[]);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadApplications();
  }, []);

  const handleApprove = async (applicationId: string) => {
    setProcessingId(applicationId);
    try {
      await reviewInstructorApplication({ applicationId, decision: "APPROVED" });
      await loadApplications();
    } catch (err) {
      setError(String(err));
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async (applicationId: string) => {
    setProcessingId(applicationId);
    try {
      await reviewInstructorApplication({
        applicationId,
        decision: "REJECTED",
        rejectionReason: rejectReason || undefined,
      });
      setRejectingId(null);
      setRejectReason("");
      await loadApplications();
    } catch (err) {
      setError(String(err));
    } finally {
      setProcessingId(null);
    }
  };

  const statusIcon = (status: string) => {
    switch (status) {
      case "APPROVED":
        return <CheckCircle className="w-5 h-5 text-green-500" />;
      case "REJECTED":
        return <XCircle className="w-5 h-5 text-red-500" />;
      case "APPLIED":
        return <Clock className="w-5 h-5 text-yellow-500" />;
      default:
        return <Clock className="w-5 h-5 text-text-muted" />;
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
        <GraduationCap className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-text">{t("instructorAppsTitle")}</h1>
          <p className="text-sm text-text-muted">{t("instructorAppsSubtitle")}</p>
        </div>
      </div>

      {error && (
        <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

      {applications.length === 0 ? (
        <div className="text-center py-20">
          <GraduationCap className="w-12 h-12 text-text-muted mx-auto mb-3" />
          <p className="text-text-muted">{t("noApplications")}</p>
        </div>
      ) : (
        <div className="space-y-4">
          {applications.map((app) => (
            <div
              key={app.id}
              className="bg-surface border border-border rounded-lg p-6"
            >
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                    <User className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <p className="font-medium text-text">{app.user.name}</p>
                    <p className="text-xs text-text-muted">{app.user.email}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {statusIcon(app.status)}
                  <span className="text-sm font-medium text-text">{app.status}</span>
                </div>
              </div>

              {app.payload.domains && app.payload.domains.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-3">
                  {app.payload.domains.map((domain) => (
                    <span
                      key={domain}
                      className="px-2 py-0.5 bg-surface-muted text-text-muted text-xs rounded"
                    >
                      {domain}
                    </span>
                  ))}
                </div>
              )}

              {app.payload.bio && (
                <p className="text-sm text-text-muted mb-3">{app.payload.bio}</p>
              )}

              {app.payload.experience && (
                <p className="text-xs text-text-muted mb-3">
                  <strong>Experience:</strong> {app.payload.experience}
                </p>
              )}

              <div className="flex items-center gap-4 text-xs text-text-muted mb-4">
                <span>{t("applied")}: {new Date(app.createdAt).toLocaleDateString()}</span>
                {app.reviewedBy && (
                  <span>{t("reviewedBy")}: {app.reviewedBy.name}</span>
                )}
                {app.reviewedAt && (
                  <span>{t("applied")}: {new Date(app.reviewedAt).toLocaleDateString()}</span>
                )}
              </div>

              {app.rejectionReason && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 mb-4">
                  {t("rejectionReasonLabel")} {app.rejectionReason}
                </div>
              )}

              {app.status === "APPLIED" && (
                <div className="flex items-center gap-3 pt-4 border-t border-border">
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
                        onClick={() => handleReject(app.id)}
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
                        onClick={() => handleApprove(app.id)}
                        disabled={processingId === app.id}
                        className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 disabled:opacity-50"
                      >
                        {processingId === app.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <CheckCircle className="w-4 h-4" />
                        )}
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
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
