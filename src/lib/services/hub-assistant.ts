import { db } from "@/lib/db";
import type { InstructorHubTrack } from "@prisma/client";

// ─── Public Types ───────────────────────────────────────

export type HubAssistantAction =
  | {
      kind: "program";
      programSlug: string;
      title: string;
      track: string;
      availability: "available" | "locked" | "comingSoon";
    }
  | { kind: "resource"; itemId: string; title: string; categoryName: string | null }
  | { kind: "service"; serviceTypeId: string; partnerId: string; name: string; partnerName: string }
  | { kind: "browseServices" }
  | { kind: "browseResources" };

export interface HubAssistantReply {
  messageKey: string;
  actions: HubAssistantAction[];
  intentId: string | null;
  matched: boolean;
}

export interface HubProgramLite {
  slug: string;
  title: string;
  track: string;
  status: string;
  unlocked: boolean;
}

export interface HubResourceLite {
  id: string;
  title: string;
  categoryName: string | null;
}

export interface HubServiceLite {
  id: string;
  partnerId: string;
  name: string;
  partnerName: string;
}

export interface HubAssistantContext {
  userTrack: InstructorHubTrack | null;
  programs: HubProgramLite[];
  resources: HubResourceLite[];
  services: HubServiceLite[];
}

// ─── Rule Definitions ───────────────────────────────────

/**
 * An ordered action spec entry. Order matters: it mirrors the legacy
 * `rule.build()` closures (e.g. partner-services surfaces browseServices
 * before a specific service; resources-help surfaces browseResources first).
 */
export type HubAssistantActionSpec =
  | { kind: "program"; slug: string; teaser?: boolean }
  | { kind: "service"; name: string }
  | { kind: "resource"; title: string }
  | { kind: "browseServices" }
  | { kind: "browseResources" };

export interface HubAssistantRule {
  ruleKey: string;
  messageKey: string;
  /** Lower-cased phrases; multi-word phrases weigh more and disambiguate. */
  keywords: string[];
  actionSpec: HubAssistantActionSpec[];
  enabled: boolean;
  sortOrder: number;
}

/** The assistant is honest about being rule-based and limited. */
export const ASSISTANT_CAVEAT_KEY = "instructorHub.assistant.stillLearning";

function findResource(ctx: HubAssistantContext, title: string): HubResourceLite | undefined {
  const needle = title.toLowerCase();
  return ctx.resources.find((r) => r.title.toLowerCase().includes(needle));
}

function findService(ctx: HubAssistantContext, name: string): HubServiceLite | undefined {
  const needle = name.toLowerCase();
  return ctx.services.find((s) => s.name.toLowerCase().includes(needle));
}

/**
 * Pick a PUBLISHED program this instructor may act on:
 * - unlocked programs are always usable;
 * - one's own track program is usable even before unlocking anything;
 * - BEGINNER instructors may see ADVANCED programs as a locked teaser.
 * EXEMPT instructors skip foundational (BEGINNER) programs entirely.
 */
function pickProgram(
  ctx: HubAssistantContext,
  slug: string,
  options: { teaser?: boolean } = {},
): HubProgramLite | undefined {
  const p = ctx.programs.find((pr) => pr.slug === slug && pr.status === "PUBLISHED");
  if (!p) return undefined;
  if (p.unlocked || p.track === ctx.userTrack) return p;
  if (options.teaser && ctx.userTrack === "BEGINNER" && p.track === "ADVANCED") return p;
  return undefined;
}

function programAction(program: HubProgramLite): HubAssistantAction {
  const availability = program.unlocked
    ? "available"
    : program.status !== "PUBLISHED"
      ? "comingSoon"
      : "locked";
  return {
    kind: "program",
    programSlug: program.slug,
    title: program.title,
    track: program.track,
    availability,
  };
}

function resourceAction(resource: HubResourceLite): HubAssistantAction {
  return {
    kind: "resource",
    itemId: resource.id,
    title: resource.title,
    categoryName: resource.categoryName,
  };
}

function serviceAction(service: HubServiceLite): HubAssistantAction {
  return {
    kind: "service",
    serviceTypeId: service.id,
    partnerId: service.partnerId,
    name: service.name,
    partnerName: service.partnerName,
  };
}

/** Guarantee every matched reply carries at least one actionable card. */
function ensureActions(actions: HubAssistantAction[]): HubAssistantAction[] {
  if (actions.length > 0) return actions;
  return [{ kind: "browseServices" }, { kind: "browseResources" }];
}

/**
 * Build the actionable cards for a rule by resolving its ordered action spec
 * against the live context. Mirrors the legacy hardcoded `build()` closures.
 */
