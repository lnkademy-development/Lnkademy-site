"use client";

import { useState, useEffect } from "react";
import {
  listCommitteesWithHeads,
  appointHeadOfVolunteers,
  removeHeadOfVolunteers,
  createCommitteeForSuperAdmin,
  deleteCommitteeForSuperAdmin,
} from "@/actions/super-admin";
import { Plus, Trash2, UserPlus, UserMinus } from "lucide-react";

interface Committee {
  id: string;
  name: string;
  description: string | null;
  head: { id: string; name: string; email: string } | null;
  viceHead: { id: string; name: string; email: string } | null;
  _count: { members: number; tasks: number };
}

interface HeadOfVolunteers {
  id: string;
  userId: string;
  user: { id: string; name: string; email: string };
}

export default function VolunteerOversightPage() {
  const [committees, setCommittees] = useState<Committee[]>([]);
  const [headOfVolunteers, setHeadOfVolunteers] = useState<HeadOfVolunteers | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showCommitteeForm, setShowCommitteeForm] = useState(false);
  const [committeeForm, setCommitteeForm] = useState({ name: "", description: "" });
  const [appointUserId, setAppointUserId] = useState("");

  useEffect(() => {
    listCommitteesWithHeads().then((data) => {
      setCommittees(data.committees as Committee[]);
      setHeadOfVolunteers(data.headOfVolunteers as HeadOfVolunteers | null);
      setLoading(false);
    });
  }, []);

  const handleCreateCommittee = async () => {
    try {
      setError("");
      await createCommitteeForSuperAdmin(committeeForm.name, committeeForm.description);
      const data = await listCommitteesWithHeads();
      setCommittees(data.committees as Committee[]);
      setShowCommitteeForm(false);
      setCommitteeForm({ name: "", description: "" });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    }
  };

  const handleDeleteCommittee = async (id: string) => {
    if (!confirm("Delete this committee?")) return;
    try {
      setError("");
      await deleteCommitteeForSuperAdmin(id);
      setCommittees(committees.filter((c) => c.id !== id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    }
  };

  const handleAppointHead = async () => {
    if (!appointUserId.trim()) return;
    try {
      setError("");
      await appointHeadOfVolunteers(appointUserId.trim());
      const data = await listCommitteesWithHeads();
      setHeadOfVolunteers(data.headOfVolunteers as HeadOfVolunteers | null);
      setAppointUserId("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    }
  };

  const handleRemoveHead = async () => {
    if (!headOfVolunteers) return;
    if (!confirm("Remove Head of Volunteers?")) return;
    try {
      setError("");
      await removeHeadOfVolunteers(headOfVolunteers.id);
      setHeadOfVolunteers(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    }
  };

  if (loading) return <div className="text-center py-8 text-text-muted">Loading...</div>;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-text">Volunteer Oversight</h1>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm">{error}</div>
      )}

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
              className="flex items-center gap-1 px-4 py-2 bg-purple-600 text-white rounded-lg text-sm"
            >
              <UserPlus className="w-4 h-4" /> Appoint
            </button>
          </div>
        )}
      </div>

      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold text-text">Committees</h2>
          <button
            onClick={() => setShowCommitteeForm(!showCommitteeForm)}
            className="flex items-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg text-sm"
          >
            <Plus className="w-4 h-4" /> New Committee
          </button>
        </div>

        {showCommitteeForm && (
          <div className="bg-surface border border-border rounded-xl p-4 mb-4 flex gap-3 items-end">
            <div className="flex-1">
              <label className="text-xs text-text-muted">Name</label>
              <input
                type="text"
                value={committeeForm.name}
                onChange={(e) => setCommitteeForm({ ...committeeForm, name: e.target.value })}
                className="block w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm mt-1"
              />
            </div>
            <div className="flex-1">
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
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {committees.map((c) => (
            <div key={c.id} className="bg-surface border border-border rounded-xl p-4">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-medium text-text">{c.name}</h3>
                  {c.description && <p className="text-xs text-text-muted mt-1">{c.description}</p>}
                </div>
                <button
                  onClick={() => handleDeleteCommittee(c.id)}
                  className="text-red-600 hover:text-red-800"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <div className="mt-3 space-y-1 text-xs text-text-muted">
                <div>Head: {c.head?.name ?? "None"}</div>
                <div>Vice Head: {c.viceHead?.name ?? "None"}</div>
                <div>Members: {c._count.members} | Tasks: {c._count.tasks}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
