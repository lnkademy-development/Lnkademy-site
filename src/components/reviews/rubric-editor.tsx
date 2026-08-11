"use client";

import { useState, useEffect } from "react";
import { useTranslations } from "next-intl";
import { Plus, Trash2, GripVertical, Loader2, Save, Pencil } from "lucide-react";
import { getRubric, createCriterion, updateCriterion, deleteCriterion } from "@/actions/rubric";

type CriterionType = "NUMERIC" | "PASS_FAIL" | "TEXT";

interface Criterion {
  id: string;
  title: string;
  maxScore: number;
  type: CriterionType;
  required: boolean;
  sortOrder: number;
  courseId: string;
  createdAt: Date;
}

interface RubricEditorProps {
  courseId: string;
}

export function RubricEditor({ courseId }: RubricEditorProps) {
  const t = useTranslations("course.peer");
  const [criteria, setCriteria] = useState<Criterion[]>([]);
  const [loading, setLoading] = useState(true);
  const [newTitle, setNewTitle] = useState("");
  const [newMaxScore, setNewMaxScore] = useState(5);
  const [newType, setNewType] = useState<CriterionType>("NUMERIC");
  const [newRequired, setNewRequired] = useState(true);
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editMaxScore, setEditMaxScore] = useState(5);
  const [editType, setEditType] = useState<CriterionType>("NUMERIC");
  const [editRequired, setEditRequired] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const rubric = await getRubric(courseId);
        if (!cancelled) setCriteria(rubric as unknown as Criterion[]);
      } catch {
        if (!cancelled) setError(t("reviewFailed"));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [courseId, t]);

  const handleAdd = async () => {
    if (!newTitle.trim()) return;
    setAdding(true);
    setError(null);
    try {
      const criterion = await createCriterion({
        courseId,
        title: newTitle.trim(),
        maxScore: newType === "NUMERIC" ? newMaxScore : 1,
        type: newType,
        required: newRequired,
        sortOrder: criteria.length,
      });
      setCriteria((prev) => [...prev, criterion as unknown as Criterion]);
      setNewTitle("");
      setNewMaxScore(5);
      setNewType("NUMERIC");
      setNewRequired(true);
    } catch {
      setError(t("reviewFailed"));
    } finally {
      setAdding(false);
    }
  };

  const handleUpdate = async (id: string) => {
    setError(null);
    try {
      const updated = await updateCriterion({
        id,
        title: editTitle,
        maxScore: editType === "NUMERIC" ? editMaxScore : 1,
        type: editType,
        required: editRequired,
      });
      setCriteria((prev) => prev.map((c) => (c.id === id ? (updated as unknown as Criterion) : c)));
      setEditingId(null);
    } catch {
      setError(t("reviewFailed"));
    }
  };

  const handleDelete = async (id: string) => {
    setError(null);
    try {
      await deleteCriterion({ id });
      setCriteria((prev) => prev.filter((c) => c.id !== id));
    } catch {
      setError(t("reviewFailed"));
    }
  };

  if (loading) {
    return <div className="text-center py-4 text-text-muted text-sm">{t("loadingRubric")}</div>;
  }

  return (
    <div className="space-y-4">
      <h4 className="text-sm font-semibold text-text">{t("saveRubric")}</h4>

      {error && (
        <div role="alert" className="bg-error/10 border border-error/20 rounded-lg p-3 text-sm text-error">
          {error}
        </div>
      )}

      <ul className="space-y-2" aria-label={t("saveRubric")}>
        {criteria.map((criterion) => (
          <li key={criterion.id} className="flex flex-wrap items-center gap-2 bg-surface-alt rounded-lg p-3">
            {editingId === criterion.id ? (
              <>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  aria-label={t("criterionTitle")}
                  className="flex-1 min-w-0 px-2 py-1 bg-surface border border-border rounded text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
                <select
                  value={editType}
                  onChange={(e) => setEditType(e.target.value as CriterionType)}
                  aria-label={t("criterionType")}
                  className="px-2 py-1 bg-surface border border-border rounded text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary/30"
                >
                  <option value="NUMERIC">{t("type.numeric")}</option>
                  <option value="PASS_FAIL">{t("type.passFail")}</option>
                  <option value="TEXT">{t("type.text")}</option>
                </select>
                {editType === "NUMERIC" && (
                  <input
                    type="number"
                    value={editMaxScore}
                    onChange={(e) => setEditMaxScore(Number(e.target.value))}
                    min={1}
                    max={10}
                    aria-label={t("maxScore")}
                    className="w-16 px-2 py-1 bg-surface border border-border rounded text-sm text-text text-center focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                )}
                <label className="flex items-center gap-1 text-xs text-text-muted">
                  <input
                    type="checkbox"
                    checked={editRequired}
                    onChange={(e) => setEditRequired(e.target.checked)}
                    className="accent-primary"
                  />
                  {t("required")}
                </label>
                <button
                  type="button"
                  onClick={() => handleUpdate(criterion.id)}
                  aria-label={t("save")}
                  className="p-1 text-success hover:bg-success/10 rounded transition-colors"
                >
                  <Save className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setEditingId(null)}
                  className="p-1 text-text-muted hover:bg-surface-muted rounded transition-colors text-xs"
                >
                  {t("cancel")}
                </button>
              </>
            ) : (
              <>
                <GripVertical className="w-4 h-4 text-text-muted flex-shrink-0" aria-hidden="true" />
                <span className="flex-1 min-w-0 truncate text-sm text-text">{criterion.title}</span>
                <span className="text-xs text-text-muted flex-shrink-0">
                  {criterion.type === "NUMERIC" ? t("type.numeric") : criterion.type === "PASS_FAIL" ? t("type.passFail") : t("type.text")}
                  {criterion.type === "NUMERIC" && ` · ${criterion.maxScore}`}
                </span>
                {!criterion.required && (
                  <span className="text-xs text-text-muted flex-shrink-0">({t("optional")})</span>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(criterion.id);
                    setEditTitle(criterion.title);
                    setEditMaxScore(criterion.maxScore);
                    setEditType(criterion.type);
                    setEditRequired(criterion.required);
                  }}
                  aria-label={t("edit")}
                  className="p-1 text-text-muted hover:text-primary hover:bg-primary/10 rounded transition-colors"
                >
                  <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(criterion.id)}
                  aria-label={t("delete")}
                  className="p-1 text-text-muted hover:text-error hover:bg-error/10 rounded transition-colors"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </>
            )}
          </li>
        ))}
      </ul>

      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleAdd();
            }
          }}
          placeholder={t("criterionPlaceholder")}
          aria-label={t("criterionTitle")}
          className="flex-1 min-w-0 px-3 py-2 bg-surface-muted border border-border rounded-lg text-sm text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary/30"
        />
        <select
          value={newType}
          onChange={(e) => setNewType(e.target.value as CriterionType)}
          aria-label={t("criterionType")}
          className="px-2 py-2 bg-surface-muted border border-border rounded-lg text-sm text-text focus:outline-none focus:ring-2 focus:ring-primary/30"
        >
          <option value="NUMERIC">{t("type.numeric")}</option>
          <option value="PASS_FAIL">{t("type.passFail")}</option>
          <option value="TEXT">{t("type.text")}</option>
        </select>
        {newType === "NUMERIC" && (
          <input
            type="number"
            value={newMaxScore}
            onChange={(e) => setNewMaxScore(Number(e.target.value))}
            min={1}
            max={10}
            aria-label={t("maxScore")}
            className="w-16 px-2 py-2 bg-surface-muted border border-border rounded-lg text-sm text-text text-center focus:outline-none focus:ring-2 focus:ring-primary/30"
          />
        )}
        <label className="flex items-center gap-1 text-xs text-text-muted">
          <input
            type="checkbox"
            checked={newRequired}
            onChange={(e) => setNewRequired(e.target.checked)}
            className="accent-primary"
          />
          {t("required")}
        </label>
        <button
          type="button"
          onClick={handleAdd}
          disabled={adding || !newTitle.trim()}
          aria-label={t("addCriterion")}
          className="p-2 bg-primary text-white rounded-lg hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {adding ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Plus className="w-4 h-4" aria-hidden="true" />}
        </button>
      </div>

      {criteria.length === 0 && (
        <p className="text-xs text-text-muted text-center py-2">{t("noCriteria")}</p>
      )}
    </div>
  );
}
