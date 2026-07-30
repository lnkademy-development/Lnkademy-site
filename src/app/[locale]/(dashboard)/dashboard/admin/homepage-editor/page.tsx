"use client";

import { useEffect, useState } from "react";
import {
  Palette,
  Loader2,
  Save,
  Plus,
  Trash2,
  GripVertical,
  Eye,
  EyeOff,
} from "lucide-react";
import { DragDropContext, Droppable, Draggable, type DropResult } from "@hello-pangea/dnd";
import { getHomepageLayout, saveHomepageLayout, type Section } from "@/actions/homepage";
import { useTranslations } from "next-intl";

interface LayoutConfig {
  id: string;
  locale: string;
  sections: Section[];
  updatedAt: Date;
}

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

  const handleDragEnd = (result: DropResult) => {
    if (!result.destination) return;
    const next = [...sections];
    const [removed] = next.splice(result.source.index, 1);
    next.splice(result.destination.index, 0, removed);
    setSections(next);
  };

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
                <Draggable key={section.id} draggableId={section.id} index={i}>
                  {(provided) => (
                    <div
                      ref={provided.innerRef}
                      {...provided.draggableProps}
                      className="flex items-center gap-3 bg-surface-muted rounded-lg p-3"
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
                      <span className="text-xs text-text-muted font-mono">{section.type}</span>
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
              ))}
              {provided.placeholder}
            </div>
          )}
        </Droppable>
      </DragDropContext>

      <div className="flex items-end gap-4 mb-6">
        <div className="flex-1">
          <label className="block text-sm text-text-muted mb-1">{t("sectionType")}</label>
          <input
            type="text"
            value={newType}
            onChange={(e) => setNewType(e.target.value)}
            placeholder={t("placeholderSectionKey")}
            className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
          />
        </div>
        <div className="flex-1">
          <label className="block text-sm text-text-muted mb-1">{t("sectionTitle")}</label>
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="e.g. Featured Courses" // intentionally not translated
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
