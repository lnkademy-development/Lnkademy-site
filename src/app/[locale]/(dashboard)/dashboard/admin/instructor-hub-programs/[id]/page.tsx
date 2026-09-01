"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Loader2,
  Save,
  Plus,
  Pencil,
  Trash2,
  ChevronDown,
  ChevronRight,
  GraduationCap,
  SkipForward,
  X,
  CheckCircle,
  AlertTriangle,
} from "lucide-react";
import {
  getLearningProgramForEdit,
  updateLearningProgram,
  createLearningModule,
  updateLearningModule,
  deleteLearningModule,
  createLearningLesson,
  updateLearningLesson,
  deleteLearningLesson,
} from "@/actions/learning-center";
import { useTranslations } from "next-intl";

interface Lesson {
  id: string;
  title: string;
  type: string;
  content: string | null;
  videoUrl: string | null;
  videoDurationSec: number | null;
  externalUrl: string | null;
  isRequired: boolean;
  sortOrder: number;
}

interface Module {
  id: string;
  title: string;
  isExemptSkippable: boolean;
  sortOrder: number;
  lessons: Lesson[];
}

interface Program {
  id: string;
  slug: string;
  title: string;
  description: string;
  thumbnailUrl: string | null;
  track: string;
  status: string;
  isCore: boolean;
  sortOrder: number;
  modules: Module[];
}

const LESSON_TYPES = [
  "VIDEO",
  "TEXT",
  "ATTACHMENT",
  "ASSIGNMENT",
  "QUIZ",
  "LIVE_SESSION",
  "REFLECTION",
] as const;
const TRACKS = ["BEGINNER", "ADVANCED", "EXEMPT"];
const STATUSES = ["DRAFT", "PUBLISHED", "ARCHIVED"];

