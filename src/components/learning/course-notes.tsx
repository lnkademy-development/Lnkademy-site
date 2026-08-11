"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { useLocale } from "next-intl";
import { Loader2, Plus, Trash2, StickyNote, CheckCircle } from "lucide-react";
import { addCourseNote, deleteCourseNote, type CourseNoteView } from "@/actions/notes";

interface CourseNotesProps {
  courseId: string;
  initialNotes: CourseNoteView[];
}

function formatDate(date: Date, locale: string): string {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export function CourseNotes({ courseId, initialNotes }: CourseNotesProps) {
  const t = useTranslations("course.notes");
  const locale = useLocale();
  const [notes, setNotes] = useState<CourseNoteView[]>(initialNotes);
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const content = draft.trim();
    if (!content || saving) return;
    setSaving(true);
    setError(null);
    try {
      const note = await addCourseNote({ courseId, content });
      setNotes((prev) => [note, ...prev]);
      setDraft("");
    } catch {
      setError(t("saveFailed"));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (noteId: string) => {
    if (deletingId) return;
    setDeletingId(noteId);
    setError(null);
    try {
      await deleteCourseNote({ noteId });
      setNotes((prev) => prev.filter((n) => n.id !== noteId));
      setConfirmingId(null);
    } catch {
      setError(t("deleteFailed"));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-text">{t("title")}</h1>
        <p className="text-sm text-text-muted mt-1">{t("subtitle")}</p>
      </header>

      <form onSubmit={handleAdd} className="bg-surface border border-border rounded-xl p-6 space-y-3">
        <label htmlFor="course-note-input" className="sr-only">
          {t("placeholder")}
        </label>
        <textarea
          id="course-note-input"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={t("placeholder")}
          maxLength={5000}
          rows={4}
          className="w-full px-4 py-3 text-sm bg-surface-alt border border-border rounded-lg resize-y outline-none focus:border-primary focus:ring-1 focus:ring-primary/20 placeholder:text-text-muted transition-colors"
        />
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-text-muted">{draft.length}/5000</span>
          <button
            type="submit"
            disabled={saving || !draft.trim()}
            className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" /> : <Plus className="w-4 h-4" aria-hidden="true" />}
            {saving ? t("adding") : t("add")}
          </button>
        </div>
      </form>

      {error && (
        <div role="alert" className="bg-error/10 border border-error/20 rounded-lg p-3 text-sm text-error">
          {error}
        </div>
      )}

      <section aria-labelledby="course-notes-heading">
        <h2 id="course-notes-heading" className="sr-only">
          {t("title")}
        </h2>
        {notes.length === 0 ? (
          <div className="flex items-center justify-center gap-2 bg-surface border border-border rounded-xl p-10 text-center">
            <div>
              <StickyNote className="w-8 h-8 text-text-muted mx-auto mb-2" aria-hidden="true" />
              <p className="text-sm text-text-muted">{t("empty")}</p>
            </div>
          </div>
        ) : (
          <ul className="space-y-3">
            {notes.map((note) => (
              <li key={note.id} className="bg-surface border border-border rounded-xl p-4">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm text-text whitespace-pre-wrap flex-1 min-w-0">{note.content}</p>
                  <div className="flex flex-col items-end gap-1 flex-shrink-0">
                    <span className="text-xs text-text-muted">{formatDate(note.updatedAt, locale)}</span>
                    {confirmingId === note.id ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleDelete(note.id)}
                          disabled={deletingId === note.id}
                          className="inline-flex items-center gap-1 px-2 py-1 text-xs text-white bg-error rounded-lg hover:bg-error/90 transition-colors disabled:opacity-50"
                        >
                          {deletingId === note.id ? (
                            <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                          ) : (
                            <CheckCircle className="w-3 h-3" aria-hidden="true" />
                          )}
                          {t("delete")}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmingId(null)}
                          className="px-2 py-1 text-xs text-text-muted hover:text-text rounded-lg border border-border"
                        >
                          {t("cancel")}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmingId(note.id)}
                        aria-label={t("delete")}
                        className="p-1.5 rounded-lg text-text-muted hover:text-error hover:bg-error/10 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs text-text-muted mt-3 text-right">
          {t("noteCount", { count: notes.length })}
        </p>
      </section>
    </div>
  );
}
