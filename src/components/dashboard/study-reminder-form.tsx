"use client";

import { useEffect, useState } from "react";
import { Loader2, X } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  createStudyReminder,
  updateStudyReminder,
} from "@/actions/study-reminders";

export interface CourseOption {
  id: string;
  title: string;
  slug: string;
  thumbnailUrl: string | null;
}

export const TIMEZONES = [
  "UTC",
  "Africa/Cairo",
  "Africa/Tunis",
  "Africa/Algiers",
  "Asia/Riyadh",
  "Asia/Dubai",
  "Asia/Amman",
  "Asia/Beirut",
  "Asia/Baghdad",
  "Asia/Istanbul",
  "Europe/London",
  "Europe/Berlin",
  "Europe/Paris",
  "America/New_York",
];

const RECURRENCES = ["ONCE", "DAILY", "WEEKDAYS", "WEEKLY", "MONTHLY", "CUSTOM"] as const;

const WEEKDAYS = [
  { value: 0, labelKey: "sun" },
  { value: 1, labelKey: "mon" },
  { value: 2, labelKey: "tue" },
  { value: 3, labelKey: "wed" },
  { value: 4, labelKey: "thu" },
  { value: 5, labelKey: "fri" },
  { value: 6, labelKey: "sat" },
];

export interface FormState {
  id: string | null;
  title: string;
  courseId: string;
  scheduledFor: string;
  timeZone: string;
  recurrence: string;
  customDays: number[];
  endDate: string;
  notes: string;
}

export const EMPTY_FORM: FormState = {
  id: null,
  title: "",
  courseId: "",
  scheduledFor: "",
  timeZone: "Africa/Cairo",
  recurrence: "ONCE",
  customDays: [],
  endDate: "",
  notes: "",
};

function tzOffsetMinutes(timeZone: string, instant: Date): number {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const parts = Object.fromEntries(
    dtf.formatToParts(instant).map((p) => [p.type, p.value])
  );
  const asUTC = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour),
    Number(parts.minute),
    Number(parts.second)
  );
  return (asUTC - instant.getTime()) / 60000;
}

export function wallToUtcIso(local: string, timeZone: string): string {
  const [datePart, timePart] = local.split("T");
  const [y, mo, d] = datePart.split("-").map(Number);
  const [h, mi] = timePart.split(":").map(Number);
  const wall = Date.UTC(y, mo - 1, d, h, mi, 0, 0);
  let utc = wall;
  for (let i = 0; i < 3; i++) {
    utc = wall - tzOffsetMinutes(timeZone, new Date(utc)) * 60000;
  }
  return new Date(utc).toISOString();
}

export function isoToLocalInput(iso: string, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  })
    .formatToParts(new Date(iso))
    .reduce((acc, p) => ({ ...acc, [p.type]: p.value }), {} as Record<string, string>);
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

export function nowLocalInput(timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  })
    .formatToParts(new Date())
    .reduce((acc, p) => ({ ...acc, [p.type]: p.value }), {} as Record<string, string>);
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

