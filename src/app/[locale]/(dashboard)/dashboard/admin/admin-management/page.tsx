"use client";

import { useState, useEffect } from "react";
import { EmptyState } from "@/components/ui/empty-state";
import {
  listAdmins,
  getAdminActivity,
  promoteToAdmin,
  demoteFromAdmin,
  searchUsers,
  inviteAdmin,
  updateAdminPageGrants,
  getAdminPageGrants,
  listDemoAccounts,
} from "@/actions/super-admin";
import { ADMIN_PAGES, ADMIN_DEFAULT_PAGES } from "@/lib/permissions";
import {
  Search,
  Shield,
  ShieldOff,
  Eye,
  X,
  Loader2,
  UserPlus,
  KeyRound,
  Save,
  Mail,
  Users,
  Check,
} from "lucide-react";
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
  pages: string[];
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

interface SearchResult {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  roles: string[];
}

interface DemoAccount {
  id: string;
  email: string;
  name: string;
  roles: string[];
  scopeTypes: string[];
  password: string | null;
}

type Tab = "admins" | "add" | "demo";

function PageChecklist({
  selected,
  onToggle,
}: {
  selected: string[];
  onToggle: (page: string) => void;
}) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-64 overflow-auto pr-1">
      {ADMIN_PAGES.map((page) => {
        const checked = selected.includes(page.href);
        return (
          <label
            key={page.href}
            className={`flex items-center gap-2 p-2 rounded-lg border text-sm cursor-pointer transition-colors ${
              checked
                ? "border-primary bg-primary/5 text-text"
                : "border-border bg-surface text-text-muted hover:bg-surface-muted"
            }`}
          >
            <input
              type="checkbox"
              checked={checked}
              onChange={() => onToggle(page.href)}
              className="accent-primary"
            />
            <span className="truncate">{page.label}</span>
          </label>
        );
      })}
    </div>
  );
}

