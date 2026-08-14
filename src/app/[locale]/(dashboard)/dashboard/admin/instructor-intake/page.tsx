"use client";

import { useCallback, useEffect, useState } from "react";
import {
  GraduationCap,
  Save,
  Loader2,
  Plus,
  Trash2,
  ChevronUp,
  ChevronDown,
  GripVertical,
  List,
  ListChecks,
  Mail,
  Hash,
  Type,
  AlignLeft,
  CheckSquare,
} from "lucide-react";
import type { NonFileDynamicFormField } from "@/lib/validations/dynamic-forms";

const FIELD_TYPES: {
  type: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { type: "short_text", label: "Short text", icon: Type },
  { type: "long_text", label: "Long text", icon: AlignLeft },
  { type: "email", label: "Email", icon: Mail },
  { type: "number", label: "Number", icon: Hash },
  { type: "single_select", label: "Single select", icon: List },
  { type: "multi_select", label: "Multi select", icon: ListChecks },
  { type: "boolean", label: "Yes/No", icon: CheckSquare },
];

function emptyField(type: string): NonFileDynamicFormField {
  const base = { id: crypto.randomUUID(), type, label: "", required: false };
  if (type === "single_select" || type === "multi_select") {
    return { ...base, options: ["", ""] } as NonFileDynamicFormField;
  }
  return base as NonFileDynamicFormField;
}

const inputClass =
  "w-full px-3 py-2 border border-border rounded-lg bg-surface-alt text-text text-sm focus:outline-none focus:ring-2 focus:ring-primary/40";

