"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import {
  FileText,
  Loader2,
  Plus,
  Trash2,
  Pencil,
  Eye,
  EyeOff,
  Search,
} from "lucide-react";

const LOCALES = ["en", "ar"] as const;

function slugify(title: string) {
  return title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/&/g, "and")
    .replace(/@/g, "at")
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export default function AdminSitePagesPage() {
  const router = useRouter();
  const routeLocale = useLocale();
  const [locale, setLocale] = useState<string>(routeLocale === "ar" ? "ar" : "en");
  const [pages, setPages] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [showNew, setShowNew] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newSlug, setNewSlug] = useState("");
  const [creating, setCreating] = useState(false);
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { listSitePages } = await import("@/actions/site-pages");
      const data = await listSitePages(locale);
      setPages(data);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, [locale]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async () => {
    if (!newTitle.trim()) return;
    setCreating(true);
    setError(null);
    try {
      const { createSitePage } = await import("@/actions/site-pages");
      const slug = newSlug.trim() || slugify(newTitle);
      const res = await createSitePage({
        slug: slug || "untitled",
        title: newTitle.trim(),
        description: "",
        locale,
        status: "DRAFT",
        blocks: [],
      });
      setMessage("Page created.");
      setShowNew(false);
      setNewTitle("");
      setNewSlug("");
      router.push(`/dashboard/admin/site-pages/${res.id}`);
    } catch (e) {
      setError(String(e));
    } finally {
      setCreating(false);
    }
  };

  const handleTogglePublish = async (id: string, current: string) => {
    setProcessingId(id);
    try {
      const { getSitePage, updateSitePage } = await import("@/actions/site-pages");
      const page = await getSitePage(id);
      if (!page) throw new Error("Page not found");
      await updateSitePage(id, {
        slug: page.slug,
        title: page.title,
        description: page.description,
        locale: page.locale,
        status: current === "PUBLISHED" ? "DRAFT" : "PUBLISHED",
        seoTitle: page.seoTitle,
        seoDescription: page.seoDescription,
        blocks: page.blocks,
      });
      await load();
    } catch (e) {
      setError(String(e));
    } finally {
      setProcessingId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this page? This cannot be undone.")) return;
    setProcessingId(id);
    try {
      const { deleteSitePage } = await import("@/actions/site-pages");
      await deleteSitePage(id);
      await load();
    } catch (e) {
      setError(String(e));
    } finally {
      setProcessingId(null);
    }
  };

  const filtered = pages.filter(
    (p) => p.title.toLowerCase().includes(search.toLowerCase()) || p.slug.includes(search.toLowerCase())
  );

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-text flex items-center gap-2">
            <FileText className="w-6 h-6 text-primary" />
            Site Pages
          </h1>
          <p className="text-sm text-text-muted mt-1">
            CMS pages served at <code className="text-primary">/page/&#123;slug&#125;</code>.
          </p>
        </div>
        <button
          onClick={() => setShowNew((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-dark transition-colors"
        >
          <Plus className="w-4 h-4" />
          New Page
        </button>
      </div>

      <div className="flex items-center gap-1 border-b border-border">
        {LOCALES.map((l) => (
          <button
            key={l}
            onClick={() => setLocale(l)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
              locale === l
                ? "border-primary text-primary"
                : "border-transparent text-text-muted hover:text-text"
            }`}
          >
            {l.toUpperCase()}
          </button>
        ))}
      </div>

      {error && (
        <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-sm text-red-600 dark:text-red-400">
          {error}
        </div>
      )}
      {message && (
        <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-lg text-sm text-emerald-600 dark:text-emerald-400">
          {message}
        </div>
      )}

      {showNew && (
        <div className="border border-border rounded-xl bg-surface p-4 space-y-3">
          <input
            type="text"
            value={newTitle}
            onChange={(e) => {
              setNewTitle(e.target.value);
              if (!newSlug || newSlug === slugify(newTitle.slice(0, -1))) {
                setNewSlug(slugify(e.target.value));
              }
            }}
            placeholder="Page title"
            className="w-full px-3 py-2 border border-border rounded-lg bg-surface-alt text-text text-sm"
          />
          <input
            type="text"
            value={newSlug}
            onChange={(e) => setNewSlug(e.target.value)}
            placeholder="slug"
            className="w-full px-3 py-2 border border-border rounded-lg bg-surface-alt text-text text-sm"
          />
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
            <span className="text-xs text-text-muted">Locale: {locale.toUpperCase()}</span>
          </div>
        </div>
      )}

      <div className="relative max-w-xs">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search pages…"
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
            {search ? "No pages match your search." : "No pages yet. Create your first page."}
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wider text-text-muted border-b border-border">
                <th className="px-4 py-3 font-medium">Title</th>
                <th className="px-4 py-3 font-medium">Slug</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Updated</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => (
                <tr key={p.id} className="border-b border-border last:border-b-0 hover:bg-surface-muted/50">
                  <td className="px-4 py-3 text-text font-medium">{p.title}</td>
                  <td className="px-4 py-3 text-text-muted">/page/{p.slug}</td>
                  <td className="px-4 py-3">
                    <span
                      className={
                        p.status === "PUBLISHED"
                          ? "inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                          : "inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-border text-text-muted"
                      }
                    >
                      {p.status === "PUBLISHED" ? "Published" : "Draft"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-text-muted">
                    {new Date(p.updatedAt).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <Link
                        href={`/dashboard/admin/site-pages/${p.id}`}
                        className="p-2 text-text-muted hover:text-primary rounded-lg hover:bg-surface-muted"
                        title="Edit"
                      >
                        <Pencil className="w-4 h-4" />
                      </Link>
                      <Link
                        href={`/page/${p.slug}`}
                        className="p-2 text-text-muted hover:text-primary rounded-lg hover:bg-surface-muted"
                        title="View"
                      >
                        {p.status === "PUBLISHED" ? (
                          <Eye className="w-4 h-4" />
                        ) : (
                          <EyeOff className="w-4 h-4" />
                        )}
                      </Link>
                      <button
                        onClick={() => handleTogglePublish(p.id, p.status)}
                        disabled={processingId === p.id}
                        className="p-2 text-text-muted hover:text-primary rounded-lg hover:bg-surface-muted disabled:opacity-50"
                        title={p.status === "PUBLISHED" ? "Unpublish" : "Publish"}
                      >
                        {processingId === p.id ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : p.status === "PUBLISHED" ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                      <button
                        onClick={() => handleDelete(p.id)}
                        disabled={processingId === p.id}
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
        Pages are scoped per locale. Use the tabs above to manage each language.
      </p>
    </div>
  );
}
