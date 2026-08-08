"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Send,
  Loader2,
  Plus,
  Trash2,
  ChevronUp,
  ChevronDown,
  Mail,
  Type,
  AlignLeft,
  Image as ImageIcon,
  List,
  MousePointerClick,
  CheckCircle2,
  Users,
} from "lucide-react";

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

type SegmentType = "all_users" | "newsletter_subscribers" | "course_students" | "category_interest" | "ml_recommended" | "hub_instructors";

const BLOCK_TYPES: { type: BlockType; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { type: "heading", label: "Heading", icon: Type },
  { type: "paragraph", label: "Paragraph", icon: AlignLeft },
  { type: "image", label: "Image", icon: ImageIcon },
  { type: "list", label: "List", icon: List },
  { type: "cta", label: "Button", icon: MousePointerClick },
];

const SEGMENT_TYPES: { type: SegmentType; label: string }[] = [
  { type: "all_users", label: "All users" },
  { type: "newsletter_subscribers", label: "Newsletter subscribers" },
  { type: "course_students", label: "Course students" },
  { type: "category_interest", label: "Category interest" },
  { type: "ml_recommended", label: "ML recommended" },
  { type: "hub_instructors", label: "Hub instructors" },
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

function buildSegment(
  type: SegmentType,
  courseId: string,
  categoryId: string
): any {
  switch (type) {
    case "course_students":
      return { type, courseId };
    case "category_interest":
      return { type, categoryId };
    case "ml_recommended":
      return { type, courseId };
    default:
      return { type };
  }
}

function segmentLabel(segment: any, options: EmailCampaignOptions): string {
  if (!segment) return "—";
  switch (segment.type) {
    case "all_users":
      return "All users";
    case "newsletter_subscribers":
      return "Newsletter subscribers";
    case "course_students": {
      const c = options.courses.find((x) => x.id === segment.courseId);
      return `Course students · ${c?.title ?? segment.courseId}`;
    }
    case "category_interest": {
      const cat = options.categories.find((x) => x.id === segment.categoryId);
      return `Category interest · ${cat?.name ?? segment.categoryId}`;
    }
    case "ml_recommended": {
      const c = options.courses.find((x) => x.id === segment.courseId);
      return `ML recommended · ${c?.title ?? segment.courseId}`;
    }
    case "hub_instructors":
      return "Hub instructors";
    default:
      return segment.type;
  }
}

function statusBadge(status: string) {
  const map: Record<string, string> = {
    QUEUED: "bg-amber-500/10 text-amber-600 dark:text-amber-400",
    PROCESSING: "bg-sky-500/10 text-sky-600 dark:text-sky-400",
    SENT: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    PARTIAL: "bg-orange-500/10 text-orange-600 dark:text-orange-400",
    FAILED: "bg-red-500/10 text-red-600 dark:text-red-400",
  };
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
        map[status] ?? "bg-border text-text-muted"
      }`}
    >
      {status}
    </span>
  );
}

interface EmailCampaignOptions {
  courses: { id: string; title: string; slug: string; categoryId: string }[];
  categories: { id: string; name: string; slug: string }[];
}

interface CampaignRow {
  id: string;
  subject: string;
  status: string;
  recipientCount: number;
  failedCount: number;
  segment: any;
  queuedAt: Date;
  startedAt: Date | null;
  sentAt: Date | null;
  createdAt: Date;
  createdByName: string | null;
}

export default function EmailComposer() {
  const [options, setOptions] = useState<EmailCampaignOptions>({ courses: [], categories: [] });
  const [subject, setSubject] = useState("");
  const [blocks, setBlocks] = useState<Block[]>([]);
  const [segmentType, setSegmentType] = useState<SegmentType>("all_users");
  const [courseId, setCourseId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [recipientCount, setRecipientCount] = useState<number | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [campaigns, setCampaigns] = useState<CampaignRow[]>([]);
  const [campaignsTotal, setCampaignsTotal] = useState(0);
  const [loadingCampaigns, setLoadingCampaigns] = useState(false);

  const loadOptions = useCallback(async () => {
    try {
      const { getEmailCampaignOptions } = await import("@/actions/email-campaigns");
      const opts = await getEmailCampaignOptions();
      setOptions(opts);
      if (opts.courses.length && !courseId) setCourseId(opts.courses[0].id);
      if (opts.categories.length && !categoryId) setCategoryId(opts.categories[0].id);
    } catch (e) {
      setError(String(e));
    }
  }, [courseId, categoryId]);

  const loadCampaigns = useCallback(async () => {
    setLoadingCampaigns(true);
    try {
      const { listEmailCampaigns } = await import("@/actions/email-campaigns");
      const data = await listEmailCampaigns({ page: 1, pageSize: 10 });
      setCampaigns(data.rows);
      setCampaignsTotal(data.total);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoadingCampaigns(false);
    }
  }, []);

  useEffect(() => {
    loadOptions();
    loadCampaigns();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const addBlock = (type: BlockType) => setBlocks((prev) => [...prev, emptyBlock(type)]);
  const removeBlock = (id: string) => setBlocks((prev) => prev.filter((b) => b.id !== id));
  const updateBlock = (id: string, patch: Partial<Block>) =>
    setBlocks((prev) => prev.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  const moveBlock = (index: number, dir: -1 | 1) =>
    setBlocks((prev) => {
      const next = [...prev];
      const target = index + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });

  const handlePreview = async () => {
    setPreviewing(true);
    setError(null);
    try {
      const { previewEmailCampaign } = await import("@/actions/email-campaigns");
      const result = await previewEmailCampaign({
        subject: subject.trim(),
        bodyBlocks: blocks.map(toServerBlock) as any,
        segment: buildSegment(segmentType, courseId, categoryId),
      });
      setRecipientCount(result.recipientCount);
    } catch (e) {
      setError(String(e));
      setRecipientCount(null);
    } finally {
      setPreviewing(false);
    }
  };

  const handleSend = async () => {
    if (!confirm("Send this email campaign to the selected segment?")) return;
    setSending(true);
    setError(null);
    setSent(false);
    try {
      const { createEmailCampaign } = await import("@/actions/email-campaigns");
      await createEmailCampaign({
        subject: subject.trim(),
        bodyBlocks: blocks.map(toServerBlock) as any,
        segment: buildSegment(segmentType, courseId, categoryId),
      });
      setSent(true);
      setSubject("");
      setBlocks([]);
      setRecipientCount(null);
      await loadCampaigns();
    } catch (e) {
      setError(String(e));
    } finally {
      setSending(false);
    }
  };

  const needsCourse = segmentType === "course_students" || segmentType === "ml_recommended";
  const needsCategory = segmentType === "category_interest";

  return (
    <div className="grid lg:grid-cols-5 gap-6">
      {/* Compose */}
      <div className="lg:col-span-3 space-y-6">
        <div className="border border-border rounded-xl bg-surface p-4">
          <div className="flex items-center gap-2 mb-3">
            <Mail className="w-4 h-4 text-primary" />
            <h2 className="text-sm font-semibold text-text">Compose broadcast</h2>
          </div>

          <label className="block mb-4">
            <span className="text-xs font-medium text-text-muted uppercase tracking-wider">Subject</span>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Email subject"
              className="mt-1 w-full px-3 py-2 border border-border rounded-lg bg-surface-alt text-text text-sm"
            />
          </label>

          <div className="space-y-3">
            <div>
              <span className="text-xs font-medium text-text-muted uppercase tracking-wider">Recipients</span>
              <select
                value={segmentType}
                onChange={(e) => setSegmentType(e.target.value as SegmentType)}
                className="mt-1 w-full px-3 py-2 border border-border rounded-lg bg-surface-alt text-text text-sm"
              >
                {SEGMENT_TYPES.map((s) => (
                  <option key={s.type} value={s.type}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            {needsCourse && (
              <select
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
                className="w-full px-3 py-2 border border-border rounded-lg bg-surface-alt text-text text-sm"
              >
                {options.courses.length === 0 && <option value="">No published courses</option>}
                {options.courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </select>
            )}
            {needsCategory && (
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full px-3 py-2 border border-border rounded-lg bg-surface-alt text-text text-sm"
              >
                {options.categories.length === 0 && <option value="">No categories</option>}
                {options.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={handlePreview}
                disabled={previewing || !subject.trim() || blocks.length === 0}
                className="inline-flex items-center gap-2 px-3 py-2 text-sm font-medium text-text-muted border border-border rounded-lg hover:bg-surface-muted hover:text-text disabled:opacity-50"
              >
                {previewing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Users className="w-4 h-4" />}
                Preview count
              </button>
              {recipientCount !== null && (
                <span className="text-sm text-text-muted">
                  ≈ {recipientCount.toLocaleString()} recipient{recipientCount === 1 ? "" : "s"}
                </span>
              )}
            </div>
          </div>
        </div>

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

          {blocks.length === 0 && (
            <p className="py-6 text-center text-sm text-text-muted">
              No blocks yet — add a heading, paragraph, image, list, or button above.
            </p>
          )}

          <div className="space-y-3">
            {blocks.map((block, index) => (
              <div key={block.id} className="border border-border rounded-lg bg-surface-alt p-3">
                <div className="flex items-center gap-2 mb-2">
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-primary/10 text-primary uppercase">
                    {block.type}
                  </span>
                  <div className="flex-1" />
                  <button
                    onClick={() => moveBlock(index, -1)}
                    disabled={index === 0}
                    className="p-1.5 text-text-muted hover:text-text rounded-lg hover:bg-surface disabled:opacity-30"
                  >
                    <ChevronUp className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => moveBlock(index, 1)}
                    disabled={index === blocks.length - 1}
                    className="p-1.5 text-text-muted hover:text-text rounded-lg hover:bg-surface disabled:opacity-30"
                  >
                    <ChevronDown className="w-4 h-4" />
                  </button>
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
                      onClick={() => updateBlock(block.id, { items: [...(block.items ?? [""]), ""] })}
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
            ))}
          </div>
        </div>

        {error && (
          <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-sm text-red-600 dark:text-red-400">
            {error}
          </div>
        )}
        {sent && (
          <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-lg text-sm text-emerald-600 dark:text-emerald-400 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" /> Campaign queued — recipients will be emailed shortly.
          </div>
        )}

        <button
          onClick={handleSend}
          disabled={sending || !subject.trim() || blocks.length === 0}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary-dark transition-colors disabled:opacity-50"
        >
          {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          Send broadcast
        </button>
      </div>

      {/* Campaign history */}
      <div className="lg:col-span-2 border border-border rounded-xl bg-surface overflow-hidden self-start">
        <div className="px-4 py-3 border-b border-border flex items-center justify-between">
          <h2 className="text-sm font-semibold text-text">Campaign history</h2>
          <span className="text-xs text-text-muted">{campaignsTotal} total</span>
        </div>
        {loadingCampaigns ? (
          <div className="flex items-center justify-center py-10 text-text-muted">
            <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading…
          </div>
        ) : campaigns.length === 0 ? (
          <div className="py-10 text-center text-text-muted text-sm">No campaigns sent yet.</div>
        ) : (
          <div className="divide-y divide-border">
            {campaigns.map((c) => (
              <div key={c.id} className="px-4 py-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-text truncate">{c.subject}</span>
                  {statusBadge(c.status)}
                </div>
                <div className="text-xs text-text-muted mt-1">{segmentLabel(c.segment, options)}</div>
                <div className="text-xs text-text-muted mt-1">
                  {c.recipientCount.toLocaleString()} recipient{c.recipientCount === 1 ? "" : "s"}
                  {c.failedCount > 0 ? ` · ${c.failedCount} failed` : ""} · by {c.createdByName ?? "—"} ·{" "}
                  {new Date(c.createdAt).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