export function formatWall(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat(undefined, {
    timeZone,
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

interface StudyReminderFormModalProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
  initial: FormState;
  courses: CourseOption[];
  forceCourseId?: string | null;
}

export function StudyReminderFormModal({
  open,
  onClose,
  onSaved,
  initial,
  courses,
  forceCourseId,
}: StudyReminderFormModalProps) {
  const t = useTranslations();
  const [form, setForm] = useState<FormState>(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setForm(initial);
      setError(null);
    }
  }, [open, initial]);

  if (!open) return null;

  const effectiveCourseId = forceCourseId ?? form.courseId;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload = {
        ...(form.id ? { id: form.id } : {}),
        title: form.title,
        ...(effectiveCourseId ? { courseId: effectiveCourseId } : {}),
        scheduledFor: wallToUtcIso(form.scheduledFor, form.timeZone),
        timeZone: form.timeZone,
        recurrence: form.recurrence,
        ...(form.recurrence === "CUSTOM" ? { customDays: form.customDays } : {}),
        ...(form.endDate ? { endDate: wallToUtcIso(form.endDate, form.timeZone) } : { endDate: null }),
        notes: form.notes,
      };
      if (form.id) {
        await updateStudyReminder(payload);
      } else {
        await createStudyReminder(payload);
      }
      onClose();
      onSaved();
    } catch (err) {
      setError(String(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-surface border border-border rounded-xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h2 className="font-semibold text-text">
            {form.id ? t('studyReminders.editReminder') : t('studyReminders.newReminder')}
          </h2>
          <button onClick={onClose} className="text-text-muted hover:text-text transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">{error}</div>
          )}

          <div>
            <label className="block text-sm font-medium text-text mb-1">{t('studyReminders.title')}</label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              required
              maxLength={200}
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary"
              placeholder={t('studyReminders.titlePlaceholder')}
            />
          </div>

          {!forceCourseId && (
            <div>
              <label className="block text-sm font-medium text-text mb-1">{t('studyReminders.course')}</label>
              <select
                value={form.courseId}
                onChange={(e) => setForm({ ...form, courseId: e.target.value })}
                className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="">{t('studyReminders.noCourse')}</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>{c.title}</option>
                ))}
              </select>
              <p className="mt-1 text-xs text-text-muted">{t('studyReminders.courseHint')}</p>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-text mb-1">{t('studyReminders.time')}</label>
            <input
              type="datetime-local"
              value={form.scheduledFor}
              onChange={(e) => setForm({ ...form, scheduledFor: e.target.value })}
              required
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-text mb-1">{t('studyReminders.timezone')}</label>
            <select
              value={form.timeZone}
              onChange={(e) => setForm({ ...form, timeZone: e.target.value })}
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary"
            >
              {TIMEZONES.map((tz) => (
                <option key={tz} value={tz}>{tz}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-text mb-1">{t('studyReminders.recurrence')}</label>
            <select
              value={form.recurrence}
              onChange={(e) => setForm({ ...form, recurrence: e.target.value })}
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary"
            >
              {RECURRENCES.map((rec) => (
                <option key={rec} value={rec}>{t(`studyReminders.recurrenceTypes.${rec}`)}</option>
              ))}
            </select>
          </div>

          {form.recurrence === "CUSTOM" && (
            <div>
              <label className="block text-sm font-medium text-text mb-1">{t('studyReminders.days')}</label>
              <div className="flex flex-wrap gap-1.5">
                {WEEKDAYS.map((d) => (
                  <button
                    key={d.value}
                    type="button"
                    onClick={() =>
                      setForm({
                        ...form,
                        customDays: form.customDays.includes(d.value)
                          ? form.customDays.filter((x) => x !== d.value)
                          : [...form.customDays, d.value],
                      })
                    }
                    className={`px-2.5 py-1.5 text-xs font-medium rounded border transition-colors ${
                      form.customDays.includes(d.value)
                        ? "bg-primary text-white border-primary"
                        : "bg-surface border-border text-text-muted hover:text-text"
                    }`}
                  >
                    {t(`studyReminders.daysOfWeek.${d.labelKey}`)}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-text mb-1">{t('studyReminders.endDate')}</label>
            <input
              type="datetime-local"
              value={form.endDate}
              onChange={(e) => setForm({ ...form, endDate: e.target.value })}
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-text mb-1">{t('studyReminders.notes')}</label>
            <textarea
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              rows={3}
              maxLength={2000}
              className="w-full px-3 py-2 border border-border rounded-lg bg-surface text-text focus:outline-none focus:ring-2 focus:ring-primary resize-y"
            />
          </div>

          <div className="flex items-center gap-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 disabled:opacity-50 transition-colors"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              {form.id ? t('common.save') : t('studyReminders.create')}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-border rounded-lg text-sm text-text-muted hover:text-text transition-colors"
            >
              {t('common.cancel')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
