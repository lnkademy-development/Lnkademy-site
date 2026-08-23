"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Megaphone,
  Loader2,
  Plus,
  Trash2,
  ToggleLeft,
  ToggleRight,
  Pencil,
  Calendar,
  Users,
} from "lucide-react";
import { useTranslations } from "next-intl";
import {
  listAnnouncements,
  createAnnouncement,
  updateAnnouncement,
  deleteAnnouncement,
  toggleAnnouncement,
  type AnnouncementRow,
} from "@/actions/announcements";

type AudienceType = "all_users" | "role" | "specific_users";

export default function AdminAnnouncementsPage() {
  const t = useTranslations("announcements");

  const [rows, setRows] = useState<AnnouncementRow[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);

  // Create/Edit form state
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    title: "",
    body: "",
    buttonLabel: "",
    buttonLink: "",
    startsAt: "",
    endsAt: "",
    audienceType: "all_users" as AudienceType,
    audienceRoles: [] as string[],
    audienceUserIds: "",
    enabled: true,
  });

  const load = useCallback(
    async (p: number) => {
      setLoading(true);
      setError(null);
      try {
        const res = await listAnnouncements({ page: p, pageSize: 20 });
        setRows(res.rows);
        setTotal(res.total);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to load");
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    load(page);
  }, [page, load]);

  const resetForm = () => {
    setForm({
      title: "",
      body: "",
      buttonLabel: "",
      buttonLink: "",
      startsAt: "",
      endsAt: "",
      audienceType: "all_users",
      audienceRoles: [],
      audienceUserIds: "",
      enabled: true,
    });
    setEditingId(null);
    setShowForm(false);
  };

  const startEdit = (row: AnnouncementRow) => {
    setForm({
      title: row.title,
      body: row.body,
      buttonLabel: row.buttonLabel ?? "",
      buttonLink: row.buttonLink ?? "",
      startsAt: new Date(row.startsAt).toISOString().slice(0, 16),
      endsAt: new Date(row.endsAt).toISOString().slice(0, 16),
      audienceType: row.audienceType as AudienceType,
      audienceRoles: (row.audienceRoles as string[]) ?? [],
      audienceUserIds: ((row.audienceUserIds as string[]) ?? []).join("\n"),
      enabled: row.enabled,
    });
    setEditingId(row.id);
    setShowForm(true);
  };

  const handleSave = async () => {
    setError(null);
    setProcessingId("form");
    try {
      const payload = {
        ...form,
        audienceRoles:
          form.audienceType === "role" ? form.audienceRoles : undefined,
        audienceUserIds:
          form.audienceType === "specific_users"
            ? form.audienceUserIds
                .split(/[\n,]+/)
                .map((s) => s.trim())
                .filter(Boolean)
            : undefined,
      };
      if (editingId) {
        await updateAnnouncement(editingId, payload);
      } else {
        await createAnnouncement(payload);
      }
      resetForm();
      load(page);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setProcessingId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm(t("deleteConfirm"))) return;
    setProcessingId(id);
    setError(null);
    try {
      await deleteAnnouncement(id);
      load(page);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to delete");
    } finally {
      setProcessingId(null);
    }
  };

  const handleToggle = async (id: string, enabled: boolean) => {
    setProcessingId(id);
    try {
      await toggleAnnouncement(id, enabled);
      load(page);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to toggle");
    } finally {
      setProcessingId(null);
    }
  };

  const totalPages = Math.ceil(total / 20);

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-accent/10 flex items-center justify-center">
            <Megaphone className="w-5 h-5 text-accent" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-text">{t("manageAnnouncements")}</h1>
            <p className="text-sm text-text-muted">{t("manageAnnouncementsDesc")}</p>
          </div>
        </div>
        <button
          onClick={() => {
            resetForm();
            setShowForm(true);
          }}
          className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
        >
          <Plus className="w-4 h-4" />
          {t("create")}
        </button>
      </div>

      {error && (
        <div className="p-3 bg-error/10 border border-error/20 rounded-lg text-sm text-error">
          {error}
        </div>
      )}

      {/* Create/Edit Form */}
      {showForm && (
        <div className="bg-surface border border-border rounded-xl p-6 space-y-4">
          <h2 className="text-lg font-bold text-text">
            {editingId ? t("update") : t("create")}
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-text mb-1">{t("title")}</label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                className="w-full px-3 py-2 bg-surface-muted border border-border rounded-lg text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-text mb-1">{t("buttonLabel")} (optional)</label>
              <input
                type="text"
                value={form.buttonLabel}
                onChange={(e) => setForm((f) => ({ ...f, buttonLabel: e.target.value }))}
                className="w-full px-3 py-2 bg-surface-muted border border-border rounded-lg text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary/30"
                placeholder="e.g. Learn More"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-text mb-1">{t("body")}</label>
            <textarea
              value={form.body}
              onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
              rows={3}
              className="w-full px-3 py-2 bg-surface-muted border border-border rounded-lg text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-text mb-1">{t("buttonLink")} (optional)</label>
              <input
                type="url"
                value={form.buttonLink}
                onChange={(e) => setForm((f) => ({ ...f, buttonLink: e.target.value }))}
                className="w-full px-3 py-2 bg-surface-muted border border-border rounded-lg text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary/30"
                placeholder="/courses/some-course"
              />
            </div>
            <div className="flex items-end gap-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.enabled}
                  onChange={(e) => setForm((f) => ({ ...f, enabled: e.target.checked }))}
                  className="w-4 h-4 rounded border-border text-primary focus:ring-primary/30"
                />
                <span className="text-sm font-medium text-text">{t("enabled")}</span>
              </label>
            </div>
          </div>

          {/* Schedule */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-text mb-1">
                <Calendar className="w-3.5 h-3.5 inline mr-1" />
                {t("startDate")}
              </label>
              <input
                type="datetime-local"
                value={form.startsAt}
                onChange={(e) => setForm((f) => ({ ...f, startsAt: e.target.value }))}
                className="w-full px-3 py-2 bg-surface-muted border border-border rounded-lg text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-text mb-1">
                <Calendar className="w-3.5 h-3.5 inline mr-1" />
                {t("endDate")}
              </label>
              <input
                type="datetime-local"
                value={form.endsAt}
                onChange={(e) => setForm((f) => ({ ...f, endsAt: e.target.value }))}
                className="w-full px-3 py-2 bg-surface-muted border border-border rounded-lg text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
          </div>

          {/* Audience */}
          <div>
            <label className="block text-sm font-medium text-text mb-2">
              <Users className="w-3.5 h-3.5 inline mr-1" />
              {t("audience")}
            </label>
            <p className="text-xs text-text-muted mb-2">{t("audienceHint")}</p>
            <div className="flex gap-2 mb-3">
              {([
                { value: "all_users", label: t("allUsers") },
                { value: "role", label: t("specificRoles") },
                { value: "specific_users", label: t("specificUsers") },
              ] as const).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() =>
                    setForm((f) => ({ ...f, audienceType: opt.value }))
                  }
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                    form.audienceType === opt.value
                      ? "bg-primary text-white border-primary"
                      : "bg-surface-muted text-text-muted border-border"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {form.audienceType === "role" && (
              <div className="flex flex-wrap gap-2">
                {["STUDENT", "INSTRUCTOR", "AFFILIATE", "VOLUNTEER", "ADMIN", "SUPER_ADMIN"].map(
                  (role) => (
                    <button
                      key={role}
                      type="button"
                      onClick={() =>
                        setForm((f) => ({
                          ...f,
                          audienceRoles: f.audienceRoles.includes(role)
                            ? f.audienceRoles.filter((r) => r !== role)
                            : [...f.audienceRoles, role],
                        }))
                      }
                      className={`px-3 py-1 rounded-lg text-xs font-medium border transition-colors ${
                        form.audienceRoles.includes(role)
                          ? "bg-primary text-white border-primary"
                          : "bg-surface-muted text-text-muted border-border"
                      }`}
                    >
                      {role}
                    </button>
                  )
                )}
              </div>
            )}

            {form.audienceType === "specific_users" && (
              <textarea
                value={form.audienceUserIds}
                onChange={(e) =>
                  setForm((f) => ({ ...f, audienceUserIds: e.target.value }))
                }
                rows={2}
                className="w-full px-3 py-2 bg-surface-muted border border-border rounded-lg text-sm text-text font-mono resize-none focus:outline-none focus:ring-2 focus:ring-primary/30"
                placeholder="User IDs, one per line or comma-separated"
              />
            )}
          </div>

          <p className="text-xs text-text-muted italic">{t("frequencyCapHint")}</p>

          <div className="flex gap-3">
            <button
              onClick={handleSave}
              disabled={
                processingId === "form" ||
                !form.title.trim() ||
                !form.body.trim() ||
                !form.startsAt ||
                !form.endsAt
              }
              className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors"
            >
              {processingId === "form" ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : null}
              {editingId ? t("update") : t("create")}
            </button>
            <button
              onClick={resetForm}
              className="px-4 py-2 bg-surface-muted text-text-muted rounded-lg text-sm font-medium hover:bg-surface-muted/80 transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="bg-surface border border-border rounded-xl overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="w-6 h-6 animate-spin text-primary" />
          </div>
        ) : rows.length === 0 ? (
          <div className="py-16 text-center text-text-muted text-sm">
            {t("noAnnouncements")}
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-surface-muted/50">
                <th className="text-left px-4 py-3 font-medium text-text-muted">{t("title")}</th>
                <th className="text-left px-4 py-3 font-medium text-text-muted">{t("audience")}</th>
                <th className="text-left px-4 py-3 font-medium text-text-muted">{t("startDate")}</th>
                <th className="text-left px-4 py-3 font-medium text-text-muted">{t("endDate")}</th>
                <th className="text-left px-4 py-3 font-medium text-text-muted">{t("enabled")}</th>
                <th className="text-right px-4 py-3 font-medium text-text-muted">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-b border-border/50 hover:bg-surface-muted/30">
                  <td className="px-4 py-3 font-medium text-text max-w-[200px] truncate">
                    {row.title}
                  </td>
                  <td className="px-4 py-3 text-text-muted">
                    {row.audienceType === "all_users"
                      ? t("allUsers")
                      : row.audienceType === "role"
                        ? (row.audienceRoles as string[])?.join(", ")
                        : `${(row.audienceUserIds as string[])?.length ?? 0} users`}
                  </td>
                  <td className="px-4 py-3 text-text-muted text-xs">
                    {new Date(row.startsAt).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3 text-text-muted text-xs">
                    {new Date(row.endsAt).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => handleToggle(row.id, !row.enabled)}
                      disabled={processingId === row.id}
                      className="flex items-center"
                    >
                      {row.enabled ? (
                        <ToggleRight className="w-6 h-6 text-success" />
                      ) : (
                        <ToggleLeft className="w-6 h-6 text-text-muted" />
                      )}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        onClick={() => startEdit(row)}
                        className="p-1.5 rounded-lg hover:bg-primary/10 text-text-muted hover:text-primary transition-colors"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDelete(row.id)}
                        disabled={processingId === row.id}
                        className="p-1.5 rounded-lg hover:bg-error/10 text-text-muted hover:text-error transition-colors"
                      >
                        {processingId === row.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Trash2 className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <span className="text-xs text-text-muted">
            Page {page} of {totalPages} ({total} total)
          </span>
          <div className="flex gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="px-3 py-1.5 text-xs rounded-lg border border-border text-text-muted hover:bg-surface-muted disabled:opacity-50"
            >
              Previous
            </button>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="px-3 py-1.5 text-xs rounded-lg border border-border text-text-muted hover:bg-surface-muted disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
