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
} from "lucide-react";
import { DragDropContext, Droppable, Draggable, type DropResult } from "@hello-pangea/dnd";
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
  type ProfileSection,
  type ProfileTheme,
} from "@/lib/validations/profile-layout";
import { getMyProfile, updateMyProfile, type MyProfileData } from "@/actions/profile";

function updateTheme(
  setTheme: React.Dispatch<React.SetStateAction<ProfileTheme>>,
  update: Partial<ProfileTheme>,
) {
  setTheme((prev) => ({ ...prev, ...update }));
}

const SECTION_LABELS: Record<string, string> = {
  hero: "Hero Banner",
  stats: "Stats Grid",
  bio: "About / Bio",
  courses: "Published Courses",
  social: "Social Links",
  testimonials: "Testimonials",
  faq: "FAQ",
  why_learn: "Why Learn With Me",
};

const SECTION_DESCRIPTIONS: Record<string, string> = {
  hero: "Profile banner with avatar, name, domains, and social icons",
  stats: "Stats grid showing total students, courses, rating, and years active",
  bio: "Your bio and experience section",
  courses: "Grid of your published courses with enrollment counts",
  social: "Social media link buttons (Twitter, LinkedIn, YouTube, etc.)",
  testimonials: "Quote cards from your students",
  faq: "Expandable questions and answers",
  why_learn: "Custom heading with bullet points about why students should learn from you",
};

const SECTION_ICONS: Record<string, string> = {
  hero: "🎨",
  stats: "📊",
  bio: "📝",
  courses: "📚",
  social: "🔗",
  testimonials: "💬",
  faq: "❓",
  why_learn: "🎓",
};

const ALL_TYPES = ["hero", "stats", "bio", "courses", "social", "testimonials", "faq", "why_learn"] as const;
const CONTENT_TYPES = ["hero", "stats", "bio", "courses", "social"] as const;
const CUSTOM_TYPES = ["testimonials", "faq", "why_learn"] as const;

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
}: {
  value: string;
  onChange: (f: string) => void;
}) {
  return (
    <div>
      <label className="block text-sm font-medium text-text mb-2">Font Family</label>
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
}: {
  label: string;
  currentUrl: string | null;
  onUpload: (url: string) => void;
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
        const url = await uploadProfileImage(base64, file.type, label === "Banner Image" ? "banner" : "logo");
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
          {currentUrl ? "Change" : "Upload"}
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleFile} className="hidden" />
        </label>
      </div>
    </div>
  );
}

