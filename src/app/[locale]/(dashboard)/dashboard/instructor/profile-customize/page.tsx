"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowDown,
  ArrowUp,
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
  LayoutPanelLeft,
  SlidersHorizontal,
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
  DEFAULT_NAVBAR,
  SECTION_LAYOUTS,
  HERO_LAYOUTS,
  HERO_BACKGROUNDS,
  HERO_CTA_TARGETS,
  type ProfileSection,
  type ProfileTheme,
  type ProfileNavbar,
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
  workshops: "🛠️",
  experience: "💼",
  education: "🎓",
  skills: "📈",
  featured: "⭐",
  cta: "🔔",
  custom_text: "📄",
  custom_media: "🎬",
};

const ALL_TYPES = [
  "hero",
  "stats",
  "badges",
  "bio",
  "courses",
  "social",
  "testimonials",
  "faq",
  "why_learn",
  "custom_html",
  "workshops",
  "experience",
  "education",
  "skills",
  "featured",
  "cta",
  "custom_text",
  "custom_media",
] as const;
const CONTENT_TYPES = ["hero", "stats", "badges", "bio", "courses", "social"] as const;
const CUSTOM_TYPES = [
  "testimonials",
  "faq",
  "why_learn",
  "custom_html",
  "workshops",
  "experience",
  "education",
  "skills",
  "featured",
  "cta",
  "custom_text",
  "custom_media",
] as const;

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

type ListField = {
  key: string;
  label: string;
  placeholder?: string;
  type?: "text" | "multiline" | "number";
  cls?: string;
};

