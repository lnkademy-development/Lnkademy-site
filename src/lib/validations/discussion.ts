import { z } from "zod";

export const createMessageSchema = z.object({
  channelId: z.string().min(1),
  content: z.string().min(1).max(5000),
  parentMessageId: z.string().optional(),
  lessonId: z.string().optional(),
});

export const pinMessageSchema = z.object({
  messageId: z.string().min(1),
  isPinned: z.boolean(),
});

export const deleteMessageSchema = z.object({
  messageId: z.string().min(1),
});

export type CreateMessageInput = z.infer<typeof createMessageSchema>;
export type PinMessageInput = z.infer<typeof pinMessageSchema>;
export type DeleteMessageInput = z.infer<typeof deleteMessageSchema>;
