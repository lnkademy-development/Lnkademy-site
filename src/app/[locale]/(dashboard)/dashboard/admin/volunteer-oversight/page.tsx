"use client";

import { useEffect, useState } from "react";
import {
  Eye,
  Loader2,
  ChevronDown,
  ChevronUp,
  Users,
  User,
  Info,
  Trash2,
  UserPlus,
  UserMinus,
  Plus,
} from "lucide-react";
import { getCommittees, getCommitteeById } from "@/actions/volunteer";
import {
  listCommitteesWithHeads,
  appointHeadOfVolunteers,
  removeHeadOfVolunteers,
  createCommitteeForSuperAdmin,
  deleteCommitteeForSuperAdmin,
} from "@/actions/super-admin";
import { useTranslations } from "next-intl";
import { usePermission } from "@/lib/hooks";

interface CommitteeData {
  id: string;
  name: string;
  description: string | null;
  head: { id: string; name: string; email: string } | null;
  viceHead: { id: string; name: string; email: string } | null;
  _count: { members: number; tasks: number };
  createdAt: Date;
}

interface CommitteeDetail extends CommitteeData {
  members: {
    id: string;
    user: { id: string; name: string; email: string; avatarUrl: string | null };
  }[];
  tasks: {
    id: string;
    title: string;
    status: string;
    assignedTo: { id: string; name: string } | null;
    createdBy: { id: string; name: string };
  }[];
}

interface HeadOfVolunteers {
  id: string;
  userId: string;
  user: { id: string; name: string; email: string };
}

