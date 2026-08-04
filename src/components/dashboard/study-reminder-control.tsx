"use client";

import { useCallback, useEffect, useState } from "react";
import { CalendarClock, Loader2, Pause, Play, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  deleteStudyReminder,
  getStudyReminderForCourse,
  setStudyReminderState,
  type StudyReminderItem,
} from "@/actions/study-reminders";
import {
  EMPTY_FORM,
  StudyReminderFormModal,
  formatWall,
  isoToLocalInput,
  nowLocalInput,
  type FormState,
} from "./study-reminder-form";

interface StudyReminderControlProps {
  courseId: string;
  courseTitle: string;
  courseSlug: string;
  initialReminder?: StudyReminderItem | null;
}

export function StudyReminderControl({
  courseId,
  courseTitle,
  courseSlug,
  initialReminder,
}: StudyReminderControlProps) {
  const t = useTranslations();
  const [reminder, setReminder] = useState<StudyReminderItem | null | undefined>(initialReminder);
  const [busy, setBusy] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const r = await getStudyReminderForCourse(courseId);
      setReminder(r);
    } catch (err) {
      setError(String(err));
    }
  }, [courseId]);

  useEffect(() => {
    if (initialReminder === undefined) {
      refresh();
    }
  }, [initialReminder, refresh]);

  function openCreate() {
    setForm({
      ...EMPTY_FORM,
      courseId,
      title: courseTitle,
      scheduledFor: nowLocalInput("Africa/Cairo"),
      timeZone: "Africa/Cairo",
    });
    setError(null);
    setShowForm(true);
  }

  function openEdit() {
    if (!reminder) return;
    setForm({
      id: reminder.id,
      title: reminder.title,
      courseId: reminder.courseId ?? courseId,
      scheduledFor: isoToLocalInput(reminder.scheduledFor, reminder.timeZone),
      timeZone: reminder.timeZone,
      recurrence: reminder.recurrence,
      customDays: reminder.customDays,
      endDate: reminder.endDate ? isoToLocalInput(reminder.endDate, reminder.timeZone) : "",
      notes: reminder.notes,
    });
    setError(null);
    setShowForm(true);
  }

  async function run(fn: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
      await refresh();
    } catch (err) {
      setError(String(err));
    } finally {
      setBusy(false);
    }
  }

  if (reminder === undefined) {
    return (
      <span className="flex items-center gap-1.5 text-xs text-text-muted">
        <Loader2 className="w-3.5 h-3.5 animate-spin" />
        {t("common.loading")}
      </span>
    );
  }

  if (!reminder) {
    return (
      <>
        <div className="flex flex-col items-end gap-1.5">
          <button
            onClick={openCreate}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-primary/10 text-primary rounded-lg hover:bg-primary/20 transition-colors"
          >
            <CalendarClock className="w-3.5 h-3.5" />
            {t('studyReminders.setReminder')}
          </button>
          {error && <span className="text-[11px] text-hot">{error}</span>}
        </div>
        <StudyReminderFormModal
          open={showForm}
          onClose={() => setShowForm(false)}
          onSaved={() => refresh()}
          initial={form}
          courses={[]}
          forceCourseId={courseId}
        />
      </>
    );
  }

  const isPaused = reminder.state === "PAUSED";
  const isCompleted = reminder.state === "COMPLETED";

  return (
    <div className="flex flex-col items-end gap-1.5">
      <div className="flex items-center gap-1.5">
        <span
          className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded-full ${
            isCompleted
              ? "bg-success/15 text-success"
              : isPaused
                ? "bg-warning/15 text-warning"
                : "bg-success/15 text-success"
          }`}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${isCompleted || isPaused ? "bg-current" : "bg-success animate-pulse"}`} />
          {isCompleted
            ? t('studyReminders.categories.completed')
            : isPaused
              ? t('studyReminders.categories.paused')
              : t('studyReminders.active')}
        </span>
        {!isCompleted && (
          <button
            onClick={() => run(() => setStudyReminderState({ id: reminder!.id, state: isPaused ? "ACTIVE" : "PAUSED" }))}
            disabled={busy}
            title={isPaused ? t('studyReminders.resume') : t('studyReminders.pause')}
            className="p-1.5 text-text-muted hover:text-text rounded-lg transition-colors disabled:opacity-50"
          >
            {busy ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : isPaused ? (
              <Play className="w-3.5 h-3.5" />
            ) : (
              <Pause className="w-3.5 h-3.5" />
            )}
          </button>
        )}
        {!isCompleted && (
          <button
            onClick={openEdit}
            disabled={busy}
            className="px-2 py-1 text-xs font-medium bg-surface-muted text-text rounded-lg hover:bg-border transition-colors disabled:opacity-50"
          >
            {t('studyReminders.editReminder')}
          </button>
        )}
        <button
          onClick={() => {
            if (confirm(t('studyReminders.confirmDelete'))) {
              run(() => deleteStudyReminder({ id: reminder!.id }));
            }
          }}
          disabled={busy}
          title={t('common.delete')}
          className="p-1.5 text-hot hover:text-hot/70 rounded-lg transition-colors disabled:opacity-50"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
      {reminder.nextOccurrence && (
        <span className="text-[11px] text-text-muted">
          {t('studyReminders.next')}: {formatWall(reminder.nextOccurrence, reminder.timeZone)}
        </span>
      )}
      {error && <span className="text-[11px] text-hot">{error}</span>}

      <StudyReminderFormModal
        open={showForm}
        onClose={() => setShowForm(false)}
        onSaved={() => refresh()}
        initial={form}
        courses={[]}
        forceCourseId={courseId}
      />
    </div>
  );
}