function CustomSectionEditor({
  section,
  onUpdate,
}: {
  section: ProfileSection;
  onUpdate: (data: ProfileSection["data"]) => void;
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
              placeholder="Testimonial quote..."
              rows={2}
              className="w-full px-2 py-1 border border-border rounded bg-surface text-text text-sm resize-y"
            />
            <div className="flex gap-2">
              <input
                value={item.author}
                onChange={(e) => updateItem(i, "author", e.target.value)}
                placeholder="Author name"
                className="flex-1 px-2 py-1 border border-border rounded bg-surface text-text text-sm"
              />
              <input
                value={item.role ?? ""}
                onChange={(e) => updateItem(i, "role", e.target.value)}
                placeholder="Role (optional)"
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
            <Plus className="w-3 h-3" /> Add Testimonial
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
              placeholder="Question"
              className="w-full px-2 py-1 border border-border rounded bg-surface text-text text-sm"
            />
            <div className="flex gap-2">
              <textarea
                value={item.answer}
                onChange={(e) => updateItem(i, "answer", e.target.value)}
                placeholder="Answer"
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
            <Plus className="w-3 h-3" /> Add FAQ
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
          placeholder="Section heading"
          className="w-full px-2 py-1 border border-border rounded bg-surface text-text text-sm"
        />
        {data.points.map((point, i) => (
          <div key={i} className="flex gap-2">
            <input
              value={point}
              onChange={(e) => updatePoint(i, e.target.value)}
              placeholder={`Point ${i + 1}`}
              className="flex-1 px-2 py-1 border border-border rounded bg-surface text-text text-sm"
            />
            <button onClick={() => removePoint(i)} className="p-1 text-text-muted hover:text-red-600">
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
        {data.points.length < 10 && (
          <button onClick={addPoint} className="flex items-center gap-1 text-xs text-primary hover:text-primary/80">
            <Plus className="w-3 h-3" /> Add Point
          </button>
        )}
      </div>
    );
  }

  return null;
}

export default function ProfileCustomizePage() {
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

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const [layout, myProfile] = await Promise.all([
        getMyProfileLayout(),
        getMyProfile(),
      ]);
      setConfig(layout);
      setSections(layout.sections);
      setTheme(layout.theme);
      if (myProfile?.instructorProfile) {
        setProfileData(myProfile);
        setBioText(myProfile.instructorProfile.bio);
        setExperienceText(myProfile.instructorProfile.experience ?? "");
        setDomainsList(myProfile.instructorProfile.domains ?? []);
        setSocialLinksMap(myProfile.instructorProfile.socialLinks ?? {});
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

  const existingTypes = new Set(sections.map((s) => s.type));

  const canAddType = (type: string) => !existingTypes.has(type as ProfileSection["type"]);

  const addSection = () => {
    if (!newSectionType) return;
    if (!canAddType(newSectionType)) return;
    const id = `${newSectionType}-${Date.now()}`;
    const newSection: ProfileSection = {
      id,
      type: newSectionType as ProfileSection["type"],
      title: SECTION_LABELS[newSectionType] ?? newSectionType,
      visible: true,
    };
    if (newSectionType === "testimonials") {
      newSection.data = { type: "testimonials", items: [] };
    } else if (newSectionType === "faq") {
      newSection.data = { type: "faq", items: [] };
    } else if (newSectionType === "why_learn") {
      newSection.data = { type: "why_learn", heading: "Why Learn With Me", points: [] };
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
        setProfileError(result.error ?? "Failed to save profile info");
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
        <ArrowLeft className="w-4 h-4" /> Back to Dashboard
      </Link>

      <div className="flex items-center gap-3 mb-6">
        <Palette className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-text">Customize Profile</h1>
          <p className="text-sm text-text-muted">
            Arrange sections, pick colors, and build your public profile page
          </p>
        </div>
      </div>

      {error && (
        <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700 flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="underline text-xs">
            dismiss
          </button>
        </div>
      )}

      {saved && (
        <div className="p-3 mb-4 bg-green-50 border border-green-200 rounded-lg text-sm text-green-700">
          Profile saved successfully.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* ─── Left: Section Order ─────────────────────── */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-surface border border-border rounded-xl p-6">
            <h2 className="text-lg font-bold text-text mb-4 flex items-center gap-2">
              <GripVertical className="w-5 h-5 text-text-muted" /> Section Order
            </h2>
            <p className="text-xs text-text-muted mb-4">
              Drag to reorder. Toggle visibility. All section types can be added from the dropdown below. Duplicate types
              are prevented. Edit built-in section content in the "Profile Content" card. Custom sections are edited inline.
            </p>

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
                              title={section.visible ? "Hide section" : "Show section"}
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
              if (CUSTOM_TYPES.includes(type as typeof CUSTOM_TYPES[number])) {
                return (
                  <div key={`editor-${section.id}`} className="ml-8 mt-2 mb-2">
                    <p className="text-xs font-medium text-text-muted mb-1">
                      Edit: {section.title}
                    </p>
                    <CustomSectionEditor
                      section={section}
                      onUpdate={(data) => updateSectionData(section.id, data)}
                    />
                  </div>
                );
              }
              if (CONTENT_TYPES.includes(type as typeof CONTENT_TYPES[number])) {
                return (
                  <div key={`note-${section.id}`} className="ml-8 mt-1 mb-1">
                    <p className="text-[11px] text-text-muted">
                      Content for this section is edited in the "Profile Content" card below.
                    </p>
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
                  <option value="">Add a section...</option>
                  <optgroup label="Content Sections">
                    {CONTENT_TYPES.map((type) => (
                      <option key={type} value={type} disabled={existingTypes.has(type)}>
                        {SECTION_ICONS[type]} {SECTION_LABELS[type]}
                        {existingTypes.has(type) ? " (added)" : ""}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Custom Sections">
                    {CUSTOM_TYPES.map((type) => (
                      <option key={type} value={type} disabled={existingTypes.has(type)}>
                        {SECTION_ICONS[type]} {SECTION_LABELS[type]}
                        {existingTypes.has(type) ? " (added)" : ""}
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
                  Add
                </button>
              </div>
              {newSectionType && SECTION_DESCRIPTIONS[newSectionType] && (
                <p className="text-xs text-text-muted ml-1">
                  {SECTION_DESCRIPTIONS[newSectionType]}
                </p>
              )}
              <div className="flex items-center gap-2">
                <button
                  onClick={() => { setSections(DEFAULT_SECTIONS); }}
                  className="text-xs text-text-muted hover:text-red-600 transition-colors"
                  title="Reset all sections to defaults"
                >
                  Reset to defaults
                </button>
              </div>
            </div>
          </div>

          {/* ─── Profile Content (Bio, Social, Domains) ─── */}
          <div className="bg-surface border border-border rounded-xl p-6">
            <h2 className="text-lg font-bold text-text mb-4 flex items-center gap-2">
              <User className="w-5 h-5 text-text-muted" /> Profile Content
            </h2>
            <p className="text-xs text-text-muted mb-4">
              Edit the content shown in your built-in sections (bio, social links, domains).
            </p>

            {profileSaved && (
              <div className="p-2 mb-3 bg-green-50 border border-green-200 rounded-lg text-xs text-green-700">
                Profile info saved.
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
                <label className="block text-sm font-medium text-text mb-1">Bio</label>
                <textarea
                  value={bioText}
                  onChange={(e) => setBioText(e.target.value)}
                  rows={4}
                  placeholder="Tell students about yourself..."
                  className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm resize-y"
                />
              </div>

              {/* Experience */}
              <div>
                <label className="block text-sm font-medium text-text mb-1">Experience</label>
                <input
                  value={experienceText}
                  onChange={(e) => setExperienceText(e.target.value)}
                  placeholder="e.g. 10+ years in web development"
                  className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
                />
              </div>

              {/* Domains */}
              <div>
                <label className="block text-sm font-medium text-text mb-1 flex items-center gap-1">
                  <Tags className="w-3.5 h-3.5" /> Domains / Expertise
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
                    placeholder="Add a domain..."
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
                  <Link2 className="w-3.5 h-3.5" /> Social Links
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
                Save Profile Info
              </button>
            </div>
          </div>
        </div>

        {/* ─── Right: Theme & Images ──────────────────── */}
        <div className="space-y-6">
          <div className="bg-surface border border-border rounded-xl p-6">
            <h2 className="text-lg font-bold text-text mb-4 flex items-center gap-2">
              <Palette className="w-5 h-5 text-text-muted" /> Brand Colors
            </h2>
            <div className="space-y-4">
              <ThemeColorPicker
                label="Primary Color"
                value={theme.primaryColor}
                onChange={(c) => updateTheme(setTheme, { primaryColor: c as ProfileTheme["primaryColor"] })}
              />
              <ThemeColorPicker
                label="Accent Color"
                value={theme.accentColor}
                onChange={(c) => updateTheme(setTheme, { accentColor: c as ProfileTheme["accentColor"] })}
              />
            </div>
          </div>

          <div className="bg-surface border border-border rounded-xl p-6">
            <h2 className="text-lg font-bold text-text mb-4 flex items-center gap-2">
              <Type className="w-5 h-5 text-text-muted" /> Typography
            </h2>
            <ThemeFontPicker
              value={theme.fontFamily}
              onChange={(f) => updateTheme(setTheme, { fontFamily: f as ProfileTheme["fontFamily"] })}
            />
          </div>

          <div className="bg-surface border border-border rounded-xl p-6">
            <h2 className="text-lg font-bold text-text mb-4 flex items-center gap-2">
              <Image className="w-5 h-5 text-text-muted" /> Images
            </h2>
            <div className="space-y-4">
              <ImageUploader
                label="Banner Image"
                currentUrl={theme.bannerImageUrl ?? null}
                onUpload={handleBannerUpload}
              />
              <div>
                <label className="block text-sm font-medium text-text mb-2">Banner Style</label>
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
                      {style.charAt(0).toUpperCase() + style.slice(1)}
                    </button>
                  ))}
                </div>
              </div>
              <ImageUploader
                label="Logo Image"
                currentUrl={theme.logoUrl ?? null}
                onUpload={handleLogoUpload}
              />
            </div>
          </div>

          <button
            onClick={handleSave}
            disabled={saving}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-primary text-white rounded-xl text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            Save Profile
          </button>

          <Link
            href={`/instructors/${config?.userId ?? ""}`}
            target="_blank"
            className="w-full flex items-center justify-center gap-2 px-4 py-3 border border-border rounded-xl text-sm text-text-muted hover:text-text hover:border-primary/30 transition-colors"
          >
            Preview Public Profile
          </Link>
        </div>
      </div>
    </div>
  );
}
