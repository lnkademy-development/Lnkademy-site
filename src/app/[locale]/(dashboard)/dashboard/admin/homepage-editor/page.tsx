"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Palette,
  Loader2,
  Save,
  Plus,
  Trash2,
  GripVertical,
  Eye,
  EyeOff,
  Search,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import { DragDropContext, Droppable, Draggable, type DropResult } from "@hello-pangea/dnd";
import {
  getHomepageLayout,
  saveHomepageLayout,
  searchCoursesForEditor,
  searchInstructorsForEditor,
  getCoursesByIds,
  getInstructorsByIds,
  type Section,
  type LayoutConfig,
} from "@/actions/homepage";
import { SECTION_STYLES, type SectionStyleKey } from "@/lib/homepage-layout";
import { useTranslations } from "next-intl";

// ─── Section-type registry (multi-instance allowed) ─────

interface RegistryEntry {
  type: string;
  label: string;
  courseRail?: boolean;
  instructorRail?: boolean;
}

const SECTION_REGISTRY: RegistryEntry[] = [
  { type: "search_hero", label: "Search Hero" },
  { type: "hero", label: "Hero" },
  { type: "popular_courses", label: "Popular Courses", courseRail: true },
  { type: "trending_courses", label: "Trending Courses", courseRail: true },
  { type: "new_releases", label: "New Releases", courseRail: true },
  { type: "recommended_courses", label: "Recommended Courses", courseRail: true },
  { type: "diplomas", label: "Diplomas" },
  { type: "sponsored", label: "Sponsored" },
  { type: "category_browser", label: "Category Browser" },
  { type: "category_pills", label: "Category Pills" },
  { type: "best_instructors", label: "Best Instructors", instructorRail: true },
  { type: "why_lnkademy", label: "Why LNKADEMY" },
];

const registryLabel = (type: string) => SECTION_REGISTRY.find((r) => r.type === type)?.label ?? type;

interface CourseRef {
  id: string;
  title: string;
  slug: string;
  thumbnailUrl: string | null;
}

interface InstructorRef {
  id: string;
  name: string;
  avatarUrl: string | null;
}

// ─── Curated course panel ───────────────────────────────

