"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Newspaper,
  Loader2,
  Plus,
  Trash2,
  Pencil,
  Star,
  Bell,
  Eye,
  EyeOff,
  Search,
  Layers,
  Tags,
  Check,
} from "lucide-react";

type Tab = "articles" | "categories" | "tags";

export default function AdminBlogPage() {
  const router = useRouter();

  const [tab, setTab] = useState<Tab>("articles");
  const [articles, setArticles] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const [showNew, setShowNew] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newSlug, setNewSlug] = useState("");
  const [creating, setCreating] = useState(false);

  const [categories, setCategories] = useState<any[]>([]);
  const [catName, setCatName] = useState("");
  const [catSlug, setCatSlug] = useState("");
  const [catOrder, setCatOrder] = useState(0);

  const [tags, setTags] = useState<any[]>([]);
  const [tagName, setTagName] = useState("");
  const [tagSlug, setTagSlug] = useState("");

  const loadArticles = useCallback(async (p: number, status: string) => {
    setLoading(true);
    setError(null);
    try {
      const { listBlogArticles } = await import("@/actions/blog");
      const data = await listBlogArticles({
        page: p,
        pageSize: 20,
        ...(status === "ALL" ? {} : { status: status as "DRAFT" | "PUBLISHED" }),
      });
      setArticles(data.articles);
      setTotal(data.total);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  const loadMeta = useCallback(async () => {
    try {
      const [{ getBlogCategories }, { getBlogTags }] = await Promise.all([
        import("@/actions/blog"),
        import("@/actions/blog"),
      ]);
      const [cats, tgs] = await Promise.all([getBlogCategories(), getBlogTags()]);
      setCategories(cats);
      setTags(tgs);
    } catch (e) {
      setError(String(e));
    }
  }, []);

  useEffect(() => {
    loadArticles(page, statusFilter);
    loadMeta();
  }, [loadArticles, loadMeta, page, statusFilter]);

  const handleCreate = async () => {
    if (!newTitle.trim()) return;
    setCreating(true);
    setError(null);
    try {
      const { createBlogArticle } = await import("@/actions/blog");
      const slug = newSlug.trim() || slugify(newTitle);
      const res = await createBlogArticle({
        slug: slug || "untitled",
        title: newTitle.trim(),
        summary: "",
        status: "DRAFT",
        featured: false,
        content: [],
        tagIds: [],
      });
      setMessage("Article created.");
      setShowNew(false);
      setNewTitle("");
      setNewSlug("");
      router.push(`/dashboard/admin/blog/${res.id}`);
    } catch (e) {
      setError(String(e));
    } finally {
      setCreating(false);
    }
  };

  const handleTogglePublish = async (id: string, current: string) => {
    setProcessingId(id);
    try {
      const { publishBlogArticle } = await import("@/actions/blog");
      const res = await publishBlogArticle(id, current !== "PUBLISHED");
      if (res.pointsAwarded) setMessage("Published. Points awarded to the linked volunteer task.");
      await loadArticles(page, statusFilter);
    } catch (e) {
      setError(String(e));
    } finally {
      setProcessingId(null);
    }
  };

  const handleToggleFeatured = async (id: string, current: boolean) => {
    setProcessingId(id);
    try {
      const { toggleBlogArticleFeatured } = await import("@/actions/blog");
      await toggleBlogArticleFeatured(id, !current);
      setMessage(current ? "Unfeatured." : "Featured. Notification sent to the author.");
      await loadArticles(page, statusFilter);
    } catch (e) {
      setError(String(e));
    } finally {
      setProcessingId(null);
    }
  };

  const handleNotify = async (id: string) => {
    setProcessingId(id);
    try {
      const { getBlogArticle, sendBlogArticleNotification } = await import("@/actions/blog");
      const article = await getBlogArticle(id);
      if (!article) throw new Error("Article not found");
      if (!article.author) throw new Error("Article has no assigned author");
      await sendBlogArticleNotification({
        articleId: id,
        recipientUserId: article.author.id,
      });
      setMessage("Notification sent to the author.");
    } catch (e) {
      setError(String(e));
    } finally {
      setProcessingId(null);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this article? This cannot be undone.")) return;
    setProcessingId(id);
    try {
      const { deleteBlogArticle } = await import("@/actions/blog");
      await deleteBlogArticle(id);
      await loadArticles(page, statusFilter);
    } catch (e) {
      setError(String(e));
    } finally {
      setProcessingId(null);
    }
  };

  const handleAddCategory = async () => {
    if (!catName.trim() || !catSlug.trim()) return;
    setError(null);
    try {
      const { createBlogCategory } = await import("@/actions/blog");
      await createBlogCategory({ name: catName.trim(), slug: catSlug.trim(), sortOrder: catOrder });
      setCatName("");
      setCatSlug("");
      setCatOrder(0);
      await loadMeta();
    } catch (e) {
      setError(String(e));
    }
  };

  const handleDeleteCategory = async (id: string) => {
    if (!confirm("Delete this category? Articles will keep their content but lose the category.")) return;
    try {
      const { deleteBlogCategory } = await import("@/actions/blog");
      await deleteBlogCategory(id);
      await loadMeta();
    } catch (e) {
      setError(String(e));
    }
  };

  const handleAddTag = async () => {
    if (!tagName.trim() || !tagSlug.trim()) return;
    setError(null);
    try {
      const { createBlogTag } = await import("@/actions/blog");
      await createBlogTag({ name: tagName.trim(), slug: tagSlug.trim() });
      setTagName("");
      setTagSlug("");
      await loadMeta();
    } catch (e) {
      setError(String(e));
    }
  };

  const handleDeleteTag = async (id: string) => {
    if (!confirm("Delete this tag?")) return;
    try {
      const { deleteBlogTag } = await import("@/actions/blog");
      await deleteBlogTag(id);
      await loadMeta();
    } catch (e) {
      setError(String(e));
    }
  };

  const filtered = articles.filter(
    (a) =>
      a.title.toLowerCase().includes(search.toLowerCase()) ||
      a.slug.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-text flex items-center gap-2">
            <Newspaper className="w-6 h-6 text-primary" />
            Blog
          </h1>
          <p className="text-sm text-text-muted mt-1">
            Articles served at <code className="text-primary">/blog/&#123;slug&#125;</code>.
          </p>
        </div>
        {tab === "articles" && (
          <button
            onClick={() => setShowNew((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-dark transition-colors"
          >
            <Plus className="w-4 h-4" />
            New Article
          </button>
        )}
      </div>

      <div className="flex items-center gap-1 border-b border-border">
        {(["articles", "categories", "tags"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
              tab === t
                ? "border-primary text-primary"
                : "border-transparent text-text-muted hover:text-text"
            }`}
          >
            {t === "articles" && <Newspaper className="w-4 h-4" />}
            {t === "categories" && <Layers className="w-4 h-4" />}
            {t === "tags" && <Tags className="w-4 h-4" />}
            {t.charAt(0).toUpperCase() + t.slice(1)}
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

      {tab === "articles" && (
        <>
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
                placeholder="Article title"
                className="w-full px-3 py-2 border border-border rounded-lg bg-surface-alt text-text text-sm"
              />
              <input
                type="text"
                value={newSlug}
                onChange={(e) => setNewSlug(e.target.value)}
                placeholder="slug (e.g. why-edtech-matters)"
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
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative max-w-xs flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search articles…"
                className="w-full pl-9 pr-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
            >
              <option value="ALL">All statuses</option>
              <option value="PUBLISHED">Published</option>
              <option value="DRAFT">Draft</option>
            </select>
          </div>

          <div className="border border-border rounded-xl bg-surface overflow-hidden">
            {loading ? (
              <div className="flex items-center justify-center py-16 text-text-muted">
                <Loader2 className="w-6 h-6 animate-spin mr-2" /> Loading…
              </div>
            ) : filtered.length === 0 ? (
              <div className="py-16 text-center text-text-muted text-sm">
                {search ? "No articles match your search." : "No articles yet. Create your first article."}
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-wider text-text-muted border-b border-border">
                    <th className="px-4 py-3 font-medium">Title</th>
                    <th className="px-4 py-3 font-medium">Author</th>
                    <th className="px-4 py-3 font-medium">Category</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">Task</th>
                    <th className="px-4 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((a) => (
                    <tr key={a.id} className="border-b border-border last:border-b-0 hover:bg-surface-muted/50">
                      <td className="px-4 py-3 text-text font-medium max-w-[260px] truncate">
                        {a.title}
                      </td>
                      <td className="px-4 py-3 text-text-muted">{a.authorName ?? "—"}</td>
                      <td className="px-4 py-3 text-text-muted">{a.categoryName ?? "—"}</td>
                      <td className="px-4 py-3">
                        <span
                          className={
                            a.status === "PUBLISHED"
                              ? "inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                              : "inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-border text-text-muted"
                          }
                        >
                          {a.status === "PUBLISHED" ? "Published" : "Draft"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-text-muted">
                        {a.taskLinked ? (
                          <span className="inline-flex items-center gap-1 text-primary">
                            <Check className="w-3.5 h-3.5" /> Linked
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <Link
                            href={`/dashboard/admin/blog/${a.id}`}
                            className="p-2 text-text-muted hover:text-primary rounded-lg hover:bg-surface-muted"
                            title="Edit"
                          >
                            <Pencil className="w-4 h-4" />
                          </Link>
                          {a.status === "PUBLISHED" && (
                            <Link
                              href={`/blog/${a.slug}`}
                              target="_blank"
                              className="p-2 text-text-muted hover:text-primary rounded-lg hover:bg-surface-muted"
                              title="View"
                            >
                              <Eye className="w-4 h-4" />
                            </Link>
                          )}
                          <button
                            onClick={() => handleToggleFeatured(a.id, a.featured)}
                            disabled={processingId === a.id}
                            className={`p-2 rounded-lg hover:bg-surface-muted disabled:opacity-50 ${
                              a.featured ? "text-amber-500" : "text-text-muted hover:text-amber-500"
                            }`}
                            title={a.featured ? "Unfeature" : "Feature"}
                          >
                            <Star className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleNotify(a.id)}
                            disabled={processingId === a.id}
                            className="p-2 text-text-muted hover:text-primary rounded-lg hover:bg-surface-muted disabled:opacity-50"
                            title="Send as notification to author"
                          >
                            <Bell className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleTogglePublish(a.id, a.status)}
                            disabled={processingId === a.id}
                            className="p-2 text-text-muted hover:text-primary rounded-lg hover:bg-surface-muted disabled:opacity-50"
                            title={a.status === "PUBLISHED" ? "Unpublish" : "Publish"}
                          >
                            {a.status === "PUBLISHED" ? (
                              <EyeOff className="w-4 h-4" />
                            ) : (
                              <Eye className="w-4 h-4" />
                            )}
                          </button>
                          <button
                            onClick={() => handleDelete(a.id)}
                            disabled={processingId === a.id}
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

          {total > 20 && (
            <div className="flex items-center justify-between">
              <span className="text-xs text-text-muted">{total} articles</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="px-3 py-1.5 rounded-lg border border-border text-sm text-text disabled:opacity-40"
                >
                  Previous
                </button>
                <span className="text-sm text-text-muted">Page {page}</span>
                <button
                  onClick={() => setPage((p) => p + 1)}
                  disabled={page * 20 >= total}
                  className="px-3 py-1.5 rounded-lg border border-border text-sm text-text disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {tab === "categories" && (
        <div className="max-w-2xl space-y-4">
          <div className="border border-border rounded-xl bg-surface p-4 grid sm:grid-cols-3 gap-2">
            <input
              type="text"
              value={catName}
              onChange={(e) => {
                setCatName(e.target.value);
                setCatSlug(slugify(e.target.value));
              }}
              placeholder="Category name"
              className="px-3 py-2 border border-border rounded-lg bg-surface-alt text-text text-sm"
            />
            <input
              type="text"
              value={catSlug}
              onChange={(e) => setCatSlug(e.target.value)}
              placeholder="slug"
              className="px-3 py-2 border border-border rounded-lg bg-surface-alt text-text text-sm"
            />
            <input
              type="number"
              value={catOrder}
              onChange={(e) => setCatOrder(Number(e.target.value) || 0)}
              placeholder="Sort order"
              className="px-3 py-2 border border-border rounded-lg bg-surface-alt text-text text-sm"
            />
            <button
              onClick={handleAddCategory}
              disabled={!catName.trim() || !catSlug.trim()}
              className="sm:col-span-3 inline-flex items-center justify-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium disabled:opacity-50"
            >
              <Plus className="w-4 h-4" /> Add category
            </button>
          </div>

          <div className="border border-border rounded-xl bg-surface overflow-hidden">
            {categories.length === 0 ? (
              <div className="py-8 text-center text-text-muted text-sm">No categories yet.</div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-wider text-text-muted border-b border-border">
                    <th className="px-4 py-3 font-medium">Name</th>
                    <th className="px-4 py-3 font-medium">Slug</th>
                    <th className="px-4 py-3 font-medium">Articles</th>
                    <th className="px-4 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {categories.map((c) => (
                    <tr key={c.id} className="border-b border-border last:border-b-0">
                      <td className="px-4 py-3 text-text font-medium">{c.name}</td>
                      <td className="px-4 py-3 text-text-muted">{c.slug}</td>
                      <td className="px-4 py-3 text-text-muted">{c._count?.articles ?? 0}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => handleDeleteCategory(c.id)}
                          className="p-2 text-text-muted hover:text-red-500 rounded-lg hover:bg-surface-muted"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {tab === "tags" && (
        <div className="max-w-2xl space-y-4">
          <div className="border border-border rounded-xl bg-surface p-4 grid sm:grid-cols-2 gap-2">
            <input
              type="text"
              value={tagName}
              onChange={(e) => {
                setTagName(e.target.value);
                setTagSlug(slugify(e.target.value));
              }}
              placeholder="Tag name"
              className="px-3 py-2 border border-border rounded-lg bg-surface-alt text-text text-sm"
            />
            <input
              type="text"
              value={tagSlug}
              onChange={(e) => setTagSlug(e.target.value)}
              placeholder="slug"
              className="px-3 py-2 border border-border rounded-lg bg-surface-alt text-text text-sm"
            />
            <button
              onClick={handleAddTag}
              disabled={!tagName.trim() || !tagSlug.trim()}
              className="sm:col-span-2 inline-flex items-center justify-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium disabled:opacity-50"
            >
              <Plus className="w-4 h-4" /> Add tag
            </button>
          </div>

          <div className="border border-border rounded-xl bg-surface overflow-hidden">
            {tags.length === 0 ? (
              <div className="py-8 text-center text-text-muted text-sm">No tags yet.</div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-wider text-text-muted border-b border-border">
                    <th className="px-4 py-3 font-medium">Name</th>
                    <th className="px-4 py-3 font-medium">Slug</th>
                    <th className="px-4 py-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {tags.map((t) => (
                    <tr key={t.id} className="border-b border-border last:border-b-0">
                      <td className="px-4 py-3 text-text font-medium">{t.name}</td>
                      <td className="px-4 py-3 text-text-muted">{t.slug}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => handleDeleteTag(t.id)}
                          className="p-2 text-text-muted hover:text-red-500 rounded-lg hover:bg-surface-muted"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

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
