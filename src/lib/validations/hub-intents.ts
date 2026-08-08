import { z } from "zod";

export const hubIntentRuleSchema = z.object({
  ruleKey: z.string().min(1).max(80).regex(/^[a-z0-9-]+$/, "Lowercase letters, numbers and hyphens only"),
  messageKey: z.string().min(1).max(200),
  keywords: z.array(z.string().min(1).max(100)).min(1).max(50),
  actionSpec: z.array(
    z.discriminatedUnion("kind", [
      z.object({ kind: z.literal("program"), slug: z.string().min(1), teaser: z.boolean().optional() }),
      z.object({ kind: z.literal("service"), name: z.string().min(1) }),
      z.object({ kind: z.literal("resource"), title: z.string().min(1) }),
      z.object({ kind: z.literal("browseServices") }),
      z.object({ kind: z.literal("browseResources") }),
    ])
  ),
  enabled: z.boolean().default(true),
  sortOrder: z.number().int().min(0).default(0),
});
export type HubIntentRuleInput = z.infer<typeof hubIntentRuleSchema>;

export const hubIntentRuleIdSchema = z.object({
  id: z.string().min(1),
});

export const hubIntentRuleUpdateSchema = hubIntentRuleSchema.partial().extend({
  id: z.string().min(1),
});
export type HubIntentRuleUpdateInput = z.infer<typeof hubIntentRuleUpdateSchema>;
