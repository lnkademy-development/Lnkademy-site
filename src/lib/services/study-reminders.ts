import type { StudyReminder, StudyReminderRecurrence } from "@prisma/client";

// ─── Time-zone helpers (no external deps) ────────────────
// The DB stores UTC instants. Recurrence is defined as "the same wall-clock
// time each period in the reminder's time zone", so we round-trip through the
// IANA zone using Intl to derive the UTC offset at any instant (DST-aware).

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;

const WEEKDAY_RRULE: Record<number, string> = {
  0: "SU",
  1: "MO",
  2: "TU",
  3: "WE",
  4: "TH",
  5: "FR",
  6: "SA",
};

export function tzOffsetMs(date: Date, timeZone: string): number {
  if (!timeZone || timeZone === "UTC") return 0;
  try {
    const dtf = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });
    const parts = Object.fromEntries(
      dtf.formatToParts(date).map((p) => [p.type, p.value])
    );
    const hour = parts.hour === "24" ? 0 : Number(parts.hour);
    const asUtc = Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
      hour,
      Number(parts.minute),
      Number(parts.second)
    );
    return asUtc - date.getTime();
  } catch {
    return 0;
  }
}

/** Wall-clock milliseconds (expressed as-if-UTC) for a UTC instant in a zone. */
function wallMs(utcDate: Date, timeZone: string): number {
  return utcDate.getTime() + tzOffsetMs(utcDate, timeZone);
}

/** UTC instant corresponding to a wall-clock time (as-if-UTC) in a zone. */
function fromWall(wall: number, timeZone: string): Date {
  return new Date(wall - tzOffsetMs(new Date(wall), timeZone));
}

// ─── Recurrence engine ──────────────────────────────────

export type RecurrenceInput = Pick<
  StudyReminder,
  "scheduledFor" | "recurrence" | "customDays" | "endDate" | "timeZone"
>;

export const RECURRENCE_VALUES: StudyReminderRecurrence[] = [
  "ONCE",
  "DAILY",
  "WEEKDAYS",
  "WEEKLY",
  "MONTHLY",
  "CUSTOM",
];

function dayQualifies(
  d: Date,
  recurrence: StudyReminderRecurrence,
  customDays: number[],
  anchorDay: number,
  anchorDate: number
): boolean {
  switch (recurrence) {
    case "DAILY":
      return true;
    case "WEEKDAYS": {
      const dow = d.getUTCDay();
      return dow >= 1 && dow <= 5;
    }
    case "WEEKLY":
      return d.getUTCDay() === anchorDay;
    case "MONTHLY": {
      // Clamp to the last day of the month when the anchor day doesn't exist.
      const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
      return Math.min(anchorDate, lastDay) === d.getUTCDate();
    }
    case "CUSTOM":
      return customDays.includes(d.getUTCDay());
    case "ONCE":
    default:
      return false;
  }
}

function anchorWallComponents(anchorWall: Date): { h: number; m: number; dow: number; date: number } {
  return {
    h: anchorWall.getUTCHours(),
    m: anchorWall.getUTCMinutes(),
    dow: anchorWall.getUTCDay(),
    date: anchorWall.getUTCDate(),
  };
}

/**
 * Compute the next occurrence strictly after `from` (or `scheduledFor` itself
 * when it is still in the future), respecting the recurrence rule and end date.
 * Returns null when the reminder should never fire again.
 */
export function computeNextOccurrence(input: RecurrenceInput, from: Date): Date | null {
  const { scheduledFor, recurrence, customDays, endDate, timeZone } = input;

  if (endDate && scheduledFor > endDate) return null;
  if (recurrence === "ONCE") {
    if (scheduledFor <= from) return null;
    if (endDate && scheduledFor > endDate) return null;
    return scheduledFor;
  }

  const anchorWall = new Date(wallMs(scheduledFor, timeZone));
  const { h, m, dow, date: anchorDate } = anchorWallComponents(anchorWall);

  // Start searching from the current day (in the user's zone).
  const fromWallStart = new Date(wallMs(from, timeZone));
  const fromDay = Date.UTC(
    fromWallStart.getUTCFullYear(),
    fromWallStart.getUTCMonth(),
    fromWallStart.getUTCDate()
  );

  // Cap the search to avoid pathological infinite loops (~2 years).
  const MAX_DAYS = 731;
  for (let i = 0; i < MAX_DAYS; i++) {
    const dayWall = fromDay + i * DAY_MS;
    const day = new Date(dayWall);
    if (!dayQualifies(day, recurrence, customDays, dow, anchorDate)) continue;

    const candidate = fromWall(dayWall + h * HOUR_MS + m * MINUTE_MS, timeZone);
    if (candidate <= from) continue;
    if (endDate && candidate > endDate) return null;
    return candidate;
  }

  return null;
}

/** Occurrences strictly after `from` within `count` steps (for ICS expansion/testing). */
export function computeOccurrences(
  input: RecurrenceInput,
  from: Date,
  count: number
): Date[] {
  const out: Date[] = [];
  let cursor = from;
  for (let i = 0; i < count; i++) {
    const next = computeNextOccurrence(input, cursor);
    if (!next) break;
    out.push(next);
    cursor = next;
  }
  return out;
}

