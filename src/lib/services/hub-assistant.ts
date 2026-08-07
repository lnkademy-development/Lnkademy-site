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

interface HubAssistantRule {
  id: string;
  messageKey: string;
  /** Lower-cased phrases; multi-word phrases weigh more and disambiguate. */
  keywords: string[];
  build: (ctx: HubAssistantContext) => HubAssistantAction[];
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

const RULES: HubAssistantRule[] = [
  {
    id: "video-editing",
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
    build: (ctx) => {
      const actions: HubAssistantAction[] = [];
      const service = findService(ctx, "Video Editing");
      const program = pickProgram(ctx, "advanced-teaching-mastery", { teaser: true });
      const resource = findResource(ctx, "Recording Setup");
      if (service) actions.push(serviceAction(service));
      if (program) actions.push(programAction(program));
      if (resource) actions.push(resourceAction(resource));
      return ensureActions(actions);
    },
  },
  {
    id: "marketing-sales",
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
    build: (ctx) => {
      const actions: HubAssistantAction[] = [];
      const service = findService(ctx, "Marketing / Promo Package");
      const resource = findResource(ctx, "Marketing Your Course");
      const program = pickProgram(ctx, "advanced-teaching-mastery", { teaser: true });
      if (service) actions.push(serviceAction(service));
      if (resource) actions.push(resourceAction(resource));
      if (program) actions.push(programAction(program));
      return ensureActions(actions);
    },
  },
  {
    id: "planning",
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
    build: (ctx) => {
      const actions: HubAssistantAction[] = [];
      const program = pickProgram(ctx, "instructor-success-basics");
      const resource = findResource(ctx, "Lesson Plan Template");
      if (program) actions.push(programAction(program));
      if (resource) actions.push(resourceAction(resource));
      return ensureActions(actions);
    },
  },
  {
    id: "outcomes",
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
    build: (ctx) => {
      const actions: HubAssistantAction[] = [];
      const program = pickProgram(ctx, "instructor-success-basics");
      const resource = findResource(ctx, "Lesson Plan Template");
      if (program) actions.push(programAction(program));
      if (resource) actions.push(resourceAction(resource));
      return ensureActions(actions);
    },
  },
  {
    id: "recording",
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
    build: (ctx) => {
      const actions: HubAssistantAction[] = [];
      const program = pickProgram(ctx, "advanced-teaching-mastery", { teaser: true });
      const resource = findResource(ctx, "Recording Setup Checklist");
      if (program) actions.push(programAction(program));
      if (resource) actions.push(resourceAction(resource));
      return ensureActions(actions);
    },
  },
  {
    id: "completion",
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
    build: (ctx) => {
      const actions: HubAssistantAction[] = [];
      const program = pickProgram(ctx, "advanced-teaching-mastery", { teaser: true });
      if (program) actions.push(programAction(program));
      return ensureActions(actions);
    },
  },
  {
    id: "ai-tools",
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
    build: (ctx) => {
      const actions: HubAssistantAction[] = [];
      const program = pickProgram(ctx, "instructor-success-basics");
      const resource = findResource(ctx, "AI Tools Starter Guide");
      if (program) actions.push(programAction(program));
      if (resource) actions.push(resourceAction(resource));
      return ensureActions(actions);
    },
  },
  {
    id: "branding",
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
    build: (ctx) => {
      const actions: HubAssistantAction[] = [];
      const program = pickProgram(ctx, "advanced-teaching-mastery", { teaser: true });
      if (program) actions.push(programAction(program));
      return ensureActions(actions);
    },
  },
  {
    id: "thumbnail-cover",
    messageKey: "instructorHub.assistant.thumbnail",
    keywords: [
      "thumbnail",
      "cover image",
      "cover design",
      "ثمبنيل",
      "غلاف الكورس",
      "صورة الكورس",
    ],
    build: (ctx) => {
      const actions: HubAssistantAction[] = [];
      const service = findService(ctx, "Thumbnail Design");
      const program = pickProgram(ctx, "advanced-teaching-mastery", { teaser: true });
      if (service) actions.push(serviceAction(service));
      if (program) actions.push(programAction(program));
      return ensureActions(actions);
    },
  },
  {
    id: "content-review",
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
    build: (ctx) => {
      const actions: HubAssistantAction[] = [];
      const service = findService(ctx, "Content Review");
      const program = pickProgram(ctx, "instructor-success-basics");
      if (service) actions.push(serviceAction(service));
      if (program) actions.push(programAction(program));
      return ensureActions(actions);
    },
  },
  {
    id: "partner-services",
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
    build: (ctx) => {
      const actions: HubAssistantAction[] = [];
      const program = pickProgram(ctx, "exempt-path-tools-networks");
      if (program) actions.push(programAction(program));
      actions.push({ kind: "browseServices" });
      const service = findService(ctx, "Content Review");
      if (service) actions.push(serviceAction(service));
      return actions;
    },
  },
  {
    id: "resources-help",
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
    build: (ctx) => {
      const actions: HubAssistantAction[] = [{ kind: "browseResources" }];
      const lessonPlan = findResource(ctx, "Lesson Plan Template");
      if (lessonPlan) actions.push(resourceAction(lessonPlan));
      const recording = findResource(ctx, "Recording Setup Checklist");
      if (recording) actions.push(resourceAction(recording));
      const ai = findResource(ctx, "AI Tools Starter Guide");
      if (ai) actions.push(resourceAction(ai));
      return actions;
    },
  },
];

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

  let best: { rule: HubAssistantRule; score: number } | null = null;

  for (const rule of RULES) {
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
    actions: rule.build(ctx),
    intentId: rule.id,
    matched: true,
  };
}