function CuratedListPanel({
  section,
  setSections,
  t,
}: {
  section: Section;
  setSections: (fn: (prev: Section[]) => Section[]) => void;
  t: (key: string) => string;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<CourseRef[] | InstructorRef[]>([]);
  const [searching, setSearching] = useState(false);
  const [courseMap, setCourseMap] = useState<Record<string, CourseRef>>({});
  const [instructorMap, setInstructorMap] = useState<Record<string, InstructorRef>>({});
  const [hydrated, setHydrated] = useState(false);

  const isInstructorRail = Boolean(SECTION_REGISTRY.find((r) => r.type === section.type)?.instructorRail);
  const ids = section.config?.[isInstructorRail ? "instructors" : "courses"] ?? [];

  const updateConfig = useCallback(
    (patch: Partial<NonNullable<Section["config"]>>) => {
      setSections((prev) =>
        prev.map((s) =>
          s.id === section.id ? { ...s, config: { ...(s.config ?? {}), ...patch } } : s
        )
      );
    },
    [section.id, setSections]
  );

  // Hydrate selected IDs once on mount/open
  useEffect(() => {
    if (hydrated || ids.length === 0) {
      setHydrated(true);
      return;
    }
    let cancelled = false;
    (async () => {
      if (isInstructorRail) {
        const list = (await getInstructorsByIds(ids)) as InstructorRef[];
        if (!cancelled) {
          setInstructorMap((m) => {
            const next = { ...m };
            for (const it of list) next[it.id] = it;
            return next;
          });
        }
      } else {
        const list = (await getCoursesByIds(ids)) as CourseRef[];
        if (!cancelled) {
          setCourseMap((m) => {
            const next = { ...m };
            for (const c of list) next[c.id] = c;
            return next;
          });
        }
      }
      if (!cancelled) setHydrated(true);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section.id]);

  const runSearch = async () => {
    if (!query.trim()) return;
    setSearching(true);
    try {
      if (isInstructorRail) {
        const list = (await searchInstructorsForEditor(query)) as InstructorRef[];
        setResults(list);
        setInstructorMap((m) => {
          const next = { ...m };
          for (const it of list) next[it.id] = it;
          return next;
        });
      } else {
        const list = (await searchCoursesForEditor(query)) as CourseRef[];
        setResults(list);
        setCourseMap((m) => {
          const next = { ...m };
          for (const c of list) next[c.id] = c;
          return next;
        });
      }
    } finally {
      setSearching(false);
    }
  };

  const alreadySelected = (id: string) => ids.includes(id);

  const addItem = (id: string) => {
    if (alreadySelected(id)) return;
    updateConfig({ [isInstructorRail ? "instructors" : "courses"]: [...ids, id] });
  };

  const removeItem = (id: string) => {
    updateConfig({ [isInstructorRail ? "instructors" : "courses"]: ids.filter((x) => x !== id) });
  };

  return (
    <div className="mt-3 space-y-3 border-t border-border pt-3">
      {/* Search + add */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && runSearch()}
            placeholder={isInstructorRail ? t("searchInstructorsPlaceholder") : t("searchCoursesPlaceholder")}
            className="w-full pl-9 pr-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
          />
        </div>
        <button
          onClick={runSearch}
          disabled={searching}
          className="px-3 py-2 bg-surface-muted text-text rounded-lg text-sm font-medium hover:bg-border disabled:opacity-50"
        >
          {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : t("search")}
        </button>
      </div>

      {results.length > 0 && (
        <div className="border border-border rounded-lg overflow-hidden">
          {results.map((r) => {
            const display = "name" in r ? r.name : r.title;
            return (
              <div
                key={r.id}
                className="flex items-center justify-between px-3 py-2 bg-surface hover:bg-surface-muted border-b border-border last:border-b-0"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center text-[10px] font-bold text-primary shrink-0">
                    {display.charAt(0)}
                  </span>
                  <span className="text-sm text-text truncate">{display}</span>
                </div>
                <button
                  onClick={() => addItem(r.id)}
                  disabled={alreadySelected(r.id)}
                  className="px-2 py-1 text-xs font-medium text-primary hover:bg-primary/10 rounded disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {alreadySelected(r.id) ? "✓" : "+ " + t("add")}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Selected list with DnD ordering */}
      {ids.length > 0 ? (
        <Droppable droppableId={`${isInstructorRail ? "instructors" : "courses"}-${section.id}`}>
          {(provided) => (
            <div ref={provided.innerRef} {...provided.droppableProps} className="space-y-1.5">
              <p className="text-xs font-medium text-text-muted">
                {isInstructorRail ? t("curateInstructors") : t("curateCourses")}
              </p>
              {ids.map((id, i) => {
                const meta = isInstructorRail ? instructorMap[id] : courseMap[id];
                const display = meta ? ("name" in meta ? meta.name : meta.title) : id;
                return (
                  <Draggable key={id} draggableId={`${section.id}:${id}`} index={i}>
                    {(provided) => (
                      <div
                        ref={provided.innerRef}
                        {...provided.draggableProps}
                        className="flex items-center gap-2 bg-surface-muted rounded-lg px-2 py-1.5"
                      >
                        <div {...provided.dragHandleProps}>
                          <GripVertical className="w-3.5 h-3.5 text-text-muted cursor-grab" />
                        </div>
                        <span className="w-5 h-5 rounded-full bg-primary/10 flex items-center justify-center text-[10px] font-bold text-primary shrink-0">
                          {display.charAt(0)}
                        </span>
                        <span className="text-sm text-text truncate flex-1">{display}</span>
                        <button
                          onClick={() => removeItem(id)}
                          className="p-1 text-text-muted hover:text-red-600 rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </Draggable>
                );
              })}
              {provided.placeholder}
            </div>
          )}
        </Droppable>
      ) : (
        <p className="text-xs text-text-muted">
          {isInstructorRail ? t("noCuratedInstructors") : t("noCuratedCourses")}
        </p>
      )}
    </div>
  );
}

// ─── Layout editor ──────────────────────────────────────

function LayoutEditor({
  config,
  onSave,
  saving,
  t,
}: {
  config: LayoutConfig;
  saving: boolean;
  onSave: (sections: Section[]) => void;
  t: (key: string) => string;
}) {
  const [sections, setSections] = useState<Section[]>(config.sections);
  const [newType, setNewType] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  const setSectionsState = useCallback((fn: (prev: Section[]) => Section[]) => {
    setSections(fn);
  }, []);

  const addSection = () => {
    if (!newType || !newTitle) return;
    setSections([
      ...sections,
      { id: `temp-${Date.now()}`, type: newType, title: newTitle, visible: true },
    ]);
    setNewType("");
    setNewTitle("");
  };

  const removeSection = (id: string) => {
    setSections(sections.filter((s) => s.id !== id));
  };

  const toggleVisible = (id: string) => {
    setSections(sections.map((s) => (s.id === id ? { ...s, visible: !s.visible } : s)));
  };

  const updateTitle = (id: string, title: string) => {
    setSections(sections.map((s) => (s.id === id ? { ...s, title } : s)));
  };

  const updateSubtitle = (id: string, subtitle: string) => {
    setSections(sections.map((s) => (s.id === id ? { ...s, subtitle: subtitle || undefined } : s)));
  };

  const updateStyle = (id: string, style: SectionStyleKey) => {
    setSections(sections.map((s) => (s.id === id ? { ...s, config: { ...(s.config ?? {}), style } } : s)));
  };

  const updateLimit = (id: string, limit: string) => {
    const n = parseInt(limit, 10);
    setSections(
      sections.map((s) => {
        if (s.id !== id) return s;
        const next = { ...(s.config ?? {}) };
        if (Number.isFinite(n) && n > 0 && n <= 40) next.limit = n;
        else delete next.limit;
        return { ...s, config: next };
      })
    );
  };

  const handleSectionDragEnd = (result: DropResult) => {
    if (!result.destination) return;
    const next = [...sections];
    const [removed] = next.splice(result.source.index, 1);
    next.splice(result.destination.index, 0, removed);
    setSections(next);
  };

  const handleDragEnd = (result: DropResult) => {
    if (!result.destination) return;
    const sourceDroppableId = result.source.droppableId;
    if (sourceDroppableId === "homepage-sections") {
      handleSectionDragEnd(result);
      return;
    }
    // Curated course/instructor list reorder (single shared DragDropContext)
    const match = sourceDroppableId.match(/^(courses|instructors)-(.*)$/);
    if (!match) return;
    const kind = match[1] as "courses" | "instructors";
    const sectionId = match[2];
    setSections((prev) =>
      prev.map((s) => {
        if (s.id !== sectionId) return s;
        const list = [...(s.config?.[kind] ?? [])];
        if (result.source.index >= list.length || result.destination!.index > list.length) return s;
        const [removed] = list.splice(result.source.index, 1);
        list.splice(result.destination!.index, 0, removed);
        return { ...s, config: { ...(s.config ?? {}), [kind]: list } };
      })
    );
  };

  const railTypes = useMemo(
    () => new Set(SECTION_REGISTRY.filter((r) => r.courseRail || r.instructorRail).map((r) => r.type)),
    []
  );

  return (
    <div>
      <DragDropContext onDragEnd={handleDragEnd}>
        <Droppable droppableId="homepage-sections">
          {(provided) => (
            <div ref={provided.innerRef} {...provided.droppableProps} className="space-y-2 mb-6">
              {sections.length === 0 && (
                <p className="text-sm text-text-muted py-4">{t("noSections")}</p>
              )}
              {sections.map((section, i) => (
                <div key={section.id} className="bg-surface-muted rounded-lg p-3">
                  <Draggable draggableId={section.id} index={i}>
                    {(provided) => (
                      <div
                        ref={provided.innerRef}
                        {...provided.draggableProps}
                        className="flex items-center gap-3"
                      >
                        <div {...provided.dragHandleProps}>
                          <GripVertical className="w-4 h-4 text-text-muted cursor-grab" />
                        </div>
                        <input
                          type="text"
                          value={section.title}
                          onChange={(e) => updateTitle(section.id, e.target.value)}
                          className="flex-1 px-2 py-1 border border-border rounded bg-surface text-text text-sm"
                        />
                        <span className="text-xs text-text-muted font-mono">{registryLabel(section.type)}</span>
                        <button
                          onClick={() => setExpanded((e) => ({ ...e, [section.id]: !e[section.id] }))}
                          className="p-1.5 text-text-muted hover:text-text rounded-lg"
                          title={expanded[section.id] ? "Collapse" : "Expand"}
                        >
                          {expanded[section.id] ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          onClick={() => toggleVisible(section.id)}
                          className={`p-1.5 rounded-lg ${
                            section.visible
                              ? "text-green-600 hover:bg-green-50"
                              : "text-gray-400 hover:bg-gray-100"
                          }`}
                          title={section.visible ? t("active") : t("inactive")}
                        >
                          {section.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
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

                  {expanded[section.id] && (
                    <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs text-text-muted mb-1">{t("sectionSubtitle")}</label>
                        <input
                          type="text"
                          value={section.subtitle ?? ""}
                          onChange={(e) => updateSubtitle(section.id, e.target.value)}
                          placeholder={t("sectionSubtitlePlaceholder")}
                          className="w-full px-2 py-1 border border-border rounded bg-surface text-text text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-text-muted mb-1">{t("sectionStyle")}</label>
                        <select
                          value={section.config?.style ?? "default"}
                          onChange={(e) => updateStyle(section.id, e.target.value as SectionStyleKey)}
                          className="w-full px-2 py-1 border border-border rounded bg-surface text-text text-sm"
                        >
                          {SECTION_STYLES.map((s) => (
                            <option key={s} value={s}>
                              {t(`style_${s}`)}
                            </option>
                          ))}
                        </select>
                      </div>
                      {railTypes.has(section.type) && (
                        <>
                          <div>
                            <label className="block text-xs text-text-muted mb-1">{t("sectionLimit")}</label>
                            <input
                              type="number"
                              min={1}
                              max={40}
                              value={section.config?.limit ?? ""}
                              onChange={(e) => updateLimit(section.id, e.target.value)}
                              placeholder="8"
                              className="w-full px-2 py-1 border border-border rounded bg-surface text-text text-sm"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <CuratedListPanel
                              section={section}
                              setSections={setSectionsState}
                              t={t}
                            />
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              ))}
              {provided.placeholder}
            </div>
          )}
        </Droppable>
      </DragDropContext>

      <div className="flex items-end gap-4 mb-6">
        <div className="flex-1">
          <label className="block text-sm text-text-muted mb-1">{t("sectionType")}</label>
          <select
            value={newType}
            onChange={(e) => setNewType(e.target.value)}
            className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
          >
            <option value="">{t("selectSectionType")}</option>
            {SECTION_REGISTRY.map((r) => (
              <option key={r.type} value={r.type}>
                {r.label}
              </option>
            ))}
          </select>
        </div>
        <div className="flex-1">
          <label className="block text-sm text-text-muted mb-1">{t("sectionTitle")}</label>
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="e.g. Featured Courses"
            className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
          />
        </div>
        <button
          onClick={addSection}
          disabled={!newType || !newTitle}
          className="flex items-center gap-2 px-4 py-2 bg-surface-muted text-text rounded-lg text-sm font-medium hover:bg-border disabled:opacity-50"
        >
          <Plus className="w-4 h-4" />
          {t("add")}
        </button>
      </div>

      <button
        onClick={() => onSave(sections)}
        disabled={saving}
        className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-50"
      >
        {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
        {t("saveLayout")}
      </button>
    </div>
  );
}

// ─── Page ───────────────────────────────────────────────

export default function AdminHomepageEditorPage() {
  const t = useTranslations("dashboard.admin");
  const [config, setConfig] = useState<LayoutConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    getHomepageLayout("en")
      .then(setConfig)
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (sections: Section[]) => {
    setSaving(true);
    setSaved(false);
    try {
      const result = await saveHomepageLayout(sections, "en");
      setConfig(result);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <Palette className="w-8 h-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-text">{t("homepageEditorTitle")}</h1>
          <p className="text-sm text-text-muted">{t("homepageEditorSubtitle")}</p>
        </div>
      </div>

      {error && (
        <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
          <button onClick={() => setError(null)} className="ml-2 underline">{t("dismiss")}</button>
        </div>
      )}

      {saved && (
        <div className="p-3 mb-4 bg-green-50 border border-green-200 rounded-lg text-sm text-green-700">
          {t("layoutSaved")}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : config ? (
        <div className="bg-surface border border-border rounded-lg p-6">
          <p className="text-xs text-text-muted mb-4">
            Locale: {config.locale} | Last updated: {new Date(config.updatedAt).toLocaleString()}
          </p>
          <LayoutEditor config={config} saving={saving} onSave={handleSave} t={t} />
        </div>
      ) : (
        <div className="bg-surface border border-border rounded-lg p-6">
          <p className="text-text-muted mb-4">{t("noLayoutYet")}</p>
          <LayoutEditor config={{ id: "new", locale: "en", sections: [], updatedAt: new Date() }} saving={saving} onSave={handleSave} t={t} />
        </div>
      )}
    </div>
  );
}
