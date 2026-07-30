"use client";

import { useEffect, useState } from "react";
import {
  Users,
  Loader2,
  Plus,
  Edit,
  Trash2,
  CheckCircle,
  XCircle,
  UserMinus,
} from "lucide-react";
import {
  getCommittees,
  createCommittee,
  updateCommittee,
  deleteCommittee,
  removeVolunteer,
  getCommitteeById,
} from "@/actions/volunteer";
import { useTranslations } from "next-intl";

interface CommitteeData {
  id: string;
  name: string;
  description: string | null;
  headUserId: string | null;
  viceHeadUserId: string | null;
  head: { id: string; name: string; email: string } | null;
  viceHead: { id: string; name: string; email: string } | null;
  _count: { members: number; tasks: number };
  createdAt: Date;
}

export default function AdminCommitteesPage() {
  const t = useTranslations("dashboard.admin");
  const [committees, setCommittees] = useState<CommitteeData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadCommittees = async () => {
    try {
      const data = await getCommittees();
      setCommittees(data as CommitteeData[]);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCommittees();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await createCommittee({ name: newName, description: newDescription || undefined });
      setNewName("");
      setNewDescription("");
      setShowCreate(false);
      await loadCommittees();
    } catch (err) {
      setError(String(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm(t("deleteConfirmCommittee"))) return;
    try {
      await deleteCommittee({ id });
      await loadCommittees();
    } catch (err) {
      setError(String(err));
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
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-3">
          <Users className="w-8 h-8 text-primary" />
          <div>
            <h1 className="text-2xl font-bold text-text">{t("committeesTitle")}</h1>
            <p className="text-sm text-text-muted">{t("committeesSubtitle")}</p>
          </div>
        </div>
        <button
          onClick={() => setShowCreate(!showCreate)}
          className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
        >
          <Plus className="w-4 h-4" />
          {t("newCommittee")}
        </button>
      </div>

      {error && (
        <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="bg-surface border border-border rounded-lg p-6 mb-6 space-y-4"
        >
          <h3 className="font-medium text-text">{t("createCommittee")}</h3>
          <div>
            <label className="block text-sm font-medium text-text mb-1">{t("name")}</label>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              required
              minLength={2}
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-text mb-1">{t("description")}</label>
            <textarea
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              rows={2}
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
          <div className="flex gap-3">
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {submitting ? t("creating") : t("create")}
            </button>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 border border-border rounded-lg text-sm text-text-muted hover:bg-surface-muted transition-colors"
            >
              {t("cancel")}
            </button>
          </div>
        </form>
      )}

      {committees.length === 0 ? (
        <div className="text-center py-20">
          <Users className="w-12 h-12 text-text-muted mx-auto mb-3" />
          <p className="text-text-muted">{t("noCommittees")}</p>
        </div>
      ) : (
        <div className="space-y-4">
          {committees.map((committee) => (
            <div key={committee.id} className="bg-surface border border-border rounded-lg p-6">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h3 className="font-semibold text-text">{committee.name}</h3>
                  {committee.description && (
                    <p className="text-sm text-text-muted mt-1">{committee.description}</p>
                  )}
                </div>
                <button
                  onClick={() => handleDelete(committee.id)}
                  className="text-text-muted hover:text-red-500"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                <div>
                  <p className="text-text-muted text-xs">{t("head")}</p>
                  <p className="text-text">{committee.head?.name ?? t("none")}</p>
                </div>
                <div>
                  <p className="text-text-muted text-xs">{t("viceHead")}</p>
                  <p className="text-text">{committee.viceHead?.name ?? t("none")}</p>
                </div>
                <div>
                  <p className="text-text-muted text-xs">{t("members")}</p>
                  <p className="text-text">{committee._count.members}</p>
                </div>
                <div>
                  <p className="text-text-muted text-xs">{t("tasks")}</p>
                  <p className="text-text">{committee._count.tasks}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