/**
 * The most recent occurrence strictly before `from` (for "missed" detection).
 * Returns null when no past occurrence matches the recurrence rule.
 */
export function computePreviousOccurrence(input: RecurrenceInput, from: Date): Date | null {
  const { scheduledFor, recurrence, customDays, endDate, timeZone } = input;

  if (recurrence === "ONCE") {
    if (scheduledFor >= from) return null;
    return scheduledFor;
  }

  const anchorWall = new Date(wallMs(scheduledFor, timeZone));
  const { h, m, dow, date: anchorDate } = anchorWallComponents(anchorWall);

  const fromWallStart = new Date(wallMs(from, timeZone));
  const fromDay = Date.UTC(
    fromWallStart.getUTCFullYear(),
    fromWallStart.getUTCMonth(),
    fromWallStart.getUTCDate()
  );

  const MAX_DAYS = 731;
  for (let i = 1; i <= MAX_DAYS; i++) {
    const dayWall = fromDay - i * DAY_MS;
    const day = new Date(dayWall);
    if (!dayQualifies(day, recurrence, customDays, dow, anchorDate)) continue;

    const candidate = fromWall(dayWall + h * HOUR_MS + m * MINUTE_MS, timeZone);
    if (candidate >= from) continue;
    if (endDate && candidate < scheduledFor) return null;
    return candidate;
  }

  return null;
}

// ─── iCalendar (.ics) generation ─────────────────────────

export interface IcsReminderInput {
  id: string;
  title: string;
  notes: string;
  scheduledFor: Date;
  timeZone: string;
  recurrence: StudyReminderRecurrence;
  customDays: number[];
  endDate: Date | null;
  courseTitle?: string | null;
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r\n/g, "\\n")
    .replace(/\n/g, "\\n");
}

function pad(n: number): string {
  return n.toString().padStart(2, "0");
}

function formatUtc(date: Date): string {
  return (
    `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
  );
}

function formatWithTz(date: Date, timeZone: string): string {
  const wall = new Date(wallMs(date, timeZone));
  return (
    `${wall.getUTCFullYear()}${pad(wall.getUTCMonth() + 1)}${pad(wall.getUTCDate())}` +
    `T${pad(wall.getUTCHours())}${pad(wall.getUTCMinutes())}${pad(wall.getUTCSeconds())}`
  );
}

function recurrenceToRrule(input: IcsReminderInput): string | null {
  const { recurrence, customDays, endDate } = input;
  let rule: string | null = null;
  switch (recurrence) {
    case "ONCE":
      return null;
    case "DAILY":
      rule = "FREQ=DAILY";
      break;
    case "WEEKDAYS":
      rule = "FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR";
      break;
    case "WEEKLY":
      rule = "FREQ=WEEKLY";
      break;
    case "MONTHLY":
      rule = "FREQ=MONTHLY";
      break;
    case "CUSTOM": {
      const days = [...new Set(customDays.filter((d) => d >= 0 && d <= 6))]
        .sort()
        .map((d) => WEEKDAY_RRULE[d])
        .join(",");
      if (!days) return null;
      rule = `FREQ=WEEKLY;BYDAY=${days}`;
      break;
    }
  }
  if (endDate && rule) rule += `;UNTIL=${formatUtc(endDate)}`;
  return rule;
}

function foldLine(line: string, width = 75): string {
  const lines: string[] = [];
  for (let i = 0; i < line.length; i += width) {
    lines.push((i === 0 ? "" : " ") + line.slice(i, i + width));
  }
  return lines.join("\r\n");
}

/** Build a standards-compliant VCALENDAR with a single VEVENT (+ RRULE). */
export function buildReminderIcs(input: IcsReminderInput): string {
  const isUtc = !input.timeZone || input.timeZone === "UTC";
  const dtStart = isUtc
    ? formatUtc(input.scheduledFor)
    : `${formatWithTz(input.scheduledFor, input.timeZone)}`;
  const dtEnd = isUtc
    ? formatUtc(new Date(input.scheduledFor.getTime() + HOUR_MS))
    : `${formatWithTz(new Date(input.scheduledFor.getTime() + HOUR_MS), input.timeZone)}`;

  const summary = input.courseTitle ? `${input.title} — ${input.courseTitle}` : input.title;
  const rrule = recurrenceToRrule(input);

  const eventLines: string[] = [
    "BEGIN:VEVENT",
    `UID:study-reminder-${input.id}@lnkademy`,
    `DTSTAMP:${formatUtc(new Date())}`,
    `DTSTART${isUtc ? "" : `;TZID=${input.timeZone}`}:${dtStart}`,
    `DTEND${isUtc ? "" : `;TZID=${input.timeZone}`}:${dtEnd}`,
    `SUMMARY:${escapeIcsText(summary)}`,
  ];
  if (input.notes) {
    eventLines.push(`DESCRIPTION:${escapeIcsText(input.notes)}`);
  }
  eventLines.push("CATEGORIES:Study");
  if (rrule) {
    eventLines.push(`RRULE:${rrule}`);
  }
  eventLines.push("END:VEVENT");

  const calendarLines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//LNKADEMY//Study Reminders//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    ...eventLines,
    "END:VCALENDAR",
  ];

  return calendarLines.map((line) => foldLine(line)).join("\r\n") + "\r\n";
}
