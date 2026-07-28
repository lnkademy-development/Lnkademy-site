"use client";

import { useState, useEffect } from "react";
import { queryAuditLogs, getAuditActions } from "@/actions/audit-viewer";
import { Search, Download, ChevronLeft, ChevronRight } from "lucide-react";

interface AuditLogEntry {
  id: string;
  action: string;
  targetType: string;
  targetId: string;
  details: unknown;
  ipAddress: string | null;
  createdAt: string;
  actor: { id: string; name: string; email: string; username: string | null };
}

export default function SuperAdminAuditLogPage() {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [actions, setActions] = useState<string[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    action: "",
    actorUserId: "",
    startDate: "",
    endDate: "",
  });
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const pageSize = 30;

  const fetchData = async (p: number = page) => {
    setLoading(true);
    const [logResult, actionList] = await Promise.all([
      queryAuditLogs({
        ...filters,
        page: p,
        pageSize,
      }),
      getAuditActions(),
    ]);
    setLogs(logResult as unknown as AuditLogEntry[]);
    setTotal(logResult.length);
    setActions(actionList as string[]);
    setLoading(false);
  };

  useEffect(() => {
    fetchData(1);
    setPage(1);
  }, [filters]);

  const handleExport = () => {
    const headers = ["Date", "Actor", "Action", "Target Type", "Target ID", "Details"];
    const rows = logs.map((log) => [
      new Date(log.createdAt).toISOString(),
      log.actor.name,
      log.action,
      log.targetType,
      log.targetId,
      JSON.stringify(log.details),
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

  const totalPages = Math.ceil(total / pageSize);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-text">Audit Log</h1>
        <button
          onClick={handleExport}
          className="flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg text-sm hover:bg-purple-700"
        >
          <Download className="w-4 h-4" />
          Export CSV
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <select
          value={filters.action}
          onChange={(e) => setFilters({ ...filters, action: e.target.value })}
          className="px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
        >
          <option value="">All Actions</option>
          {actions.map((a) => (
            <option key={a} value={a}>{a}</option>
          ))}
        </select>
        <input
          type="text"
          placeholder="Actor User ID"
          value={filters.actorUserId}
          onChange={(e) => setFilters({ ...filters, actorUserId: e.target.value })}
          className="px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
        />
        <input
          type="date"
          value={filters.startDate}
          onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
          className="px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
        />
        <input
          type="date"
          value={filters.endDate}
          onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
          className="px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
        />
      </div>

      <div className="text-sm text-text-muted">{total} total entries</div>

      {loading ? (
        <div className="text-center py-8 text-text-muted">Loading...</div>
      ) : (
        <div className="bg-surface border border-border rounded-xl overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-surface-alt border-b border-border">
              <tr>
                <th className="text-left p-3 font-medium text-text-muted">Date</th>
                <th className="text-left p-3 font-medium text-text-muted">Actor</th>
                <th className="text-left p-3 font-medium text-text-muted">Action</th>
                <th className="text-left p-3 font-medium text-text-muted">Target</th>
                <th className="text-left p-3 font-medium text-text-muted w-8"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {logs.map((log) => (
                <>
                  <tr
                    key={log.id}
                    className="hover:bg-surface-alt cursor-pointer"
                    onClick={() => setExpandedId(expandedId === log.id ? null : log.id)}
                  >
                    <td className="p-3 text-xs text-text-muted">{new Date(log.createdAt).toLocaleString()}</td>
                    <td className="p-3">
                      <div className="font-medium text-text text-xs">{log.actor.name}</div>
                      <div className="text-text-muted text-xs">{log.actor.email}</div>
                    </td>
                    <td className="p-3">
                      <span className="font-mono text-xs bg-surface-alt px-2 py-0.5 rounded">{log.action}</span>
                    </td>
                    <td className="p-3 text-text-muted text-xs">{log.targetType} / {log.targetId.slice(0, 8)}...</td>
                    <td className="p-3 text-text-muted">
                      <ChevronRight className={`w-4 h-4 transition-transform ${expandedId === log.id ? "rotate-90" : ""}`} />
                    </td>
                  </tr>
                  {expandedId === log.id && (
                    <tr key={`${log.id}-detail`}>
                      <td colSpan={5} className="p-3 bg-surface-alt">
                        <pre className="text-xs text-text font-mono whitespace-pre-wrap">
                          {JSON.stringify(log.details, null, 2)}
                        </pre>
                      </td>
                    </tr>
                  )}
                </>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-4">
          <button
            onClick={() => { setPage(page - 1); fetchData(page - 1); }}
            disabled={page <= 1}
            className="flex items-center gap-1 px-3 py-1 text-sm border border-border rounded-lg disabled:opacity-50"
          >
            <ChevronLeft className="w-4 h-4" /> Previous
          </button>
          <span className="text-sm text-text-muted">Page {page} of {totalPages}</span>
          <button
            onClick={() => { setPage(page + 1); fetchData(page + 1); }}
            disabled={page >= totalPages}
            className="flex items-center gap-1 px-3 py-1 text-sm border border-border rounded-lg disabled:opacity-50"
          >
            Next <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