export default function AdminInstructorIntake() {
  const [fields, setFields] = useState<NonFileDynamicFormField[]>([]);
  const [defaultFields, setDefaultFields] = useState<NonFileDynamicFormField[]>([]);
  const [allowedTypes, setAllowedTypes] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { getInstructorIntakeConfig } = await import("@/actions/instructor");
      const config = await getInstructorIntakeConfig();
      setFields(config.fields);
      setDefaultFields(config.defaultFields);
      setAllowedTypes(config.allowedTypes);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const updateField = useCallback((id: string, patch: Record<string, unknown>) => {
    setFields((prev) => prev.map((f) => (f.id === id ? ({ ...f, ...patch } as NonFileDynamicFormField) : f)));
  }, []);

  const removeField = useCallback((id: string) => {
    setFields((prev) => prev.filter((f) => f.id !== id));
  }, []);

  const moveField = useCallback((index: number, delta: -1 | 1) => {
    setFields((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setSaved(false);
    setError(null);
    try {
      const { updateInstructorIntakeConfig } = await import("@/actions/instructor");
      await updateInstructorIntakeConfig({ fields });
      setSaved(true);
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    setSaving(true);
    setError(null);
    try {
      const { updateInstructorIntakeConfig } = await import("@/actions/instructor");
      await updateInstructorIntakeConfig({ fields: defaultFields });
      setFields(defaultFields);
      setSaved(true);
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-text flex items-center gap-2">
            <GraduationCap className="w-6 h-6 text-primary" />
            Instructor Intake Questions
          </h1>
          <p className="text-sm text-text-muted mt-1">
            These questions are shown on the public /apply/instructor page. The track assignment
            logic reads the {"priorTeachingYears"} and {"hasPriorCourseCreation"} answers — keep
            those fields (you may reword them) so automatic track placement keeps working.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleReset}
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-text-muted border border-border rounded-lg hover:bg-surface-muted hover:text-text disabled:opacity-50"
          >
            Reset to defaults
          </button>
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
          Saved. The /apply/instructor page now uses these questions.
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-16 text-text-muted">
          <Loader2 className="w-6 h-6 animate-spin mr-2" /> Loading…
        </div>
      ) : (
        <div className="border border-border rounded-xl bg-surface p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold text-text">
              Questions ({fields.length})
            </h2>
            <div className="relative">
              <button
                onClick={() => setAdding((v) => (v === null ? "short_text" : null))}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-primary rounded-lg hover:bg-primary-dark"
              >
                <Plus className="w-3.5 h-3.5" />
                Add question
              </button>
              {adding !== null && (
                <div className="absolute right-0 top-full mt-2 z-20 w-48 border border-border rounded-xl bg-surface shadow-lg p-1">
                  {FIELD_TYPES.filter((ft) => allowedTypes.includes(ft.type)).map((ft) => (
                    <button
                      key={ft.type}
                      onClick={() => {
                        setFields((prev) => [...prev, emptyField(ft.type)]);
                        setAdding(null);
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 text-sm text-text hover:bg-surface-muted rounded-lg"
                    >
                      <ft.icon className="w-4 h-4 text-primary" />
                      {ft.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {fields.length === 0 && (
            <p className="py-8 text-center text-sm text-text-muted">
              No questions yet — add your first question above.
            </p>
          )}

          <div className="space-y-3">
            {fields.map((field, index) => (
              <div key={field.id} className="border border-border rounded-lg bg-surface-alt p-3">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-text-muted cursor-grab">
                    <GripVertical className="w-4 h-4" />
                  </span>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-primary/10 text-primary uppercase">
                    {field.type.replace("_", " ")}
                  </span>
                  <div className="flex-1" />
                  <label className="flex items-center gap-1.5 text-xs text-text-muted cursor-pointer">
                    <input
                      type="checkbox"
                      checked={field.required}
                      onChange={(e) => updateField(field.id, { required: e.target.checked })}
                      className="accent-primary"
                    />
                    Required
                  </label>
                  <button
                    onClick={() => moveField(index, -1)}
                    disabled={index === 0}
                    className="p-1.5 text-text-muted hover:text-text rounded-lg hover:bg-surface disabled:opacity-30"
                  >
                    <ChevronUp className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => moveField(index, 1)}
                    disabled={index === fields.length - 1}
                    className="p-1.5 text-text-muted hover:text-text rounded-lg hover:bg-surface disabled:opacity-30"
                  >
                    <ChevronDown className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => removeField(field.id)}
                    className="p-1.5 text-text-muted hover:text-red-500 rounded-lg hover:bg-surface"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid sm:grid-cols-2 gap-2 mb-2">
                  <input
                    type="text"
                    value={field.label}
                    onChange={(e) => updateField(field.id, { label: e.target.value })}
                    placeholder="Question text"
                    className={`sm:col-span-2 ${inputClass}`}
                  />
                  {field.type !== "boolean" && field.type !== "single_select" && field.type !== "multi_select" && (
                    <input
                      type="text"
                      value={field.placeholder ?? ""}
                      onChange={(e) => updateField(field.id, { placeholder: e.target.value })}
                      placeholder="Placeholder (optional)"
                      className={inputClass}
                    />
                  )}
                  {field.type !== "single_select" && field.type !== "multi_select" && (
                    <input
                      type="text"
                      value={field.helperText ?? ""}
                      onChange={(e) => updateField(field.id, { helperText: e.target.value })}
                      placeholder={field.type === "boolean" ? "Label next to the checkbox (optional)" : "Helper text (optional)"}
                      className={inputClass}
                    />
                  )}
                </div>

                {(field.type === "short_text" || field.type === "long_text") && (
                  <div className="grid grid-cols-2 gap-2 mb-2">
                    <input
                      type="number"
                      value={field.minLength ?? ""}
                      onChange={(e) =>
                        updateField(field.id, {
                          minLength: e.target.value === "" ? undefined : Number(e.target.value),
                        })
                      }
                      placeholder="Min length"
                      className={inputClass}
                    />
                    <input
                      type="number"
                      value={field.maxLength ?? ""}
                      onChange={(e) =>
                        updateField(field.id, {
                          maxLength: e.target.value === "" ? undefined : Number(e.target.value),
                        })
                      }
                      placeholder="Max length"
                      className={inputClass}
                    />
                  </div>
                )}

                {field.type === "number" && (
                  <div className="grid grid-cols-3 gap-2 mb-2">
                    <input
                      type="number"
                      value={field.min ?? ""}
                      onChange={(e) =>
                        updateField(field.id, {
                          min: e.target.value === "" ? undefined : Number(e.target.value),
                        })
                      }
                      placeholder="Min"
                      className={inputClass}
                    />
                    <input
                      type="number"
                      value={field.max ?? ""}
                      onChange={(e) =>
                        updateField(field.id, {
                          max: e.target.value === "" ? undefined : Number(e.target.value),
                        })
                      }
                      placeholder="Max"
                      className={inputClass}
                    />
                    <input
                      type="number"
                      value={field.step ?? ""}
                      onChange={(e) =>
                        updateField(field.id, {
                          step: e.target.value === "" ? undefined : Number(e.target.value),
                        })
                      }
                      placeholder="Step"
                      className={inputClass}
                    />
                  </div>
                )}

                {(field.type === "single_select" || field.type === "multi_select") && (
                  <div className="space-y-2 mb-2">
                    {field.options.map((opt, i) => (
                      <div key={i} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={opt}
                          onChange={(e) => {
                            const options = [...field.options];
                            options[i] = e.target.value;
                            updateField(field.id, { options });
                          }}
                          placeholder={`Option ${i + 1}`}
                          className={`flex-1 ${inputClass}`}
                        />
                        <button
                          onClick={() => {
                            const options = field.options.filter((_, j) => j !== i);
                            updateField(field.id, { options });
                          }}
                          className="p-1.5 text-text-muted hover:text-red-500 rounded-lg hover:bg-surface"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                    <button
                      onClick={() => updateField(field.id, { options: [...field.options, ""] })}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-text-muted border border-border rounded-lg hover:bg-surface hover:text-text"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add option
                    </button>
                    <p className="text-xs text-text-muted">Provide at least 2 options.</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
