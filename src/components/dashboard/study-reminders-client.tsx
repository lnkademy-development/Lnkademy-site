"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CalendarClock,
  Plus,
  Loader2,
  Pause,
  Play,
  Check,
  Trash2,
  Copy,
  Download,
  CalendarPlus,
  BellRing,
} from "lucide-react";
import { useTranslations } from "next-intl";
import {
  getMyStudyReminders,
  getStudyReminderOptions,
  deleteStudyReminder,
  setStudyReminderState,
  duplicateStudyReminder,
  fireMissedStudyReminder,
  type StudyReminderItem,
} from "@/actions/study-reminders";
import {
  EMPTY_FORM,
  StudyReminderFormModal,
  formatWall,
  isoToLocalInput,
  nowLocalInput,
  type CourseOption,
  type FormState,
} from "./study-reminder-form";

type Category = StudyReminderItem["category"] | "all";
type StateFilter = "ALL" | "ACTIVE" | "PAUSED" | "COMPLETED";

const CATEGORY_ORDER: Category[] = ["all", "today", "upcoming", "missed", "completed", "paused"];
const STATE_FILTER_ORDER: StateFilter[] = ["ALL", "ACTIVE", "PAUSED", "COMPLETED"];

export function StudyRemindersClient({ heading }: { heading: string }) {
  const t = useTranslations();
  const [reminders, setReminders] = useState<StudyReminderItem[]>([]);
  const [courses, setCourses] = useState<CourseOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<Category>("all");
  const [stateFilter, setStateFilter] = useState<StateFilter>("ALL");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [items, options] = await Promise.all([
        getMyStudyReminders(),
        getStudyReminderOptions(),
      ]);
      setReminders(items);
      setCourses(options as CourseOption[]);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    let list = stateFilter === "ALL" ? reminders : reminders.filter((r) => r.state === stateFilter);
    if (filter !== "all") {
      list = list.filter((r) => r.category === filter);
    }
    const rank: Record<string, number> = { today: 0, upcoming: 1, missed: 2, paused: 3, completed: 4 };
    return [...list].sort((a, b) => {
      const rc = (rank[a.category] ?? 9) - (rank[b.category] ?? 9);
      if (rc !== 0) return rc;
      return (a.nextOccurrence ?? "∞").localeCompare(b.nextOccurrence ?? "∞");
    });
  }, [reminders, filter, stateFilter]);

  const categoryCount = useCallback(
    (cat: Category) => (cat === "all" ? reminders.length : reminders.filter((r) => r.category === cat).length),
    [reminders]
  );

  const stateCount = useCallback(
    (s: StateFilter) => (s === "ALL" ? reminders.length : reminders.filter((r) => r.state === s).length),
    [reminders]
  );

  function openCreate() {
    setForm({
      ...EMPTY_FORM,
      scheduledFor: nowLocalInput("Africa/Cairo"),
      timeZone: "Africa/Cairo",
    });
    setError(null);
    setShowForm(true);
  }

  function openEdit(r: StudyReminderItem) {
    setForm({
      id: r.id,
      title: r.title,
      courseId: r.courseId ?? "",
      scheduledFor: isoToLocalInput(r.scheduledFor, r.timeZone),
      timeZone: r.timeZone,
      recurrence: r.recurrence,
      customDays: r.customDays,
      endDate: r.endDate ? isoToLocalInput(r.endDate, r.timeZone) : "",
      notes: r.notes,
    });
    setError(null);
    setShowForm(true);
  }

  async function run(id: string, fn: () => Promise<unknown>) {
    setBusyId(id);
    setError(null);
    try {
      await fn();
      await load();
    } catch (err) {
      setError(String(err));
    } finally {
      setBusyId(null);
    }
  }

  async function handleDownload(r: StudyReminderItem) {
    try {
      const res = await fetch(`/api/study-reminders/${r.id}/ics`);
      if (!res.ok) throw new Error("ICS download failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${r.title.replace(/[^\w\d-]+/g, "-")}.ics`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(String(err));
    }
  }

  function handleWebcal(r: StudyReminderItem) {
    const url = `${window.location.origin}/api/study-reminders/${r.id}/feed.ics?token=${encodeURIComponent(r.icsToken)}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setError(null);
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="flex items-center gap-3">
          <CalendarClock className="w-8 h-8 text-primary" />
          <div>
            <h1 className="text-2xl font-bold text-text">{heading}</h1>
            <p className="text-sm text-text-muted">{t('studyReminders.subtitle')}</p>
          </div>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
        >
          <Plus className="w-4 h-4" />
          {t('studyReminders.newReminder')}
        </button>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">{error}</div>
      )}

      {/* State filters (Active / Paused / Completed) */}
      <div className="flex flex-wrap gap-2 mb-3">
        {STATE_FILTER_ORDER.map((s) => (
          <button
            key={s}
            onClick={() => setStateFilter(s)}
            className={`px-3 py-1.5 rounded-full text-sm font-medium border transition-colors ${
              stateFilter === s
                ? "bg-primary text-white border-primary"
                : "bg-surface border-border text-text-muted hover:text-text"
            }`}
          >
            {s === "ALL" ? t('studyReminders.categories.all') : t(`studyReminders.categories.${s.toLowerCase()}`)}
            <span className="ml-1.5 text-xs opacity-70">{stateCount(s)}</span>
          </button>
        ))}
      </div>

      {/* Category filters */}
      <div className="flex flex-wrap gap-2 mb-6">
        {CATEGORY_ORDER.map((cat) => (
          <button
            key={cat}
            onClick={() => setFilter(cat)}
            className={`px-3 py-1.5 rounded-full text-sm font-medium border transition-colors ${
              filter === cat
                ? "bg-primary text-white border-primary"
                : "bg-surface border-border text-text-muted hover:text-text"
            }`}
          >
            {t(`studyReminders.categories.${cat}`)}
            <span className="ml-1.5 text-xs opacity-70">{categoryCount(cat)}</span>
          </button>
        ))}
      </div>

      {/* Empty state */}
      {reminders.length === 0 ? (
        <div className="bg-surface border border-border rounded-xl p-10 text-center">
          <BellRing className="w-12 h-12 text-text-muted mx-auto mb-3" />
          <h3 className="font-semibold text-text mb-1">{t('studyReminders.emptyTitle')}</h3>
          <p className="text-sm text-text-muted mb-4">{t('studyReminders.emptyBody')}</p>
          <button
            onClick={openCreate}
            className="px-4 py-2 bg-primary text-white rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors"
          >
            {t('studyReminders.newReminder')}
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-surface border border-border rounded-xl p-8 text-center text-text-muted text-sm">
          {t('studyReminders.noInCategory')}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((r) => (
            <div key={r.id} className="bg-surface border border-border rounded-xl p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold text-text">{r.title}</h3>
                    <span className={`px-2 py-0.5 text-[11px] font-medium rounded ${
                      r.category === "today" ? "bg-secondary/15 text-secondary" :
                      r.category === "missed" ? "bg-hot/15 text-hot" :
                      r.category === "completed" ? "bg-success/15 text-success" :
                      r.category === "paused" ? "bg-surface-muted text-text-muted" :
                      "bg-primary/10 text-primary"
                    }`}>
                      {t(`studyReminders.categories.${r.category}`)}
                    </span>
                    <span className={`px-2 py-0.5 text-[11px] font-medium rounded ${
                      r.state === "PAUSED"
                        ? "bg-warning/15 text-warning"
                        : r.state === "COMPLETED"
                          ? "bg-success/15 text-success"
                          : "bg-success/15 text-success"
                    }`}>
                      {r.state === "PAUSED"
                        ? t('studyReminders.categories.paused')
                        : r.state === "COMPLETED"
                          ? t('studyReminders.categories.completed')
                          : t('studyReminders.active')}
                    </span>
                  </div>
                  <div className="mt-1 text-sm text-text-muted">
                    {r.courseTitle && (
                      <Link href={`/courses/${r.courseSlug}`} className="text-primary hover:underline">
                        {r.courseTitle}
                      </Link>
                    )}
                    {r.nextOccurrence
                      ? ` · ${t('studyReminders.next')}: ${formatWall(r.nextOccurrence, r.timeZone)}`
                      : r.category === "missed"
                        ? ` · ${t('studyReminders.missedHint')}`
                        : ""}
                  </div>
                  {r.notes && <p className="mt-1 text-sm text-text-muted whitespace-pre-line">{r.notes}</p>}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {r.category === "missed" && (
                    <button
                      onClick={() => run(r.id, () => fireMissedStudyReminder({ id: r.id }))}
                      disabled={busyId === r.id}
                      className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-success/15 text-success rounded-lg hover:bg-success/25 transition-colors disabled:opacity-50"
                    >
                      <Check className="w-3.5 h-3.5" />
                      {t('studyReminders.iStudied')}
                    </button>
                  )}
                  {r.category !== "completed" && (
                    <>
                      <button
                        onClick={() => run(r.id, () => setStudyReminderState({ id: r.id, state: r.state === "ACTIVE" ? "PAUSED" : "ACTIVE" }))}
                        disabled={busyId === r.id}
                        title={r.state === "ACTIVE" ? t('studyReminders.pause') : t('studyReminders.resume')}
                        className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-surface-muted text-text rounded-lg hover:bg-border transition-colors disabled:opacity-50"
                      >
                        {r.state === "ACTIVE" ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        onClick={() => run(r.id, () => setStudyReminderState({ id: r.id, state: "COMPLETED" }))}
                        disabled={busyId === r.id}
                        title={t('studyReminders.markCompleted')}
                        className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-success/15 text-success rounded-lg hover:bg-success/25 transition-colors disabled:opacity-50"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                  <button
                    onClick={() => openEdit(r)}
                    disabled={busyId === r.id || r.category === "completed"}
                    className="px-2.5 py-1.5 text-xs font-medium bg-surface-muted text-text rounded-lg hover:bg-border transition-colors disabled:opacity-50"
                  >
                    {t('common.edit')}
                  </button>
                  <button
                    onClick={() => run(r.id, () => duplicateStudyReminder({ id: r.id }))}
                    disabled={busyId === r.id}
                    title={t('studyReminders.duplicate')}
                    className="p-1.5 text-text-muted hover:text-text rounded-lg transition-colors disabled:opacity-50"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleDownload(r)}
                    title={t('studyReminders.downloadIcs')}
                    className="p-1.5 text-text-muted hover:text-text rounded-lg transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleWebcal(r)}
                    title={t('studyReminders.webcalCopied')}
                    className="p-1.5 text-text-muted hover:text-text rounded-lg transition-colors"
                  >
                    <CalendarPlus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => {
                      if (confirm(t('studyReminders.confirmDelete'))) {
                        run(r.id, () => deleteStudyReminder({ id: r.id }));
                      }
                    }}
                    disabled={busyId === r.id}
                    title={t('common.delete')}
                    className="p-1.5 text-hot hover:text-hot/70 rounded-lg transition-colors disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit modal */}
      <StudyReminderFormModal
        open={showForm}
        onClose={() => setShowForm(false)}
        onSaved={() => load()}
        initial={form}
        courses={courses}
      />
    </div>
  );
}

