"use client";

import { useEffect, useState } from "react";
import {
  Shield,
  Loader2,
  Filter,
  ChevronLeft,
  ChevronRight,
  Download,
} from "lucide-react";
import { queryAuditLogs, getAuditActions } from "@/actions/audit-viewer";
import { useTranslations } from "next-intl";
import { usePermission } from "@/lib/hooks";
import { Forbidden } from "@/components/dashboard/forbidden";

interface AuditEntry {
  id: string;
  actorUserId: string;
  action: string;
  targetType: string;
  targetId: string;
  details: Record<string, unknown> | null;
  ipAddress: string | null;
  createdAt: Date;
  actor: { id: string; name: string; email: string; username: string | null };
}

export default function AdminAuditLogPage() {
  const t = useTranslations("dashboard.admin");
  const { can, ready } = usePermission();
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [actions, setActions] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);

  const [filterAction, setFilterAction] = useState("");
  const [filterActor, setFilterActor] = useState("");
  const [filterStartDate, setFilterStartDate] = useState("");
  const [filterEndDate, setFilterEndDate] = useState("");
  const [showFilters, setShowFilters] = useState(false);

  const load = async (p: number) => {
    setLoading(true);
    try {
      const data = await queryAuditLogs({
        action: filterAction || undefined,
        actorUserId: filterActor || undefined,
        startDate: filterStartDate || undefined,
        endDate: filterEndDate || undefined,
        page: p,
        pageSize: 30,
      });
      setEntries(data as AuditEntry[]);
      setHasMore(data.length === 30);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load(page);
  }, [page]);

  useEffect(() => {
    getAuditActions().then(setActions).catch(() => {});
  }, []);

  const handleFilter = () => {
    setPage(1);
    load(1);
  };

  const formatDetails = (details: Record<string, unknown> | null) => {
    if (!details) return "—";
    const str = JSON.stringify(details);
    return str.length > 120 ? str.slice(0, 120) + "..." : str;
  };

  const handleExport = () => {
    const headers = ["Date", "Actor", "Action", "Target Type", "Target ID", "Details"];
    const rows = entries.map((entry) => [
      new Date(entry.createdAt).toISOString(),
      entry.actor?.name ?? "",
      entry.action,
      entry.targetType,
      entry.targetId,
      JSON.stringify(entry.details),
    ]);

    const csv = [headers, ...rows].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `audit-log-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (ready && !can("admin.audit.view")) return <Forbidden />;

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <Shield className="w-8 h-8 text-primary" />
          <div>
            <h1 className="text-2xl font-bold text-text">{t("auditLogTitle")}</h1>
            <p className="text-sm text-text-muted">{t("auditLogSubtitle")}</p>
          </div>
        </div>
        <button
          onClick={handleExport}
          className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm hover:bg-primary/90"
        >
          <Download className="w-4 h-4" />
          Export CSV
        </button>
      </div>

      {error && (
        <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
          <button onClick={() => setError(null)} className="ml-2 underline">{t("dismiss")}</button>
        </div>
      )}

      <div className="mb-4">
        <button
          onClick={() => setShowFilters(!showFilters)}
          className="flex items-center gap-2 px-3 py-2 text-sm text-text-muted hover:text-text bg-surface-muted rounded-lg"
        >
          <Filter className="w-4 h-4" />
          {t("filters")}
        </button>
      </div>

      {showFilters && (
        <div className="bg-surface border border-border rounded-lg p-4 mb-4 grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div>
            <label className="text-xs text-text-muted mb-1 block">{t("action")}</label>
            <select
              value={filterAction}
              onChange={(e) => setFilterAction(e.target.value)}
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
            >
              <option value="">{t("allActions")}</option>
              {actions.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs text-text-muted mb-1 block">{t("actorUserId")}</label>
            <input
              type="text"
              value={filterActor}
              onChange={(e) => setFilterActor(e.target.value)}
              placeholder={t("userId")}
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
            />
          </div>
          <div>
            <label className="text-xs text-text-muted mb-1 block">{t("startDate")}</label>
            <input
              type="date"
              value={filterStartDate}
              onChange={(e) => setFilterStartDate(e.target.value)}
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
            />
          </div>
          <div>
            <label className="text-xs text-text-muted mb-1 block">{t("endDate")}</label>
            <input
              type="date"
              value={filterEndDate}
              onChange={(e) => setFilterEndDate(e.target.value)}
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
            />
          </div>
          <div className="sm:col-span-4">
            <button
              onClick={handleFilter}
              className="px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90"
            >
              {t("applyFilters")}
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : entries.length === 0 ? (
        <div className="text-center py-20">
          <Shield className="w-12 h-12 text-text-muted mx-auto mb-3" />
          <p className="text-text-muted">{t("noAuditEntries")}</p>
        </div>
      ) : (
        <div className="space-y-2">
          {entries.map((entry) => (
            <div key={entry.id} className="bg-surface border border-border rounded-lg p-4">
              <div className="flex items-start justify-between mb-1">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 bg-primary/10 text-primary text-xs rounded font-mono font-medium">
                    {entry.action}
                  </span>
                  <span className="px-2 py-0.5 bg-surface-muted text-text-muted text-xs rounded">
                    {entry.targetType}
                  </span>
                </div>
                <span className="text-xs text-text-muted">
                  {new Date(entry.createdAt).toLocaleString()}
                </span>
              </div>
              <div className="text-sm text-text">
                <span className="font-medium">{entry.actor.name}</span>
                <span className="text-text-muted"> ({entry.actor.email})</span>
              </div>
              <p className="text-xs text-text-muted font-mono mt-1">
                target: {entry.targetId}
              </p>
              {entry.details && (
                <p className="text-xs text-text-muted mt-1">
                  {formatDetails(entry.details)}
                </p>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center justify-center gap-4 mt-6">
        <button
          onClick={() => setPage(Math.max(1, page - 1))}
          disabled={page === 1}
          className="flex items-center gap-1 px-3 py-2 text-sm text-text-muted hover:text-text disabled:opacity-50"
        >
          <ChevronLeft className="w-4 h-4" /> {t("previous")}
        </button>
        <span className="text-sm text-text-muted">{t("pageInfo", { current: page, total: "?" }).replace(/ \?/, "")}</span>
        <button
          onClick={() => setPage(page + 1)}
          disabled={!hasMore}
          className="flex items-center gap-1 px-3 py-2 text-sm text-text-muted hover:text-text disabled:opacity-50"
        >
          {t("next")} <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
