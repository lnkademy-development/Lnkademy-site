"use client";

import { useEffect, useState, useCallback } from "react";
import {
  Users,
  Loader2,
  Search,
  ChevronLeft,
  ChevronRight,
  Shield,
  ShieldOff,
  Wallet,
  BookOpen,
  Copy,
  Check,
  Ban,
  AlertTriangle,
  Trash2,
  BellRing,
  ShieldCheck,
} from "lucide-react";
import {
  listUsers,
  getUserDetail,
  grantUserRole,
  revokeUserRole,
  banUser,
  unbanUser,
  warnUser,
  adminDeleteUser,
  listUserWarnings,
} from "@/actions/admin";

function UserIdCopy({ id }: { id: string }) {
  const [copied, setCopied] = useState(false);

  const copy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(id);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard unavailable — user can still select the text manually
    }
  };

  return (
    <button
      onClick={copy}
      title="Copy User ID"
      className="flex items-center gap-1 font-mono text-[10px] text-text-muted hover:text-primary"
    >
      {copied ? <Check className="w-3 h-3 text-green-600" /> : <Copy className="w-3 h-3" />}
      <span className="max-w-[150px] truncate">{id}</span>
    </button>
  );
}

interface RoleAssignment {
  id: string;
  role: string;
  scopeType: string;
  scopeId: string | null;
  grantedAt: Date;
  revokedAt: Date | null;
  notes: string | null;
}

interface UserItem {
  id: string;
  name: string;
  email: string;
  username: string | null;
  avatarUrl: string | null;
  createdAt: Date;
  bannedAt: Date | null;
  deletedAt: Date | null;
  roleAssignments: RoleAssignment[];
  walletBalance: number | null;
  enrollmentCount: number;
}

interface UserDetail extends UserItem {
  enrollmentCount: number;
  certificateCount: number;
  wallet: { id: string; balance: number; currency: string } | null;
}

const ALL_ROLES = [
  "STUDENT", "INSTRUCTOR", "INSTRUCTOR_ASSOCIATE", "AFFILIATE",
  "VOLUNTEER", "COMMITTEE_HEAD", "COMMITTEE_VICE_HEAD",
  "HEAD_OF_VOLUNTEERS", "ADMIN", "SUPER_ADMIN",
];

const SCOPE_TYPES = ["GLOBAL", "COURSE", "COMMITTEE"];

