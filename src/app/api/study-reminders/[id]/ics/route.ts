import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { buildReminderIcs } from "@/lib/services/study-reminders";

/**
 * Download a single reminder as a standards-compliant .ics file.
 * Requires the owning user's session (webcal subscriptions use the token
 * route instead, since calendar clients can't carry a session cookie).
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  const session = await auth.api.getSession({ headers: req.headers });
  if (!session?.user?.id) {
    return new NextResponse("Unauthorized", { status: 401 });
  }

  const reminder = await db.studyReminder.findFirst({
    where: { id, userId: session.user.id },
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

  const safeName = reminder.title.replace(/[^\w\d-]+/g, "-").slice(0, 60) || "study-reminder";

  return new NextResponse(ics, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${safeName}.ics"`,
      "Cache-Control": "no-store",
    },
  });
}
