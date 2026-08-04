"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { createAuditLog } from "@/lib/services/audit";
import { createNotification } from "@/lib/services/notification";
import {
  computeNextOccurrence,
  computePreviousOccurrence,
} from "@/lib/services/study-reminders";
import {
  createStudyReminderSchema,
  updateStudyReminderSchema,
  studyReminderIdSchema,
  setStudyReminderStateSchema,
} from "@/lib/validations/study-reminders";
import {
  enqueueStudyReminder,
  removeStudyReminderJob,
} from "@/lib/queue";
import type {
  StudyReminder,
  StudyReminderRecurrence,
  StudyReminderState,
} from "@prisma/client";
import { randomUUID } from "crypto";

async function requireSession() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("UNAUTHORIZED: No session");
  return session.user.id;
}

// ─── Classification helpers ─────────────────────────────

export type StudyReminderCategory =
  | "today"
  | "upcoming"
  | "missed"
  | "completed"
  | "paused";

export interface StudyReminderItem {
  id: string;
  title: string;
  notes: string;
  courseId: string | null;
  courseTitle: string | null;
  courseSlug: string | null;
  scheduledFor: string;
  timeZone: string;
  recurrence: string;
  customDays: number[];
  endDate: string | null;
  state: string;
  lastFiredAt: string | null;
  completedAt: string | null;
  createdAt: string;
  nextOccurrence: string | null;
  category: StudyReminderCategory;
  icsToken: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function sameLocalDay(a: Date, b: Date, timeZone: string): boolean {
  const fmt = (d: Date) =>
    new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(d);
  return fmt(a) === fmt(b);
}

type ClassifiedReminder = Omit<StudyReminderItem, "nextOccurrence" | "icsToken" | "scheduledFor" | "endDate" | "lastFiredAt" | "completedAt" | "createdAt"> & {
  scheduledFor: Date;
  endDate: Date | null;
  lastFiredAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  nextOccurrence: Date | null;
  category: StudyReminderCategory;
  recurrence: StudyReminderRecurrence;
  state: StudyReminderState;
};

function classifyStudyReminder(input: {
  id: string;
  title: string;
  notes: string;
  courseId: string | null;
  courseTitle: string | null;
  courseSlug: string | null;
  scheduledFor: Date;
  timeZone: string;
  recurrence: StudyReminderRecurrence;
  customDays: number[];
  endDate: Date | null;
  state: StudyReminderState;
  lastFiredAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
}): ClassifiedReminder {
  const now = new Date();

  if (input.state === "PAUSED") {
    return { ...input, nextOccurrence: null, category: "paused" };
  }
  if (input.state === "COMPLETED" || input.completedAt) {
    return { ...input, nextOccurrence: null, category: "completed" };
  }

  const next = computeNextOccurrence(input, now);
  if (!next) {
    return { ...input, nextOccurrence: null, category: "completed" };
  }

  if (sameLocalDay(next, now, input.timeZone)) {
    return { ...input, nextOccurrence: next, category: "today" };
  }

  // Missed: the most recent occurrence before now was never fired.
  const prev = computePreviousOccurrence(input, now);
  if (prev && (!input.lastFiredAt || input.lastFiredAt.getTime() < prev.getTime())) {
    return { ...input, nextOccurrence: next, category: "missed" };
  }

  return { ...input, nextOccurrence: next, category: "upcoming" };
}

type ReminderRow = StudyReminder & {
  course: { title: string; slug: string } | null;
};

function toItem(r: ReminderRow): StudyReminderItem {
  const c = classifyStudyReminder({
    id: r.id,
    title: r.title,
    notes: r.notes,
    courseId: r.courseId,
    courseTitle: r.course?.title ?? null,
    courseSlug: r.course?.slug ?? null,
    scheduledFor: r.scheduledFor,
    timeZone: r.timeZone,
    recurrence: r.recurrence,
    customDays: r.customDays,
    endDate: r.endDate,
    state: r.state,
    lastFiredAt: r.lastFiredAt,
    completedAt: r.completedAt,
    createdAt: r.createdAt,
  });
  return {
    ...c,
    scheduledFor: c.scheduledFor.toISOString(),
    endDate: c.endDate ? c.endDate.toISOString() : null,
    lastFiredAt: c.lastFiredAt ? c.lastFiredAt.toISOString() : null,
    completedAt: c.completedAt ? c.completedAt.toISOString() : null,
    createdAt: c.createdAt.toISOString(),
    nextOccurrence: c.nextOccurrence ? c.nextOccurrence.toISOString() : null,
    icsToken: r.icsToken,
  };
}

// ─── Read actions ───────────────────────────────────────

export async function getMyStudyReminders(): Promise<StudyReminderItem[]> {
  const userId = await requireSession();
  const reminders = await db.studyReminder.findMany({
    where: { userId },
    include: { course: { select: { title: true, slug: true } } },
    orderBy: { scheduledFor: "asc" },
  });
  return reminders.map(toItem);
}

export async function getStudyReminderForCourse(courseId: string): Promise<StudyReminderItem | null> {
  const userId = await requireSession();
  const enrollment = await db.enrollment.findUnique({
    where: { userId_courseId: { userId, courseId } },
    select: { id: true },
  });
  if (!enrollment) {
    throw new Error("FORBIDDEN: You must be enrolled in the course to view its reminder");
  }
  const reminder = await db.studyReminder.findFirst({
    where: { userId, courseId },
    include: { course: { select: { title: true, slug: true } } },
    orderBy: { scheduledFor: "asc" },
  });
  return reminder ? toItem(reminder) : null;
}

export async function getStudyReminderOptions() {
  const userId = await requireSession();
  const enrollments = await db.enrollment.findMany({
    where: {
      userId,
      status: "ACTIVE",
      course: { status: "PUBLISHED" },
    },
    select: {
      course: {
        select: { id: true, title: true, slug: true, thumbnailUrl: true },
      },
    },
    orderBy: { lastActivityAt: "desc" },
  });
  return enrollments.map((e) => e.course);
}

// ─── Mutations ──────────────────────────────────────────

export async function createStudyReminder(input: unknown) {
  const userId = await requireSession();
  const parsed = createStudyReminderSchema.parse(input);

  if (parsed.courseId) {
    const enrollment = await db.enrollment.findUnique({
      where: { userId_courseId: { userId, courseId: parsed.courseId } },
      select: { id: true },
    });
    if (!enrollment) {
      throw new Error("FORBIDDEN: You must be enrolled in the course to attach a reminder");
    }
  }

  const reminder = await db.studyReminder.create({
    data: {
      userId,
      title: parsed.title,
      notes: parsed.notes ?? "",
      courseId: parsed.courseId ?? null,
      scheduledFor: new Date(parsed.scheduledFor),
      timeZone: parsed.timeZone,
      recurrence: parsed.recurrence,
      customDays: parsed.recurrence === "CUSTOM" ? (parsed.customDays ?? []) : [],
      endDate: parsed.endDate ? new Date(parsed.endDate) : null,
      state: "ACTIVE",
      icsToken: randomUUID(),
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "studyReminder.create",
    targetType: "StudyReminder",
    targetId: reminder.id,
    details: {
      title: reminder.title,
      recurrence: reminder.recurrence,
      scheduledFor: reminder.scheduledFor.toISOString(),
    },
  });

  await enqueueStudyReminder(reminder.id);
  return reminder;
}

export async function updateStudyReminder(input: unknown) {
  const userId = await requireSession();
  const parsed = updateStudyReminderSchema.parse(input);

  const existing = await db.studyReminder.findFirst({
    where: { id: parsed.id, userId },
  });
  if (!existing) throw new Error("NOT_FOUND: Reminder not found");
  if (existing.completedAt) throw new Error("CONFLICT: Completed reminders cannot be edited — duplicate instead");

  if (parsed.courseId) {
    const enrollment = await db.enrollment.findUnique({
      where: { userId_courseId: { userId, courseId: parsed.courseId } },
      select: { id: true },
    });
    if (!enrollment) {
      throw new Error("FORBIDDEN: You must be enrolled in the course to attach a reminder");
    }
  }

  const updated = await db.studyReminder.update({
    where: { id: parsed.id },
    data: {
      ...(parsed.title !== undefined && { title: parsed.title }),
      ...(parsed.notes !== undefined && { notes: parsed.notes }),
      ...(parsed.courseId !== undefined && { courseId: parsed.courseId }),
      ...(parsed.scheduledFor !== undefined && { scheduledFor: new Date(parsed.scheduledFor) }),
      ...(parsed.timeZone !== undefined && { timeZone: parsed.timeZone }),
      ...(parsed.recurrence !== undefined && { recurrence: parsed.recurrence }),
      ...(parsed.recurrence === "CUSTOM" && { customDays: parsed.customDays ?? [] }),
      ...(parsed.recurrence !== undefined && parsed.recurrence !== "CUSTOM" && { customDays: [] }),
      ...(parsed.endDate !== undefined && {
        endDate: parsed.endDate ? new Date(parsed.endDate) : null,
      }),
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "studyReminder.update",
    targetType: "StudyReminder",
    targetId: updated.id,
    details: { fields: ["title", "notes", "courseId", "scheduledFor", "timeZone", "recurrence", "endDate"].filter((f) => parsed[f as keyof typeof parsed] !== undefined) },
  });

  await enqueueStudyReminder(updated.id);
  return updated;
}

export async function deleteStudyReminder(input: unknown) {
  const userId = await requireSession();
  const parsed = studyReminderIdSchema.parse(input);

  const existing = await db.studyReminder.findFirst({
    where: { id: parsed.id, userId },
  });
  if (!existing) throw new Error("NOT_FOUND: Reminder not found");

  await db.studyReminder.delete({ where: { id: parsed.id } });
  await removeStudyReminderJob(parsed.id);

  await createAuditLog({
    actorUserId: userId,
    action: "studyReminder.delete",
    targetType: "StudyReminder",
    targetId: parsed.id,
    details: { title: existing.title },
  });
}

export async function setStudyReminderState(input: unknown) {
  const userId = await requireSession();
  const parsed = setStudyReminderStateSchema.parse(input);

  const existing = await db.studyReminder.findFirst({
    where: { id: parsed.id, userId },
  });
  if (!existing) throw new Error("NOT_FOUND: Reminder not found");

  if (existing.completedAt && parsed.state !== "ACTIVE") {
    throw new Error("CONFLICT: Reminder is already completed");
  }

  const updated = await db.studyReminder.update({
    where: { id: parsed.id },
    data: {
      state: parsed.state,
      ...(parsed.state === "ACTIVE" ? { completedAt: null } : {}),
      ...(parsed.state === "COMPLETED" ? { completedAt: new Date() } : {}),
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "studyReminder.state",
    targetType: "StudyReminder",
    targetId: parsed.id,
    details: { to: parsed.state },
  });

  if (parsed.state === "ACTIVE") {
    await enqueueStudyReminder(parsed.id);
  } else {
    await removeStudyReminderJob(parsed.id);
  }

  return updated;
}

export async function duplicateStudyReminder(input: unknown) {
  const userId = await requireSession();
  const parsed = studyReminderIdSchema.parse(input);

  const existing = await db.studyReminder.findFirst({
    where: { id: parsed.id, userId },
    include: { course: { select: { id: true } } },
  });
  if (!existing) throw new Error("NOT_FOUND: Reminder not found");

  const copy = await db.studyReminder.create({
    data: {
      userId,
      title: `${existing.title} (copy)`,
      notes: existing.notes,
      courseId: existing.courseId,
      scheduledFor: existing.scheduledFor,
      timeZone: existing.timeZone,
      recurrence: existing.recurrence,
      customDays: existing.customDays,
      endDate: existing.endDate,
      state: "ACTIVE",
      icsToken: randomUUID(),
    },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "studyReminder.duplicate",
    targetType: "StudyReminder",
    targetId: copy.id,
    details: { sourceId: existing.id },
  });

  await enqueueStudyReminder(copy.id);
  return copy;
}

export async function fireMissedStudyReminder(input: unknown) {
  const userId = await requireSession();
  const parsed = studyReminderIdSchema.parse(input);

  const existing = await db.studyReminder.findFirst({
    where: { id: parsed.id, userId },
    include: { course: { select: { title: true, slug: true } } },
  });
  if (!existing) throw new Error("NOT_FOUND: Reminder not found");
  if (existing.state !== "ACTIVE") throw new Error("CONFLICT: Reminder is not active");

  const now = new Date();
  const missedAt = computePreviousOccurrence(existing, now) ?? now;
  const link = existing.course ? `/courses/${existing.course.slug}` : "/dashboard/study-reminders";
  const titleText = existing.course
    ? `Missed study session — ${existing.course.title}`
    : `Missed study session — ${existing.title}`;

  await createNotification({
    userId,
    type: "study_reminder",
    title: titleText,
    body: "You missed a scheduled study session. A few focused minutes now still count!",
    link,
  });

  const updated = await db.studyReminder.update({
    where: { id: parsed.id },
    data: { lastFiredAt: missedAt },
  });

  await createAuditLog({
    actorUserId: userId,
    action: "studyReminder.fireMissed",
    targetType: "StudyReminder",
    targetId: parsed.id,
    details: { missedAt: missedAt.toISOString() },
  });

  await enqueueStudyReminder(parsed.id);
  return updated;
}

/** Serialized ICS text for the current reminder (download). */
export async function getStudyReminderIcs(input: unknown) {
  const userId = await requireSession();
  const parsed = studyReminderIdSchema.parse(input);

  const existing = await db.studyReminder.findFirst({
    where: { id: parsed.id, userId },
    include: { course: { select: { title: true } } },
  });
  if (!existing) throw new Error("NOT_FOUND: Reminder not found");

  const { buildReminderIcs } = await import("@/lib/services/study-reminders");
  return buildReminderIcs({
    id: existing.id,
    title: existing.title,
    notes: existing.notes,
    scheduledFor: existing.scheduledFor,
    timeZone: existing.timeZone,
    recurrence: existing.recurrence,
    customDays: existing.customDays,
    endDate: existing.endDate,
    courseTitle: existing.course?.title ?? null,
  });
}