export default function AdminUsersPage() {
  const [users, setUsers] = useState<UserItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedUser, setSelectedUser] = useState<UserDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [grantRole, setGrantRole] = useState("STUDENT");
  const [grantScope, setGrantScope] = useState("GLOBAL");
  const [grantScopeId, setGrantScopeId] = useState("");
  const [grantNotes, setGrantNotes] = useState("");
  const [granting, setGranting] = useState(false);

  // Moderation state
  const [modBusy, setModBusy] = useState(false);
  const [showBanModal, setShowBanModal] = useState(false);
  const [banReason, setBanReason] = useState("");
  const [showWarnModal, setShowWarnModal] = useState(false);
  const [warnMessage, setWarnMessage] = useState("");
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmEmail, setDeleteConfirmEmail] = useState("");
  const [warnings, setWarnings] = useState<{ id: string; message: string; createdAt: Date; issuedBy: { name: string | null } | null }[]>([]);

  const loadUsers = useCallback(async (p: number, s: string) => {
    setLoading(true);
    try {
      const data = await listUsers(s || undefined, p);
      setUsers(data.users);
      setTotal(data.total);
      setTotalPages(data.totalPages);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsers(page, search);
  }, [page, loadUsers, search]);

  const handleSearch = () => {
    setPage(1);
    loadUsers(1, search);
  };

  const openDetail = async (userId: string) => {
    setDetailLoading(true);
    try {
      const detail = await getUserDetail(userId);
      setSelectedUser(detail as UserDetail);
      listUserWarnings(userId)
        .then(setWarnings)
        .catch(() => setWarnings([]));
    } catch (e) {
      setError(String(e));
    } finally {
      setDetailLoading(false);
    }
  };

  const refreshDetail = async () => {
    if (!selectedUser) return;
    try {
      const [detail, w] = await Promise.all([
        getUserDetail(selectedUser.id),
        listUserWarnings(selectedUser.id),
      ]);
      setSelectedUser(detail as UserDetail);
      setWarnings(w);
    } catch (e) {
      setError(String(e));
    }
    loadUsers(page, search);
  };

  const handleBan = async () => {
    if (!selectedUser || !banReason.trim()) return;
    setModBusy(true);
    try {
      await banUser({ userId: selectedUser.id, reason: banReason.trim() });
      setShowBanModal(false);
      setBanReason("");
      await refreshDetail();
    } catch (e) {
      setError(String(e));
    } finally {
      setModBusy(false);
    }
  };

  const handleUnban = async () => {
    if (!selectedUser) return;
    setModBusy(true);
    try {
      await unbanUser({ userId: selectedUser.id });
      await refreshDetail();
    } catch (e) {
      setError(String(e));
    } finally {
      setModBusy(false);
    }
  };

  const handleWarn = async () => {
    if (!selectedUser || !warnMessage.trim()) return;
    setModBusy(true);
    try {
      await warnUser({ userId: selectedUser.id, message: warnMessage.trim() });
      setShowWarnModal(false);
      setWarnMessage("");
      await refreshDetail();
    } catch (e) {
      setError(String(e));
    } finally {
      setModBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedUser) return;
    setModBusy(true);
    try {
      await adminDeleteUser({ userId: selectedUser.id, confirmEmail: deleteConfirmEmail });
      setShowDeleteModal(false);
      setDeleteConfirmEmail("");
      setSelectedUser(null);
      loadUsers(page, search);
    } catch (e) {
      setError(String(e));
    } finally {
      setModBusy(false);
    }
  };

  const handleGrant = async () => {
    if (!selectedUser) return;
    setGranting(true);
    try {
      await grantUserRole({
        userId: selectedUser.id,
        role: grantRole as never,
        scopeType: grantScope as never,
        scopeId: grantScopeId || undefined,
        notes: grantNotes || undefined,
      });
      const updated = await getUserDetail(selectedUser.id);
      setSelectedUser(updated as UserDetail);
      loadUsers(page, search);
    } catch (e) {
      setError(String(e));
    } finally {
      setGranting(false);
    }
  };

  const handleRevoke = async (assignmentId: string) => {
    setGranting(true);
    try {
      await revokeUserRole({ roleAssignmentId: assignmentId });
      if (selectedUser) {
        const updated = await getUserDetail(selectedUser.id);
        setSelectedUser(updated as UserDetail);
      }
      loadUsers(page, search);
    } catch (e) {
      setError(String(e));
    } finally {
      setGranting(false);
    }
  };

  const activeRoles = (user: UserItem) =>
    user.roleAssignments.filter((ra) => !ra.revokedAt);

  return (
    <div className="p-6 max-w-6xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <Users className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-text">User Management</h1>
          <p className="text-sm text-text-muted">{total} users total</p>
        </div>
      </div>

      {error && (
        <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
          <button onClick={() => setError(null)} className="ml-2 underline">dismiss</button>
        </div>
      )}

      <div className="flex gap-2 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            placeholder="Search by name, email, or User ID..."
            className="w-full pl-10 pr-4 py-2 border border-border rounded-lg bg-surface text-text text-sm"
          />
        </div>
        <button
          onClick={handleSearch}
          className="px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90"
        >
          Search
        </button>
      </div>

      {selectedUser && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-surface border border-border rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-text flex items-center gap-2">
                {selectedUser.name}
                {selectedUser.bannedAt && (
                  <span className="px-2 py-0.5 bg-red-100 text-red-700 text-xs rounded-full font-medium">Banned</span>
                )}
                {selectedUser.deletedAt && (
                  <span className="px-2 py-0.5 bg-neutral-200 text-neutral-600 text-xs rounded-full font-medium">Deleted</span>
                )}
              </h2>
              <button onClick={() => setSelectedUser(null)} className="text-text-muted hover:text-text text-sm">Close</button>
            </div>
            <p className="text-sm text-text-muted mb-4">
              {selectedUser.email} | Created: {new Date(selectedUser.createdAt).toLocaleDateString()}
            </p>
            <div className="mb-4 flex items-center justify-between">
              <span className="text-xs text-text-muted">User ID</span>
              <UserIdCopy id={selectedUser.id} />
            </div>

            <div className="grid grid-cols-3 gap-3 mb-4">
              <div className="bg-surface-muted rounded-lg p-3 text-center">
                <Wallet className="w-4 h-4 mx-auto mb-1 text-text-muted" />
                <p className="text-lg font-bold text-text">{(selectedUser.walletBalance ?? 0).toLocaleString()} EGP</p>
                <p className="text-xs text-text-muted">Wallet</p>
              </div>
              <div className="bg-surface-muted rounded-lg p-3 text-center">
                <BookOpen className="w-4 h-4 mx-auto mb-1 text-text-muted" />
                <p className="text-lg font-bold text-text">{selectedUser.enrollmentCount}</p>
                <p className="text-xs text-text-muted">Enrollments</p>
              </div>
              <div className="bg-surface-muted rounded-lg p-3 text-center">
                <Shield className="w-4 h-4 mx-auto mb-1 text-text-muted" />
                <p className="text-lg font-bold text-text">{activeRoles(selectedUser).length}</p>
                <p className="text-xs text-text-muted">Active Roles</p>
              </div>
            </div>

            <h3 className="font-semibold text-text mb-2">Active Roles</h3>
            <div className="space-y-2 mb-4">
              {activeRoles(selectedUser).length === 0 && (
                <p className="text-sm text-text-muted">No active roles</p>
              )}
              {activeRoles(selectedUser).map((ra) => (
                <div key={ra.id} className="flex items-center justify-between bg-surface-muted rounded-lg px-3 py-2">
                  <div>
                    <span className="text-sm font-medium text-text">{ra.role}</span>
                    <span className="text-xs text-text-muted ml-2">({ra.scopeType}{ra.scopeId ? `: ${ra.scopeId}` : ""})</span>
                    {ra.notes && <span className="text-xs text-text-muted ml-2">- {ra.notes}</span>}
                  </div>
                  <button
                    onClick={() => handleRevoke(ra.id)}
                    disabled={granting}
                    className="flex items-center gap-1 px-2 py-1 text-xs text-red-600 hover:bg-red-50 rounded"
                  >
                    <ShieldOff className="w-3 h-3" />
                    Revoke
                  </button>
                </div>
              ))}
            </div>

            <h3 className="font-semibold text-text mb-2">Grant New Role</h3>
            <div className="grid grid-cols-3 gap-2 mb-2">
              <select
                value={grantRole}
                onChange={(e) => setGrantRole(e.target.value)}
                className="px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
              >
                {ALL_ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
              <select
                value={grantScope}
                onChange={(e) => setGrantScope(e.target.value)}
                className="px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
              >
                {SCOPE_TYPES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              <input
                type="text"
                value={grantScopeId}
                onChange={(e) => setGrantScopeId(e.target.value)}
                placeholder="Scope ID (optional)"
                className="px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
              />
            </div>
            <input
              type="text"
              value={grantNotes}
              onChange={(e) => setGrantNotes(e.target.value)}
              placeholder="Notes (optional)"
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm mb-2"
            />
            <button
              onClick={handleGrant}
              disabled={granting}
              className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 disabled:opacity-50"
            >
              {granting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Shield className="w-4 h-4" />}
              Grant Role
            </button>

            {/* Moderation */}
            <div className="mt-6 pt-4 border-t border-border">
              <h3 className="font-semibold text-text mb-3">Moderation</h3>
              {selectedUser.bannedAt && (
                <p className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2 mb-3">
                  Banned since {new Date(selectedUser.bannedAt).toLocaleDateString()}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                {selectedUser.bannedAt ? (
                  <button
                    onClick={handleUnban}
                    disabled={modBusy}
                    className="flex items-center gap-1.5 px-3 py-2 bg-green-600 text-white rounded-lg text-xs font-medium hover:bg-green-700 disabled:opacity-50"
                  >
                    {modBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                    Unban User
                  </button>
                ) : (
                  <button
                    onClick={() => setShowBanModal(true)}
                    disabled={modBusy || !!selectedUser.deletedAt}
                    className="flex items-center gap-1.5 px-3 py-2 bg-red-600 text-white rounded-lg text-xs font-medium hover:bg-red-700 disabled:opacity-50"
                  >
                    <Ban className="w-3.5 h-3.5" />
                    Ban User
                  </button>
                )}
                <button
                  onClick={() => setShowWarnModal(true)}
                  disabled={modBusy || !!selectedUser.deletedAt}
                  className="flex items-center gap-1.5 px-3 py-2 border border-amber-400 text-amber-700 rounded-lg text-xs font-medium hover:bg-amber-50 disabled:opacity-50"
                >
                  <BellRing className="w-3.5 h-3.5" />
                  Send Warning
                </button>
                <button
                  onClick={() => setShowDeleteModal(true)}
                  disabled={modBusy || !!selectedUser.deletedAt}
                  className="flex items-center gap-1.5 px-3 py-2 border border-red-300 text-red-700 rounded-lg text-xs font-medium hover:bg-red-50 disabled:opacity-50"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete Account
                </button>
              </div>

              {/* Warning history */}
              {warnings.length > 0 && (
                <div className="mt-4">
                  <h4 className="text-xs font-semibold text-text-muted uppercase mb-2">Warnings ({warnings.length})</h4>
                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {warnings.map((w) => (
                      <div key={w.id} className="bg-surface-muted rounded-lg px-3 py-2 text-xs">
                        <p className="text-text">{w.message}</p>
                        <p className="text-text-muted mt-0.5">
                          by {w.issuedBy?.name ?? "Unknown"} • {new Date(w.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : users.length === 0 ? (
        <div className="text-center py-20">
          <Users className="w-12 h-12 text-text-muted mx-auto mb-3" />
          <p className="text-text-muted">No users found</p>
        </div>
      ) : (
        <div className="space-y-2">
          {users.map((user) => (
            <div
              key={user.id}
              className="bg-surface border border-border rounded-lg p-4 flex items-center justify-between cursor-pointer hover:border-primary/50 transition-colors"
              onClick={() => openDetail(user.id)}
            >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-sm font-bold text-primary">
                {user.name.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="font-medium text-text text-sm flex items-center gap-1.5">
                  {user.name}
                  {user.bannedAt && (
                    <span className="px-1.5 py-0.5 bg-red-100 text-red-700 text-[10px] rounded-full font-medium">BANNED</span>
                  )}
                </p>
                <p className="text-xs text-text-muted">{user.email}</p>
                <UserIdCopy id={user.id} />
              </div>
            </div>
              <div className="flex items-center gap-4">
                <div className="flex flex-wrap gap-1">
                  {activeRoles(user).map((ra) => (
                    <span key={ra.id} className="px-2 py-0.5 bg-primary/10 text-primary text-xs rounded font-medium">
                      {ra.role}
                    </span>
                  ))}
                </div>
                <div className="text-right text-xs text-text-muted">
                  <p>{(user.walletBalance ?? 0).toLocaleString()} EGP</p>
                  <p>{user.enrollmentCount} enrollments</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Ban modal */}
      {showBanModal && selectedUser && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-surface border border-border rounded-lg max-w-md w-full p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center shrink-0">
                <Ban className="w-5 h-5 text-red-600" />
              </div>
              <h3 className="text-lg font-bold text-text">Ban {selectedUser.name}?</h3>
            </div>
            <p className="text-sm text-text-muted mb-4">
              The user will be logged out immediately and blocked from signing in. Their data is preserved.
            </p>
            <label className="block text-sm font-medium text-text mb-1.5">Reason (required)</label>
            <textarea
              value={banReason}
              onChange={(e) => setBanReason(e.target.value)}
              rows={3}
              maxLength={500}
              placeholder="Explain why this account is being banned..."
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm mb-4"
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowBanModal(false)} disabled={modBusy} className="px-4 py-2 border border-border rounded-lg text-sm">Cancel</button>
              <button
                onClick={handleBan}
                disabled={modBusy || !banReason.trim()}
                className="flex items-center gap-1.5 px-4 py-2 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700 disabled:opacity-50"
              >
                {modBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Ban className="w-4 h-4" />}
                Ban User
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Warning modal */}
      {showWarnModal && selectedUser && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-surface border border-border rounded-lg max-w-md w-full p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5 text-amber-600" />
              </div>
              <h3 className="text-lg font-bold text-text">Warn {selectedUser.name}</h3>
            </div>
            <p className="text-sm text-text-muted mb-3">
              The warning is recorded and sent to the user as an in-platform notification.
            </p>
            <textarea
              value={warnMessage}
              onChange={(e) => setWarnMessage(e.target.value)}
              rows={4}
              maxLength={2000}
              placeholder="Describe the violation or concern..."
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm mb-4"
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowWarnModal(false)} disabled={modBusy} className="px-4 py-2 border border-border rounded-lg text-sm">Cancel</button>
              <button
                onClick={handleWarn}
                disabled={modBusy || !warnMessage.trim()}
                className="flex items-center gap-1.5 px-4 py-2 bg-amber-500 text-white rounded-lg text-sm font-medium hover:bg-amber-600 disabled:opacity-50"
              >
                {modBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <BellRing className="w-4 h-4" />}
                Send Warning
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete modal */}
      {showDeleteModal && selectedUser && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-surface border border-border rounded-lg max-w-md w-full p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5 text-red-600" />
              </div>
              <h3 className="text-lg font-bold text-text">Delete {selectedUser.name}&apos;s account?</h3>
            </div>
            <p className="text-sm text-text-muted mb-3">
              This action is effectively irreversible. Personal data is anonymized; financial and audit records are preserved for compliance.
            </p>
            <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2 mb-3">
              Their published courses will be unpublished and they will be permanently logged out.
            </p>
            <label className="block text-sm font-medium text-text mb-1.5">
              Type the user&apos;s email (<span className="font-mono">{selectedUser.email}</span>) to confirm:
            </label>
            <input
              type="text"
              value={deleteConfirmEmail}
              onChange={(e) => setDeleteConfirmEmail(e.target.value)}
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm mb-4"
            />
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowDeleteModal(false)} disabled={modBusy} className="px-4 py-2 border border-border rounded-lg text-sm">Cancel</button>
              <button
                onClick={handleDelete}
                disabled={modBusy || deleteConfirmEmail !== selectedUser.email}
                className="flex items-center gap-1.5 px-4 py-2 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700 disabled:opacity-50"
              >
                {modBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                Delete Permanently
              </button>
            </div>
          </div>
        </div>
      )}

      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-4 mt-6">
          <button
            onClick={() => setPage(Math.max(1, page - 1))}
            disabled={page === 1}
            className="flex items-center gap-1 px-3 py-2 text-sm text-text-muted hover:text-text disabled:opacity-50"
          >
            <ChevronLeft className="w-4 h-4" /> Prev
          </button>
          <span className="text-sm text-text-muted">Page {page} of {totalPages}</span>
          <button
            onClick={() => setPage(Math.min(totalPages, page + 1))}
            disabled={page === totalPages}
            className="flex items-center gap-1 px-3 py-2 text-sm text-text-muted hover:text-text disabled:opacity-50"
          >
            Next <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
