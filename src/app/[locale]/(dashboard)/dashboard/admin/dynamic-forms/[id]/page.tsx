"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useLocale } from "next-intl";
import {
  ArrowLeft,
  Save,
  Loader2,
  Plus,
  Trash2,
  GripVertical,
  Type,
  AlignLeft,
  Mail,
  Hash,
  List,
  ListChecks,
  Paperclip,
  CheckSquare,
  ExternalLink,
  Inbox,
} from "lucide-react";
import { DragDropContext, Droppable, Draggable, type DropResult } from "@hello-pangea/dnd";
import { FORM_UPLOAD_EXTENSIONS } from "@/lib/validations/dynamic-forms";
import type { DynamicFormField, FormFieldType } from "@/lib/validations/dynamic-forms";

const FIELD_TYPES: {
  type: FormFieldType;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { type: "short_text", label: "Short text", icon: Type },
  { type: "long_text", label: "Long text", icon: AlignLeft },
  { type: "email", label: "Email", icon: Mail },
  { type: "number", label: "Number", icon: Hash },
  { type: "single_select", label: "Single select", icon: List },
  { type: "multi_select", label: "Multi select", icon: ListChecks },
  { type: "file", label: "File upload", icon: Paperclip },
  { type: "boolean", label: "Yes/No", icon: CheckSquare },
];

function emptyField(type: FormFieldType): DynamicFormField {
  const base = { id: crypto.randomUUID(), type, label: "", required: false };
  switch (type) {
    case "short_text":
    case "long_text":
      return { ...base, type } as DynamicFormField;
    case "email":
      return { ...base, type: "email" } as DynamicFormField;
    case "number":
      return { ...base, type: "number" } as DynamicFormField;
    case "single_select":
      return { ...base, type: "single_select", options: ["", ""] } as DynamicFormField;
    case "multi_select":
      return { ...base, type: "multi_select", options: ["", ""] } as DynamicFormField;
    case "file":
      return { ...base, type: "file", maxSizeMb: 10, accept: [...FORM_UPLOAD_EXTENSIONS] } as DynamicFormField;
    case "boolean":
      return { ...base, type: "boolean" } as DynamicFormField;
  }
}

const inputClass =
  "w-full px-3 py-2 border border-border rounded-lg bg-surface-alt text-text text-sm focus:outline-none focus:ring-2 focus:ring-primary/40";

