"use client";

import { useMemo, useState } from "react";
import { Plus, Trash2, X, HelpCircle, ListChecks, AlignLeft, Check, AlertCircle } from "lucide-react";
import { saveQuizDefinition } from "@/actions/module";
import type { QuizDefinition, QuizQuestion } from "@/lib/validations/quiz";

interface QuizEditorLesson {
  id: string;
  title: string;
  quiz: unknown | null;
}

interface QuizEditorProps {
  lesson: QuizEditorLesson;
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}

const uid = () => Math.random().toString(36).slice(2, 10);

function emptyQuestion(type: QuizQuestion["type"]): QuizQuestion {
  if (type === "MULTIPLE_CHOICE") {
    return {
      id: uid(),
      type,
      text: "",
      points: 1,
      options: [
        { id: uid(), text: "" },
        { id: uid(), text: "" },
      ],
      correctIndices: [],
    };
  }
  if (type === "TRUE_FALSE") {
    return {
      id: uid(),
      type,
      text: "",
      points: 1,
      options: [
        { id: uid(), text: "True" },
        { id: uid(), text: "False" },
      ],
      correctIndices: [],
    };
  }
  return { id: uid(), type, text: "", points: 1, maxLength: 1000 };
}

export function QuizEditor({ lesson, open, onClose, onSaved }: QuizEditorProps) {
  const [passPercent, setPassPercent] = useState(60);
  const [maxAttempts, setMaxAttempts] = useState<number | null>(null);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState(false);

  useMemo(() => {
    if (!open) return;
    setError("");
    setSavedMsg(false);
    setSaving(false);
    if (lesson.quiz && typeof lesson.quiz === "object") {
      const def = lesson.quiz as Partial<QuizDefinition>;
      setPassPercent(def.passPercent ?? 60);
      setMaxAttempts(def.maxAttempts ?? null);
      setQuestions((def.questions ?? []).map((q) => ({ ...q })));
    } else {
      setPassPercent(60);
      setMaxAttempts(null);
      setQuestions([emptyQuestion("MULTIPLE_CHOICE")]);
    }
  }, [open, lesson.quiz]);

  if (!open) return null;

  const updateQuestion = (id: string, patch: Partial<QuizQuestion>) => {
    setQuestions((prev) => prev.map((q) => (q.id === id ? { ...q, ...patch } : q)));
  };

  const handleToggleCorrect = (q: QuizQuestion, index: number) => {
    if (q.type !== "TRUE_FALSE") {
      const current = q.correctIndices ?? [];
      const already = current.includes(index);
      const correctIndices = already
        ? current.filter((i) => i !== index)
        : [...current, index].sort((a, b) => a - b);
      updateQuestion(q.id, { correctIndices });
    } else {
      updateQuestion(q.id, { correctIndices: [index] });
    }
  };

  const optsOf = (q: QuizQuestion) => (q.type === "SHORT_ANSWER" ? [] : q.options ?? []);
  const correctOf = (q: QuizQuestion) => q.correctIndices ?? [];

  const handleSave = async () => {
    setError("");
    setSavedMsg(false);

    const clean = questions.map((q) => ({
      ...q,
      text: q.text.trim(),
      ...(q.type !== "SHORT_ANSWER" ? { options: (q.options ?? []).map((o) => ({ ...o, text: o.text.trim() })) } : {}),
    }));

    if (clean.some((q) => !q.text)) {
      setError("Every question needs text.");
      return;
    }
    if (clean.some((q) => q.type !== "SHORT_ANSWER" && (q.options ?? []).some((o) => !o.text))) {
      setError("Every option needs text.");
      return;
    }
    if (clean.some((q) => q.type !== "SHORT_ANSWER" && (q.correctIndices ?? []).length === 0)) {
      setError("Mark at least one correct answer per graded question.");
      return;
    }

    const definition: QuizDefinition = {
      passPercent,
      maxAttempts,
      questions: clean,
    };

    try {
      setSaving(true);
      await saveQuizDefinition({ lessonId: lesson.id, quiz: definition });
      setSavedMsg(true);
      onSaved();
      setTimeout(onClose, 700);
    } catch (err) {
      setError(String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 overflow-y-auto py-10">
      <div className="bg-surface border border-border rounded-xl w-full max-w-3xl shadow-xl">
        <div className="flex items-center gap-3 p-4 border-b border-border">
          <HelpCircle className="w-5 h-5 text-primary" />
          <div className="flex-1 min-w-0">
            <h2 className="font-semibold text-text truncate">Quiz: {lesson.title}</h2>
            <p className="text-xs text-text-muted">
              Graded questions score automatically; Short answer questions are reviewed manually by you.
            </p>
          </div>
          <button onClick={onClose} className="text-text-muted hover:text-text" aria-label="Close quiz editor">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 space-y-5">
          <div className="grid grid-cols-2 gap-4">
            <label className="block">
              <span className="text-sm text-text-muted block mb-1">Pass mark (%)</span>
              <input
                type="number"
                min={1}
                max={100}
                value={passPercent}
                onChange={(e) => setPassPercent(Math.max(1, Math.min(100, Number(e.target.value) || 60)))}
                className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
              />
            </label>
            <label className="block">
              <span className="text-sm text-text-muted block mb-1">Max attempts (blank = unlimited)</span>
              <input
                type="number"
                min={1}
                max={100}
                value={maxAttempts ?? ""}
                onChange={(e) => setMaxAttempts(e.target.value === "" ? null : Math.max(1, Number(e.target.value)))}
                className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
              />
            </label>
          </div>

          <div className="space-y-4">
            {questions.map((q, qi) => (
              <div key={q.id} className="border border-border rounded-lg p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-text-muted bg-surface-muted px-2 py-0.5 rounded">
                    Q{qi + 1}
                  </span>
                  <select
                    value={q.type}
                    onChange={(e) => updateQuestion(q.id, { type: e.target.value as QuizQuestion["type"], correctIndices: [] })}
                    className="px-2 py-1 border border-border rounded text-sm bg-surface text-text"
                  >
                    <option value="MULTIPLE_CHOICE">Multiple choice</option>
                    <option value="TRUE_FALSE">True / False</option>
                    <option value="SHORT_ANSWER">Short answer</option>
                  </select>
                  <label className="ml-auto flex items-center gap-1 text-sm text-text-muted">
                    Points
                    <input
                      type="number"
                      min={0}
                      max={1000}
                      value={q.points}
                      onChange={(e) => updateQuestion(q.id, { points: Math.max(0, Number(e.target.value) || 0) })}
                      className="w-20 px-2 py-1 border border-border rounded text-sm bg-surface text-text"
                    />
                  </label>
                  <button onClick={() => setQuestions((prev) => prev.filter((x) => x.id !== q.id))} className="text-text-muted hover:text-red-500" aria-label="Delete question">
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <input
                  type="text"
                  value={q.text}
                  onChange={(e) => updateQuestion(q.id, { text: e.target.value })}
                  placeholder="Question text"
                  className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text text-sm"
                />

                {q.type !== "SHORT_ANSWER" && (
                  <div className="space-y-2">
                    {optsOf(q).map((opt, oi) => (
                      <div key={opt.id} className="flex items-center gap-2">
                        <input
                          type={q.type === "TRUE_FALSE" ? "radio" : "checkbox"}
                          name={`correct-${q.id}`}
                          checked={correctOf(q).includes(oi)}
                          onChange={() => handleToggleCorrect(q, oi)}
                          className="accent-primary"
                        />
                        <input
                          type="text"
                          value={opt.text}
                          onChange={(e) =>
                            updateQuestion(q.id, {
                              options: optsOf(q).map((o) => (o.id === opt.id ? { ...o, text: e.target.value } : o)),
                            })
                          }
                          placeholder={`Option ${oi + 1}`}
                          className="flex-1 px-2 py-1 border border-border rounded text-sm bg-surface text-text"
                        />
                        {q.type === "MULTIPLE_CHOICE" && optsOf(q).length > 2 && (
                          <button
                            onClick={() =>
                              updateQuestion(q.id, {
                                options: optsOf(q).filter((o) => o.id !== opt.id),
                                correctIndices: correctOf(q).filter((i) => i !== oi).map((i) => (i > oi ? i - 1 : i)),
                              })
                            }
                            className="text-text-muted hover:text-red-500"
                            aria-label="Remove option"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    ))}
                    {q.type === "MULTIPLE_CHOICE" && optsOf(q).length < 10 && (
                      <button
                        onClick={() =>
                          updateQuestion(q.id, { options: [...optsOf(q), { id: uid(), text: "" }] })
                        }
                        className="text-xs text-primary hover:underline"
                      >
                        + Add option
                      </button>
                    )}
                    <p className="text-xs text-text-muted">
                      {q.type === "TRUE_FALSE" ? "Select the correct statement." : "Tick every option that is a correct answer."}
                    </p>
                  </div>
                )}

                {q.type === "SHORT_ANSWER" && (
                  <div>
                    <p className="text-xs text-text-muted mb-2">
                      Open-ended — graded manually by you after the student submits. No automatic correct answer.
                    </p>
                    <label className="flex items-center gap-2 text-sm text-text-muted">
                      Max length
                      <input
                        type="number"
                        min={1}
                        max={5000}
                        value={q.maxLength ?? 1000}
                        onChange={(e) => updateQuestion(q.id, { maxLength: Math.max(1, Number(e.target.value) || 1000) })}
                        className="w-24 px-2 py-1 border border-border rounded text-sm bg-surface text-text"
                      />
                    </label>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setQuestions((prev) => [...prev, emptyQuestion("MULTIPLE_CHOICE")])}
              className="flex items-center gap-1 px-3 py-2 rounded-lg border border-border text-sm text-text hover:bg-surface-muted"
            >
              <ListChecks className="w-4 h-4" /> Multiple choice
            </button>
            <button
              onClick={() => setQuestions((prev) => [...prev, emptyQuestion("TRUE_FALSE")])}
              className="flex items-center gap-1 px-3 py-2 rounded-lg border border-border text-sm text-text hover:bg-surface-muted"
            >
              <Check className="w-4 h-4" /> True / False
            </button>
            <button
              onClick={() => setQuestions((prev) => [...prev, emptyQuestion("SHORT_ANSWER")])}
              className="flex items-center gap-1 px-3 py-2 rounded-lg border border-border text-sm text-text hover:bg-surface-muted"
            >
              <AlignLeft className="w-4 h-4" /> Short answer
            </button>
          </div>

          {error && (
            <div className="flex items-center gap-2 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
              <AlertCircle className="w-4 h-4" /> {error}
            </div>
          )}
          {savedMsg && (
            <div className="p-3 bg-green-50 border border-green-200 rounded-lg text-sm text-green-700">
              Quiz saved.
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
            <button onClick={onClose} className="px-4 py-2 rounded-lg text-sm text-text-muted hover:text-text">
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-50"
            >
              {saving ? "Saving…" : "Save Quiz"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
