import { z } from "zod";

export const watchPingSchema = z.object({
  lessonId: z.string().min(1),
  currentPositionSec: z.number().min(0),
  durationSec: z.number().positive(),
});

export const markCompleteSchema = z.object({
  lessonId: z.string().min(1),
});

export type WatchPingInput = z.infer<typeof watchPingSchema>;
export type MarkCompleteInput = z.infer<typeof markCompleteSchema>;