export default function VolunteerOversightPage() {
  const t = useTranslations("dashboard.admin");
  const { can, ready } = usePermission();
  const [committees, setCommittees] = useState<CommitteeData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<CommitteeDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const [headOfVolunteers, setHeadOfVolunteers] = useState<HeadOfVolunteers | null>(null);
  const [showCommitteeForm, setShowCommitteeForm] = useState(false);
  const [committeeForm, setCommitteeForm] = useState({ name: "", description: "" });
  const [appointUserId, setAppointUserId] = useState("");

  const isSuperAdmin = ready && can("admin.audit.view");

  useEffect(() => {
    (async () => {
      try {
        const data = await getCommittees();
        setCommittees(data as CommitteeData[]);
      } catch (e) {
        setError(String(e));
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    if (!isSuperAdmin) return;
    listCommitteesWithHeads()
      .then((data) => {
        setHeadOfVolunteers(data.headOfVolunteers as HeadOfVolunteers | null);
      })
      .catch(() => {});
  }, [isSuperAdmin]);

  const refreshCommittees = async () => {
    const data = await getCommittees();
    setCommittees(data as CommitteeData[]);
    if (isSuperAdmin) {
      const heads = await listCommitteesWithHeads();
      setHeadOfVolunteers(heads.headOfVolunteers as HeadOfVolunteers | null);
    }
  };

  const handleExpand = async (id: string) => {
    if (expandedId === id) {
      setExpandedId(null);
      setDetail(null);
      return;
    }
    setExpandedId(id);
    setDetailLoading(true);
    try {
      const data = await getCommitteeById(id);
      setDetail(data as unknown as CommitteeDetail);
    } catch (e) {
      setError(String(e));
    } finally {
      setDetailLoading(false);
    }
  };

  const handleCreateCommittee = async () => {
    try {
      setError(null);
      await createCommitteeForSuperAdmin(committeeForm.name, committeeForm.description);
      await refreshCommittees();
      setShowCommitteeForm(false);
      setCommitteeForm({ name: "", description: "" });
    } catch (e) {
      setError(String(e));
    }
  };

  const handleDeleteCommittee = async (id: string) => {
    if (!confirm("Delete this committee?")) return;
    try {
      setError(null);
      await deleteCommitteeForSuperAdmin(id);
      await refreshCommittees();
    } catch (e) {
      setError(String(e));
    }
  };

  const handleAppointHead = async () => {
    if (!appointUserId.trim()) return;
    try {
      setError(null);
      await appointHeadOfVolunteers(appointUserId.trim());
      const data = await listCommitteesWithHeads();
      setHeadOfVolunteers(data.headOfVolunteers as HeadOfVolunteers | null);
      setAppointUserId("");
    } catch (e) {
      setError(String(e));
    }
  };

  const handleRemoveHead = async () => {
    if (!headOfVolunteers) return;
    if (!confirm("Remove Head of Volunteers?")) return;
    try {
      setError(null);
      await removeHeadOfVolunteers(headOfVolunteers.id);
      setHeadOfVolunteers(null);
    } catch (e) {
      setError(String(e));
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
      <div className="flex items-center gap-3 mb-6">
        <Eye className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-text">{t("volunteerOversightTitle")}</h1>
          <p className="text-sm text-text-muted">{t("volunteerOversightSubtitle")}</p>
        </div>
      </div>

      <div className="flex items-start gap-2 p-3 mb-6 bg-blue-50 border border-blue-200 rounded-lg text-sm text-blue-700">
        <Info className="w-4 h-4 mt-0.5 shrink-0" />
        <p>{t("oversightInfo")}</p>
      </div>

      {error && (
        <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
          <button
            onClick={() => setError(null)}
            className="ml-2 underline"
          >
            {t("dismiss")}
          </button>
        </div>
      )}

      {isSuperAdmin && (
        <div className="mb-6 space-y-4">
          <div className="bg-surface border border-border rounded-xl p-6">
            <h2 className="font-semibold text-text mb-4">Head of Volunteers</h2>
            {headOfVolunteers ? (
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-medium text-text">{headOfVolunteers.user.name ?? "N/A"}</div>
                  <div className="text-sm text-text-muted">{headOfVolunteers.user.email}</div>
                </div>
                <button
                  onClick={handleRemoveHead}
                  className="flex items-center gap-1 px-3 py-1.5 bg-red-600 text-white rounded-lg text-sm"
                >
                  <UserMinus className="w-4 h-4" /> Remove
                </button>
              </div>
            ) : (
              <div className="flex items-end gap-3">
                <div className="flex-1">
                  <label className="text-xs text-text-muted">User ID to appoint</label>
                  <input
                    type="text"
                    value={appointUserId}
                    onChange={(e) => setAppointUserId(e.target.value)}
                    placeholder="Enter user ID"
                    className="block w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm mt-1"
                  />
                </div>
                <button
                  onClick={handleAppointHead}
                  className="flex items-center gap-1 px-4 py-2 bg-primary text-white rounded-lg text-sm"
                >
                  <UserPlus className="w-4 h-4" /> Appoint
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-text">Committees Management</h2>
            <button
              onClick={() => setShowCommitteeForm(!showCommitteeForm)}
              className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm"
            >
              <Plus className="w-4 h-4" /> New Committee
            </button>
          </div>

          {showCommitteeForm && (
            <div className="bg-surface border border-border rounded-xl p-4 flex gap-3 items-end flex-wrap">
              <div className="flex-1 min-w-[200px]">
                <label className="text-xs text-text-muted">Name</label>
                <input
                  type="text"
                  value={committeeForm.name}
                  onChange={(e) => setCommitteeForm({ ...committeeForm, name: e.target.value })}
                  className="block w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm mt-1"
                />
              </div>
              <div className="flex-1 min-w-[200px]">
                <label className="text-xs text-text-muted">Description</label>
                <input
                  type="text"
                  value={committeeForm.description}
                  onChange={(e) => setCommitteeForm({ ...committeeForm, description: e.target.value })}
                  className="block w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm mt-1"
                />
              </div>
              <button onClick={handleCreateCommittee} className="px-4 py-2 bg-green-600 text-white rounded-lg text-sm">
                Create
              </button>
              <button onClick={() => setShowCommitteeForm(false)} className="px-4 py-2 border border-border rounded-lg text-sm">
                Cancel
              </button>
            </div>
          )}
        </div>
      )}

      {committees.length === 0 ? (
        <div className="text-center py-20">
          <Users className="w-12 h-12 text-text-muted mx-auto mb-3" />
          <p className="text-text-muted">{t("noCommitteesFound")}</p>
        </div>
      ) : (
        <div className="space-y-4">
          {committees.map((committee) => (
            <div
              key={committee.id}
              className="bg-surface border border-border rounded-lg overflow-hidden"
            >
              <div className="flex items-start">
                <button
                  onClick={() => handleExpand(committee.id)}
                  className="flex-1 w-full text-left p-6 hover:bg-surface-muted transition-colors"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h3 className="font-semibold text-text">{committee.name}</h3>
                      {committee.description && (
                        <p className="text-sm text-text-muted mt-1">
                          {committee.description}
                        </p>
                      )}
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4 text-sm">
                        <div>
                          <p className="text-text-muted text-xs">{t("head")}</p>
                          <p className="text-text">
                            {committee.head?.name ?? t("none")}
                          </p>
                        </div>
                        <div>
                          <p className="text-text-muted text-xs">{t("viceHead")}</p>
                          <p className="text-text">
                            {committee.viceHead?.name ?? t("none")}
                          </p>
                        </div>
                        <div>
                          <p className="text-text-muted text-xs">{t("members")}</p>
                          <p className="text-text">
                            {committee._count.members}
                          </p>
                        </div>
                        <div>
                          <p className="text-text-muted text-xs">{t("tasks")}</p>
                          <p className="text-text">
                            {committee._count.tasks}
                          </p>
                        </div>
                      </div>
                    </div>
                    <div className="ml-4 mt-1 text-text-muted">
                      {expandedId === committee.id ? (
                        <ChevronUp className="w-5 h-5" />
                      ) : (
                        <ChevronDown className="w-5 h-5" />
                      )}
                    </div>
                  </div>
                </button>
                {isSuperAdmin && (
                  <button
                    onClick={() => handleDeleteCommittee(committee.id)}
                    className="p-4 text-red-600 hover:text-red-800 self-start"
                    title="Delete committee"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              {expandedId === committee.id && (
                <div className="border-t border-border px-6 py-4 bg-surface-muted">
                  {detailLoading ? (
                    <div className="flex items-center justify-center py-6">
                      <Loader2 className="w-5 h-5 animate-spin text-primary" />
                    </div>
                  ) : detail ? (
                    <div>
                      <h4 className="text-sm font-medium text-text mb-3 flex items-center gap-2">
                        <User className="w-4 h-4" />
                        {t("membersCount", { count: detail.members.length })}
                      </h4>
                      {detail.members.length === 0 ? (
                        <p className="text-sm text-text-muted">
                          {t("noMembersYet")}
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {detail.members.map((m) => (
                            <div
                              key={m.id}
                              className="flex items-center gap-3 p-2 rounded-lg bg-surface"
                            >
                              {m.user.avatarUrl ? (
                                <img
                                  src={m.user.avatarUrl}
                                  alt=""
                                  className="w-7 h-7 rounded-full"
                                />
                              ) : (
                                <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center text-xs font-medium text-primary">
                                  {m.user.name.charAt(0).toUpperCase()}
                                </div>
                              )}
                              <div>
                                <p className="text-sm text-text font-medium">
                                  {m.user.name}
                                </p>
                                <p className="text-xs text-text-muted">
                                  {m.user.email}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : null}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
