import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { buildReminderIcs } from "@/lib/services/study-reminders";

/**
 * Token-protected webcal subscription feed.
 *
 * Calendar clients (Apple Calendar, Google Calendar, Outlook) subscribe over
 * webcal:// — they cannot send a session cookie, so access is gated by the
 * reminder's unique icsToken. Each feed returns a single VEVENT (with an
 * RRULE for recurring reminders) which the client expands locally; changes to
 * the reminder are picked up on the client's next refresh (~1h).
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const token = new URL(req.url).searchParams.get("token");
  if (!token) {
    return new NextResponse("Missing token", { status: 401 });
  }

  const reminder = await db.studyReminder.findFirst({
    where: { id, icsToken: token },
    include: { course: { select: { title: true } } },
  });
  if (!reminder) {
    return new NextResponse("Not found", { status: 404 });
  }

  const ics = buildReminderIcs({
    id: reminder.id,
    title: reminder.title,
    notes: reminder.notes,
    scheduledFor: reminder.scheduledFor,
    timeZone: reminder.timeZone,
    recurrence: reminder.recurrence,
    customDays: reminder.customDays,
    endDate: reminder.endDate,
    courseTitle: reminder.course?.title ?? null,
  });

  return new NextResponse(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Cache-Control": "private, max-age=3600",
    },
  });
}
