"use client";

import { useState, useEffect } from "react";
import {
  listAdmins,
  getAdminActivity,
  promoteToAdmin,
  demoteFromAdmin,
} from "@/actions/super-admin";
import { Search, Shield, ShieldOff, Eye, X, Loader2 } from "lucide-react";
import { usePermission } from "@/lib/hooks";
import { Forbidden } from "@/components/dashboard/forbidden";

interface AdminEntry {
  id: string;
  userId: string;
  role: string;
  grantedAt: string;
  user: { id: string; name: string; email: string; avatarUrl: string | null; createdAt: string };
  grantedBy: { id: string; name: string } | null;
  actionsCount: number;
}

interface AuditLog {
  id: string;
  action: string;
  targetType: string;
  targetId: string;
  details: unknown;
  createdAt: string;
  actor: { name: string; email: string };
}

export default function AdminManagementPage() {
  const { can, ready } = usePermission();
  const [admins, setAdmins] = useState<AdminEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [activityModal, setActivityModal] = useState<{ admin: AdminEntry; logs: AuditLog[] } | null>(null);
  const [promoteSearch, setPromoteSearch] = useState("");
  const [promoteResults, setPromoteResults] = useState<{ id: string; name: string; email: string }[]>([]);
  const [error, setError] = useState("");

  useEffect(() => {
    listAdmins().then((data) => {
      setAdmins(data as unknown as AdminEntry[]);
      setLoading(false);
    });
  }, []);

  const filtered = admins.filter(
    (a) =>
      a.user.name?.toLowerCase().includes(search.toLowerCase()) ||
      a.user.email.toLowerCase().includes(search.toLowerCase())
  );

  const handleViewActivity = async (admin: AdminEntry) => {
    const result = await getAdminActivity(admin.userId);
    setActivityModal({ admin, logs: result.logs as unknown as AuditLog[] });
  };

  const handlePromote = async (userId: string) => {
    try {
      setError("");
      await promoteToAdmin(userId);
      setAdmins(await listAdmins() as unknown as AdminEntry[]);
      setPromoteSearch("");
      setPromoteResults([]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to promote");
    }
  };

  const handleDemote = async (assignmentId: string) => {
    if (!confirm("Are you sure you want to demote this admin?")) return;
    try {
      setError("");
      await demoteFromAdmin(assignmentId);
      setAdmins(await listAdmins() as unknown as AdminEntry[]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to demote");
    }
  };

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      {!ready ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : !can("admin.audit.view") ? (
        <Forbidden />
      ) : (
        <>
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-bold text-text">Admin Management</h1>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">{error}</div>
          )}

          <div className="flex gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
              <input
                type="text"
                placeholder="Search admins..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-border rounded-lg bg-surface text-text text-sm"
              />
            </div>
          </div>

          {loading ? (
            <div className="text-center py-8 text-text-muted">Loading...</div>
          ) : (
            <div className="bg-surface border border-border rounded-xl overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-surface-alt border-b border-border">
                  <tr>
                    <th className="text-left p-3 font-medium text-text-muted">Name</th>
                    <th className="text-left p-3 font-medium text-text-muted">Email</th>
                    <th className="text-left p-3 font-medium text-text-muted">Role</th>
                    <th className="text-left p-3 font-medium text-text-muted">Granted</th>
                    <th className="text-left p-3 font-medium text-text-muted">Actions</th>
                    <th className="text-right p-3 font-medium text-text-muted">Controls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filtered.map((admin) => (
                    <tr key={admin.id} className="hover:bg-surface-alt">
                      <td className="p-3 font-medium text-text">{admin.user.name ?? "N/A"}</td>
                      <td className="p-3 text-text-muted">{admin.user.email}</td>
                      <td className="p-3">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                          admin.role === "SUPER_ADMIN"
                            ? "bg-purple-100 text-purple-700"
                            : "bg-blue-100 text-blue-700"
                        }`}>
                          {admin.role}
                        </span>
                      </td>
                      <td className="p-3 text-text-muted text-xs">{new Date(admin.grantedAt).toLocaleDateString()}</td>
                      <td className="p-3 text-text-muted">{admin.actionsCount}</td>
                      <td className="p-3 text-right space-x-2">
                        <button
                          onClick={() => handleViewActivity(admin)}
                          className="text-purple-600 hover:text-purple-800 text-xs"
                        >
                          <Eye className="w-4 h-4 inline" /> View Activity
                        </button>
                        {admin.role === "ADMIN" && (
                          <button
                            onClick={() => handleDemote(admin.id)}
                            className="text-red-600 hover:text-red-800 text-xs"
                          >
                            <ShieldOff className="w-4 h-4 inline" /> Demote
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activityModal && (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
              <div className="bg-surface rounded-xl max-w-2xl w-full max-h-[80vh] overflow-auto">
                <div className="flex items-center justify-between p-4 border-b border-border">
                  <h2 className="font-semibold text-text">
                    Activity — {activityModal.admin.user.name}
                  </h2>
                  <button onClick={() => setActivityModal(null)} className="text-text-muted hover:text-text">
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <div className="p-4 space-y-2">
                  {activityModal.logs.length === 0 ? (
                    <p className="text-text-muted text-sm">No activity recorded</p>
                  ) : (
                    activityModal.logs.map((log) => (
                      <div key={log.id} className="flex items-center justify-between text-sm py-2 border-b border-border last:border-0">
                        <div>
                          <span className="font-mono text-xs bg-surface-alt px-2 py-0.5 rounded">{log.action}</span>
                          <span className="text-text-muted ml-2">{log.targetType}</span>
                        </div>
                        <span className="text-xs text-text-muted">{new Date(log.createdAt).toLocaleString()}</span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
