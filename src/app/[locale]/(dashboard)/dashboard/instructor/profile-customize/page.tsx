"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Loader2,
  Save,
  Plus,
  Trash2,
  Eye,
  EyeOff,
  GripVertical,
  Palette,
  Upload,
  Image,
  Type,
  User,
  Link2,
  Tags,
  Monitor,
} from "lucide-react";
import { DragDropContext, Droppable, Draggable, type DropResult } from "@hello-pangea/dnd";
import { useTranslations } from "next-intl";
import {
  getMyProfileLayout,
  saveProfileLayout,
  uploadProfileImage,
  type ProfileLayoutConfig,
} from "@/actions/instructor-profile-layout";
import {
  ALLOWED_COLORS,
  ALLOWED_FONTS,
  DEFAULT_SECTIONS,
  DEFAULT_PROFILE_THEME,
  SECTION_LAYOUTS,
  HERO_LAYOUTS,
  HERO_BACKGROUNDS,
  HERO_CTA_TARGETS,
  type ProfileSection,
  type ProfileTheme,
  type HeroData,
} from "@/lib/validations/profile-layout";
import { getMyProfile, updateMyProfile, getInstructorProfile, saveCourseOrder, type MyProfileData, type InstructorProfileData } from "@/actions/profile";
import { ProfileRenderer } from "@/components/instructor/profile-renderer";
import { CustomHtmlSandbox } from "@/components/instructor/custom-html-sandbox";
import { sanitizeCustomHtml, sanitizeCss } from "@/lib/sanitize/custom-html";

function updateTheme(
  setTheme: React.Dispatch<React.SetStateAction<ProfileTheme>>,
  update: Partial<ProfileTheme>,
) {
  setTheme((prev) => ({ ...prev, ...update }));
}

const SECTION_LABELS: Record<string, string> = {};

const SECTION_DESCRIPTIONS: Record<string, string> = {};

const SECTION_ICONS: Record<string, string> = {
  hero: "🎨",
  stats: "📊",
  badges: "🏅",
  bio: "📝",
  courses: "📚",
  social: "🔗",
  testimonials: "💬",
  faq: "❓",
  why_learn: "🎓",
  custom_html: "🧩",
};

const ALL_TYPES = ["hero", "stats", "badges", "bio", "courses", "social", "testimonials", "faq", "why_learn", "custom_html"] as const;
const CONTENT_TYPES = ["hero", "stats", "badges", "bio", "courses", "social"] as const;
const CUSTOM_TYPES = ["testimonials", "faq", "why_learn", "custom_html"] as const;

const CUSTOM_HTML_TEMPLATES = [
  {
    key: "blank",
    label: "Blank",
    html: "",
    css: "",
  },
  {
    key: "badges",
    label: "Award badges",
    html: `<div class="badges">
  <div class="badge">🏆 Top Rated</div>
  <div class="badge">🎓 500+ Students</div>
  <div class="badge">⭐ 4.9 Average</div>
</div>`,
    css: `.badges{display:flex;gap:12px;flex-wrap:wrap}
.badge{background:#1a3a8f;color:#fff;padding:14px 20px;border-radius:12px;font-weight:600;font-size:15px;box-shadow:0 4px 12px rgba(26,58,143,.25)}`,
  },
  {
    key: "contact",
    label: "Contact card",
    html: `<div class="card">
  <h3>Get in touch</h3>
  <p>Questions about my courses or mentorship? I usually reply within 24 hours.</p>
  <a class="btn" href="mailto:me@example.com">Send an email</a>
</div>`,
    css: `.card{background:#f8fafc;border:1px solid #e2e8f0;border-radius:14px;padding:24px;text-align:center;font-family:inherit}
.card h3{margin:0 0 8px;font-size:18px;color:#0f172a}
.card p{margin:0 0 16px;font-size:14px;color:#64748b;line-height:1.5}
.btn{display:inline-block;background:#1a3a8f;color:#fff;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:600;font-size:14px}`,
  },
  {
    key: "feature-grid",
    label: "Feature grid",
    html: `<div class="grid">
  <div class="item"><h4>Project-based</h4><p>Build real apps while you learn.</p></div>
  <div class="item"><h4>Lifetime access</h4><p>Revisit every lesson anytime.</p></div>
  <div class="item"><h4>Community</h4><p>Learn with thousands of peers.</p></div>
</div>`,
    css: `.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:16px}
.item{background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:18px}
.item h4{margin:0 0 6px;font-size:16px;color:#0f172a}
.item p{margin:0;font-size:13px;color:#64748b}`,
  },
];

type CustomHtmlTemplateKey = (typeof CUSTOM_HTML_TEMPLATES)[number]["key"];

function ThemeColorPicker({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (c: string) => void;
}) {
  return (
    <div>
      <label className="block text-sm font-medium text-text mb-2">{label}</label>
      <div className="flex flex-wrap gap-2">
        {ALLOWED_COLORS.map((color) => (
          <button
            key={color}
            onClick={() => onChange(color)}
            className={`w-8 h-8 rounded-full border-2 transition-all ${
              value === color ? "border-text scale-110" : "border-border hover:scale-105"
            }`}
            style={{ backgroundColor: color }}
            title={color}
          />
        ))}
      </div>
    </div>
  );
}

function ThemeFontPicker({
  value,
  onChange,
  t,
}: {
  value: string;
  onChange: (f: string) => void;
  t: (key: string) => string;
}) {
  return (
    <div>
      <label className="block text-sm font-medium text-text mb-2">{t("fontFamily")}</label>
      <div className="grid grid-cols-2 gap-2">
        {ALLOWED_FONTS.map((font) => (
          <button
            key={font}
            onClick={() => onChange(font)}
            className={`px-3 py-2 rounded-lg border text-sm text-left transition-all ${
              value === font
                ? "border-primary bg-primary/5 text-primary font-medium"
                : "border-border text-text hover:border-primary/30"
            }`}
            style={{ fontFamily: font }}
          >
            {font}
          </button>
        ))}
      </div>
    </div>
  );
}

