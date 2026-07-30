"use client";

import { useEffect, useState } from "react";
import {
  Users,
  Loader2,
  UserPlus,
  UserMinus,
  Mail,
} from "lucide-react";
import { listAssistants, appointAssistant, revokeAssistant } from "@/actions/instructor";
import { useTranslations } from "next-intl";

interface AssistantAssignment {
  id: string;
  userId: string;
  scopeId: string | null;
  grantedAt: Date;
  notes: string | null;
  user: {
    id: string;
    name: string;
    email: string;
    username: string;
    avatarUrl: string | null;
  };
}

interface Course {
  id: string;
  title: string;
}

interface AssistantsData {
  assignments: AssistantAssignment[];
  courses: Course[];
}

export default function InstructorAssistantsPage() {
  const t = useTranslations("dashboard.instructor");
  const [data, setData] = useState<AssistantsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showAddForm, setShowAddForm] = useState(false);
  const [addUserId, setAddUserId] = useState("");
  const [addCourseId, setAddCourseId] = useState("");
  const [addNotes, setAddNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    try {
      const result = await listAssistants();
      setData(result as AssistantsData);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAppoint = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await appointAssistant({
        userId: addUserId,
        courseId: addCourseId,
        notes: addNotes || undefined,
      });
      setAddUserId("");
      setAddCourseId("");
      setAddNotes("");
      setShowAddForm(false);
      await loadData();
    } catch (err) {
      setError(String(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRevoke = async (assignmentId: string) => {
    if (!confirm(t("revokeConfirm"))) return;
    try {
      await revokeAssistant({ roleAssignmentId: assignmentId });
      await loadData();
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

  if (error) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <p className="text-text-muted">{error}</p>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-3">
          <Users className="w-8 h-8 text-primary" />
          <div>
            <h1 className="text-2xl font-bold text-text">{t("courseAssistants")}</h1>
            <p className="text-sm text-text-muted">
              {t("manageAssistants")}
            </p>
          </div>
        </div>
        <button
          onClick={() => setShowAddForm(!showAddForm)}
          className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
        >
          <UserPlus className="w-4 h-4" />
          {t("addAssistant")}
        </button>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleAppoint}
          className="bg-surface border border-border rounded-lg p-6 mb-6 space-y-4"
        >
          <h3 className="font-medium text-text">{t("appointNewAssistant")}</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-text mb-1">{t("userId")}</label>
              <input
                type="text"
                value={addUserId}
                onChange={(e) => setAddUserId(e.target.value)}
                required
                className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                placeholder={t("userIdPlaceholder")}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-text mb-1">{t("course")}</label>
              <select
                value={addCourseId}
                onChange={(e) => setAddCourseId(e.target.value)}
                required
                className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="">{t("selectCourse")}</option>
                {data?.courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-text mb-1">{t("notesOptional")}</label>
            <input
              type="text"
              value={addNotes}
              onChange={(e) => setAddNotes(e.target.value)}
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              placeholder={t("notesPlaceholder")}
            />
          </div>
          <div className="flex gap-3">
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {submitting ? t("appointing") : t("appoint")}
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 border border-border rounded-lg text-sm text-text-muted hover:bg-surface-muted transition-colors"
            >
              {t("cancel")}
            </button>
          </div>
        </form>
      )}

      {data?.assignments.length === 0 ? (
        <div className="text-center py-20">
          <Users className="w-12 h-12 text-text-muted mx-auto mb-3" />
          <p className="text-text-muted">{t("noAssistants")}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {data?.assignments.map((assignment) => (
            <div
              key={assignment.id}
              className="bg-surface border border-border rounded-lg p-4 flex items-center gap-4"
            >
              <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                <span className="text-sm font-medium text-primary">
                  {assignment.user.name?.charAt(0)?.toUpperCase() ?? "?"}
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-text">{assignment.user.name}</p>
                <div className="flex items-center gap-3 text-xs text-text-muted">
                  <span className="flex items-center gap-1">
                    <Mail className="w-3 h-3" />
                    {assignment.user.email}
                  </span>
                  <span>
                    {data.courses.find((c) => c.id === assignment.scopeId)?.title ?? t("unknownCourse")}
                  </span>
                </div>
                {assignment.notes && (
                  <p className="text-xs text-text-muted mt-1">{assignment.notes}</p>
                )}
              </div>
              <button
                onClick={() => handleRevoke(assignment.id)}
                className="flex items-center gap-2 px-3 py-2 border border-red-200 text-red-600 rounded-lg text-sm hover:bg-red-50 transition-colors"
              >
                <UserMinus className="w-4 h-4" />
                {t("revoke")}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