export function buildActionsFromSpec(
  ctx: HubAssistantContext,
  spec: HubAssistantActionSpec[],
): HubAssistantAction[] {
  const actions: HubAssistantAction[] = [];
  for (const step of spec) {
    switch (step.kind) {
      case "program": {
        const program = pickProgram(ctx, step.slug, { teaser: step.teaser });
        if (program) actions.push(programAction(program));
        break;
      }
      case "service": {
        const service = findService(ctx, step.name);
        if (service) actions.push(serviceAction(service));
        break;
      }
      case "resource": {
        const resource = findResource(ctx, step.title);
        if (resource) actions.push(resourceAction(resource));
        break;
      }
      case "browseServices":
        actions.push({ kind: "browseServices" });
        break;
      case "browseResources":
        actions.push({ kind: "browseResources" });
        break;
    }
  }
  return ensureActions(actions);
}

// ─── Legacy rules (fallback when the DB table is empty) ─

export const LEGACY_RULES: Omit<HubAssistantRule, "enabled" | "sortOrder">[] = [
  {
    ruleKey: "video-editing",
    messageKey: "instructorHub.assistant.videoEditing",
    keywords: [
      "video edit",
      "edit my video",
      "edit my lessons",
      "editing",
      "video editing",
      "مونتاج",
      "تعديل الفيديو",
      "اقص الفيديو",
      "اديت",
    ],
    actionSpec: [
      { kind: "service", name: "Video Editing" },
      { kind: "program", slug: "advanced-teaching-mastery", teaser: true },
      { kind: "resource", title: "Recording Setup" },
    ],
  },
  {
    ruleKey: "marketing-sales",
    messageKey: "instructorHub.assistant.marketing",
    keywords: [
      "marketing",
      "promote",
      "promotion",
      "promo",
      "no students",
      "not selling",
      "low sales",
      "sales",
      "get students",
      "تسويق",
      "ترويج",
      "مبيعات",
      "مفيش طلاب",
      "مش هبيع",
    ],
    actionSpec: [
      { kind: "service", name: "Marketing / Promo Package" },
      { kind: "resource", title: "Marketing Your Course" },
      { kind: "program", slug: "advanced-teaching-mastery", teaser: true },
    ],
  },
  {
    ruleKey: "planning",
    messageKey: "instructorHub.assistant.planning",
    keywords: [
      "plan my course",
      "planning",
      "what to teach",
      "curriculum",
      "course outline",
      "structure my course",
      "خطط الكورس",
      "خطط",
      "خطة",
      "تخطيط",
      "منهج",
      "خطط للكورس",
      "هعلم ايه",
    ],
    actionSpec: [
      { kind: "program", slug: "instructor-success-basics" },
      { kind: "resource", title: "Lesson Plan Template" },
    ],
  },
  {
    ruleKey: "outcomes",
    messageKey: "instructorHub.assistant.outcomes",
    keywords: [
      "learning outcomes",
      "learning objectives",
      "outcome",
      "objectives",
      "what will students learn",
      "اهداف",
      "نتايج التعلم",
      "هدف الكورس",
    ],
    actionSpec: [
      { kind: "program", slug: "instructor-success-basics" },
      { kind: "resource", title: "Lesson Plan Template" },
    ],
  },
  {
    ruleKey: "recording",
    messageKey: "instructorHub.assistant.recording",
    keywords: [
      "recording",
      "how do i record",
      "record my",
      "lighting",
      "audio",
      "microphone",
      "screen record",
      "frame",
      "تسجيل",
      "اضاءة",
      "مايك",
      "صوتي",
      "بتسجل ازاي",
    ],
    actionSpec: [
      { kind: "program", slug: "advanced-teaching-mastery", teaser: true },
      { kind: "resource", title: "Recording Setup Checklist" },
    ],
  },
  {
    ruleKey: "completion",
    messageKey: "instructorHub.assistant.completion",
    keywords: [
      "completion rate",
      "retention",
      "students dropping",
      "students leave",
      "students quit",
      "don't finish",
      "نسبة اكمال",
      "بيسيبوا الكورس",
      "مش بيكملوا",
    ],
    actionSpec: [{ kind: "program", slug: "advanced-teaching-mastery", teaser: true }],
  },
  {
    ruleKey: "ai-tools",
    messageKey: "instructorHub.assistant.aiTools",
    keywords: [
      "ai tools",
      "use ai",
      "artificial intelligence",
      "chatgpt",
      "draft with ai",
      "ai quiz",
      "automation",
      "ذكاء اصطناعي",
      "شات جي بي تي",
      "الذكاء الاصطناعي",
    ],
    actionSpec: [
      { kind: "program", slug: "instructor-success-basics" },
      { kind: "resource", title: "AI Tools Starter Guide" },
    ],
  },
  {
    ruleKey: "branding",
    messageKey: "instructorHub.assistant.branding",
    keywords: [
      "branding",
      "personal brand",
      "build my brand",
      "profile",
      "براند",
      "علامة شخصية",
      "الهوية",
    ],
    actionSpec: [{ kind: "program", slug: "advanced-teaching-mastery", teaser: true }],
  },
  {
    ruleKey: "thumbnail-cover",
    messageKey: "instructorHub.assistant.thumbnail",
    keywords: [
      "thumbnail",
      "cover image",
      "cover design",
      "ثمبنيل",
      "غلاف الكورس",
      "صورة الكورس",
    ],
    actionSpec: [
      { kind: "service", name: "Thumbnail Design" },
      { kind: "program", slug: "advanced-teaching-mastery", teaser: true },
    ],
  },
  {
    ruleKey: "content-review",
    messageKey: "instructorHub.assistant.contentReview",
    keywords: [
      "review my",
      "quality check",
      "review before publishing",
      "second opinion",
      "check my course",
      "مراجعة",
      "فحص الكورس",
      "رأي تاني",
    ],
    actionSpec: [
      { kind: "service", name: "Content Review" },
      { kind: "program", slug: "instructor-success-basics" },
    ],
  },
  {
    ruleKey: "partner-services",
    messageKey: "instructorHub.assistant.partnerServices",
    keywords: [
      "partner service",
      "hire someone",
      "hire a",
      "find help",
      "need help with my course",
      "delegate",
      "خدمني",
      "خدمات شركاء",
      "استعين",
      "محتاج مساعدة",
    ],
    actionSpec: [
      { kind: "program", slug: "exempt-path-tools-networks" },
      { kind: "browseServices" },
      { kind: "service", name: "Content Review" },
    ],
  },
  {
    ruleKey: "resources-help",
    messageKey: "instructorHub.assistant.resources",
    keywords: [
      "resource",
      "template",
      "checklist",
      "guide",
      "downloadable",
      "مصادر",
      "قالب",
      "شيست",
      "check list",
    ],
    actionSpec: [
      { kind: "browseResources" },
      { kind: "resource", title: "Lesson Plan Template" },
      { kind: "resource", title: "Recording Setup Checklist" },
      { kind: "resource", title: "AI Tools Starter Guide" },
    ],
  },
];

