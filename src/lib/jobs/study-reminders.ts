import { Worker, Job } from "bullmq";
import { db } from "@/lib/db";
import { createNotification } from "@/lib/services/notification";
import { computeNextOccurrence } from "@/lib/services/study-reminders";
import { enqueueStudyReminder, enqueueStudyReminderSweep } from "@/lib/queue";

const REDIS_URL = process.env.REDIS_URL ?? "redis://localhost:6379";

let _worker: Worker | null = null;

/**
 * Study-reminder worker (Prompt 13).
 *
 * Each reminder schedules a single delayed job for its next occurrence. When
 * the job fires the worker delivers an in-app Notification through the shared
 * notification service (no parallel notification system), records the firing
 * time, completes ONCE reminders, then reschedules the next occurrence.
 *
 * The periodic sweep (every 15 min, mirrored from the advertising-expiry
 * worker) guarantees every ACTIVE reminder has a pending job — it re-adds
 * jobs idempotently by jobId, so it also self-heals after a Redis flush.
 */
export function getStudyReminderWorker(): Worker | null {
  if (_worker) return _worker;

  try {
    _worker = new Worker(
      "study-reminder",
      async (job: Job) => {
        if (job.name === "sweep") {
          console.log("[study-reminder] Running sweep");
          const active = await db.studyReminder.findMany({
            where: { state: "ACTIVE" },
            select: { id: true },
          });
          for (const r of active) {
            await enqueueStudyReminder(r.id).catch((err) =>
              console.error(`[study-reminder] Sweep re-enqueue failed for ${r.id}:`, err)
            );
          }
          console.log(`[study-reminder] Sweep ensured jobs for ${active.length} reminders`);
          return;
        }
        if (job.name !== "fire") return;
        const { reminderId } = job.data;
        if (!reminderId) {
          console.error("[study-reminder] Missing reminderId in job data");
          return;
        }

        const reminder = await db.studyReminder.findUnique({
          where: { id: reminderId },
          include: { course: { select: { title: true, slug: true } } },
        });
        if (!reminder) {
          console.error(`[study-reminder] Reminder ${reminderId} not found`);
          return;
        }
        if (reminder.state !== "ACTIVE") return;

        const firedAt = new Date();
        const link = reminder.course
          ? `/courses/${reminder.course.slug}`
          : "/dashboard/study-reminders";
        const titleText = reminder.course
          ? `Time to study ${reminder.course.title}!`
          : `Time to study ${reminder.title}!`;
        const bodyText = reminder.notes
          ? `${reminder.title} — ${reminder.notes}`
          : `You scheduled ${reminder.title} for now. A little study session keeps the streak alive.`;

        await createNotification({
          userId: reminder.userId,
          type: "study_reminder",
          title: titleText,
          body: bodyText,
          link,
        });

        const isOnce = reminder.recurrence === "ONCE";
        await db.studyReminder.update({
          where: { id: reminderId },
          data: {
            lastFiredAt: firedAt,
            ...(isOnce ? { state: "COMPLETED", completedAt: firedAt } : {}),
          },
        });

        if (!isOnce) {
          const next = computeNextOccurrence(reminder, firedAt);
          if (!next) {
            await db.studyReminder.update({
              where: { id: reminderId },
              data: { state: "COMPLETED", completedAt: firedAt },
            });
            console.log(`[study-reminder] ${reminderId} reached end of schedule → COMPLETED`);
            return;
          }
          await enqueueStudyReminder(reminderId);
        }

        console.log(
          `[study-reminder] ${reminderId} fired (${reminder.recurrence})${isOnce ? " → COMPLETED" : ""}`
        );
      },
      {
        connection: { url: REDIS_URL },
        concurrency: 3,
      }
    );

    _worker.on("completed", (job) => {
      console.log(`[study-reminder] Job ${job.id} completed`);
    });

    _worker.on("failed", (job, err) => {
      console.error(`[study-reminder] Job ${job?.id} failed:`, err.message);
    });

    console.log("[study-reminder] Worker started");
    void enqueueStudyReminderSweep();
    return _worker;
  } catch (err) {
    console.error("[study-reminder] Failed to start:", err);
    return null;
  }
}

// Start worker on import (server-side only)
if (typeof window === "undefined") {
  getStudyReminderWorker();
}