function ImageUploader({
  label,
  currentUrl,
  onUpload,
  uploadType,
  t,
}: {
  label: string;
  currentUrl: string | null;
  onUpload: (url: string) => void;
  uploadType: "banner" | "logo";
  t: (key: string) => string;
}) {
  const [uploading, setUploading] = useState(false);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const reader = new FileReader();
      reader.onload = async () => {
        const base64 = (reader.result as string).split(",")[1];
        const url = await uploadProfileImage(base64, file.type, uploadType);
        onUpload(url);
        setUploading(false);
      };
      reader.readAsDataURL(file);
    } catch {
      setUploading(false);
    }
  };

  return (
    <div>
      <label className="block text-sm font-medium text-text mb-2">{label}</label>
      <div className="flex items-center gap-3">
        {currentUrl && (
          <img src={currentUrl} alt={label} className="w-16 h-16 rounded-lg object-cover border border-border" />
        )}
        <label className="flex items-center gap-2 px-3 py-2 border border-border rounded-lg text-sm text-text cursor-pointer hover:bg-surface-muted transition-colors">
          {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
          {currentUrl ? t("change") : t("upload")}
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleFile} className="hidden" />
        </label>
      </div>
    </div>
  );
}

function HeroEditor({
  section,
  onUpdate,
  theme,
  onUploadBanner,
  t,
}: {
  section: ProfileSection;
  onUpdate: (data: ProfileSection["data"]) => void;
  theme: ProfileTheme;
  onUploadBanner: (url: string) => void;
  t: (key: string, values?: Record<string, string | number>) => string;
}) {
  const existing = section.data && "headline" in section.data ? (section.data as HeroData) : null;
  const headline = existing?.headline ?? "";
  const tagline = existing?.tagline ?? "";
  const ctaLabel = existing?.ctaLabel ?? "";
  const ctaTarget = existing?.ctaTarget ?? "none";
  const ctaUrl = existing?.ctaUrl ?? "";
  const background = existing?.background ?? "inherit";
  const layout = existing?.layout ?? "default";

  const update = (patch: Partial<HeroData>) => {
    onUpdate({
      type: "hero",
      headline,
      tagline,
      ctaLabel,
      ctaTarget,
      ctaUrl,
      background,
      layout,
      ...patch,
    });
  };

  const inputCls =
    "w-full px-2 py-1.5 border border-border rounded-lg bg-surface text-text text-sm";

  return (
    <div className="space-y-4 mt-3">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-medium text-text-muted mb-1">
            {t("heroHeadline")}
          </label>
          <input
            value={headline}
            onChange={(e) => update({ headline: e.target.value })}
            maxLength={120}
            placeholder={t("heroHeadlinePlaceholder")}
            className={inputCls}
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-text-muted mb-1">
            {t("heroTagline")}
          </label>
          <input
            value={tagline}
            onChange={(e) => update({ tagline: e.target.value })}
            maxLength={300}
            placeholder={t("heroTaglinePlaceholder")}
            className={inputCls}
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-text-muted mb-2">
          {t("heroBackground")}
        </label>
        <div className="flex flex-wrap gap-2">
          {HERO_BACKGROUNDS.map((bg) => (
            <button
              key={bg}
              onClick={() => update({ background: bg })}
              className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                background === bg
                  ? "border-primary bg-primary/5 text-primary"
                  : "border-border text-text-muted hover:border-primary/30"
              }`}
            >
              {t(`heroBackgrounds.${bg}`)}
            </button>
          ))}
        </div>
        {background === "image" && (
          <div className="mt-3">
            <ImageUploader
              label={t("heroBackgroundImageUpload")}
              currentUrl={theme.bannerImageUrl ?? null}
              onUpload={onUploadBanner}
              uploadType="banner"
              t={t}
            />
          </div>
        )}
      </div>

      <div>
        <label className="block text-xs font-medium text-text-muted mb-2">{t("heroLayout")}</label>
        <div className="flex flex-wrap gap-2">
          {HERO_LAYOUTS.map((l) => (
            <button
              key={l}
              onClick={() => update({ layout: l })}
              className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                layout === l
                  ? "border-primary bg-primary/5 text-primary"
                  : "border-border text-text-muted hover:border-primary/30"
              }`}
            >
              {t(`heroLayouts.${l}`)}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-text-muted mb-2">{t("heroCta")}</label>
        <div className="flex flex-wrap gap-2 mb-2">
          {HERO_CTA_TARGETS.map((target) => (
            <button
              key={target}
              onClick={() => update({ ctaTarget: target })}
              className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                ctaTarget === target
                  ? "border-primary bg-primary/5 text-primary"
                  : "border-border text-text-muted hover:border-primary/30"
              }`}
            >
              {t(`heroCtaTargets.${target}`)}
            </button>
          ))}
        </div>
        {ctaTarget !== "none" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-text-muted mb-1">
                {t("heroCtaLabel")}
              </label>
              <input
                value={ctaLabel}
                onChange={(e) => update({ ctaLabel: e.target.value })}
                maxLength={40}
                placeholder={ctaTarget === "top_course" ? "Explore My Courses" : "Get in Touch"}
                className={inputCls}
              />
            </div>
            {ctaTarget === "custom" && (
              <div>
                <label className="block text-xs font-medium text-text-muted mb-1">
                  {t("heroCtaUrl")}
                </label>
                <input
                  value={ctaUrl}
                  onChange={(e) => update({ ctaUrl: e.target.value })}
                  maxLength={1000}
                  placeholder={t("heroCtaUrlPlaceholder")}
                  className={inputCls}
                />
              </div>
            )}
          </div>
        )}
      </div>

      <p className="text-[11px] text-text-muted">{t("heroHint")}</p>
    </div>
  );
}

function CustomSectionEditor({
  section,
  onUpdate,
  t,
}: {
  section: ProfileSection;
  onUpdate: (data: ProfileSection["data"]) => void;
  t: (key: string, values?: Record<string, string | number>) => string;
}) {
  if (section.type === "testimonials") {
    const items: { quote: string; author: string; role?: string }[] =
      section.data && "items" in section.data ? (section.data as { type: "testimonials"; items: { quote: string; author: string; role?: string }[] }).items : [];
    const addItem = () => {
      onUpdate({ type: "testimonials", items: [...items, { quote: "", author: "", role: "" }] });
    };
    const updateItem = (i: number, field: string, value: string) => {
      const updated = items.map((item, idx) => (idx === i ? { ...item, [field]: value } : item));
      onUpdate({ type: "testimonials", items: updated });
    };
    const removeItem = (i: number) => {
      onUpdate({ type: "testimonials", items: items.filter((_, idx) => idx !== i) });
    };
    return (
      <div className="space-y-3 mt-3">
        {items.map((item, i) => (
          <div key={i} className="bg-surface-muted rounded-lg p-3 space-y-2">
            <textarea
              value={item.quote}
              onChange={(e) => updateItem(i, "quote", e.target.value)}
              placeholder={t("customSectionTestimonialQuote")}
              rows={2}
              className="w-full px-2 py-1 border border-border rounded bg-surface text-text text-sm resize-y"
            />
            <div className="flex gap-2">
              <input
                value={item.author}
                onChange={(e) => updateItem(i, "author", e.target.value)}
                placeholder={t("customSectionAuthorName")}
                className="flex-1 px-2 py-1 border border-border rounded bg-surface text-text text-sm"
              />
              <input
                value={item.role ?? ""}
                onChange={(e) => updateItem(i, "role", e.target.value)}
                placeholder={t("customSectionRoleOptional")}
                className="flex-1 px-2 py-1 border border-border rounded bg-surface text-text text-sm"
              />
              <button onClick={() => removeItem(i)} className="p-1 text-text-muted hover:text-red-600">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
        {items.length < 10 && (
          <button onClick={addItem} className="flex items-center gap-1 text-xs text-primary hover:text-primary/80">
            <Plus className="w-3 h-3" /> {t("customSectionAddTestimonial")}
          </button>
        )}
      </div>
    );
  }

  if (section.type === "faq") {
    const items: { question: string; answer: string }[] =
      section.data && "items" in section.data ? (section.data as { type: "faq"; items: { question: string; answer: string }[] }).items : [];
    const addItem = () => {
      onUpdate({ type: "faq", items: [...items, { question: "", answer: "" }] });
    };
    const updateItem = (i: number, field: string, value: string) => {
      const updated = items.map((item, idx) => (idx === i ? { ...item, [field]: value } : item));
      onUpdate({ type: "faq", items: updated });
    };
    const removeItem = (i: number) => {
      onUpdate({ type: "faq", items: items.filter((_, idx) => idx !== i) });
    };
    return (
      <div className="space-y-3 mt-3">
        {items.map((item, i) => (
          <div key={i} className="bg-surface-muted rounded-lg p-3 space-y-2">
            <input
              value={item.question}
              onChange={(e) => updateItem(i, "question", e.target.value)}
              placeholder={t("customSectionQuestion")}
              className="w-full px-2 py-1 border border-border rounded bg-surface text-text text-sm"
            />
            <div className="flex gap-2">
              <textarea
                value={item.answer}
                onChange={(e) => updateItem(i, "answer", e.target.value)}
                placeholder={t("customSectionAnswer")}
                rows={2}
                className="flex-1 px-2 py-1 border border-border rounded bg-surface text-text text-sm resize-y"
              />
              <button onClick={() => removeItem(i)} className="p-1 text-text-muted hover:text-red-600">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
        {items.length < 10 && (
          <button onClick={addItem} className="flex items-center gap-1 text-xs text-primary hover:text-primary/80">
            <Plus className="w-3 h-3" /> {t("customSectionAddFaq")}
          </button>
        )}
      </div>
    );
  }

  if (section.type === "why_learn") {
    const data =
      section.data && "heading" in section.data
        ? (section.data as { type: "why_learn"; heading: string; points: string[] })
        : { type: "why_learn" as const, heading: "Why Learn With Me", points: [] as string[] };
    const addPoint = () => {
      onUpdate({ type: "why_learn", heading: data.heading, points: [...data.points, ""] });
    };
    const updatePoint = (i: number, value: string) => {
      const updated = data.points.map((p, idx) => (idx === i ? value : p));
      onUpdate({ type: "why_learn", heading: data.heading, points: updated });
    };
    const removePoint = (i: number) => {
      onUpdate({ type: "why_learn", heading: data.heading, points: data.points.filter((_, idx) => idx !== i) });
    };
    return (
      <div className="space-y-3 mt-3">
        <input
          value={data.heading}
          onChange={(e) => onUpdate({ type: "why_learn", heading: e.target.value, points: data.points })}
          placeholder={t("customSectionHeading")}
          className="w-full px-2 py-1 border border-border rounded bg-surface text-text text-sm"
        />
        {data.points.map((point, i) => (
          <div key={i} className="flex gap-2">
            <input
              value={point}
              onChange={(e) => updatePoint(i, e.target.value)}
              placeholder={t("customSectionPoint", { number: i + 1 })}
              className="flex-1 px-2 py-1 border border-border rounded bg-surface text-text text-sm"
            />
            <button onClick={() => removePoint(i)} className="p-1 text-text-muted hover:text-red-600">
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
        {data.points.length < 10 && (
          <button onClick={addPoint} className="flex items-center gap-1 text-xs text-primary hover:text-primary/80">
            <Plus className="w-3 h-3" /> {t("customSectionAddPoint")}
          </button>
        )}
      </div>
    );
  }

  return null;
}

function CustomHtmlEditor({
  section,
  onUpdate,
  t,
}: {
  section: ProfileSection;
  onUpdate: (data: ProfileSection["data"]) => void;
  t: (key: string, values?: Record<string, string | number>) => string;
}) {
  const existing =
    section.data && "html" in section.data
      ? (section.data as { type: "custom_html"; html: string; css: string; height: number })
      : null;
  const [html, setHtml] = useState(existing?.html ?? "");
  const [css, setCss] = useState(existing?.css ?? "");
  const [height, setHeight] = useState(existing?.height ?? 400);
  const [previewKey, setPreviewKey] = useState(0);

  const pushUpdate = (nextHtml: string, nextCss: string, nextHeight: number) => {
    onUpdate({ type: "custom_html", html: nextHtml, css: nextCss, height: nextHeight });
  };

  const applyTemplate = (key: string) => {
    const template = CUSTOM_HTML_TEMPLATES.find((tpl) => tpl.key === key);
    if (!template) return;
    setHtml(template.html);
    setCss(template.css);
    pushUpdate(template.html, template.css, height);
  };

  return (
    <div className="mt-3 space-y-3">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <select
          value=""
          onChange={(e) => e.target.value && applyTemplate(e.target.value)}
          className="px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
        >
          <option value="">{t("customHtmlStartFromTemplate")}</option>
          {CUSTOM_HTML_TEMPLATES.map((tpl) => (
            <option key={tpl.key} value={tpl.key}>
              {tpl.label}
            </option>
          ))}
        </select>
        <label className="flex items-center gap-2 text-xs text-text-muted">
          {t("customHtmlHeight")}
          <input
            type="number"
            min={100}
            max={2000}
            step={20}
            value={height}
            onChange={(e) => {
              const h = Math.min(2000, Math.max(100, Number(e.target.value) || 400));
              setHeight(h);
              pushUpdate(html, css, h);
            }}
            className="w-20 px-2 py-1 border border-border rounded bg-surface text-text text-sm"
          />
        </label>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        <div className="space-y-2">
          <div>
            <p className="text-xs font-medium text-text-muted mb-1">{t("customHtmlHtml")}</p>
            <textarea
              value={html}
              onChange={(e) => {
                setHtml(e.target.value);
                pushUpdate(e.target.value, css, height);
              }}
              rows={16}
              spellCheck={false}
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm font-mono resize-y"
            />
          </div>
          <div>
            <p className="text-xs font-medium text-text-muted mb-1">{t("customHtmlCss")}</p>
            <textarea
              value={css}
              onChange={(e) => {
                setCss(e.target.value);
                pushUpdate(html, e.target.value, height);
              }}
              rows={10}
              spellCheck={false}
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm font-mono resize-y"
            />
          </div>
        </div>

        <div className="min-w-0">
          <div className="flex items-center justify-between mb-1">
            <p className="text-xs font-medium text-text-muted">{t("customHtmlPreview")}</p>
            <button
              onClick={() => setPreviewKey((k) => k + 1)}
              className="text-[11px] text-primary hover:text-primary/80"
            >
              {t("customHtmlRefreshPreview")}
            </button>
          </div>
          <div className="border border-border rounded-lg overflow-hidden bg-white">
            <CustomHtmlSandbox
              key={previewKey}
              html={sanitizeCustomHtml(html)}
              css={sanitizeCss(css)}
              height={height}
            />
          </div>
        </div>
      </div>

      <p className="text-[11px] text-text-muted">{t("customHtmlHint")}</p>
    </div>
  );
}

type CourseItem = {
  id: string;
  title: string;
  slug: string;
  thumbnailUrl: string | null;
  enrolledCount: number;
};

function CoursesEditor({
  courses,
  courseOrder,
  onSaveOrder,
  saving,
  t,
}: {
  courses: CourseItem[];
  courseOrder: string[];
  onSaveOrder: (order: string[]) => void;
  saving: boolean;
  t: (key: string) => string;
}) {
  const ordered = (() => {
    const byId = new Map(courses.map((c) => [c.id, c]));
    const orderedItems = courseOrder
      .map((id) => byId.get(id))
      .filter((c): c is CourseItem => Boolean(c));
    const remaining = courses.filter((c) => !courseOrder.includes(c.id));
    return [...orderedItems, ...remaining];
  })();

  const handleDragEnd = useCallback(
    (result: DropResult) => {
      if (!result.destination) return;
      const items = Array.from(ordered);
      const [moved] = items.splice(result.source.index, 1);
      items.splice(result.destination.index, 0, moved);
      onSaveOrder(items.map((c) => c.id));
    },
    [ordered, onSaveOrder]
  );

  return (
    <div className="space-y-2">
      <p className="text-[11px] text-text-muted mb-2">
        {t("coursesDragHint") ?? "Drag to reorder courses on your public profile"}
      </p>
      <DragDropContext onDragEnd={handleDragEnd}>
        <Droppable droppableId="courses">
          {(provided) => (
            <div
              ref={provided.innerRef}
              {...provided.droppableProps}
              className="space-y-1.5"
            >
              {ordered.map((course, index) => (
                <Draggable key={course.id} draggableId={course.id} index={index}>
                  {(provided, snapshot) => (
                    <div
                      ref={provided.innerRef}
                      {...provided.draggableProps}
                      className={`flex items-center gap-3 p-2 rounded-lg transition-colors ${
                        snapshot.isDragging
                          ? "bg-primary/5 border border-primary/20 shadow-lg"
                          : "bg-surface-muted border border-transparent"
                      }`}
                    >
                      <div
                        {...provided.dragHandleProps}
                        className="text-text-muted cursor-grab active:cursor-grabbing"
                      >
                        <GripVertical className="w-4 h-4" />
                      </div>
                      {course.thumbnailUrl ? (
                        <img
                          src={course.thumbnailUrl}
                          alt={course.title}
                          className="w-10 h-7 object-cover rounded"
                        />
                      ) : (
                        <div className="w-10 h-7 bg-surface rounded flex items-center justify-center">
                          <span className="text-[9px] text-text-muted">No img</span>
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-text truncate">{course.title}</p>
                        <p className="text-[10px] text-text-muted">
                          {course.enrolledCount.toLocaleString()} enrolled
                        </p>
                      </div>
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
  );
}

export default function ProfileCustomizePage() {
  const tc = useTranslations("dashboard.instructor") as unknown as (key: string, values?: Record<string, string | number>) => string;
  const [config, setConfig] = useState<ProfileLayoutConfig | null>(null);
  const [sections, setSections] = useState<ProfileSection[]>(DEFAULT_SECTIONS);
  const [theme, setTheme] = useState<ProfileTheme>(DEFAULT_PROFILE_THEME);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [newSectionType, setNewSectionType] = useState("");

  const [profileData, setProfileData] = useState<MyProfileData | null>(null);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [bioText, setBioText] = useState("");
  const [experienceText, setExperienceText] = useState("");
  const [domainsList, setDomainsList] = useState<string[]>([]);
  const [socialLinksMap, setSocialLinksMap] = useState<Record<string, string>>({});
  const [previewData, setPreviewData] = useState<InstructorProfileData | null>(null);

  const [instructorCourses, setInstructorCourses] = useState<CourseItem[]>([]);
  const [courseOrder, setCourseOrder] = useState<string[]>([]);
  const [courseOrderSaving, setCourseOrderSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const layout = await getMyProfileLayout();
      setConfig(layout);
      setSections(layout.sections);
      setTheme(layout.theme);
      const [myProfile, instructor] = await Promise.all([
        getMyProfile(),
        getInstructorProfile(layout.userId).catch(() => null),
      ]);
      setPreviewData(instructor);
      if (myProfile?.instructorProfile) {
        setProfileData(myProfile);
        setBioText(myProfile.instructorProfile.bio);
        setExperienceText(myProfile.instructorProfile.experience ?? "");
        setDomainsList(myProfile.instructorProfile.domains ?? []);
        setSocialLinksMap(myProfile.instructorProfile.socialLinks ?? {});
      }
      if (instructor?.courses) {
        setInstructorCourses(
          instructor.courses.map((c) => ({
            id: c.id,
            title: c.title,
            slug: c.slug,
            thumbnailUrl: c.thumbnailUrl,
            enrolledCount: c.enrolledCount,
          }))
        );
        // Extract courseOrder from themeConfig sections
        const coursesSection = layout.sections.find((s) => s.type === "courses");
        const savedOrder = (coursesSection?.data as { courseOrder?: string[] })?.courseOrder;
        setCourseOrder(savedOrder ?? []);
      }
    } catch (e) {
      setSections(DEFAULT_SECTIONS);
      setTheme(DEFAULT_PROFILE_THEME);
      await getMyProfile().then((p) => {
        if (p?.instructorProfile) {
          setProfileData(p);
          setBioText(p.instructorProfile.bio);
          setExperienceText(p.instructorProfile.experience ?? "");
          setDomainsList(p.instructorProfile.domains ?? []);
          setSocialLinksMap(p.instructorProfile.socialLinks ?? {});
        }
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleDragEnd = (result: DropResult) => {
    if (!result.destination) return;
    const items = Array.from(sections);
    const [moved] = items.splice(result.source.index, 1);
    items.splice(result.destination.index, 0, moved);
    setSections(items);
  };

  const handleSaveCourseOrder = useCallback(async (newOrder: string[]) => {
    setCourseOrder(newOrder);
    setCourseOrderSaving(true);
    try {
      await saveCourseOrder(newOrder);
      // Also update the section data so it persists with layout save
      setSections((prev) =>
        prev.map((s) =>
          s.type === "courses"
            ? { ...s, data: { type: "courses" as const, courseOrder: newOrder } }
            : s
        )
      );
    } catch {
      // Non-critical — order will be re-applied on next save
    } finally {
      setCourseOrderSaving(false);
    }
  }, []);

  const existingTypes = new Set(sections.map((s) => s.type));

  const canAddType = (type: string) => !existingTypes.has(type as ProfileSection["type"]);

  const addSection = () => {
    if (!newSectionType) return;
    if (!canAddType(newSectionType)) return;
    const id = `${newSectionType}-${Date.now()}`;
    const newSection: ProfileSection = {
      id,
      type: newSectionType as ProfileSection["type"],
      title: tc(`sectionLabels.${newSectionType}`) || newSectionType,
      visible: true,
    };
    if (newSectionType === "testimonials") {
      newSection.data = { type: "testimonials", items: [] };
    } else if (newSectionType === "faq") {
      newSection.data = { type: "faq", items: [] };
    } else if (newSectionType === "why_learn") {
      newSection.data = { type: "why_learn", heading: tc("sectionLabels.why_learn"), points: [] };
    } else if (newSectionType === "custom_html") {
      newSection.data = { type: "custom_html", html: "", css: "", height: 400 };
    }
    setSections([...sections, newSection]);
    setNewSectionType("");
  };

  const removeSection = (id: string) => {
    setSections(sections.filter((s) => s.id !== id));
  };

  const toggleVisible = (id: string) => {
    setSections(sections.map((s) => (s.id === id ? { ...s, visible: !s.visible } : s)));
  };

  const updateSectionTitle = (id: string, title: string) => {
    setSections(sections.map((s) => (s.id === id ? { ...s, title } : s)));
  };

  const updateSectionData = (id: string, data: ProfileSection["data"]) => {
    setSections(sections.map((s) => (s.id === id ? { ...s, data } : s)));
  };

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const result = await saveProfileLayout(sections, theme);
      setConfig(result);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(false);
    }
  };

  const handleBannerUpload = (url: string) => {
    updateTheme(setTheme, { bannerImageUrl: url, bannerStyle: "image" });
  };

  const handleHeroBannerUpload = (url: string) => {
    updateTheme(setTheme, { bannerImageUrl: url });
  };

  const handleLogoUpload = (url: string) => {
    updateTheme(setTheme, { logoUrl: url });
  };

  const handleSaveProfileInfo = async () => {
    setProfileSaving(true);
    setProfileError(null);
    setProfileSaved(false);
    try {
      const result = await updateMyProfile({
        bio: bioText,
        experience: experienceText || null,
        domains: domainsList,
        socialLinks: socialLinksMap,
      });
      if (!result.success) {
        setProfileError(result.error ?? tc("failedToSaveProfileInfo"));
      } else {
        setProfileSaved(true);
        setTimeout(() => setProfileSaved(false), 2000);
      }
    } catch (e) {
      setProfileError(String(e));
    } finally {
      setProfileSaving(false);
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
      <Link
        href="/dashboard/instructor"
        className="inline-flex items-center gap-1 text-sm text-text-muted hover:text-text mb-4"
      >
        <ArrowLeft className="w-4 h-4" /> {tc("backToDashboard")}
      </Link>

      <div className="flex items-center gap-3 mb-6">
        <Palette className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-text">{tc("customizeProfileTitle")}</h1>
          <p className="text-sm text-text-muted">{tc("customizeProfileSubtitle")}</p>
        </div>
      </div>

      {error && (
        <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="underline text-xs">
            {tc("dismiss")}
          </button>
        </div>
      )}

      {saved && (
        <div className="p-3 mb-4 bg-green-50 border border-green-200 rounded-lg text-sm text-green-700">
          {tc("profileSaved")}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* ─── Left: Section Order ─────────────────────── */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-surface border border-border rounded-xl p-6">
            <h2 className="text-lg font-bold text-text mb-4 flex items-center gap-2">
              <GripVertical className="w-5 h-5 text-text-muted" /> {tc("sectionOrder")}
            </h2>
            <p className="text-xs text-text-muted mb-4">{tc("sectionOrderHint")}</p>

            <DragDropContext onDragEnd={handleDragEnd}>
              <Droppable droppableId="sections">
                {(provided) => (
                  <div ref={provided.innerRef} {...provided.droppableProps} className="space-y-2">
                    {sections.map((section, index) => (
                      <Draggable key={section.id} draggableId={section.id} index={index}>
                        {(provided, snapshot) => (
                          <div
                            ref={provided.innerRef}
                            {...provided.draggableProps}
                            className={`flex items-center gap-3 rounded-lg p-3 transition-colors ${
                              snapshot.isDragging ? "bg-primary/5 border border-primary/20 shadow-lg" : "bg-surface-muted border border-transparent"
                            }`}
                          >
                            <div {...provided.dragHandleProps} className="text-text-muted cursor-grab active:cursor-grabbing">
                              <GripVertical className="w-4 h-4" />
                            </div>
                            <span className="text-base">{SECTION_ICONS[section.type] ?? "📄"}</span>
                            <div className="flex-1 min-w-0">
                              <input
                                type="text"
                                value={section.title}
                                onChange={(e) => updateSectionTitle(section.id, e.target.value)}
                                className="w-full px-2 py-1 border border-border rounded bg-surface text-text text-sm font-medium"
                              />
                              <span className="text-[10px] text-text-muted font-mono">{section.type}</span>
                            </div>
                            <button
                              onClick={() => toggleVisible(section.id)}
                              className={`p-1.5 rounded-lg transition-colors ${
                                section.visible
                                  ? "text-green-600 hover:bg-green-50"
                                  : "text-text-muted hover:bg-surface-muted"
                              }`}
                              title={section.visible ? tc("hideSection") : tc("showSection")}
                            >
                              {section.visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                            </button>
                            <button
                              onClick={() => removeSection(section.id)}
                              className="p-1.5 text-text-muted hover:text-red-600 rounded-lg hover:bg-red-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </Draggable>
                    ))}
                    {provided.placeholder}
                  </div>
                )}
              </Droppable>
            </DragDropContext>

            {/* Section Editors */}
            {sections.map((section) => {
              const type = section.type;
              if (type === "hero") {
                return (
                  <div
                    key={`editor-${section.id}`}
                    className="ml-8 mt-2 mb-2 bg-surface-muted/40 border border-border rounded-lg p-4"
                  >
                    <p className="text-xs font-medium text-text-muted mb-1">
                      {tc("editLabel")}: {section.title}
                    </p>
                    <p className="text-[11px] text-text-muted mb-2">
                      {tc(`sectionDescriptions.${section.type}`)}
                    </p>
                    <HeroEditor
                      section={section}
                      onUpdate={(data) => updateSectionData(section.id, data)}
                      theme={theme}
                      onUploadBanner={handleHeroBannerUpload}
                      t={tc}
                    />
                  </div>
                );
              }
              if (type === "custom_html") {
                return (
                  <div key={`editor-${section.id}`} className="ml-8 mt-2 mb-2">
                    <p className="text-xs font-medium text-text-muted mb-1">
                      {tc("editLabel")}: {section.title}
                    </p>
                    <CustomHtmlEditor
                      section={section}
                      onUpdate={(data) => updateSectionData(section.id, data)}
                      t={tc}
                    />
                  </div>
                );
              }
              if (CUSTOM_TYPES.includes(type as typeof CUSTOM_TYPES[number])) {
                return (
                  <div key={`editor-${section.id}`} className="ml-8 mt-2 mb-2">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <p className="text-xs font-medium text-text-muted">
                        {tc("editLabel")}: {section.title}
                      </p>
                      {type === "testimonials" && (
                        <select
                          value={section.layout ?? "default"}
                          onChange={(e) =>
                            setSections((prev) =>
                              prev.map((s) =>
                                s.id === section.id ? { ...s, layout: e.target.value as ProfileSection["layout"] } : s,
                              ),
                            )
                          }
                          className="px-2 py-1 border border-border rounded bg-surface text-text text-xs"
                        >
                          {SECTION_LAYOUTS.map((layout) => (
                            <option key={layout} value={layout}>
                              {tc(`sectionLayouts.${layout}`)}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                    <CustomSectionEditor
                      section={section}
                      onUpdate={(data) => updateSectionData(section.id, data)}
                      t={tc}
                    />
                  </div>
                );
              }
              if (type === "courses") {
                return (
                  <div key={`editor-${section.id}`} className="ml-8 mt-2 mb-2">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <p className="text-xs font-medium text-text-muted">
                        {tc("editLabel")}: {section.title}
                      </p>
                      {courseOrderSaving && (
                        <span className="text-[10px] text-primary animate-pulse">Saving...</span>
                      )}
                    </div>
                    <CoursesEditor
                      courses={instructorCourses}
                      courseOrder={courseOrder}
                      onSaveOrder={handleSaveCourseOrder}
                      saving={courseOrderSaving}
                      t={tc}
                    />
                  </div>
                );
              }
              if (CONTENT_TYPES.includes(type as typeof CONTENT_TYPES[number])) {
                return (
                  <div key={`note-${section.id}`} className="ml-8 mt-1 mb-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-[11px] text-text-muted">
                        {tc("editContentInProfileCard")}
                      </p>
                      {(type === "stats" || type === "bio" || type === "testimonials") && (
                        <select
                          value={section.layout ?? "default"}
                          onChange={(e) =>
                            setSections((prev) =>
                              prev.map((s) =>
                                s.id === section.id ? { ...s, layout: e.target.value as ProfileSection["layout"] } : s,
                              ),
                            )
                          }
                          className="px-2 py-1 border border-border rounded bg-surface text-text text-xs"
                        >
                          {SECTION_LAYOUTS.map((layout) => (
                            <option key={layout} value={layout}>
                              {tc(`sectionLayouts.${layout}`)}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  </div>
                );
              }
              return null;
            })}

            {/* Add Section */}
            <div className="flex flex-col gap-3 mt-4 pt-4 border-t border-border">
              <div className="flex items-center gap-3">
                <select
                  value={newSectionType}
                  onChange={(e) => setNewSectionType(e.target.value)}
                  className="flex-1 px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
                >
                  <option value="">{tc("addSection")}</option>
                  <optgroup label={tc("contentSections")}>
                    {CONTENT_TYPES.map((type) => (
                      <option key={type} value={type} disabled={existingTypes.has(type)}>
                        {SECTION_ICONS[type]} {tc(`sectionLabels.${type}`)}
                        {existingTypes.has(type) ? tc("added") : ""}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label={tc("customSections")}>
                    {CUSTOM_TYPES.map((type) => (
                      <option key={type} value={type} disabled={existingTypes.has(type)}>
                        {SECTION_ICONS[type]} {tc(`sectionLabels.${type}`)}
                        {existingTypes.has(type) ? tc("added") : ""}
                      </option>
                    ))}
                  </optgroup>
                </select>
                <button
                  onClick={addSection}
                  disabled={!newSectionType || !canAddType(newSectionType)}
                  className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  {tc("add")}
                </button>
              </div>
              {newSectionType && tc(`sectionDescriptions.${newSectionType}`) && (
                <p className="text-xs text-text-muted ml-1">
                  {tc(`sectionDescriptions.${newSectionType}`)}
                </p>
              )}
              <div className="flex items-center gap-2">
                <button
                  onClick={() => { setSections(DEFAULT_SECTIONS); }}
                  className="text-xs text-text-muted hover:text-red-600 transition-colors"
                  title={tc("resetToDefaultsTitle")}
                >
                  {tc("resetToDefaults")}
                </button>
              </div>
            </div>
          </div>

          {/* ─── Live Preview ─────────────────────────── */}
          {previewData && (
            <div className="bg-surface border border-border rounded-xl overflow-hidden">
              <div className="flex items-center gap-2 px-5 py-3 border-b border-border bg-surface-muted/40">
                <Monitor className="w-4 h-4 text-text-muted" />
                <h2 className="text-sm font-bold text-text">{tc("livePreview")}</h2>
                <span className="text-[11px] text-text-muted ml-auto hidden sm:block">
                  {tc("livePreviewHint")}
                </span>
              </div>
              <div className="pointer-events-none max-h-[560px] overflow-y-auto overscroll-contain">
                <ProfileRenderer
                  user={previewData.user}
                  profile={previewData.profile}
                  stats={previewData.stats}
                  badgeStanding={previewData.badgeStanding}
                  courses={previewData.courses}
                  sections={sections}
                  theme={theme}
                />
              </div>
            </div>
          )}

          {/* ─── Profile Content (Bio, Social, Domains) ─── */}
          <div className="bg-surface border border-border rounded-xl p-6">
            <h2 className="text-lg font-bold text-text mb-4 flex items-center gap-2">
              <User className="w-5 h-5 text-text-muted" /> {tc("profileContent")}
            </h2>
            <p className="text-xs text-text-muted mb-4">{tc("profileContentHint")}</p>

            {profileSaved && (
              <div className="p-2 mb-3 bg-green-50 border border-green-200 rounded-lg text-xs text-green-700">
                {tc("profileInfoSaved")}
              </div>
            )}
            {profileError && (
              <div className="p-2 mb-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                {profileError}
              </div>
            )}

            <div className="space-y-4">
              {/* Bio */}
              <div>
                <label className="block text-sm font-medium text-text mb-1">{tc("bioLabel")}</label>
                <textarea
                  value={bioText}
                  onChange={(e) => setBioText(e.target.value)}
                  rows={4}
                  placeholder={tc("bioPlaceholder")}
                  className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm resize-y"
                />
              </div>

              {/* Experience */}
              <div>
                <label className="block text-sm font-medium text-text mb-1">{tc("experienceLabel")}</label>
                <input
                  value={experienceText}
                  onChange={(e) => setExperienceText(e.target.value)}
                  placeholder={tc("experiencePlaceholder")}
                  className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
                />
              </div>

              {/* Domains */}
              <div>
                <label className="block text-sm font-medium text-text mb-1 flex items-center gap-1">
                  <Tags className="w-3.5 h-3.5" /> {tc("domainsExpertise")}
                </label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {domainsList.map((domain, i) => (
                    <span
                      key={i}
                      className="inline-flex items-center gap-1 px-2 py-0.5 bg-primary/10 text-primary text-xs rounded-full"
                    >
                      {domain}
                      <button
                        onClick={() => setDomainsList(domainsList.filter((_, idx) => idx !== i))}
                        className="hover:text-red-600"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    id="domain-input"
                    placeholder={tc("addDomainPlaceholder")}
                    className="flex-1 px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        const val = (e.target as HTMLInputElement).value.trim();
                        if (val && !domainsList.includes(val)) {
                          setDomainsList([...domainsList, val]);
                        }
                        (e.target as HTMLInputElement).value = "";
                      }
                    }}
                  />
                </div>
              </div>

              {/* Social Links */}
              <div>
                <label className="block text-sm font-medium text-text mb-1 flex items-center gap-1">
                  <Link2 className="w-3.5 h-3.5" /> {tc("socialLinks")}
                </label>
                {["twitter", "linkedin", "youtube", "github", "website"].map((platform) => (
                  <div key={platform} className="flex items-center gap-2 mb-1.5">
                    <span className="w-20 text-xs text-text-muted capitalize">{platform}</span>
                    <input
                      value={socialLinksMap[platform] ?? ""}
                      onChange={(e) =>
                        setSocialLinksMap({ ...socialLinksMap, [platform]: e.target.value })
                      }
                      placeholder={`https://${platform}.com/...`}
                      className="flex-1 px-2 py-1.5 border border-border rounded-lg bg-surface text-text text-sm"
                    />
                  </div>
                ))}
              </div>

              <button
                onClick={handleSaveProfileInfo}
                disabled={profileSaving}
                className="w-full flex items-center justify-center gap-2 px-4 py-2 border border-primary/30 text-primary rounded-xl text-sm font-medium hover:bg-primary/5 disabled:opacity-50 transition-colors"
              >
                {profileSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                {tc("saveProfileInfo")}
              </button>
            </div>
          </div>
        </div>

        {/* ─── Right: Theme & Images ──────────────────── */}
        <div className="space-y-6">
          <div className="bg-surface border border-border rounded-xl p-6">
            <h2 className="text-lg font-bold text-text mb-4 flex items-center gap-2">
              <Palette className="w-5 h-5 text-text-muted" /> {tc("brandColors")}
            </h2>
            <div className="space-y-4">
              <ThemeColorPicker
                label={tc("primaryColor")}
                value={theme.primaryColor}
                onChange={(c) => updateTheme(setTheme, { primaryColor: c as ProfileTheme["primaryColor"] })}
              />
              <ThemeColorPicker
                label={tc("accentColor")}
                value={theme.accentColor}
                onChange={(c) => updateTheme(setTheme, { accentColor: c as ProfileTheme["accentColor"] })}
              />
            </div>
          </div>

          <div className="bg-surface border border-border rounded-xl p-6">
            <h2 className="text-lg font-bold text-text mb-4 flex items-center gap-2">
              <Type className="w-5 h-5 text-text-muted" /> {tc("typography")}
            </h2>
            <ThemeFontPicker
              value={theme.fontFamily}
              onChange={(f) => updateTheme(setTheme, { fontFamily: f as ProfileTheme["fontFamily"] })}
              t={tc}
            />
          </div>

          <div className="bg-surface border border-border rounded-xl p-6">
            <h2 className="text-lg font-bold text-text mb-4 flex items-center gap-2">
              <Image className="w-5 h-5 text-text-muted" /> {tc("images")}
            </h2>
            <div className="space-y-4">
              <ImageUploader
                label={tc("bannerImage")}
                currentUrl={theme.bannerImageUrl ?? null}
                onUpload={handleBannerUpload}
                uploadType="banner"
                t={tc}
              />
              <div>
                <label className="block text-sm font-medium text-text mb-2">{tc("bannerStyle")}</label>
                <div className="flex gap-2">
                  {(["gradient", "solid", "image"] as const).map((style) => (
                    <button
                      key={style}
                      onClick={() => updateTheme(setTheme, { bannerStyle: style as ProfileTheme["bannerStyle"] })}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                        theme.bannerStyle === style
                          ? "border-primary bg-primary/5 text-primary"
                          : "border-border text-text-muted hover:border-primary/30"
                      }`}
                    >
                      {tc(style)}
                    </button>
                  ))}
                </div>
              </div>
              <ImageUploader
                label={tc("logoImage")}
                currentUrl={theme.logoUrl ?? null}
                onUpload={handleLogoUpload}
                uploadType="logo"
                t={tc}
              />
            </div>
          </div>

          <button
            onClick={handleSave}
            disabled={saving}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-primary text-white rounded-xl text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {tc("saveProfile")}
          </button>

          <Link
            href={`/instructors/${config?.userId ?? ""}`}
            target="_blank"
            className="w-full flex items-center justify-center gap-2 px-4 py-3 border border-border rounded-xl text-sm text-text-muted hover:text-text hover:border-primary/30 transition-colors"
          >
            {tc("previewPublicProfile")}
          </Link>
        </div>
      </div>
    </div>
  );
}
