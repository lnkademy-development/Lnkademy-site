"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Save,
  Loader2,
  Plus,
  Trash2,
  GripVertical,
  Type,
  AlignLeft,
  Image,
  List,
  MousePointerClick,
  Search,
} from "lucide-react";
import { DragDropContext, Droppable, Draggable, type DropResult } from "@hello-pangea/dnd";

type BlockType = "heading" | "paragraph" | "image" | "list" | "cta";

interface Block {
  id: string;
  type: BlockType;
  text?: string;
  url?: string;
  alt?: string;
  caption?: string;
  items?: string[];
  label?: string;
  href?: string;
}

const BLOCK_TYPES: { type: BlockType; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { type: "heading", label: "Heading", icon: Type },
  { type: "paragraph", label: "Paragraph", icon: AlignLeft },
  { type: "image", label: "Image", icon: Image },
  { type: "list", label: "List", icon: List },
  { type: "cta", label: "Button", icon: MousePointerClick },
];

function emptyBlock(type: BlockType): Block {
  switch (type) {
    case "heading":
      return { id: crypto.randomUUID(), type, text: "New heading" };
    case "paragraph":
      return { id: crypto.randomUUID(), type, text: "" };
    case "image":
      return { id: crypto.randomUUID(), type, url: "" };
    case "list":
      return { id: crypto.randomUUID(), type, items: [""] };
    case "cta":
      return { id: crypto.randomUUID(), type, label: "Get started", href: "/" };
  }
}

function toServerBlock(b: Block) {
  switch (b.type) {
    case "heading":
      return { id: b.id, type: b.type, text: b.text ?? "" };
    case "paragraph":
      return { id: b.id, type: b.type, text: b.text ?? "" };
    case "image":
      return {
        id: b.id,
        type: b.type,
        url: b.url ?? "",
        alt: b.alt?.trim() ? b.alt : undefined,
        caption: b.caption?.trim() ? b.caption : undefined,
      };
    case "list":
      return { id: b.id, type: b.type, items: (b.items ?? []).filter((i) => i.trim() !== "") };
    case "cta":
      return { id: b.id, type: b.type, label: b.label ?? "", href: b.href ?? "" };
  }
}

function fromServerBlock(b: any): Block {
  const base = { id: b.id, type: b.type as BlockType };
  switch (b.type) {
    case "heading":
      return { ...base, text: b.text ?? "" };
    case "paragraph":
      return { ...base, text: b.text ?? "" };
    case "image":
      return { ...base, url: b.url ?? "", alt: b.alt ?? "", caption: b.caption ?? "" };
    case "list":
      return { ...base, items: Array.isArray(b.items) ? b.items : [""] };
    case "cta":
      return { ...base, label: b.label ?? "", href: b.href ?? "" };
    default:
      return base;
  }
}

interface AuthorOption {
  id: string;
  name: string;
  email: string;
}