export default function EditHubProgramPage() {
  const params = useParams();
  const id = params.id as string;
  const t = useTranslations("instructorHubAdmin");
  const router = useRouter();

  const [program, setProgram] = useState<Program | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({});
  const [addingModule, setAddingModule] = useState(false);
  const [addingLessonTo, setAddingLessonTo] = useState<string | null>(null);

  const [moduleForm, setModuleForm] = useState({ title: "", isExemptSkippable: false });
  const [lessonForm, setLessonForm] = useState({
    title: "",
    type: "VIDEO",
    content: "",
    videoUrl: "",
    videoDurationSec: 0,
    externalUrl: "",
    isRequired: true,
  });

  const load = useCallback(async () => {
    try {
      setProgram(await getLearningProgramForEdit(id));
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const inputCls =
    "w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary text-sm";

  const handleSaveProgram = async () => {
    if (!program) return;
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      await updateLearningProgram(program.id, {
        slug: program.slug,
        title: program.title,
        description: program.description,
        track: program.track as "BEGINNER" | "ADVANCED" | "EXEMPT",
        status: program.status as "DRAFT" | "PUBLISHED" | "ARCHIVED",
        isCore: program.isCore,
        thumbnailUrl: program.thumbnailUrl ?? "",
        sortOrder: program.sortOrder,
      });
      setSaved(true);
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(false);
    }
  };

  const handleAddModule = async () => {
    if (!moduleForm.title.trim()) return;
    try {
      await createLearningModule({
        programId: program!.id,
        title: moduleForm.title.trim(),
        isExemptSkippable: moduleForm.isExemptSkippable,
      });
      setModuleForm({ title: "", isExemptSkippable: false });
      setAddingModule(false);
      await load();
    } catch (e) {
      setError(String(e));
    }
  };

  const handleRenameModule = async (mod: Module, title: string) => {
    try {
      await updateLearningModule({ id: mod.id, title });
      await load();
    } catch (e) {
      setError(String(e));
    }
  };

  const handleToggleModuleExempt = async (mod: Module) => {
    try {
      await updateLearningModule({ id: mod.id, isExemptSkippable: !mod.isExemptSkippable });
      await load();
    } catch (e) {
      setError(String(e));
    }
  };

  const handleDeleteModule = async (mod: Module) => {
    if (!window.confirm(t("deleteModuleConfirm"))) return;
    try {
      await deleteLearningModule(mod.id);
      await load();
    } catch (e) {
      setError(String(e));
    }
  };

  const handleAddLesson = async () => {
    if (!addingLessonTo || !lessonForm.title.trim()) return;
    try {
      await createLearningLesson({
        moduleId: addingLessonTo,
        title: lessonForm.title.trim(),
        type: lessonForm.type as (typeof LESSON_TYPES)[number],
        content: lessonForm.content || undefined,
        videoUrl: lessonForm.videoUrl || "",
        videoDurationSec: lessonForm.videoDurationSec > 0 ? lessonForm.videoDurationSec : undefined,
        externalUrl: lessonForm.externalUrl || "",
        isRequired: lessonForm.isRequired,
      });
      setLessonForm({
        title: "",
        type: "VIDEO",
        content: "",
        videoUrl: "",
        videoDurationSec: 0,
        externalUrl: "",
        isRequired: true,
      });
      setAddingLessonTo(null);
      await load();
    } catch (e) {
      setError(String(e));
    }
  };

  const handlePatchLesson = async (lesson: Lesson, patch: Partial<Lesson>) => {
    try {
      await updateLearningLesson({
        id: lesson.id,
        ...(patch.title !== undefined && { title: patch.title }),
        ...(patch.type !== undefined && { type: patch.type as (typeof LESSON_TYPES)[number] }),
        ...(patch.content != null && { content: patch.content }),
        ...(patch.videoUrl !== undefined && { videoUrl: patch.videoUrl ?? "" }),
        ...(patch.videoDurationSec != null && { videoDurationSec: patch.videoDurationSec }),
        ...(patch.externalUrl !== undefined && { externalUrl: patch.externalUrl ?? "" }),
        ...(patch.isRequired !== undefined && { isRequired: patch.isRequired }),
      });
      await load();
    } catch (e) {
      setError(String(e));
    }
  };

  const handleDeleteLesson = async (lesson: Lesson) => {
    if (!window.confirm(t("deleteLessonConfirm"))) return;
    try {
      await deleteLearningLesson(lesson.id);
      await load();
    } catch (e) {
      setError(String(e));
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!program) {
    return (
      <div className="p-6 max-w-3xl mx-auto">
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">{error}</div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <Link
          href="/dashboard/admin/instructor-hub-programs"
          className="flex items-center gap-2 text-sm text-text-muted hover:text-text"
        >
          <ArrowLeft className="w-4 h-4" />
          {t("backToList")}
        </Link>
        <Link
          href={`/dashboard/instructor/hub/${program.slug}`}
          target="_blank"
          className="text-sm text-primary hover:underline"
        >
          {t("previewProgram")} →
        </Link>
      </div>

      {error && (
        <div className="p-3 mb-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">{error}</div>
      )}
      {saved && (
        <div className="p-3 mb-4 bg-green-50 border border-green-200 rounded-lg text-sm text-green-700">
          {t("saved")}
        </div>
      )}

      <div className="bg-surface border border-border rounded-lg p-6 mb-6">
        <div className="flex items-center gap-3 mb-6">
          <GraduationCap className="w-8 h-8 text-primary" />
          <h1 className="text-2xl font-bold text-text">{program.title}</h1>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-text mb-1">{t("fieldTitle")}</label>
            <input
              type="text"
              value={program.title}
              onChange={(e) => setProgram((p) => p && { ...p, title: e.target.value })}
              className={inputCls}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-text mb-1">{t("fieldSlug")}</label>
            <input
              type="text"
              value={program.slug}
              onChange={(e) => setProgram((p) => p && { ...p, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-") })}
              className={inputCls}
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-text mb-1">{t("fieldDescription")}</label>
            <textarea
              value={program.description}
              onChange={(e) => setProgram((p) => p && { ...p, description: e.target.value })}
              rows={3}
              className={`${inputCls} resize-y`}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-text mb-1">{t("fieldTrack")}</label>
            <select
              value={program.track}
              onChange={(e) => setProgram((p) => p && { ...p, track: e.target.value })}
              className={inputCls}
            >
              {TRACKS.map((tr) => (
                <option key={tr} value={tr}>
                  {t(`track_${tr}`)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-text mb-1">{t("fieldStatus")}</label>
            <select
              value={program.status}
              onChange={(e) => setProgram((p) => p && { ...p, status: e.target.value })}
              className={inputCls}
            >
              {STATUSES.map((st) => (
                <option key={st} value={st}>
                  {t(`status_${st}`)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-text mb-1">{t("fieldThumbnail")}</label>
            <input
              type="url"
              value={program.thumbnailUrl ?? ""}
              onChange={(e) => setProgram((p) => p && { ...p, thumbnailUrl: e.target.value || null })}
              className={inputCls}
              placeholder="https://..."
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-text mb-1">{t("fieldSortOrder")}</label>
            <input
              type="number"
              min={0}
              value={program.sortOrder}
              onChange={(e) => setProgram((p) => p && { ...p, sortOrder: Number(e.target.value) })}
              className={inputCls}
            />
            <p className="text-xs text-text-muted mt-1">{t("fieldSortOrderHint")}</p>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-text mb-2">{t("fieldTag")}</label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setProgram((p) => p && { ...p, isCore: true })}
              className={`flex-1 px-3 py-2 rounded-lg border text-sm font-medium transition-colors ${
                program.isCore
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border bg-surface text-text-muted hover:bg-surface-muted"
              }`}
            >
              {t("tagCore")}
            </button>
            <button
              type="button"
              onClick={() => setProgram((p) => p && { ...p, isCore: false })}
              className={`flex-1 px-3 py-2 rounded-lg border text-sm font-medium transition-colors ${
                !program.isCore
                  ? "border-accent bg-accent/10 text-accent"
                  : "border-border bg-surface text-text-muted hover:bg-surface-muted"
              }`}
            >
              {t("tagAdditional")}
            </button>
          </div>
          <p className="text-xs text-text-muted mt-1">{t("fieldTagHint")}</p>
        </div>

        <div className="flex items-center gap-3 mt-5">
          <button
            onClick={handleSaveProgram}
            disabled={saving}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
            {saving ? t("saving") : t("saveProgram")}
          </button>
          <p className="text-xs text-text-muted">
            {t("publishedProgramsLocked")}: {t(`status_${program.status}`)}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-text">{t("modulesTitle")}</h2>
        <button
          onClick={() => setAddingModule((v) => !v)}
          className="flex items-center gap-2 px-3 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
        >
          {addingModule ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
          {t("addModule")}
        </button>
      </div>

      {addingModule && (
        <div className="bg-surface border border-border rounded-lg p-4 mb-4 space-y-3">
          <input
            type="text"
            value={moduleForm.title}
            onChange={(e) => setModuleForm((f) => ({ ...f, title: e.target.value }))}
            placeholder={t("moduleTitlePlaceholder")}
            className={inputCls}
          />
          <label className="flex items-center gap-2 text-sm text-text cursor-pointer">
            <input
              type="checkbox"
              checked={moduleForm.isExemptSkippable}
              onChange={(e) => setModuleForm((f) => ({ ...f, isExemptSkippable: e.target.checked }))}
            />
            {t("exemptSkippable")}
          </label>
          <button
            onClick={handleAddModule}
            className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
          >
            <Plus className="w-4 h-4" />
            {t("addModule")}
          </button>
        </div>
      )}

      {program.modules.length === 0 && (
        <div className="text-center py-16 bg-surface-muted rounded-lg">
          <GraduationCap className="w-12 h-12 text-text-muted mx-auto mb-3" />
          <p className="text-text-muted">{t("noModules")}</p>
        </div>
      )}

      <div className="space-y-4">
        {program.modules.map((mod, mi) => {
          const expanded = expandedModules[mod.id] ?? true;
          return (
            <div key={mod.id} className="bg-surface border border-border rounded-lg overflow-hidden">
              <div className="flex items-center gap-3 px-4 py-3 bg-surface-muted">
                <button
                  onClick={() => setExpandedModules((prev) => ({ ...prev, [mod.id]: !prev[mod.id] }))}
                  className="text-text-muted hover:text-text"
                >
                  {expanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                </button>
                <span className="text-xs font-medium text-text-muted w-6">{String(mi + 1).padStart(2, "0")}</span>
                <span className="text-sm font-medium text-text flex-1">
                  {mod.title} <span className="text-xs text-text-muted">({mod.lessons.length})</span>
                </span>
                <label
                  className="flex items-center gap-1.5 text-xs text-text-muted cursor-pointer hover:text-text"
                  title={t("exemptSkippableHint")}
                >
                  <SkipForward className="w-3.5 h-3.5" />
                  <input
                    type="checkbox"
                    checked={mod.isExemptSkippable}
                    onChange={() => handleToggleModuleExempt(mod)}
                    className="accent-primary"
                  />
                </label>
                <button
                  onClick={() => handleDeleteModule(mod)}
                  className="p-1.5 text-text-muted hover:text-red-600 rounded-lg hover:bg-red-50"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              {expanded && (
                <div className="divide-y divide-border">
                  {mod.lessons.map((lesson) => (
                    <div key={lesson.id} className="px-4 py-3">
                      <div className="flex items-center gap-2 mb-2">
                        <input
                          type="text"
                          defaultValue={lesson.title}
                          onBlur={(e) => {
                            if (e.target.value !== lesson.title) handlePatchLesson(lesson, { title: e.target.value });
                          }}
                          className="flex-1 px-2 py-1 border border-transparent hover:border-border rounded text-sm text-text focus:border-primary focus:outline-none bg-transparent"
                        />
                        <span className="text-xs px-2 py-0.5 rounded bg-surface-muted text-text-muted">{lesson.type}</span>
                        {!lesson.isRequired && (
                          <span className="text-xs px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">
                            {t("optional")}
                          </span>
                        )}
                        <button
                          onClick={() => handleDeleteLesson(lesson)}
                          className="p-1.5 text-text-muted hover:text-red-600 rounded-lg hover:bg-red-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <select
                          value={lesson.type}
                          onChange={(e) => handlePatchLesson(lesson, { type: e.target.value })}
                          className="px-2 py-1 border border-border rounded bg-surface text-text"
                        >
                          {LESSON_TYPES.map((lt) => (
                            <option key={lt} value={lt}>
                              {lt}
                            </option>
                          ))}
                        </select>
                        <input
                          type="url"
                          defaultValue={lesson.videoUrl ?? ""}
                          onBlur={(e) => {
                            if ((e.target.value || "") !== (lesson.videoUrl ?? "")) handlePatchLesson(lesson, { videoUrl: e.target.value });
                          }}
                          placeholder={t("videoUrlPlaceholder")}
                          className="flex-1 min-w-40 px-2 py-1 border border-border rounded bg-surface text-text"
                        />
                        {lesson.type === "VIDEO" && (
                          <input
                            type="number"
                            min={0}
                            defaultValue={lesson.videoDurationSec ?? 0}
                            onBlur={(e) => {
                              const v = Number(e.target.value);
                              if (v !== (lesson.videoDurationSec ?? 0)) handlePatchLesson(lesson, { videoDurationSec: v });
                            }}
                            placeholder={t("durationSec")}
                            className="w-28 px-2 py-1 border border-border rounded bg-surface text-text"
                          />
                        )}
                        <input
                          type="url"
                          defaultValue={lesson.externalUrl ?? ""}
                          onBlur={(e) => {
                            if ((e.target.value || "") !== (lesson.externalUrl ?? "")) handlePatchLesson(lesson, { externalUrl: e.target.value });
                          }}
                          placeholder={t("externalUrlPlaceholder")}
                          className="flex-1 min-w-40 px-2 py-1 border border-border rounded bg-surface text-text"
                        />
                        <label className="flex items-center gap-1 cursor-pointer text-text-muted">
                          <input
                            type="checkbox"
                            defaultChecked={lesson.isRequired}
                            onChange={(e) => handlePatchLesson(lesson, { isRequired: e.target.checked })}
                            className="accent-primary"
                          />
                          {t("required")}
                        </label>
                      </div>
                      {lesson.type === "TEXT" && (
                        <textarea
                          defaultValue={lesson.content ?? ""}
                          onBlur={(e) => {
                            if (e.target.value !== (lesson.content ?? "")) handlePatchLesson(lesson, { content: e.target.value });
                          }}
                          rows={3}
                          placeholder={t("contentPlaceholder")}
                          className="mt-2 w-full px-2 py-1 border border-border rounded bg-surface text-text text-sm"
                        />
                      )}
                    </div>
                  ))}

                  {addingLessonTo === mod.id ? (
                    <div className="px-4 py-4 bg-surface-muted/50 space-y-3">
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={lessonForm.title}
                          onChange={(e) => setLessonForm((f) => ({ ...f, title: e.target.value }))}
                          placeholder={t("lessonTitlePlaceholder")}
                          className={inputCls}
                        />
                        <select
                          value={lessonForm.type}
                          onChange={(e) => setLessonForm((f) => ({ ...f, type: e.target.value }))}
                          className={`${inputCls} w-40`}
                        >
                          {LESSON_TYPES.map((lt) => (
                            <option key={lt} value={lt}>
                              {lt}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <input
                          type="url"
                          value={lessonForm.videoUrl}
                          onChange={(e) => setLessonForm((f) => ({ ...f, videoUrl: e.target.value }))}
                          placeholder={t("videoUrlPlaceholder")}
                          className={inputCls}
                        />
                        <input
                          type="number"
                          min={0}
                          value={lessonForm.videoDurationSec}
                          onChange={(e) => setLessonForm((f) => ({ ...f, videoDurationSec: Number(e.target.value) }))}
                          placeholder={t("durationSec")}
                          className={inputCls}
                        />
                        <input
                          type="url"
                          value={lessonForm.externalUrl}
                          onChange={(e) => setLessonForm((f) => ({ ...f, externalUrl: e.target.value }))}
                          placeholder={t("externalUrlPlaceholder")}
                          className={inputCls}
                        />
                        <label className="flex items-center gap-2 text-sm text-text cursor-pointer">
                          <input
                            type="checkbox"
                            checked={lessonForm.isRequired}
                            onChange={(e) => setLessonForm((f) => ({ ...f, isRequired: e.target.checked }))}
                          />
                          {t("required")}
                        </label>
                      </div>
                      {lessonForm.type === "TEXT" && (
                        <textarea
                          value={lessonForm.content}
                          onChange={(e) => setLessonForm((f) => ({ ...f, content: e.target.value }))}
                          rows={3}
                          placeholder={t("contentPlaceholder")}
                          className={`${inputCls} resize-y`}
                        />
                      )}
                      <div className="flex items-center gap-2">
                        <button
                          onClick={handleAddLesson}
                          className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
                        >
                          <Plus className="w-4 h-4" />
                          {t("addLesson")}
                        </button>
                        <button
                          onClick={() => setAddingLessonTo(null)}
                          className="flex items-center gap-1 px-3 py-2 border border-border rounded-lg text-sm text-text-muted hover:text-text hover:bg-surface transition-colors"
                        >
                          <X className="w-4 h-4" />
                          {t("cancel")}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      onClick={() => setAddingLessonTo(mod.id)}
                      className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-sm text-text-muted hover:text-primary hover:bg-surface-muted transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                      {t("addLesson")}
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
