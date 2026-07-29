import { z } from "zod";

export const registerVolunteerSchema = z.object({
  name: z.string().min(1).max(100),
  email: z.string().email(),
  committeeId: z.string().min(1),
});

export const createAmbassadorSchema = z.object({
  volunteerProfileId: z.string().min(1),
  institutionName: z.string().min(1).max(200),
});

export const setAmbassadorTargetSchema = z.object({
  ambassadorId: z.string().min(1),
  metricType: z.enum(["SIGNUPS_REFERRED", "EVENTS_HOSTED", "COURSES_PROMOTED", "SOCIAL_CAMPAIGNS", "CUSTOM"]),
  metricTypeCustom: z.string().max(200).optional(),
  targetNumber: z.number().positive(),
  deadline: z.string().datetime().optional(),
  label: z.string().max(200).optional(),
});

export const updateAmbassadorTargetProgressSchema = z.object({
  targetId: z.string().min(1),
  currentValue: z.number().min(0),
});

export const issueVolunteerCertificateSchema = z.object({
  volunteerProfileId: z.string().min(1),
  title: z.string().min(1).max(200),
  message: z.string().max(500).optional(),
});

export const addCommitteeMemberSchema = z.object({
  committeeId: z.string().min(1),
  userId: z.string().min(1),
});

export const removeCommitteeMemberSchema = z.object({
  committeeId: z.string().min(1),
  userId: z.string().min(1),
});

export type RegisterVolunteerInput = z.infer<typeof registerVolunteerSchema>;
export type CreateAmbassadorInput = z.infer<typeof createAmbassadorSchema>;
export type SetAmbassadorTargetInput = z.infer<typeof setAmbassadorTargetSchema>;
export type UpdateAmbassadorTargetProgressInput = z.infer<typeof updateAmbassadorTargetProgressSchema>;
export type IssueVolunteerCertificateInput = z.infer<typeof issueVolunteerCertificateSchema>;
export type AddCommitteeMemberInput = z.infer<typeof addCommitteeMemberSchema>;
export type RemoveCommitteeMemberInput = z.infer<typeof removeCommitteeMemberSchema>;