export default function AdminBlogArticleEditor() {
  const params = useParams<{ id: string }>();
  const router = useRouter();

  const [slug, setSlug] = useState("");
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [coverImageUrl, setCoverImageUrl] = useState("");
  const [seoTitle, setSeoTitle] = useState("");
  const [seoDescription, setSeoDescription] = useState("");
  const [status, setStatus] = useState<"DRAFT" | "PUBLISHED">("DRAFT");
  const [featured, setFeatured] = useState(false);
  const [categoryId, setCategoryId] = useState("");
  const [tagIds, setTagIds] = useState<string[]>([]);
  const [authorId, setAuthorId] = useState("");
  const [taskId, setTaskId] = useState("");
  const [taskInfo, setTaskInfo] = useState<string | null>(null);
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [tags, setTags] = useState<any[]>([]);

  const [authorSearch, setAuthorSearch] = useState("");
  const [authorOptions, setAuthorOptions] = useState<AuthorOption[]>([]);
  const [authorName, setAuthorName] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const [{ getBlogArticle }, { getBlogCategories, getBlogTags }] = await Promise.all([
          import("@/actions/blog"),
          import("@/actions/blog"),
        ]);
        const [article, cats, tgs] = await Promise.all([
          getBlogArticle(params.id),
          getBlogCategories(),
          getBlogTags(),
        ]);
        if (!article) {
          setError("Article not found");
          setLoading(false);
          return;
        }
        setSlug(article.slug);
        setTitle(article.title);
        setSummary(article.summary ?? "");
        setCoverImageUrl(article.coverImageUrl ?? "");
        setSeoTitle(article.seoTitle ?? "");
        setSeoDescription(article.seoDescription ?? "");
        setStatus(article.status as "DRAFT" | "PUBLISHED");
        setFeatured(article.featured);
        setCategoryId(article.categoryId ?? "");
        setTagIds(article.tagIds ?? []);
        setAuthorId(article.authorId ?? "");
        setAuthorName(article.author?.name ?? "");
        setTaskId(article.taskId ?? "");
        setTaskInfo(
          article.task
            ? `Task "${article.task.title}" (${article.task.pointValue} pts, ${article.task.status})`
            : null
        );
        setBlocks((article.content as any[]).map(fromServerBlock));
        setCategories(cats);
        setTags(tgs);
      } catch (e) {
        setError(String(e));
      } finally {
        setLoading(false);
      }
    })();
  }, [params.id]);

  useEffect(() => {
    if (!authorSearch.trim()) {
      setAuthorOptions([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const { searchBlogAuthors } = await import("@/actions/blog");
        setAuthorOptions(await searchBlogAuthors(authorSearch, 10));
      } catch {
        setAuthorOptions([]);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [authorSearch]);

  const updateBlock = useCallback((id: string, patch: Partial<Block>) => {
    setBlocks((prev) => prev.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  }, []);

  const addBlock = useCallback((type: BlockType) => {
    setBlocks((prev) => [...prev, emptyBlock(type)]);
  }, []);

  const removeBlock = useCallback((id: string) => {
    setBlocks((prev) => prev.filter((b) => b.id !== id));
  }, []);

  const onDragEnd = useCallback((result: DropResult) => {
    const dest = result.destination;
    if (!dest || result.source.index === dest.index) return;
    setBlocks((prev) => {
      const next = [...prev];
      const [moved] = next.splice(result.source.index, 1);
      next.splice(dest.index, 0, moved);
      return next;
    });
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setSaved(false);
    setError(null);
    try {
      const { updateBlogArticle } = await import("@/actions/blog");
      const result = await updateBlogArticle(params.id, {
        slug: slug.trim() || "untitled",
        title: title.trim(),
        summary: summary.trim(),
        coverImageUrl: coverImageUrl.trim() || null,
        content: blocks.map(toServerBlock) as any,
        categoryId: categoryId || null,
        tagIds,
        authorId: authorId || null,
        taskId: taskId.trim() || null,
        status,
        featured,
        seoTitle: seoTitle.trim() || null,
        seoDescription: seoDescription.trim() || null,
      });
      setSlug(result.slug);
      setStatus(result.status);
      setSaved(true);
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center text-text-muted">
        <Loader2 className="w-6 h-6 animate-spin mr-2" /> Loading…
      </div>
    );
  }

  const toggleTag = (tagId: string) => {
    setTagIds((prev) => (prev.includes(tagId) ? prev.filter((t) => t !== tagId) : [...prev, tagId]));
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push("/dashboard/admin/blog")}
            className="p-2 text-text-muted hover:text-text rounded-lg hover:bg-surface-muted"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-text">Edit article</h1>
            <p className="text-xs text-text-muted">
              /blog/{slug} · {status === "PUBLISHED" ? "Published" : "Draft"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {status === "PUBLISHED" && (
            <Link
              href={`/blog/${slug}`}
              target="_blank"
              className="px-4 py-2 text-sm font-medium text-primary border border-primary/40 rounded-lg hover:bg-primary/5"
            >
              View live
            </Link>
          )}
          <button
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-dark transition-colors disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Save
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-sm text-red-600 dark:text-red-400">
          {error}
        </div>
      )}
      {saved && (
        <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-lg text-sm text-emerald-600 dark:text-emerald-400">
          Saved.
        </div>
      )}

      {/* Basic fields */}
      <div className="grid md:grid-cols-2 gap-4 border border-border rounded-xl bg-surface p-4">
        <label className="block md:col-span-2">
          <span className="text-xs font-medium text-text-muted uppercase tracking-wider">Title</span>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="mt-1 w-full px-3 py-2 border border-border rounded-lg bg-surface-alt text-text text-sm"
          />
        </label>
        <label className="block">
          <span className="text-xs font-medium text-text-muted uppercase tracking-wider">Slug</span>
          <input
            type="text"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            className="mt-1 w-full px-3 py-2 border border-border rounded-lg bg-surface-alt text-text text-sm"
          />
        </label>
        <label className="block">
          <span className="text-xs font-medium text-text-muted uppercase tracking-wider">Cover image URL</span>
          <input
            type="text"
            value={coverImageUrl}
            onChange={(e) => setCoverImageUrl(e.target.value)}
            placeholder="https://…"
            className="mt-1 w-full px-3 py-2 border border-border rounded-lg bg-surface-alt text-text text-sm"
          />
        </label>
        <label className="block md:col-span-2">
          <span className="text-xs font-medium text-text-muted uppercase tracking-wider">Summary</span>
          <input
            type="text"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Short summary shown on the blog listing"
            className="mt-1 w-full px-3 py-2 border border-border rounded-lg bg-surface-alt text-text text-sm"
          />
        </label>

        <label className="block">
          <span className="text-xs font-medium text-text-muted uppercase tracking-wider">Category</span>
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="mt-1 w-full px-3 py-2 border border-border rounded-lg bg-surface-alt text-text text-sm"
          >
            <option value="">None</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="text-xs font-medium text-text-muted uppercase tracking-wider">
            Linked volunteer task ID (optional)
          </span>
          <input
            type="text"
            value={taskId}
            onChange={(e) => setTaskId(e.target.value)}
            placeholder="taskId — publishing awards its points"
            className="mt-1 w-full px-3 py-2 border border-border rounded-lg bg-surface-alt text-text text-sm"
          />
          {taskInfo && <span className="block text-xs text-text-muted mt-1">{taskInfo}</span>}
        </label>

        <div className="md:col-span-2 space-y-3">
          <span className="text-xs font-medium text-text-muted uppercase tracking-wider">Author</span>
          <div className="relative">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={authorSearch}
                onChange={(e) => setAuthorSearch(e.target.value)}
                placeholder="Search users by name or email…"
                className="flex-1 px-3 py-2 border border-border rounded-lg bg-surface-alt text-text text-sm"
              />
              <Search className="w-4 h-4 text-text-muted" />
            </div>
            {authorOptions.length > 0 && (
              <div className="absolute z-10 mt-1 w-full border border-border rounded-lg bg-surface shadow-lg max-h-56 overflow-auto">
                {authorOptions.map((u) => (
                  <button
                    key={u.id}
                    onClick={() => {
                      setAuthorId(u.id);
                      setAuthorName(u.name);
                      setAuthorSearch("");
                      setAuthorOptions([]);
                    }}
                    className="w-full text-left px-3 py-2 text-sm text-text hover:bg-surface-muted"
                  >
                    {u.name}
                    <span className="block text-xs text-text-muted">{u.email}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <span className="text-sm text-text">
            {authorName
              ? `Author: ${authorName}`
              : "No author assigned — publishing a task-linked article credits the volunteer automatically."}
          </span>
        </div>

        <label className="block md:col-span-2 flex items-center justify-between border border-border rounded-lg px-4 py-3 bg-surface-alt">
          <span className="text-sm text-text">
            {status === "PUBLISHED" ? "Published" : "Draft"}
            <span className="block text-xs text-text-muted mt-0.5">
              Draft articles are hidden from the public blog.
            </span>
          </span>
          <button
            onClick={() => setStatus((s) => (s === "PUBLISHED" ? "DRAFT" : "PUBLISHED"))}
            className={`relative w-12 h-6 rounded-full transition-colors ${
              status === "PUBLISHED" ? "bg-primary" : "bg-border"
            }`}
            aria-label="Toggle publish"
          >
            <span
              className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all ${
                status === "PUBLISHED" ? "left-6" : "left-0.5"
              }`}
            />
          </button>
        </label>

        <label className="block md:col-span-2 flex items-center justify-between border border-border rounded-lg px-4 py-3 bg-surface-alt">
          <span className="text-sm text-text">
            Featured
            <span className="block text-xs text-text-muted mt-0.5">
              Featured articles are highlighted on the blog and notify the author.
            </span>
          </span>
          <button
            onClick={() => setFeatured((f) => !f)}
            className={`relative w-12 h-6 rounded-full transition-colors ${
              featured ? "bg-amber-500" : "bg-border"
            }`}
            aria-label="Toggle featured"
          >
            <span
              className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-all ${
                featured ? "left-6" : "left-0.5"
              }`}
            />
          </button>
        </label>

        <div className="md:col-span-2">
          <span className="text-xs font-medium text-text-muted uppercase tracking-wider">Tags</span>
          {tags.length === 0 ? (
            <p className="text-sm text-text-muted mt-1">
              No tags yet — add them from the Blog admin &gt; Tags tab.
            </p>
          ) : (
            <div className="flex flex-wrap gap-2 mt-1">
              {tags.map((t) => (
                <button
                  key={t.id}
                  onClick={() => toggleTag(t.id)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                    tagIds.includes(t.id)
                      ? "bg-primary text-white border-primary"
                      : "bg-surface-alt text-text-muted border-border hover:text-text"
                  }`}
                >
                  {t.name}
                </button>
              ))}
            </div>
          )}
        </div>

        <label className="block">
          <span className="text-xs font-medium text-text-muted uppercase tracking-wider">SEO title</span>
          <input
            type="text"
            value={seoTitle}
            onChange={(e) => setSeoTitle(e.target.value)}
            className="mt-1 w-full px-3 py-2 border border-border rounded-lg bg-surface-alt text-text text-sm"
          />
        </label>
        <label className="block">
          <span className="text-xs font-medium text-text-muted uppercase tracking-wider">SEO description</span>
          <input
            type="text"
            value={seoDescription}
            onChange={(e) => setSeoDescription(e.target.value)}
            className="mt-1 w-full px-3 py-2 border border-border rounded-lg bg-surface-alt text-text text-sm"
          />
        </label>
      </div>

      {/* Blocks */}
      <div className="border border-border rounded-xl bg-surface p-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-text">Content blocks</h2>
          <div className="flex flex-wrap items-center gap-1">
            {BLOCK_TYPES.map((bt) => (
              <button
                key={bt.type}
                onClick={() => addBlock(bt.type)}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-text-muted border border-border rounded-lg hover:bg-surface-muted hover:text-text"
              >
                <bt.icon className="w-3.5 h-3.5" />
                {bt.label}
              </button>
            ))}
          </div>
        </div>

        <DragDropContext onDragEnd={onDragEnd}>
          <Droppable droppableId="article-blocks">
            {(provided) => (
              <div {...provided.droppableProps} ref={provided.innerRef} className="space-y-3">
                {blocks.length === 0 && (
                  <p className="py-8 text-center text-sm text-text-muted">
                    No blocks yet — add a heading, paragraph, image, list, or button above.
                  </p>
                )}
                {blocks.map((block, index) => (
                  <Draggable key={block.id} draggableId={block.id} index={index}>
                    {(provided) => (
                      <div
                        ref={provided.innerRef}
                        {...provided.draggableProps}
                        className="border border-border rounded-lg bg-surface-alt p-3"
                      >
                        <div className="flex items-center gap-2 mb-2">
                          <span {...provided.dragHandleProps} className="text-text-muted cursor-grab">
                            <GripVertical className="w-4 h-4" />
                          </span>
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-primary/10 text-primary uppercase">
                            {block.type}
                          </span>
                          <div className="flex-1" />
                          <button
                            onClick={() => removeBlock(block.id)}
                            className="p-1.5 text-text-muted hover:text-red-500 rounded-lg hover:bg-surface"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        {block.type === "heading" && (
                          <input
                            type="text"
                            value={block.text ?? ""}
                            onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                            placeholder="Heading text"
                            className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
                          />
                        )}

                        {block.type === "paragraph" && (
                          <textarea
                            value={block.text ?? ""}
                            onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                            placeholder="Paragraph text"
                            rows={4}
                            className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm resize-y"
                          />
                        )}

                        {block.type === "image" && (
                          <div className="space-y-2">
                            <input
                              type="text"
                              value={block.url ?? ""}
                              onChange={(e) => updateBlock(block.id, { url: e.target.value })}
                              placeholder="Image URL"
                              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
                            />
                            <input
                              type="text"
                              value={block.alt ?? ""}
                              onChange={(e) => updateBlock(block.id, { alt: e.target.value })}
                              placeholder="Alt text"
                              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
                            />
                            <input
                              type="text"
                              value={block.caption ?? ""}
                              onChange={(e) => updateBlock(block.id, { caption: e.target.value })}
                              placeholder="Caption (optional)"
                              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
                            />
                          </div>
                        )}

                        {block.type === "list" && (
                          <div className="space-y-2">
                            {(block.items ?? [""]).map((item, i) => (
                              <div key={i} className="flex items-center gap-2">
                                <input
                                  type="text"
                                  value={item}
                                  onChange={(e) => {
                                    const items = [...(block.items ?? [""])];
                                    items[i] = e.target.value;
                                    updateBlock(block.id, { items });
                                  }}
                                  placeholder={`Item ${i + 1}`}
                                  className="flex-1 px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
                                />
                                <button
                                  onClick={() => {
                                    const items = (block.items ?? [""]).filter((_, j) => j !== i);
                                    updateBlock(block.id, { items: items.length ? items : [""] });
                                  }}
                                  className="p-1.5 text-text-muted hover:text-red-500 rounded-lg hover:bg-surface"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            ))}
                            <button
                              onClick={() =>
                                updateBlock(block.id, { items: [...(block.items ?? [""]), ""] })
                              }
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-text-muted border border-border rounded-lg hover:bg-surface hover:text-text"
                            >
                              <Plus className="w-3.5 h-3.5" /> Add item
                            </button>
                          </div>
                        )}

                        {block.type === "cta" && (
                          <div className="grid sm:grid-cols-2 gap-2">
                            <input
                              type="text"
                              value={block.label ?? ""}
                              onChange={(e) => updateBlock(block.id, { label: e.target.value })}
                              placeholder="Button label"
                              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
                            />
                            <input
                              type="text"
                              value={block.href ?? ""}
                              onChange={(e) => updateBlock(block.id, { href: e.target.value })}
                              placeholder="/link or https://…"
                              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </Draggable>
                ))}
                {provided.placeholder}
              </div>
            )}
          </Droppable>
        </DragDropContext>
      </div>
    </div>
  );
}
