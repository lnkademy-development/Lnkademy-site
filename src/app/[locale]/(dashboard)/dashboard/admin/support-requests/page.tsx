"use client";

import { useState, useEffect, useCallback } from "react";
import {
  Loader2,
  AlertCircle,
  CheckCircle,
  Clock,
  Eye,
  Download,
  ExternalLink,
  Filter,
  Search,
  MessageSquare,
  User,
  Calendar,
  Tag,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { usePermission } from "@/lib/hooks";
import { Forbidden } from "@/components/dashboard/forbidden";
import {
  listSupportRequests,
  updateSupportRequestStatus,
  type SupportRequestRecord,
} from "@/actions/support-requests";

type StatusFilter = "ALL" | "OPEN" | "IN_PROGRESS" | "RESOLVED";

const CATEGORY_LABELS: Record<string, { en: string; ar: string }> = {
  payment: { en: "Payment", ar: "الدفع" },
  course_content: { en: "Course Content", ar: "محتوى الدورة" },
  technical_bug: { en: "Technical Bug", ar: "خلل تقني" },
  account: { en: "Account", ar: "الحساب" },
  other: { en: "Other", ar: "أخرى" },
};

const STATUS_LABELS: Record<string, { en: string; ar: string; color: string }> = {
  OPEN: { en: "Open", ar: "مفتوح", color: "bg-red-100 text-red-700" },
  IN_PROGRESS: { en: "In Progress", ar: "قيد المعالجة", color: "bg-yellow-100 text-yellow-700" },
  RESOLVED: { en: "Resolved", ar: "تم الحل", color: "bg-green-100 text-green-700" },
};

export default function AdminSupportRequestsPage() {
  const t = useTranslations("admin.supportRequests");
  const tc = useTranslations("admin.supportRequests.categories");
  const { can, ready } = usePermission();
  const [requests, setRequests] = useState<SupportRequestRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [adminNoteDrafts, setAdminNoteDrafts] = useState<Record<string, string>>({});
  const [detailRequest, setDetailRequest] = useState<SupportRequestRecord | null>(null);

  const fetchRequests = useCallback(async () => {
    setLoading(true);
    try {
      const data = await listSupportRequests(statusFilter === "ALL" ? undefined : statusFilter);
      setRequests(data);
    } catch (err) {
      console.error("Failed to load support requests:", err);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  const handleStatusUpdate = useCallback(
    async (requestId: string, newStatus: "OPEN" | "IN_PROGRESS" | "RESOLVED") => {
      setUpdatingId(requestId);
      try {
        await updateSupportRequestStatus(requestId, newStatus, adminNoteDrafts[requestId]);
        setRequests((prev) =>
          prev.map((r) =>
            r.id === requestId ? { ...r, status: newStatus } : r
          )
        );
      } catch (err) {
        console.error("Failed to update status:", err);
      } finally {
        setUpdatingId(null);
      }
    },
    [adminNoteDrafts]
  );

  const filtered = requests.filter((r) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      r.description.toLowerCase().includes(q) ||
      r.category.toLowerCase().includes(q) ||
      (r.userName ?? "").toLowerCase().includes(q) ||
      (r.userEmail ?? "").toLowerCase().includes(q)
    );
  });

  const counts = {
    ALL: requests.length,
    OPEN: requests.filter((r) => r.status === "OPEN").length,
    IN_PROGRESS: requests.filter((r) => r.status === "IN_PROGRESS").length,
    RESOLVED: requests.filter((r) => r.status === "RESOLVED").length,
  };

  if (!ready) return <div className="flex items-center justify-center py-16"><Loader2 className="w-6 h-6 animate-spin text-primary" /></div>;
  if (!can("admin.sitePages.manage")) return <Forbidden />;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-text">{t("title")}</h1>
        <p className="text-text-muted text-sm mt-1">{t("subtitle")}</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {(["ALL", "OPEN", "IN_PROGRESS", "RESOLVED"] as StatusFilter[]).map((s) => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={`p-4 rounded-xl border text-left transition-all ${
              statusFilter === s
                ? "border-primary bg-primary/5 ring-2 ring-primary/20"
                : "border-border bg-surface hover:border-primary/30"
            }`}
          >
            <div className="flex items-center gap-2 mb-1">
              {s === "OPEN" && <AlertCircle className="w-4 h-4 text-red-500" />}
              {s === "IN_PROGRESS" && <Clock className="w-4 h-4 text-yellow-500" />}
              {s === "RESOLVED" && <CheckCircle className="w-4 h-4 text-green-500" />}
              {s === "ALL" && <Filter className="w-4 h-4 text-text-muted" />}
              <span className="text-xs font-medium text-text-muted uppercase">
                {s === "ALL" ? t("all") : t(`status.${s}`)}
              </span>
            </div>
            <p className="text-2xl font-bold text-text">{counts[s]}</p>
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={t("searchPlaceholder")}
          className="w-full pl-10 pr-4 py-2.5 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary/40"
        />
      </div>

      {/* Table */}
      <div className="bg-surface border border-border rounded-xl overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="w-6 h-6 animate-spin text-primary" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16 text-text-muted">
            <MessageSquare className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p>{t("emptyState")}</p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {filtered.map((req) => (
              <div key={req.id} className="p-4 hover:bg-surface-alt/50 transition-colors">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    {/* Meta */}
                    <div className="flex flex-wrap items-center gap-2 mb-2">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${STATUS_LABELS[req.status]?.color}`}
                      >
                        {STATUS_LABELS[req.status]?.en}
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-surface-alt border border-border text-text-muted">
                        <Tag className="w-3 h-3" />
                        {req.category.replace(/_/g, " ")}
                      </span>
                      <span className="text-xs text-text-muted flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {new Date(req.createdAt).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </span>
                    </div>

                    {/* Submitter */}
                    {req.userName && (
                      <div className="flex items-center gap-1.5 text-xs text-text-muted mb-1.5">
                        <User className="w-3 h-3" />
                        <span className="font-medium text-text">{req.userName}</span>
                        <span>({req.userEmail})</span>
                      </div>
                    )}

                    {/* Description */}
                    <p className="text-sm text-text line-clamp-2">{req.description}</p>

                    {/* Attachment */}
                    {req.attachmentUrl && (
                      <a
                        href={req.attachmentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 mt-2 text-xs text-primary hover:text-primary-dark"
                      >
                        <Download className="w-3 h-3" />
                        {req.attachmentName || "Attachment"}
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      value={req.status}
                      disabled={updatingId === req.id}
                      onChange={(e) =>
                        handleStatusUpdate(req.id, e.target.value as "OPEN" | "IN_PROGRESS" | "RESOLVED")
                      }
                      className="border border-border rounded-lg px-2 py-1.5 text-xs bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary/40 disabled:opacity-50"
                    >
                      <option value="OPEN">{t("status.OPEN")}</option>
                      <option value="IN_PROGRESS">{t("status.IN_PROGRESS")}</option>
                      <option value="RESOLVED">{t("status.RESOLVED")}</option>
                    </select>
                    {updatingId === req.id && (
                      <Loader2 className="w-4 h-4 animate-spin text-primary" />
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