function ListEditor({
  items,
  fields,
  onUpdate,
  addLabel,
  emptyLabel,
}: {
  items: Record<string, string | number>[];
  fields: ListField[];
  onUpdate: (items: Record<string, string | number>[]) => void;
  addLabel: string;
  emptyLabel: string;
}) {
  const updateItem = (i: number, key: string, value: string) => {
    const field = fields.find((f) => f.key === key);
    const next = field?.type === "number" ? Math.max(0, Math.min(100, Number(value) || 0)) : value;
    onUpdate(items.map((it, idx) => (idx === i ? { ...it, [key]: next } : it)));
  };
  const addItem = () => {
    const base = Object.fromEntries(fields.map((f) => [f.key, f.type === "number" ? 50 : ""]));
    onUpdate([...items, base]);
  };
  const inputCls = "w-full px-2 py-1 border border-border rounded bg-surface text-text text-sm";
  return (
    <div className="mt-3 space-y-3">
      {items.length === 0 && <p className="text-xs text-text-muted">{emptyLabel}</p>}
      {items.map((item, i) => (
        <div key={i} className="bg-surface-muted rounded-lg p-3 space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {fields.map((field) =>
              field.type === "multiline" ? (
                <div key={field.key} className="sm:col-span-2">
                  <label className="block text-[11px] font-medium text-text-muted mb-1">{field.label}</label>
                  <textarea
                    value={String(item[field.key] ?? "")}
                    onChange={(e) => updateItem(i, field.key, e.target.value)}
                    placeholder={field.placeholder}
                    rows={2}
                    className={`${inputCls} resize-y`}
                  />
                </div>
              ) : (
                <div key={field.key}>
                  <label className="block text-[11px] font-medium text-text-muted mb-1">{field.label}</label>
                  <input
                    type={field.type === "number" ? "number" : "text"}
                    value={String(item[field.key] ?? "")}
                    onChange={(e) => updateItem(i, field.key, e.target.value)}
                    placeholder={field.placeholder}
                    min={field.type === "number" ? 0 : undefined}
                    max={field.type === "number" ? 100 : undefined}
                    className={inputCls}
                  />
                </div>
              ),
            )}
          </div>
          <div className="flex justify-end">
            <button
              onClick={() => onUpdate(items.filter((_, idx) => idx !== i))}
              className="p-1 text-text-muted hover:text-red-600"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ))}
      {items.length < 10 && (
        <button onClick={addItem} className="flex items-center gap-1 text-xs text-primary hover:text-primary/80">
          <Plus className="w-3 h-3" /> {addLabel}
        </button>
      )}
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

  if (section.type === "workshops" || section.type === "experience" || section.type === "education" || section.type === "featured") {
    const dataItems = (section.data as { items?: Record<string, string | number>[] } | undefined)?.items ?? [];
    let fields: ListField[];
    if (section.type === "workshops") {
      fields = [
        { key: "title", label: t("customSectionItemTitle") },
        { key: "description", label: t("customSectionItemDescription"), type: "multiline" },
        { key: "link", label: t("customSectionItemLink") },
      ];
    } else if (section.type === "experience") {
      fields = [
        { key: "title", label: t("customSectionItemTitle") },
        { key: "organization", label: t("customSectionItemOrganization") },
        { key: "period", label: t("customSectionItemPeriod") },
        { key: "description", label: t("customSectionItemDescription"), type: "multiline" },
      ];
    } else if (section.type === "education") {
      fields = [
        { key: "degree", label: t("customSectionItemDegree") },
        { key: "school", label: t("customSectionItemSchool") },
        { key: "period", label: t("customSectionItemPeriod") },
        { key: "description", label: t("customSectionItemDescription"), type: "multiline" },
      ];
    } else {
      fields = [
        { key: "title", label: t("customSectionItemTitle") },
        { key: "description", label: t("customSectionItemDescription"), type: "multiline" },
        { key: "url", label: t("customSectionItemLink") },
      ];
    }
    return (
      <ListEditor
        items={dataItems}
        fields={fields}
        onUpdate={(items) => onUpdate({ type: section.type, items } as ProfileSection["data"])}
        addLabel={t("addItem")}
        emptyLabel={t("noItemsYet")}
      />
    );
  }

  if (section.type === "skills") {
    const items = (section.data as { items?: { name: string; level: number }[] } | undefined)?.items ?? [];
    return (
      <ListEditor
        items={items as Record<string, string | number>[]}
        fields={[
          { key: "name", label: t("customSkillName") },
          { key: "level", label: t("customSkillLevel"), type: "number" },
        ]}
        onUpdate={(next) => onUpdate({ type: "skills", items: next as { name: string; level: number }[] })}
        addLabel={t("addItem")}
        emptyLabel={t("noItemsYet")}
      />
    );
  }

  if (section.type === "cta") {
    const data =
      section.data && "heading" in section.data
        ? (section.data as { type: "cta"; heading?: string; text?: string; label?: string; url?: string })
        : { type: "cta" as const };
    const inputCls = "w-full px-2 py-1 border border-border rounded bg-surface text-text text-sm";
    const fieldCls = (label: string) =>
      `block text-[11px] font-medium text-text-muted mb-1 ${label}`;
    return (
      <div className="space-y-3 mt-3">
        <div>
          <label className={fieldCls("")}>{t("customCtaHeading")}</label>
          <input
            value={data.heading ?? ""}
            onChange={(e) =>
              onUpdate({ type: "cta", heading: e.target.value, text: data.text ?? "", label: data.label ?? "", url: data.url ?? "" })
            }
            className={inputCls}
          />
        </div>
        <div>
          <label className={fieldCls("")}>{t("customCtaText")}</label>
          <textarea
            value={data.text ?? ""}
            onChange={(e) =>
              onUpdate({ type: "cta", heading: data.heading ?? "", text: e.target.value, label: data.label ?? "", url: data.url ?? "" })
            }
            rows={2}
            className={`${inputCls} resize-y`}
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={fieldCls("")}>{t("customCtaLabel")}</label>
            <input
              value={data.label ?? ""}
              onChange={(e) =>
                onUpdate({ type: "cta", heading: data.heading ?? "", text: data.text ?? "", label: e.target.value, url: data.url ?? "" })
              }
              maxLength={40}
              className={inputCls}
            />
          </div>
          <div>
            <label className={fieldCls("")}>{t("customCtaUrl")}</label>
            <input
              value={data.url ?? ""}
              onChange={(e) =>
                onUpdate({ type: "cta", heading: data.heading ?? "", text: data.text ?? "", label: data.label ?? "", url: e.target.value })
              }
              placeholder="https://…"
              className={inputCls}
            />
          </div>
        </div>
      </div>
    );
  }

  if (section.type === "custom_text") {
    const text = (section.data && "text" in section.data ? (section.data as { text: string }).text : "") ?? "";
    return (
      <div className="mt-3">
        <textarea
          value={text}
          onChange={(e) => onUpdate({ type: "custom_text", text: e.target.value })}
          rows={6}
          placeholder={t("customTextPlaceholder")}
          className="w-full px-2 py-1 border border-border rounded bg-surface text-text text-sm resize-y"
        />
        <p className="text-[11px] text-text-muted mt-2">{t("customTextHint")}</p>
      </div>
    );
  }

  if (section.type === "custom_media") {
    const data =
      section.data && "mediaUrl" in section.data
        ? (section.data as { type: "custom_media"; mediaUrl: string; caption?: string })
        : { type: "custom_media" as const, mediaUrl: "" };
    const inputCls = "w-full px-2 py-1 border border-border rounded bg-surface text-text text-sm";
    return (
      <div className="space-y-3 mt-3">
        <div>
          <label className="block text-[11px] font-medium text-text-muted mb-1">{t("customMediaUrl")}</label>
          <input
            value={data.mediaUrl ?? ""}
            onChange={(e) => onUpdate({ type: "custom_media", mediaUrl: e.target.value, caption: data.caption ?? "" })}
            placeholder="https://… or /api/storage/signed?key=…"
            className={inputCls}
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-text-muted mb-1">{t("customMediaCaption")}</label>
          <input
            value={data.caption ?? ""}
            onChange={(e) => onUpdate({ type: "custom_media", mediaUrl: data.mediaUrl ?? "", caption: e.target.value })}
            maxLength={300}
            className={inputCls}
          />
        </div>
        <p className="text-[11px] text-text-muted">{t("customMediaHint")}</p>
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
      <p className="text-[11px] text-text-muted mb-2">{t("coursesDragHint")}</p>
      <DragDropContext onDragEnd={handleDragEnd}>
        <Droppable droppableId="courses">
          {(provided, snapshot) => (
            <div
              ref={provided.innerRef}
              {...provided.droppableProps}
              className={`space-y-1.5 rounded-lg transition-colors ${
                snapshot.isDraggingOver ? "bg-primary/5 ring-1 ring-primary/20" : ""
              }`}
              style={snapshot.isDraggingOver ? { minHeight: 72 } : undefined}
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

const SECTION_LAYOUT_TYPES = ["stats", "bio", "testimonials"] as const;

export default function ProfileCustomizePage() {
  const tc = useTranslations("dashboard.instructor") as unknown as (key: string, values?: Record<string, string | number>) => string;
  const [config, setConfig] = useState<ProfileLayoutConfig | null>(null);
  const [sections, setSections] = useState<ProfileSection[]>(DEFAULT_SECTIONS);
  const [theme, setTheme] = useState<ProfileTheme>(DEFAULT_PROFILE_THEME);
  const [navbar, setNavbar] = useState<ProfileNavbar>(DEFAULT_NAVBAR);
  const [selectedId, setSelectedId] = useState<string | null>(null);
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
  const [newNavLabel, setNewNavLabel] = useState("");
  const [newNavSectionId, setNewNavSectionId] = useState("");

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const layout = await getMyProfileLayout();
      setConfig(layout);
      setSections(layout.sections);
      setTheme(layout.theme);
      setNavbar(layout.navbar ?? DEFAULT_NAVBAR);
      setSelectedId((prev) => prev ?? layout.sections[0]?.id ?? null);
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
        const coursesSection = layout.sections.find((s) => s.type === "courses");
        const savedOrder = (coursesSection?.data as { courseOrder?: string[] })?.courseOrder;
        setCourseOrder(savedOrder ?? []);
      }
    } catch (e) {
      setSections(DEFAULT_SECTIONS);
      setTheme(DEFAULT_PROFILE_THEME);
      setNavbar(DEFAULT_NAVBAR);
      setSelectedId(DEFAULT_SECTIONS[0]?.id ?? null);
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
    } else if (newSectionType === "workshops") {
      newSection.data = { type: "workshops", items: [] };
    } else if (newSectionType === "experience") {
      newSection.data = { type: "experience", items: [] };
    } else if (newSectionType === "education") {
      newSection.data = { type: "education", items: [] };
    } else if (newSectionType === "skills") {
      newSection.data = { type: "skills", items: [] };
    } else if (newSectionType === "featured") {
      newSection.data = { type: "featured", items: [] };
    } else if (newSectionType === "cta") {
      newSection.data = { type: "cta", heading: "", text: "", label: "", url: "" };
    } else if (newSectionType === "custom_text") {
      newSection.data = { type: "custom_text", text: "" };
    } else if (newSectionType === "custom_media") {
      newSection.data = { type: "custom_media", mediaUrl: "", caption: "" };
    }
    setSections([...sections, newSection]);
    setSelectedId(id);
    setNewSectionType("");
  };

  const removeSection = (id: string) => {
    setSections(sections.filter((s) => s.id !== id));
    setSelectedId((prev) => {
      if (prev !== id) return prev;
      const remaining = sections.filter((s) => s.id !== id);
      return remaining[0]?.id ?? null;
    });
    setNavbar((prev) => ({
      ...prev,
      items: prev.items.filter((it) => it.sectionId !== id),
    }));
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
      const result = await saveProfileLayout(sections, theme, navbar);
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

  const addNavItem = () => {
    const label = newNavLabel.trim() || (newNavSectionId ? sections.find((s) => s.id === newNavSectionId)?.title ?? "" : "");
    if (!label) return;
    const sectionId = newNavSectionId || sections.find((s) => s.visible)?.id;
    if (!sectionId) return;
    setNavbar((prev) => ({
      ...prev,
      items: [...prev.items, { id: `nav-${Date.now()}`, label, sectionId }],
    }));
    setNewNavLabel("");
    setNewNavSectionId("");
  };

  const availableNavTargets = sections.filter((s) => s.visible);

  const previewProfile = previewData
    ? {
        ...previewData.profile,
        bio: bioText || previewData.profile.bio,
        experience: experienceText || previewData.profile.experience,
        domains: domainsList.length > 0 ? domainsList : previewData.profile.domains,
        socialLinks:
          Object.values(socialLinksMap).some(Boolean) ? socialLinksMap : previewData.profile.socialLinks,
      }
    : null;

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  const selected = sections.find((s) => s.id === selectedId) ?? null;

  return (
    <div className="p-6 max-w-[1600px] mx-auto">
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

      {/* ─── Top bar ─────────────────────────────────────── */}
      <div className="flex items-center gap-4 mb-6 flex-wrap">
        <Link
          href="/dashboard/instructor"
          className="inline-flex items-center gap-1 text-sm text-text-muted hover:text-text"
        >
          <ArrowLeft className="w-4 h-4" /> {tc("backToDashboard")}
        </Link>
        <div className="flex items-center gap-3 flex-1 min-w-[220px]">
          <Palette className="w-8 h-8 text-primary" />
          <div>
            <h1 className="text-2xl font-bold text-text">{tc("customizeProfileTitle")}</h1>
            <p className="text-sm text-text-muted">{tc("customizeProfileSubtitle")}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href={`/instructors/${config?.userId ?? ""}`}
            target="_blank"
            className="flex items-center justify-center gap-2 px-4 py-2.5 border border-border rounded-xl text-sm text-text-muted hover:text-text hover:border-primary/30 transition-colors"
          >
            {tc("previewPublicProfile")}
          </Link>
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center justify-center gap-2 px-5 py-2.5 bg-primary text-white rounded-xl text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {tc("saveProfile")}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[280px_minmax(0,1fr)_330px] gap-6">
        {/* ─── Left: Blocks & Sections ──────────────────── */}
        <div className="bg-surface border border-border rounded-xl p-4 self-start">
          <h2 className="text-sm font-bold text-text mb-1 flex items-center gap-2">
            <LayoutPanelLeft className="w-4 h-4 text-text-muted" /> {tc("blocksTitle")}
          </h2>
          <p className="text-[11px] text-text-muted mb-3">{tc("blocksHint")}</p>

          <DragDropContext onDragEnd={handleDragEnd}>
            <Droppable droppableId="sections">
              {(provided, snapshot) => (
                <div
                  ref={provided.innerRef}
                  {...provided.droppableProps}
                  className="space-y-2"
                  style={snapshot.isDraggingOver ? { minHeight: 72 } : undefined}
                >
                  {sections.map((section, index) => (
                    <Draggable key={section.id} draggableId={section.id} index={index}>
                      {(provided, snapshot) => (
                        <div
                          ref={provided.innerRef}
                          {...provided.draggableProps}
                          onClick={() => setSelectedId(section.id)}
                          className={`flex items-center gap-2 rounded-lg p-2.5 border cursor-pointer transition-colors ${
                            selectedId === section.id
                              ? "border-primary bg-primary/5"
                              : snapshot.isDragging
                                ? "border-primary/30 bg-primary/10 shadow-lg"
                                : "border-transparent hover:border-border bg-surface-muted"
                          }`}
                        >
                          <div {...provided.dragHandleProps} className="text-text-muted cursor-grab active:cursor-grabbing">
                            <GripVertical className="w-4 h-4" />
                          </div>
                          <span className="text-base">{SECTION_ICONS[section.type] ?? "📄"}</span>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-text truncate">{section.title || tc(`sectionLabels.${section.type}`)}</p>
                            <p className="text-[10px] text-text-muted font-mono uppercase">{section.type}</p>
                          </div>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleVisible(section.id);
                            }}
                            className={`p-1 rounded transition-colors ${
                              section.visible ? "text-green-600 hover:bg-green-50" : "text-text-muted hover:bg-surface-muted"
                            }`}
                            title={section.visible ? tc("hideSection") : tc("showSection")}
                          >
                            {section.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              removeSection(section.id);
                            }}
                            className="p-1 text-text-muted hover:text-red-600 rounded hover:bg-red-50"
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

          {/* Add Section */}
          <div className="flex flex-col gap-2 mt-4 pt-4 border-t border-border">
            <div className="flex items-center gap-2">
              <select
                value={newSectionType}
                onChange={(e) => setNewSectionType(e.target.value)}
                className="flex-1 px-2 py-2 border border-border rounded-lg bg-surface text-text text-sm min-w-0"
                disabled={sections.length >= 12}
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
                disabled={!newSectionType || !canAddType(newSectionType) || sections.length >= 12}
                className="flex items-center gap-2 px-3 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            {newSectionType && tc(`sectionDescriptions.${newSectionType}`) && (
              <p className="text-[11px] text-text-muted ml-1">
                {tc(`sectionDescriptions.${newSectionType}`)}
              </p>
            )}
            <div className="flex items-center justify-between">
              <button
                onClick={() => { setSections(DEFAULT_SECTIONS); }}
                className="text-xs text-text-muted hover:text-red-600 transition-colors"
                title={tc("resetToDefaultsTitle")}
              >
                {tc("resetToDefaults")}
              </button>
              <span className="text-[11px] text-text-muted">{tc("sectionCount", { count: sections.length })}</span>
            </div>
          </div>
        </div>

        {/* ─── Center: Editor + Preview ──────────────────  */}
        <div className="space-y-6 min-w-0">
          {/* Selected section editor */}
          <div className="bg-surface border border-border rounded-xl p-5">
            <h2 className="text-sm font-bold text-text mb-1 flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-text-muted" /> {tc("editorTitle")}
            </h2>
            {selected ? (
              <div className="mt-3">
                <div className="flex items-center gap-3">
                  <input
                    type="text"
                    value={selected.title}
                    onChange={(e) => updateSectionTitle(selected.id, e.target.value)}
                    maxLength={100}
                    className="flex-1 px-2 py-1.5 border border-border rounded-lg bg-surface text-text text-sm font-medium"
                  />
                  {(SECTION_LAYOUT_TYPES as readonly string[]).includes(selected.type) && (
                    <select
                      value={selected.layout ?? "default"}
                      onChange={(e) =>
                        setSections((prev) =>
                          prev.map((s) =>
                            s.id === selected.id ? { ...s, layout: e.target.value as ProfileSection["layout"] } : s,
                          ),
                        )
                      }
                      className="px-2 py-1.5 border border-border rounded-lg bg-surface text-text text-xs"
                    >
                      {SECTION_LAYOUTS.map((layout) => (
                        <option key={layout} value={layout}>
                          {tc(`sectionLayouts.${layout}`)}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                <p className="text-[11px] text-text-muted mt-2">
                  {tc(`sectionDescriptions.${selected.type}`)}
                </p>
                {selected.type === "hero" && (
                    <HeroEditor
                      section={selected}
                      onUpdate={(data) => updateSectionData(selected.id, data)}
                      theme={theme}
                      onUploadBanner={handleHeroBannerUpload}
                      t={tc}
                    />
                  )}
                  {selected.type === "custom_html" && (
                    <CustomHtmlEditor
                      section={selected}
                      onUpdate={(data) => updateSectionData(selected.id, data)}
                      t={tc}
                    />
                  )}
                  {selected.type === "courses" && (
                    <div className="mt-3">
                      {courseOrderSaving && (
                        <span className="text-[10px] text-primary animate-pulse">Saving...</span>
                      )}
                      <CoursesEditor
                        courses={instructorCourses}
                        courseOrder={courseOrder}
                        onSaveOrder={handleSaveCourseOrder}
                        saving={courseOrderSaving}
                        t={tc}
                      />
                    </div>
                  )}
                  {(CUSTOM_TYPES as readonly string[]).includes(selected.type) &&
                    selected.type !== "courses" &&
                    selected.type !== "custom_html" && (
                      <CustomSectionEditor
                        section={selected}
                        onUpdate={(data) => updateSectionData(selected.id, data)}
                        t={tc}
                      />
                    )}
                  {(CONTENT_TYPES as readonly string[]).includes(selected.type) &&
                    selected.type !== "hero" &&
                    selected.type !== "courses" && (
                      <div className="mt-3">
                        <p className="text-[11px] text-text-muted bg-surface-muted rounded-lg p-3">
                          {tc("editContentInProfileCard")}
                        </p>
                      </div>
                    )}
              </div>
            ) : (
              <p className="text-sm text-text-muted mt-3">{tc("selectSectionToEdit")}</p>
            )}
          </div>

          {/* Live preview */}
          {previewData && previewProfile && (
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
                  profile={previewProfile}
                  stats={previewData.stats}
                  badgeStanding={previewData.badgeStanding}
                  courses={previewData.courses}
                  sections={sections}
                  theme={theme}
                  navbar={navbar}
                />
              </div>
            </div>
          )}

          {/* Profile Content (Bio, Social, Domains) */}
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

              <div>
                <label className="block text-sm font-medium text-text mb-1">{tc("experienceLabel")}</label>
                <input
                  value={experienceText}
                  onChange={(e) => setExperienceText(e.target.value)}
                  placeholder={tc("experiencePlaceholder")}
                  className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
                />
              </div>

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

        {/* ─── Right: Properties ───────────────────────── */}
        <div className="space-y-6">
          <div className="bg-surface border border-border rounded-xl p-5">
            <h2 className="text-sm font-bold text-text mb-4 flex items-center gap-2">
              <Palette className="w-4 h-4 text-text-muted" /> {tc("brandColors")}
            </h2>
            <div className="space-y-4">
              <ThemeColorPicker
                label={tc("primaryColor")}
                value={theme.primaryColor}
                onChange={(c) => updateTheme(setTheme, { primaryColor: c as ProfileTheme["primaryColor"] })}
              />
              <ThemeColorPicker
                label={tc("secondaryColor")}
                value={theme.secondaryColor}
                onChange={(c) => updateTheme(setTheme, { secondaryColor: c as ProfileTheme["secondaryColor"] })}
              />
              <ThemeColorPicker
                label={tc("accentColor")}
                value={theme.accentColor}
                onChange={(c) => updateTheme(setTheme, { accentColor: c as ProfileTheme["accentColor"] })}
              />
              <ThemeColorPicker
                label={tc("backgroundColor")}
                value={theme.backgroundColor}
                onChange={(c) => updateTheme(setTheme, { backgroundColor: c as ProfileTheme["backgroundColor"] })}
              />
              <ThemeColorPicker
                label={tc("textColor")}
                value={theme.textColor}
                onChange={(c) => updateTheme(setTheme, { textColor: c as ProfileTheme["textColor"] })}
              />
            </div>
          </div>

          <div className="bg-surface border border-border rounded-xl p-5">
            <h2 className="text-sm font-bold text-text mb-4 flex items-center gap-2">
              <Type className="w-4 h-4 text-text-muted" /> {tc("typography")}
            </h2>
            <ThemeFontPicker
              value={theme.fontFamily}
              onChange={(f) => updateTheme(setTheme, { fontFamily: f as ProfileTheme["fontFamily"] })}
              t={tc}
            />
          </div>

          <div className="bg-surface border border-border rounded-xl p-5">
            <h2 className="text-sm font-bold text-text mb-4 flex items-center gap-2">
              <Image className="w-4 h-4 text-text-muted" /> {tc("images")}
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

          <div className="bg-surface border border-border rounded-xl p-5">
            <h2 className="text-sm font-bold text-text mb-1 flex items-center gap-2">
              <Link2 className="w-4 h-4 text-text-muted" /> {tc("navTitle")}
            </h2>
            <p className="text-[11px] text-text-muted mb-3">{tc("navHint")}</p>

            <label className="flex items-center gap-2 text-sm text-text mb-3 cursor-pointer">
              <input
                type="checkbox"
                checked={navbar.enabled}
                onChange={(e) => setNavbar((prev) => ({ ...prev, enabled: e.target.checked }))}
                className="w-4 h-4 accent-primary"
              />
              {tc("navEnabled")}
            </label>

            {navbar.enabled && (
              <div className="space-y-3">
                <div className="space-y-1.5">
                  {navbar.items.map((item, i) => {
                    const section = sections.find((s) => s.id === item.sectionId);
                    return (
                      <div key={item.id} className="flex items-center gap-1.5 bg-surface-muted rounded-lg p-2">
                        <div className="flex flex-col">
                          <button
                            onClick={() =>
                              i > 0 &&
                              setNavbar((prev) => {
                                const items = Array.from(prev.items);
                                [items[i - 1], items[i]] = [items[i], items[i - 1]];
                                return { ...prev, items };
                              })
                            }
                            disabled={i === 0}
                            className="text-text-muted hover:text-text disabled:opacity-30"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            onClick={() =>
                              i < navbar.items.length - 1 &&
                              setNavbar((prev) => {
                                const items = Array.from(prev.items);
                                [items[i], items[i + 1]] = [items[i + 1], items[i]];
                                return { ...prev, items };
                              })
                            }
                            disabled={i >= navbar.items.length - 1}
                            className="text-text-muted hover:text-text disabled:opacity-30"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                        </div>
                        <div className="flex-1 min-w-0">
                          <input
                            type="text"
                            value={item.label}
                            maxLength={60}
                            onChange={(e) =>
                              setNavbar((prev) => ({
                                ...prev,
                                items: prev.items.map((it) =>
                                  it.id === item.id ? { ...it, label: e.target.value } : it,
                                ),
                              }))
                            }
                            placeholder={tc("navItemLabel")}
                            className="w-full px-2 py-1 border border-border rounded bg-surface text-text text-sm mb-1"
                          />
                          <select
                            value={item.sectionId}
                            onChange={(e) =>
                              setNavbar((prev) => ({
                                ...prev,
                                items: prev.items.map((it) =>
                                  it.id === item.id ? { ...it, sectionId: e.target.value } : it,
                                ),
                              }))
                            }
                            className="w-full px-2 py-1 border border-border rounded bg-surface text-text text-xs"
                          >
                            {availableNavTargets.map((s) => (
                              <option key={s.id} value={s.id}>
                                {SECTION_ICONS[s.type]} {s.title || tc(`sectionLabels.${s.type}`)}
                              </option>
                            ))}
                          </select>
                          <p className="text-[10px] text-text-muted mt-1">
                            {tc("navItemTarget")}: {section ? section.title || tc(`sectionLabels.${section.type}`) : "—"}
                          </p>
                        </div>
                        <button
                          onClick={() =>
                            setNavbar((prev) => ({ ...prev, items: prev.items.filter((it) => it.id !== item.id) }))
                          }
                          className="p-1 text-text-muted hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>

                {availableNavTargets.length > 0 && navbar.items.length < 8 && (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newNavLabel}
                      onChange={(e) => setNewNavLabel(e.target.value)}
                      placeholder={tc("navItemLabel")}
                      maxLength={60}
                      className="flex-none w-28 px-2 py-1.5 border border-border rounded-lg bg-surface text-text text-sm"
                    />
                    <select
                      value={newNavSectionId}
                      onChange={(e) => setNewNavSectionId(e.target.value)}
                      className="flex-1 px-2 py-1.5 border border-border rounded-lg bg-surface text-text text-sm min-w-0"
                    >
                      <option value="">{tc("navSectionPlaceholder")}</option>
                      {availableNavTargets.map((s) => (
                        <option key={s.id} value={s.id}>
                          {SECTION_ICONS[s.type]} {s.title || tc(`sectionLabels.${s.type}`)}
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={addNavItem}
                      className="flex items-center justify-center px-3 py-1.5 bg-primary text-white rounded-lg text-sm hover:bg-primary/90"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                )}
                {availableNavTargets.length === 0 && (
                  <p className="text-[11px] text-text-muted">{tc("navNoSections")}</p>
                )}
              </div>
            )}
          </div>

          <button
            onClick={handleSave}
            disabled={saving}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-primary text-white rounded-xl text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {tc("saveProfile")}
          </button>
        </div>
      </div>
    </div>
  );
}