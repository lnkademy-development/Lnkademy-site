import { z } from "zod";

export const createCommitteeSchema = z.object({
  name: z.string().min(2).max(100),
  description: z.string().max(500).optional(),
});

export const updateCommitteeSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(2).max(100).optional(),
  description: z.string().max(500).optional(),
  headUserId: z.string().min(1).nullable().optional(),
  viceHeadUserId: z.string().min(1).nullable().optional(),
});

export const deleteCommitteeSchema = z.object({
  id: z.string().min(1),
});

export const joinCommitteeSchema = z.object({
  committeeId: z.string().min(1),
});

export const approveJoinRequestSchema = z.object({
  userId: z.string().min(1),
  committeeId: z.string().min(1),
  approved: z.boolean(),
});

export const removeVolunteerSchema = z.object({
  userId: z.string().min(1),
  committeeId: z.string().min(1),
});

export const createTaskSchema = z.object({
  committeeId: z.string().min(1),
  title: z.string().min(1).max(200),
  description: z.string().max(1000).optional(),
  pointValue: z.number().positive("Point value must be positive"),
  assignedToUserId: z.string().min(1).nullable().optional(),
});

export const updateTaskSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1).max(200).optional(),
  description: z.string().max(1000).optional(),
  pointValue: z.number().positive().optional(),
  assignedToUserId: z.string().min(1).nullable().optional(),
  status: z.enum(["TO_DO", "IN_PROGRESS", "DONE"]).optional(),
  submissionUrl: z.string().url().nullable().optional(),
  notes: z.string().max(1000).optional(),
});

export const deleteTaskSchema = z.object({
  id: z.string().min(1),
});

export const updateTaskStatusSchema = z.object({
  taskId: z.string().min(1),
  status: z.enum(["TO_DO", "IN_PROGRESS", "DONE"]),
  submissionUrl: z.string().url().nullable().optional(),
  notes: z.string().max(1000).optional(),
});

export const awardPointsSchema = z.object({
  volunteerProfileId: z.string().min(1),
  amount: z.number().positive("Amount must be positive"),
  type: z.enum(["TASK_COMPLETION", "BONUS", "PENALTY", "MANUAL_ADJUSTMENT"]),
  taskId: z.string().min(1).nullable().optional(),
  reason: z.string().min(1).max(500),
});

export type CreateCommitteeInput = z.infer<typeof createCommitteeSchema>;
export type UpdateCommitteeInput = z.infer<typeof updateCommitteeSchema>;
export type JoinCommitteeInput = z.infer<typeof joinCommitteeSchema>;
export type ApproveJoinRequestInput = z.infer<typeof approveJoinRequestSchema>;
export type RemoveVolunteerInput = z.infer<typeof removeVolunteerSchema>;
export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type UpdateTaskStatusInput = z.infer<typeof updateTaskStatusSchema>;
export type AwardPointsInput = z.infer<typeof awardPointsSchema>;