// ─── DB persistence (Prompt 22) ──────────────────────────

/** Enabled intent rules from the DB, falling back to the legacy rules. */
export async function loadIntentRules(): Promise<HubAssistantRule[]> {
  const rows = await db.hubAssistantIntentRule.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });
  if (rows.length === 0) {
    return LEGACY_RULES.map((r, i) => ({ ...r, enabled: true, sortOrder: i }));
  }
  return rows.map((r) => ({
    ruleKey: r.ruleKey,
    messageKey: r.messageKey,
    keywords: r.keywords,
    actionSpec: r.actionSpec as HubAssistantActionSpec[],
    enabled: r.enabled,
    sortOrder: r.sortOrder,
  }));
}

// ─── Normalization ──────────────────────────────────────

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u064B-\u0652]/g, "")
    .replace(/[!؟?.,:;'"()\[\]\u061F\u060C\u060D]/g, " ")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/\s+/g, " ")
    .trim();
}

// ─── Router ─────────────────────────────────────────────

export function routeHubHelpRequest(
  text: string,
  ctx: HubAssistantContext,
  rules: HubAssistantRule[],
): HubAssistantReply {
  const normalized = normalize(text);
  if (!normalized) {
    return {
      messageKey: "instructorHub.assistant.welcome",
      actions: [],
      intentId: null,
      matched: false,
    };
  }

  const enabled = rules.filter((r) => r.enabled);

  let best: { rule: HubAssistantRule; score: number } | null = null;

  for (const rule of enabled) {
    let score = 0;
    for (const keyword of rule.keywords) {
      const kw = normalize(keyword);
      if (!kw) continue;
      if (normalized.includes(kw)) {
        score += kw.split(" ").length;
      }
    }
    if (score > 0 && (!best || score > best.score)) {
      best = { rule, score };
    }
  }

  if (!best) {
    return {
      messageKey: "instructorHub.assistant.fallback",
      actions: [{ kind: "browseServices" }, { kind: "browseResources" }],
      intentId: null,
      matched: false,
    };
  }

  const { rule } = best;

  return {
    messageKey: rule.messageKey,
    actions: buildActionsFromSpec(ctx, rule.actionSpec),
    intentId: rule.ruleKey,
    matched: true,
  };
}
