import { z } from "zod";

const sectionSchema = z.object({
  id: z.string(),
  type: z.string(),
  title: z.string(),
  visible: z.boolean(),
});

export const saveLayoutSchema = z.object({
  sections: z.array(sectionSchema),
  locale: z.string().min(2).max(5).default("en"),
});

export type SaveLayoutInput = z.infer<typeof saveLayoutSchema>;
