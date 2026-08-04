import { z } from "zod";

const sectionConfigSchema = z
  .object({
    courses: z.array(z.string().min(1)).max(40).optional(),
    instructors: z.array(z.string().min(1)).max(20).optional(),
    style: z.enum(["default", "surface-muted", "primary", "accent"]).optional(),
    limit: z.number().int().min(1).max(40).optional(),
  })
  .optional();

const sectionSchema = z.object({
  id: z.string().min(1),
  type: z.string().min(1),
  title: z.string().min(1, "Section title is required").max(120),
  subtitle: z.string().max(200).optional(),
  visible: z.boolean(),
  config: sectionConfigSchema,
});

export const saveLayoutSchema = z.object({
  sections: z.array(sectionSchema).max(30),
  locale: z.string().min(2).max(5).default("en"),
});

export type SaveLayoutInput = z.infer<typeof saveLayoutSchema>;
