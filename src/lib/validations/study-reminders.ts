import { z } from "zod";

// ─── Study Reminders (Prompt 13) ─────────────────────────

export const studyReminderRecurrenceSchema = z.enum([
  "ONCE",
  "DAILY",
  "WEEKDAYS",
  "WEEKLY",
  "MONTHLY",
  "CUSTOM",
]);

export const studyReminderBaseSchema = z.object({
  title: z.string().min(1, "Title is required").max(200),
  notes: z.string().max(2000).optional(),
  courseId: z.string().min(1).nullable().optional(),
  scheduledFor: z.string().datetime(),
  timeZone: z.string().max(100).default("UTC"),
  recurrence: studyReminderRecurrenceSchema.default("ONCE"),
  customDays: z.array(z.number().int().min(0).max(6)).max(7).optional(),
  endDate: z.string().datetime().nullable().optional(),
});

export const createStudyReminderSchema = studyReminderBaseSchema.refine(
  (data) => {
    if (data.recurrence === "CUSTOM") {
      return (data.customDays ?? []).length > 0;
    }
    return true;
  },
  { message: "CUSTOM recurrence requires at least one day of the week", path: ["customDays"] }
);

export const updateStudyReminderSchema = studyReminderBaseSchema.partial().extend({
  id: z.string().min(1),
});

export const studyReminderIdSchema = z.object({
  id: z.string().min(1),
});

export const setStudyReminderStateSchema = z.object({
  id: z.string().min(1),
  state: z.enum(["ACTIVE", "PAUSED", "COMPLETED"]),
});

export type CreateStudyReminderInput = z.infer<typeof createStudyReminderSchema>;
export type UpdateStudyReminderInput = z.infer<typeof updateStudyReminderSchema>;