export default function AdminDynamicFormEditor() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const locale = useLocale();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [path, setPath] = useState("");
  const [status, setStatus] = useState<"DRAFT" | "PUBLISHED">("DRAFT");
  const [fields, setFields] = useState<DynamicFormField[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [adding, setAdding] = useState<FormFieldType | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const { getDynamicForm } = await import("@/actions/dynamic-forms");
        const form = await getDynamicForm(params.id);
        if (!form) {
          setError("Form not found");
          setLoading(false);
          return;
        }
        setTitle(form.title);
        setDescription(form.description);
        setPath(form.path);
        setStatus(form.status as "DRAFT" | "PUBLISHED");
        setFields(form.fields);
      } catch (e) {
        setError(String(e));
      } finally {
        setLoading(false);
      }
    })();
  }, [params.id]);

  const updateField = useCallback((id: string, patch: Record<string, unknown>) => {
    setFields((prev) => prev.map((f) => (f.id === id ? ({ ...f, ...patch } as DynamicFormField) : f)));
  }, []);

  const addField = useCallback((type: FormFieldType) => {
    setFields((prev) => [...prev, emptyField(type)]);
    setAdding(null);
  }, []);

  const removeField = useCallback((id: string) => {
    setFields((prev) => prev.filter((f) => f.id !== id));
  }, []);

  const onDragEnd = useCallback((result: DropResult) => {
    const dest = result.destination;
    if (!dest || result.source.index === dest.index) return;
    setFields((prev) => {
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
      const { updateDynamicForm } = await import("@/actions/dynamic-forms");
      const result = await updateDynamicForm(params.id, {
        title: title.trim(),
        description: description.trim(),
        path: path.trim(),
        status,
        fields,
      });
      setPath(result.path);
      setStatus(result.status as "DRAFT" | "PUBLISHED");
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

  const previewPath = `/${locale}${path || "/…"}`;

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push("/dashboard/admin/dynamic-forms")}
            className="p-2 text-text-muted hover:text-text rounded-lg hover:bg-surface-muted"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-text">Edit form</h1>
            <p className="text-xs text-text-muted">
              Served at <span className="font-mono text-primary">{previewPath}</span>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href={`/dashboard/admin/dynamic-forms/${params.id}/responses`}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-text-muted border border-border rounded-lg hover:bg-surface-muted"
          >
            <Inbox className="w-4 h-4" />
            Responses
          </Link>
          {status === "PUBLISHED" && (
            <Link
              href={`/${locale}${path}`}
              target="_blank"
              className="px-4 py-2 text-sm font-medium text-primary border border-primary/40 rounded-lg hover:bg-primary/5 inline-flex items-center gap-1.5"
            >
              <ExternalLink className="w-4 h-4" />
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
            className={`mt-1 ${inputClass}`}
          />
        </label>
        <label className="block">
          <span className="text-xs font-medium text-text-muted uppercase tracking-wider">Path</span>
          <input
            type="text"
            value={path}
            onChange={(e) => setPath(e.target.value)}
            placeholder="/apply/jobs/junior-swe"
            className={`mt-1 ${inputClass} font-mono`}
          />
        </label>
        <label className="block">
          <span className="text-xs font-medium text-text-muted uppercase tracking-wider">Description</span>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className={`mt-1 ${inputClass}`}
          />
        </label>
        <label className="block md:col-span-2 flex items-center justify-between border border-border rounded-lg px-4 py-3 bg-surface-alt">
          <span className="text-sm text-text">
            {status === "PUBLISHED" ? "Published" : "Draft"}
            <span className="block text-xs text-text-muted mt-0.5">
              Draft forms return a 404 to visitors. Publishing makes them live immediately.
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
      </div>

      {/* Fields */}
      <div className="border border-border rounded-xl bg-surface p-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-text">Fields</h2>
          <div className="relative">
            <button
              onClick={() => setAdding((v) => (v === null ? "short_text" : null))}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-primary rounded-lg hover:bg-primary-dark"
            >
              <Plus className="w-3.5 h-3.5" />
              Add field
            </button>
            {adding !== null && (
              <div className="absolute right-0 top-full mt-2 z-20 w-48 border border-border rounded-xl bg-surface shadow-lg p-1">
                {FIELD_TYPES.map((ft) => (
                  <button
                    key={ft.type}
                    onClick={() => addField(ft.type)}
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

        <DragDropContext onDragEnd={onDragEnd}>
          <Droppable droppableId="form-fields">
            {(provided) => (
              <div {...provided.droppableProps} ref={provided.innerRef} className="space-y-3">
                {fields.length === 0 && (
                  <p className="py-8 text-center text-sm text-text-muted">
                    No fields yet — add your first field above.
                  </p>
                )}
                {fields.map((field, index) => (
                  <Draggable key={field.id} draggableId={field.id} index={index}>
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
                            placeholder="Field label"
                            className={`sm:col-span-2 ${inputClass}`}
                          />
                          {field.type !== "file" &&
                            field.type !== "single_select" &&
                            field.type !== "multi_select" &&
                            field.type !== "boolean" && (
                              <input
                                type="text"
                                value={field.placeholder ?? ""}
                                onChange={(e) => updateField(field.id, { placeholder: e.target.value })}
                                placeholder="Placeholder (optional)"
                                className={inputClass}
                              />
                            )}
                          {field.type !== "file" &&
                            field.type !== "single_select" &&
                            field.type !== "multi_select" && (
                              <input
                                type="text"
                                value={field.helperText ?? ""}
                                onChange={(e) => updateField(field.id, { helperText: e.target.value })}
                                placeholder="Helper text (optional)"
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

                        {field.type === "file" && (
                          <div className="space-y-2 mb-2">
                            <label className="flex items-center gap-2 text-sm text-text">
                              Max file size (MB)
                              <input
                                type="number"
                                min={1}
                                max={50}
                                value={field.maxSizeMb ?? 10}
                                onChange={(e) =>
                                  updateField(field.id, { maxSizeMb: Number(e.target.value) || 10 })
                                }
                                className={`w-24 ${inputClass}`}
                              />
                            </label>
                            <div className="flex flex-wrap gap-2">
                              {FORM_UPLOAD_EXTENSIONS.map((ext) => (
                                <label
                                  key={ext}
                                  className="flex items-center gap-1 text-xs text-text-muted cursor-pointer border border-border rounded-full px-2 py-1"
                                >
                                  <input
                                    type="checkbox"
                                    checked={field.accept.includes(ext)}
                                    onChange={(e) => {
                                      const accept = e.target.checked
                                        ? [...field.accept, ext]
                                        : field.accept.filter((a) => a !== ext);
                                      updateField(field.id, {
                                        accept: accept.length ? accept : [...FORM_UPLOAD_EXTENSIONS],
                                      });
                                    }}
                                    className="accent-primary"
                                  />
                                  {ext}
                                </label>
                              ))}
                            </div>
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