export default function AdminManagementPage() {
  const { can, ready } = usePermission();
  const [tab, setTab] = useState<Tab>("admins");
  const [admins, setAdmins] = useState<AdminEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [activityModal, setActivityModal] = useState<{ admin: AdminEntry; logs: AuditLog[] } | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [promoteSearch, setPromoteSearch] = useState("");
  const [promoteResults, setPromoteResults] = useState<SearchResult[]>([]);
  const [promoteLoading, setPromoteLoading] = useState(false);
  const [selectedUser, setSelectedUser] = useState<SearchResult | null>(null);
  const [selectedPages, setSelectedPages] = useState<string[]>([...ADMIN_DEFAULT_PAGES]);

  const [addMode, setAddMode] = useState<"promote" | "invite">("promote");
  const [inviteName, setInviteName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteResult, setInviteResult] = useState<{ name: string; email: string; tempPassword: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const [editAdmin, setEditAdmin] = useState<AdminEntry | null>(null);
  const [editPages, setEditPages] = useState<string[]>([]);

  const [demoAccounts, setDemoAccounts] = useState<DemoAccount[]>([]);
  const [demoLoading, setDemoLoading] = useState(false);

  useEffect(() => {
    listAdmins().then((data) => {
      setAdmins(data as unknown as AdminEntry[]);
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    if (tab === "demo" && demoAccounts.length === 0 && !demoLoading) {
      setDemoLoading(true);
      listDemoAccounts()
        .then((data) => setDemoAccounts(data as unknown as DemoAccount[]))
        .catch((e) => setError(e instanceof Error ? e.message : "Failed to load demo accounts"))
        .finally(() => setDemoLoading(false));
    }
  }, [tab, demoAccounts.length, demoLoading]);

  const filtered = admins.filter(
    (a) =>
      a.user.name?.toLowerCase().includes(search.toLowerCase()) ||
      a.user.email.toLowerCase().includes(search.toLowerCase())
  );

  const refreshAdmins = async () => {
    setAdmins(await listAdmins() as unknown as AdminEntry[]);
  };

  const handleViewActivity = async (admin: AdminEntry) => {
    const result = await getAdminActivity(admin.userId);
    setActivityModal({ admin, logs: result.logs as unknown as AuditLog[] });
  };

  const handleDemote = async (assignmentId: string) => {
    if (!confirm("Are you sure you want to demote this admin?")) return;
    try {
      setError("");
      await demoteFromAdmin(assignmentId);
      await refreshAdmins();
      setNotice("Admin demoted.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to demote");
    }
  };

  const handlePromoteSearch = async () => {
    if (!promoteSearch.trim()) return;
    setPromoteLoading(true);
    setError("");
    try {
      setPromoteResults(await searchUsers(promoteSearch) as unknown as SearchResult[]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Search failed");
    } finally {
      setPromoteLoading(false);
    }
  };

  const handlePromote = async () => {
    if (!selectedUser) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await promoteToAdmin(selectedUser.id, selectedPages);
      await refreshAdmins();
      setNotice(`${selectedUser.name} promoted to Admin (${selectedPages.length} page grant${selectedPages.length !== 1 ? "s" : ""}).`);
      setSelectedUser(null);
      setSelectedPages([...ADMIN_DEFAULT_PAGES]);
      setPromoteSearch("");
      setPromoteResults([]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to promote");
    } finally {
      setBusy(false);
    }
  };

  const handleInvite = async () => {
    setBusy(true);
    setError("");
    setNotice("");
    setInviteResult(null);
    try {
      const result = await inviteAdmin({ name: inviteName, email: inviteEmail, pages: selectedPages });
      await refreshAdmins();
      setInviteResult(result as unknown as { name: string; email: string; tempPassword: string });
      setInviteName("");
      setInviteEmail("");
      setSelectedPages([...ADMIN_DEFAULT_PAGES]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to invite admin");
    } finally {
      setBusy(false);
    }
  };

  const openEditPages = async (admin: AdminEntry) => {
    setError("");
    try {
      const pages = await getAdminPageGrants(admin.userId);
      setEditAdmin(admin);
      setEditPages(pages);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load page grants");
    }
  };

  const saveEditPages = async () => {
    if (!editAdmin) return;
    setBusy(true);
    setError("");
    try {
      await updateAdminPageGrants(editAdmin.userId, editPages);
      await refreshAdmins();
      setNotice(`Page grants updated for ${editAdmin.user.name}.`);
      setEditAdmin(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update page grants");
    } finally {
      setBusy(false);
    }
  };

  const togglePage = (page: string) => {
    setSelectedPages((prev) =>
      prev.includes(page) ? prev.filter((p) => p !== page) : [...prev, page]
    );
  };

  const toggleEditPage = (page: string) => {
    setEditPages((prev) =>
      prev.includes(page) ? prev.filter((p) => p !== page) : [...prev, page]
    );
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
            <div>
              <h1 className="text-2xl font-bold text-text">Admin Management</h1>
              <p className="text-sm text-text-muted mt-0.5">
                Promote or invite Admin accounts and grant per-page access.
              </p>
            </div>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">{error}</div>
          )}
          {notice && (
            <div className="bg-green-50 border border-green-200 text-green-700 px-4 py-3 rounded-lg text-sm">{notice}</div>
          )}

          <div className="flex gap-2 border-b border-border pb-px">
            {([
              { key: "admins", label: "Admins", icon: Shield },
              { key: "add", label: "Add Admin", icon: UserPlus },
              { key: "demo", label: "Demo Accounts", icon: Users },
            ] as { key: Tab; label: string; icon: React.ComponentType<{ className?: string }> }[]).map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                onClick={() => setTab(key)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-t-lg text-sm font-medium transition-colors ${
                  tab === key
                    ? "bg-surface border border-b-0 border-border text-primary"
                    : "text-text-muted hover:text-text"
                }`}
              >
                <Icon className="w-4 h-4" />
                {label}
              </button>
            ))}
          </div>

          {tab === "admins" && (
            <div className="space-y-4">
              <div className="relative flex-1 max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
                <input
                  type="text"
                  placeholder="Search admins..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-border rounded-lg bg-surface text-text text-sm"
                />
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
                        <th className="text-left p-3 font-medium text-text-muted">Pages</th>
                        <th className="text-left p-3 font-medium text-text-muted">Granted</th>
                        <th className="text-left p-3 font-medium text-text-muted">Actions</th>
                        <th className="text-right p-3 font-medium text-text-muted">Controls</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {filtered.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="p-6">
                            <EmptyState
                              title="No admins match"
                              description="Try a different search, or promote a user from the promote tab."
                            />
                          </td>
                        </tr>
                      ) : null}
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
                          <td className="p-3 text-text-muted text-xs">
                            {admin.role === "SUPER_ADMIN" ? (
                              "All pages"
                            ) : admin.pages.length > 0 ? (
                              <span className="flex items-center gap-1">
                                <Check className="w-3.5 h-3.5 text-success" />
                                {admin.pages.length} page{admin.pages.length !== 1 ? "s" : ""}
                              </span>
                            ) : (
                              "None"
                            )}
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
                              <>
                                <button
                                  onClick={() => openEditPages(admin)}
                                  className="text-primary hover:text-primary-light text-xs"
                                >
                                  <KeyRound className="w-4 h-4 inline" /> Pages
                                </button>
                                <button
                                  onClick={() => handleDemote(admin.id)}
                                  className="text-red-600 hover:text-red-800 text-xs"
                                >
                                  <ShieldOff className="w-4 h-4 inline" /> Demote
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {tab === "add" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-surface border border-border rounded-xl p-6 space-y-4">
                <div className="flex items-center gap-2">
                  <UserPlus className="w-5 h-5 text-primary" />
                  <h2 className="font-semibold text-text">Promote an Existing User</h2>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Search by name or email..."
                    value={promoteSearch}
                    onChange={(e) => setPromoteSearch(e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && handlePromoteSearch()}
                    className="flex-1 px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
                  />
                  <button
                    onClick={handlePromoteSearch}
                    disabled={promoteLoading}
                    className="px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-light transition-colors disabled:opacity-50"
                  >
                    {promoteLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Search"}
                  </button>
                </div>

                {!selectedUser && promoteResults.length > 0 && (
                  <div className="divide-y divide-border border border-border rounded-lg max-h-64 overflow-auto">
                    {promoteResults.map((u) => (
                      <div key={u.id} className="flex items-center gap-3 p-3">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-text truncate">{u.name}</p>
                          <p className="text-xs text-text-muted truncate">{u.email}</p>
                          <div className="flex gap-1 mt-1">
                            {u.roles.length === 0 ? (
                              <span className="text-xs text-text-muted">No roles</span>
                            ) : (
                              u.roles.map((r) => (
                                <span key={r} className="px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-surface-alt text-text-muted">
                                  {r}
                                </span>
                              ))
                            )}
                          </div>
                        </div>
                        <button
                          onClick={() => {
                            setSelectedUser(u);
                            setSelectedPages([]);
                          }}
                          disabled={u.roles.includes("ADMIN") || u.roles.includes("SUPER_ADMIN")}
                          className="px-3 py-1.5 bg-primary text-white rounded-lg text-xs font-medium hover:bg-primary-light transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          Select
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {selectedUser && (
                  <div className="space-y-4 border border-primary/30 bg-primary/5 rounded-lg p-4">
                    <div className="flex items-center justify-between">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-text truncate">{selectedUser.name}</p>
                        <p className="text-xs text-text-muted truncate">{selectedUser.email}</p>
                      </div>
                      <button
                        onClick={() => setSelectedUser(null)}
                        className="text-text-muted hover:text-text"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-sm text-text-muted">Grant access to specific pages:</p>
                    <PageChecklist selected={selectedPages} onToggle={togglePage} />
                    <button
                      onClick={handlePromote}
                      disabled={busy}
                      className="w-full py-2.5 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-light transition-colors disabled:opacity-50"
                    >
                      {busy ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : "Promote to Admin"}
                    </button>
                  </div>
                )}
              </div>

              <div className="bg-surface border border-border rounded-xl p-6 space-y-4">
                <div className="flex items-center gap-2">
                  <Mail className="w-5 h-5 text-primary" />
                  <h2 className="font-semibold text-text">Invite a New Admin</h2>
                </div>

                <div className="flex gap-2">
                  {([
                    { key: "promote", label: "Promote existing" },
                    { key: "invite", label: "Invite new" },
                  ] as { key: "promote" | "invite"; label: string }[]).map(({ key, label }) => (
                    <button
                      key={key}
                      onClick={() => setAddMode(key)}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                        addMode === key
                          ? "bg-primary text-white"
                          : "bg-surface-alt text-text-muted hover:text-text"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {addMode === "invite" ? (
                  <div className="space-y-3">
                    <div>
                      <label className="block text-sm font-medium text-text mb-1">Full Name</label>
                      <input
                        type="text"
                        value={inviteName}
                        onChange={(e) => setInviteName(e.target.value)}
                        className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-text mb-1">Email</label>
                      <input
                        type="email"
                        value={inviteEmail}
                        onChange={(e) => setInviteEmail(e.target.value)}
                        className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
                      />
                    </div>
                    <p className="text-sm text-text-muted">Grant access to specific pages:</p>
                    <PageChecklist selected={selectedPages} onToggle={togglePage} />
                    <button
                      onClick={handleInvite}
                      disabled={busy}
                      className="w-full py-2.5 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-light transition-colors disabled:opacity-50"
                    >
                      {busy ? <Loader2 className="w-4 h-4 animate-spin mx-auto" /> : "Create Admin"}
                    </button>

                    {inviteResult && (
                      <div className="border border-success/30 bg-success/5 rounded-lg p-4 space-y-2">
                        <p className="text-sm font-medium text-success">Admin created — share the temporary password</p>
                        <p className="text-sm text-text">{inviteResult.email}</p>
                        <div className="flex items-center gap-2 bg-surface border border-border rounded-lg px-3 py-2">
                          <KeyRound className="w-4 h-4 text-primary" />
                          <code className="font-mono text-lg font-bold text-primary">{inviteResult.tempPassword}</code>
                        </div>
                        <p className="text-xs text-text-muted">
                          The password is shown only once. The new admin will be asked to change it after first sign-in.
                        </p>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-text-muted">
                    Use the left panel to search for an existing user and promote them to Admin with specific page grants.
                  </p>
                )}
              </div>
            </div>
          )}

          {tab === "demo" && (
            <div className="bg-surface border border-border rounded-xl overflow-hidden">
              {demoLoading ? (
                <div className="text-center py-8 text-text-muted">Loading...</div>
              ) : (
                <table className="w-full text-sm">
                  <thead className="bg-surface-alt border-b border-border">
                    <tr>
                      <th className="text-left p-3 font-medium text-text-muted">Email</th>
                      <th className="text-left p-3 font-medium text-text-muted">Name</th>
                      <th className="text-left p-3 font-medium text-text-muted">Roles</th>
                      <th className="text-left p-3 font-medium text-text-muted">Password</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {demoAccounts.map((acc) => (
                      <tr key={acc.id} className="hover:bg-surface-alt">
                        <td className="p-3 font-mono text-xs text-text">{acc.email}</td>
                        <td className="p-3 text-text">{acc.name}</td>
                        <td className="p-3">
                          <div className="flex flex-wrap gap-1">
                            {acc.roles.map((r) => (
                              <span
                                key={r}
                                className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                                  r === "SUPER_ADMIN"
                                    ? "bg-purple-100 text-purple-700"
                                    : r === "ADMIN"
                                      ? "bg-blue-100 text-blue-700"
                                      : r === "INSTRUCTOR"
                                        ? "bg-orange-100 text-orange-700"
                                        : r === "VOLUNTEER"
                                          ? "bg-green-100 text-green-700"
                                          : "bg-surface-alt text-text-muted"
                                }`}
                              >
                                {r}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="p-3">
                          {acc.password ? (
                            <code className="font-mono text-xs bg-surface-alt px-2 py-0.5 rounded">{acc.password}</code>
                          ) : (
                            <span className="text-xs text-text-muted">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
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

          {editAdmin && (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
              <div className="bg-surface rounded-xl max-w-2xl w-full max-h-[80vh] overflow-auto p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-semibold text-text">Page Grants — {editAdmin.user.name}</h2>
                    <p className="text-xs text-text-muted">{editAdmin.user.email}</p>
                  </div>
                  <button onClick={() => setEditAdmin(null)} className="text-text-muted hover:text-text">
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <PageChecklist selected={editPages} onToggle={toggleEditPage} />
                <div className="flex gap-2 justify-end">
                  <button
                    onClick={() => setEditAdmin(null)}
                    className="px-4 py-2 border border-border rounded-lg text-sm text-text-muted hover:text-text"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={saveEditPages}
                    disabled={busy}
                    className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-light transition-colors disabled:opacity-50"
                  >
                    <Save className="w-4 h-4" />
                    Save
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
