import { z } from "zod";

export const hubLandingCmsSchema = z.object({
  heroTitle: z.string().min(1).max(120),
  heroSubtitle: z.string().min(1).max(300),
  featuredTitle: z.string().min(1).max(120),
  featuredHref: z.string().min(1).max(300),
  featuredDescription: z.string().min(1).max(300),
});

export type HubLandingCms = z.infer<typeof hubLandingCmsSchema>;
