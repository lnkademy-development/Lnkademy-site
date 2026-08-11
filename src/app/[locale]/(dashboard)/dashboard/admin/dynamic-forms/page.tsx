"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ClipboardList,
  Loader2,
  Plus,
  Trash2,
  Pencil,
  Eye,
  EyeOff,
  Search,
  ExternalLink,
  Inbox,
} from "lucide-react";
import { useLocale } from "next-intl";

interface FormRow {
  id: string;
  title: string;
  description: string;
  path: string;
  status: string;
  publishedAt: Date | null;
  updatedAt: Date;
  responseCount: number;
}

export default function AdminDynamicFormsPage() {
  const router = useRouter();
  const locale = useLocale();

  const [forms, setForms] = useState<FormRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [showNew, setShowNew] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newPath, setNewPath] = useState("/apply/jobs/");
  const [creating, setCreating] = useState(false);
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { listDynamicForms } = await import("@/actions/dynamic-forms");
      const data = await listDynamicForms();
      setForms(data as FormRow[]);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async () => {
    if (!newTitle.trim()) return;
    setCreating(true);
    setError(null);
    try {
      const { createDynamicForm } = await import("@/actions/dynamic-forms");
      const res = await createDynamicForm({
        title: newTitle.trim(),
        description: "",
        path: newPath.trim(),
        status: "DRAFT",
        fields: [],
      });
      router.push(`/dashboard/admin/dynamic-forms/${res.id}`);
    } catch (e) {
      setError(String(e));
    } finally {
      setCreating(false);
    }
  };

  const handleTogglePublish = async (id: string, current: string) => {
    setProcessingId(id);
    setError(null);
    try {
      const { getDynamicForm, updateDynamicForm } = await import("@/actions/dynamic-forms");
      const form = await getDynamicForm(id);
      if (!form) throw new Error("Form not found");
      await updateDynamicForm(id, {
        title: form.title,
        description: form.description,
        path: form.path,
        status: current === "PUBLISHED" ? "DRAFT" : "PUBLISHED",
        fields: form.fields,
      });
      await load();
    } catch (e) {
      setError(String(e));
    } finally {
      setProcessingId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this form and all its responses? This cannot be undone.")) return;
    setProcessingId(id);
    try {
      const { deleteDynamicForm } = await import("@/actions/dynamic-forms");
      await deleteDynamicForm(id);
      await load();
    } catch (e) {
      setError(String(e));
    } finally {
      setProcessingId(null);
    }
  };

  const filtered = forms.filter(
    (f) =>
      f.title.toLowerCase().includes(search.toLowerCase()) ||
      f.path.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-text flex items-center gap-2">
            <ClipboardList className="w-6 h-6 text-primary" />
            Dynamic Forms
          </h1>
          <p className="text-sm text-text-muted mt-1">
            Build public forms (e.g. job applications) and serve them at a custom path.
          </p>
        </div>
        <button
          onClick={() => setShowNew((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-dark transition-colors"
        >
          <Plus className="w-4 h-4" />
          New Form
        </button>
      </div>

      {error && (
        <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-sm text-red-600 dark:text-red-400">
          {error}
        </div>
      )}

      {showNew && (
        <div className="border border-border rounded-xl bg-surface p-4 space-y-3">
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Form title (e.g. Junior Software Engineer Application)"
            className="w-full px-3 py-2 border border-border rounded-lg bg-surface-alt text-text text-sm"
          />
          <input
            type="text"
            value={newPath}
            onChange={(e) => setNewPath(e.target.value)}
            placeholder="/apply/jobs/junior-swe"
            className="w-full px-3 py-2 border border-border rounded-lg bg-surface-alt text-text text-sm font-mono"
          />
          <p className="text-xs text-text-muted">
            Path must not clash with an existing application route (e.g. /courses, /apply/instructor).
          </p>
          <div className="flex items-center gap-2">
            <button
              onClick={handleCreate}
              disabled={creating || !newTitle.trim()}
              className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium disabled:opacity-50"
            >
              {creating && <Loader2 className="w-4 h-4 animate-spin" />}
              Create & Edit
            </button>
            <button
              onClick={() => setShowNew(false)}
              className="px-4 py-2 text-sm text-text-muted hover:text-text rounded-lg"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className="relative max-w-xs">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search forms…"
          className="w-full pl-9 pr-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
        />
      </div>

      <div className="border border-border rounded-xl bg-surface overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-text-muted">
            <Loader2 className="w-6 h-6 animate-spin mr-2" /> Loading…
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center text-text-muted text-sm">
            {search ? "No forms match your search." : "No forms yet. Create your first form."}
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wider text-text-muted border-b border-border">
                <th className="px-4 py-3 font-medium">Title</th>
                <th className="px-4 py-3 font-medium">Path</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Responses</th>
                <th className="px-4 py-3 font-medium">Updated</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((f) => (
                <tr key={f.id} className="border-b border-border last:border-b-0 hover:bg-surface-muted/50">
                  <td className="px-4 py-3 text-text font-medium">{f.title}</td>
                  <td className="px-4 py-3 text-text-muted font-mono">{f.path}</td>
                  <td className="px-4 py-3">
                    <span
                      className={
                        f.status === "PUBLISHED"
                          ? "inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                          : "inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-border text-text-muted"
                      }
                    >
                      {f.status === "PUBLISHED" ? "Published" : "Draft"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-text-muted">{f.responseCount}</td>
                  <td className="px-4 py-3 text-text-muted">
                    {new Date(f.updatedAt).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <Link
                        href={`/dashboard/admin/dynamic-forms/${f.id}`}
                        className="p-2 text-text-muted hover:text-primary rounded-lg hover:bg-surface-muted"
                        title="Edit"
                      >
                        <Pencil className="w-4 h-4" />
                      </Link>
                      <Link
                        href={`/dashboard/admin/dynamic-forms/${f.id}/responses`}
                        className="p-2 text-text-muted hover:text-primary rounded-lg hover:bg-surface-muted"
                        title="Responses"
                      >
                        <Inbox className="w-4 h-4" />
                      </Link>
                      <Link
                        href={`/${locale}${f.path}`}
                        target="_blank"
                        className="p-2 text-text-muted hover:text-primary rounded-lg hover:bg-surface-muted"
                        title="View live"
                      >
                        {f.status === "PUBLISHED" ? (
                          <ExternalLink className="w-4 h-4" />
                        ) : (
                          <EyeOff className="w-4 h-4" />
                        )}
                      </Link>
                      <button
                        onClick={() => handleTogglePublish(f.id, f.status)}
                        disabled={processingId === f.id}
                        className="p-2 text-text-muted hover:text-primary rounded-lg hover:bg-surface-muted disabled:opacity-50"
                        title={f.status === "PUBLISHED" ? "Unpublish" : "Publish"}
                      >
                        {processingId === f.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : f.status === "PUBLISHED" ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                      <button
                        onClick={() => handleDelete(f.id)}
                        disabled={processingId === f.id}
                        className="p-2 text-text-muted hover:text-red-500 rounded-lg hover:bg-surface-muted disabled:opacity-50"
                        title="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <p className="text-xs text-text-muted">
        Published forms go live immediately at their path. Paths are validated against existing
        application routes at save time.
      </p>
    </div>
  );
}
