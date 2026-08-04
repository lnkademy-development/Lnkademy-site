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
} from "lucide-react";
import { listUsers, getUserDetail, grantUserRole, revokeUserRole } from "@/actions/admin";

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
    } catch (e) {
      setError(String(e));
    } finally {
      setDetailLoading(false);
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
              <h2 className="text-lg font-bold text-text">{selectedUser.name}</h2>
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
                <p className="font-medium text-text text-sm">{user.name}</p>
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
