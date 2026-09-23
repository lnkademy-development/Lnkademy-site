import { db } from "@/lib/db";
import {
  getAiChatbotMemoryMessages,
  getAiMaxInputTokensPerMessage,
} from "@/lib/services/ai-chatbot";
import type { AiProviderMessage } from "@/lib/services/ai-provider";

// ─── Course-Level Transcript Retrieval (Student/Instructor AI) ───
// Pure service layer: decides what course content to send to the model.
// No UI, no chat endpoint, no AI calls here.
//
// Confirmed data constraint: CourseTranscript is COURSE-level (one flat
// `transcript` string, optional `segments`). There is no per-lesson mapping,
// so retrieval can find relevant CONTENT but cannot answer "explain minute 2
// of lecture 2" with real timestamp accuracy. We detect timestamp-specific
// questions and run normal relevance retrieval (no fake precision).

type TranscriptProcessingStatus =
  | "NOT_STARTED"
  | "QUEUED"
  | "PROCESSING"
  | "COMPLETED"
  | "FAILED";

// ─── Types ──────────────────────────────────────────────────────

export type TranscriptReadiness =
  | {
      ready: true;
      transcriptId: string;
      language: string;
      processingStatus: "COMPLETED";
    }
  | {
      ready: false;
      signal: "not-ready" | "unavailable" | "missing";
      transcriptId?: string;
      language: string;
      processingStatus?: TranscriptProcessingStatus;
    };

export interface RetrievedUnit {
  /** stable per-transcript id (per chunk/segment). */
  id: string;
  text: string;
  /** relevance score (higher = better match). */
  score: number;
  kind: "segment" | "chunk";
  /** Present only for real segments — never fabricated for flat text. */
  timestamp?: { start: number; end: number } | null;
  charStart: number;
}

export type ContentRetrievalResult =
  | {
      ok: true;
      source: "segments" | "chunked";
      language: string;
      transcriptId: string;
      /** rank-ordered units sent to the model (deduped by text). */
      units: RetrievedUnit[];
      /** concatenation of the kept units' text. */
      content: string;
      budgetTokens: number;
      estimatedTokens: number;
      unitsKept: number;
      unitsTotal: number;
      /**
       * true when at least one retrieved unit scored above 0 for the question
       * (i.e. the transcript contains material relevant to the question). Used
       * by the student chatbot to distinguish tier (a) from tier (b).
       */
      hasRelevantMatch: boolean;
      questionIsTimestampSpecific: boolean;
      timestampResolution: {
        resolved: false;
        reason: "course-level-transcript-only";
      };
    }
  | {
      ok: false;
      signal: "not-ready" | "unavailable" | "missing";
      language: string;
      transcriptId?: string;
      processingStatus?: TranscriptProcessingStatus;
      reason?: string;
      questionIsTimestampSpecific: boolean;
    };

// ─── 1. Transcript status aware gate ───────────────────────────

async function resolveCourseLanguage(courseId: string): Promise<string> {
  const course = await db.course.findUnique({
    where: { id: courseId },
    select: { language: true },
  });
  return (course?.language ?? "EN") as string;
}

/**
 * Status gate — always run BEFORE any AI call. COMPLETED → ready;
 * NOT_STARTED/QUEUED/PROCESSING → not-ready; FAILED → unavailable.
 */
export async function getTranscriptReadiness(
  courseId: string,
  language?: string
): Promise<TranscriptReadiness> {
  const lang = language ?? (await resolveCourseLanguage(courseId));

  const row = await db.courseTranscript.findFirst({
    where: { courseId, language: lang as "EN" | "AR" },
    orderBy: { updatedAt: "desc" },
    select: { id: true, language: true, processingStatus: true },
  });

  if (!row) {
    return { ready: false, signal: "missing", language: lang };
  }

  switch (row.processingStatus) {
    case "COMPLETED":
      return {
        ready: true,
        transcriptId: row.id,
        language: row.language,
        processingStatus: "COMPLETED",
      };
    case "FAILED":
      return {
        ready: false,
        signal: "unavailable",
        transcriptId: row.id,
        language: row.language,
        processingStatus: row.processingStatus,
      };
    default:
      return {
        ready: false,
        signal: "not-ready",
        transcriptId: row.id,
        language: row.language,
        processingStatus: row.processingStatus,
      };
  }
}

// ─── Timestamp-specific question detection (Step 4) ─────────────

const TIMESTAMP_PATTERNS: RegExp[] = [
  /\bminutes?\s*\d+\b/i, // "minute 2"
  /\bmin\s*\d+\b/i, // "min 02"
  /\bseconds?\s*\d+\b/i, // "second 10"
  /\bsec\s*\d+\b/i, // "sec 05"
  /\btimestamp\b/i,
  /\btime\s*code\b/i,
  /\b\d{1,2}\s*:\s*\d{2}\b/i, // "02:30", "2:30:00"
  /\bat\s+(\d{1,2})?[:.]?\s*\d{1,2}\b/i, // "at 2:30", "at 3:05", "at 2.5"
];

/** Heuristic — true for "explain minute 2 of lecture 2"-style questions. */
export function isTimestampSpecificQuestion(question: string): boolean {
  return TIMESTAMP_PATTERNS.some((re) => re.test(question));
}

// ─── General course-info detection (Step 5 selector) ────────────

const COURSE_INFO_PATTERNS: { re: RegExp; tier: string }[] = [
  { re: /\bhow\s+many\s+modules?\b/i, tier: "module-count" },
  { re: /\bhow\s+many\s+lessons?\b/i, tier: "lesson-count" },
  {
    re: /\b(instructor|teacher|author|creator)\b|who\s+(teaches?|created|made|wrote)\b/i,
    tier: "instructor",
  },
  {
    re: /\b(duration|how\s+long|length|estimated\s+hours?|total\s+hours?|hours)\b/i,
    tier: "duration",
  },
  { re: /\b(price|cost|how\s+much|is\s+it\s+free|required\s+balance)\b/i, tier: "pricing" },
  { re: /\b(level|difficulty|beginner|intermediate|advanced)\b/i, tier: "level" },
  { re: /\b(certificate|credit|completion\s+certif|at\s+the\s+end\b)/i, tier: "certificate" },
  { re: /\b(category|subject|field)\b/i, tier: "category" },
  { re: /\bwhat\s+is\s+this\s+course\s+about\b/i, tier: "about" },
];

/**
 * Lightweight detector for "in-scope but not in transcript" questions
 * (module count, instructor name, duration, …). Returns the matching tier
 * or null. This powers the metadata-vs-transcript selection used by tests
 * and consumed by the chat layer in the next prompt.
 */
export function detectCourseInfoQuestion(
  question: string
): string | null {
  for (const { re, tier } of COURSE_INFO_PATTERNS) {
    if (re.test(question)) return tier;
  }
  return null;
}

// ─── Token estimation & flat-text chunking (Step 2) ─────────────

export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

const CHUNK_TARGET_CHARS = 1100;
const CHUNK_MAX_CHARS = 1400;

/**
 * Chunk a flat transcript into paragraph-grouped windows.
 * Required when `segments` is absent — never sends the full flat
 * transcript as one blob.
 */
export function chunkFlatTranscript(transcript: string): RetrievedUnit[] {
  const normalized = transcript.replace(/\r\n/g, "\n").trim();
  if (!normalized) return [];

  const paragraphs = normalized
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const buckets: { text: string; charStart: number }[] = [];
  let currentText = "";
  let currentStart = 0;
  let offset = 0;

  for (const para of paragraphs) {
    const paraStart = normalized.indexOf(para, offset);
    if (!currentText) currentStart = paraStart;
    if (currentText && currentText.length + para.length + 1 > CHUNK_TARGET_CHARS) {
      buckets.push({ text: currentText, charStart: currentStart });
      currentText = para;
      currentStart = paraStart;
    } else {
      currentText += (currentText ? "\n" : "") + para;
    }
    offset = paraStart + para.length;
  }
  if (currentText) buckets.push({ text: currentText, charStart: currentStart });

  const chunks: RetrievedUnit[] = [];
  let idx = 0;
  for (const bucket of buckets) {
    if (bucket.text.length <= CHUNK_MAX_CHARS) {
      chunks.push(toChunkUnit(bucket, idx++));
    } else {
      // hard-split an over-long paragraph on whitespace boundaries
      let rest = bucket.text;
      let rel = 0;
      while (rest.length > CHUNK_MAX_CHARS) {
        let cut = rest.lastIndexOf(" ", CHUNK_MAX_CHARS);
        if (cut < CHUNK_MAX_CHARS * 0.5) cut = CHUNK_MAX_CHARS;
        chunks.push(
          toChunkUnit({ text: rest.slice(0, cut).trim(), charStart: bucket.charStart + rel }, idx++)
        );
        rel += cut;
        rest = rest.slice(cut).trim();
      }
      if (rest) chunks.push(toChunkUnit({ text: rest, charStart: bucket.charStart + rel }, idx++));
    }
  }

  return chunks;
}

function toChunkUnit(
  bucket: { text: string; charStart: number },
  idx: number
): RetrievedUnit {
  return {
    id: `chunk-${bucket.charStart}-${idx}`,
    text: bucket.text,
    score: 0,
    kind: "chunk",
    timestamp: null,
    charStart: bucket.charStart,
  };
}

// ─── Keyword / TF-IDF-style relevance scoring ───────────────────

const STOPWORDS = new Set(
  (
    "a an and are as at be but by can could did do does for from had has have he her here his how i if in into " +
    "is it its just like made make may me more most must my new no nor not now of off on once one only or other " +
    "our out over own said same say says see should so some such than that the their them then there these they " +
    "this those through to too under until up very was we were what when where which while who whom why will " +
    "with would you your " +
    "about above after again against all also am any around because before being below between both each few " +
    "many much never next several something " +
    // basic Arabic stopwords
    "في من على عن ال ان انا انت هو هي نحن هم ما التي الذي الذين هذى هذه ذلك هذا كان كانت يتم يمكن به بها لها له ليس وما وكما والتي الذين ذلك وأن وفى"
  ).split(/\s+/)
);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((t) => t.length > 1 && !STOPWORDS.has(t));
}

function questionBigrams(tokens: string[]): string[] {
  const bigrams: string[] = [];
  for (let i = 0; i < tokens.length - 1 && i < 6; i++) {
    bigrams.push(`${tokens[i]} ${tokens[i + 1]}`);
  }
  return bigrams;
}

function computeIdf(units: RetrievedUnit[]): Map<string, number> {
  const df = new Map<string, number>();
  for (const unit of units) {
    const seen = new Set(tokenize(unit.text));
    for (const w of seen) df.set(w, (df.get(w) ?? 0) + 1);
  }
  const n = Math.max(1, units.length);
  const idf = new Map<string, number>();
  for (const [w, c] of df) idf.set(w, Math.log(n / c) + 1);
  return idf;
}

function scoreUnit(
  unit: RetrievedUnit,
  questionTokens: string[],
  bigrams: string[],
  idf: Map<string, number>
): number {
  const freq = new Map<string, number>();
  for (const t of tokenize(unit.text)) freq.set(t, (freq.get(t) ?? 0) + 1);

  let score = 0;
  for (const t of questionTokens) {
    const count = freq.get(t) ?? 0;
    if (count > 0) score += count * (idf.get(t) ?? 1);
  }

  const haystack = ` ${unit.text.toLowerCase()} `;
  for (const bg of bigrams) {
    if (haystack.includes(bg)) score += 4;
  }

  return score;
}

// ─── Budgeted selection (Step 3) ────────────────────────────────

export function selectWithinBudget(
  ranked: { unit: RetrievedUnit; score: number }[],
  budgetTokens: number
): {
  selected: RetrievedUnit[];
  content: string;
  estimatedTokens: number;
  unitsKept: number;
} {
  const positive = ranked.filter((r) => r.score > 0);
  const candidates = positive.length > 0 ? positive : ranked;

  const selected: RetrievedUnit[] = [];
  let used = 0;

  for (const { unit } of candidates) {
    const unitTokens = estimateTokens(unit.text);
    if (selected.length > 0 && used + unitTokens > budgetTokens) continue;
    selected.push(unit);
    used += unitTokens;
    if (used >= budgetTokens) break;
  }

  if (selected.length === 0 && ranked.length > 0) {
    selected.push(ranked[0].unit);
    used = estimateTokens(ranked[0].unit.text);
  }

  return {
    selected,
    content: selected.map((u) => u.text).join("\n\n"),
    estimatedTokens: used,
    unitsKept: selected.length,
  };
}

// ─── 2. Main retrieval entry ────────────────────────────────────

/**
 * Retrieve the most relevant transcript content for a student question.
 *
 * - Gate first via getTranscriptReadiness; never call the model when not ready.
 * - Uses real `segments` when populated, otherwise chunks the flat transcript.
 * - Ranks by keyword/TF-IDF-style relevance, then caps at the configured
 *   ai_max_input_tokens_per_message budget (read at runtime, not hardcoded).
 * - Timestamp-specific questions are detected and handled as normal content
 *   retrieval — no fabricated per-lesson/time precision.
 */
export async function retrieveCourseTranscriptContent(
  courseId: string,
  question: string,
  language?: string
): Promise<ContentRetrievalResult> {
  const questionIsTimestampSpecific = isTimestampSpecificQuestion(question);

  const readiness = await getTranscriptReadiness(courseId, language);
  if (!readiness.ready) {
    return {
      ok: false,
      signal: readiness.signal,
      language: readiness.language,
      transcriptId: readiness.transcriptId,
      processingStatus: readiness.processingStatus,
      reason:
        readiness.signal === "missing"
          ? "transcript-missing"
          : readiness.signal === "not-ready"
            ? "transcript-not-ready"
            : "transcript-failed",
      questionIsTimestampSpecific,
    };
  }

  const transcript = await db.courseTranscript.findUnique({
    where: { id: readiness.transcriptId },
    select: { transcript: true, segments: true, language: true },
  });
  if (!transcript) {
    return {
      ok: false,
      signal: "missing",
      language: readiness.language,
      questionIsTimestampSpecific,
      reason: "transcript-missing",
    };
  }

  const rawSegments = transcript.segments as
    | { start: number; end: number; text: string }[]
    | null
    | undefined;
  const hasSegments = Array.isArray(rawSegments) && rawSegments.length > 0;

  let units: RetrievedUnit[];
  let source: "segments" | "chunked";

  if (hasSegments) {
    source = "segments";
    units = rawSegments!.map((seg, i) => ({
      id: `seg-${i}`,
      text: seg.text,
      score: 0,
      kind: "segment" as const,
      timestamp: { start: seg.start, end: seg.end },
      charStart: 0,
    }));
  } else {
    source = "chunked";
    units = chunkFlatTranscript(transcript.transcript);
    if (units.length === 0) {
      return {
        ok: false,
        signal: "unavailable",
        language: transcript.language,
        transcriptId: readiness.transcriptId,
        processingStatus: "COMPLETED",
        reason: "transcript-empty",
        questionIsTimestampSpecific,
      };
    }
  }

  const budgetTokens = await getAiMaxInputTokensPerMessage();

  const qTokens = tokenize(question);
  const qBigrams = questionBigrams(qTokens);
  const idf = computeIdf(units);

  const ranked = units
    .map((unit) => {
      const score = scoreUnit(unit, qTokens, qBigrams, idf);
      unit.score = score;
      return { unit, score };
    })
    .sort((a, b) => b.score - a.score || a.unit.charStart - b.unit.charStart);

  const { selected, content, estimatedTokens, unitsKept } = selectWithinBudget(
    ranked,
    budgetTokens
  );

  return {
    ok: true,
    source,
    language: transcript.language,
    transcriptId: readiness.transcriptId,
    units: selected,
    content,
    budgetTokens,
    estimatedTokens,
    unitsKept,
    unitsTotal: units.length,
    hasRelevantMatch: ranked.some(({ score }) => score > 0),
    questionIsTimestampSpecific,
    timestampResolution: {
      resolved: false,
      reason: "course-level-transcript-only",
    },
  };
}

// ─── 5. Course-level metadata retrieval ─────────────────────────

export interface CourseMetadata {
  id: string;
  slug: string;
  title: string;
  description: string;
  categoryName: string | null;
  instructorName: string | null;
  level: string;
  language: string;
  estimatedHours: number | null;
  totalVideoSeconds: number;
  moduleCount: number;
  lessonCount: number;
  tags: string[];
  price: number | null;
  status: string;
  summary: string;
}

function formatDuration(totalSeconds: number): string {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.round((totalSeconds % 3600) / 60);
  if (hours <= 0) return `${minutes} min`;
  return `${hours}h ${minutes > 0 ? `${minutes}m` : ""}`.trim();
}

/**
 * General course-info retrieval (module count, instructor name, duration…)
 * straight from the Course/Module/Lesson models — NOT from transcripts.
 */
export async function retrieveCourseMetadata(
  courseId: string
): Promise<CourseMetadata | null> {
  const course = await db.course.findUnique({
    where: { id: courseId },
    select: {
      id: true,
      slug: true,
      title: true,
      description: true,
      language: true,
      level: true,
      estimatedHours: true,
      tags: true,
      price: true,
      status: true,
      instructor: { select: { name: true } },
      category: { select: { name: true } },
      modules: {
        select: {
          lessons: { select: { videoDurationSec: true } },
        },
      },
    },
  });

  if (!course) return null;

  const moduleCount = course.modules.length;
  const lessonCount = course.modules.reduce(
    (n, m) => n + m.lessons.length,
    0
  );
  const totalVideoSeconds = course.modules.reduce(
    (n, m) =>
      n +
      m.lessons.reduce(
        (s, l) => s + (l.videoDurationSec ?? 0),
        0
      ),
    0
  );

  const price = course.price !== null ? Number(course.price) : null;

  const summaryLines = [
    `Course: ${course.title}`,
    `Category: ${course.category?.name ?? "N/A"}`,
    `Instructor: ${course.instructor?.name ?? "N/A"}`,
    `Level: ${course.level}`,
    `Language: ${course.language}`,
    `Modules: ${moduleCount}`,
    `Lessons: ${lessonCount}`,
    `Total video duration: ${formatDuration(totalVideoSeconds)}${
      course.estimatedHours ? ` (estimated ${course.estimatedHours}h)` : ""
    }`,
    ...(price !== null ? [`Price: ${price} EGP`] : []),
    ...(course.tags.length > 0 ? [`Tags: ${course.tags.join(", ")}`] : []),
    ...(course.description ? [`About: ${course.description}`] : []),
  ];

  return {
    id: course.id,
    slug: course.slug,
    title: course.title,
    description: course.description,
    categoryName: course.category?.name ?? null,
    instructorName: course.instructor?.name ?? null,
    level: course.level,
    language: course.language,
    estimatedHours: course.estimatedHours,
    totalVideoSeconds,
    moduleCount,
    lessonCount,
    tags: course.tags,
    price,
    status: course.status,
    summary: summaryLines.join("\n"),
  };
}

// ─── 6. Conversation memory limit ───────────────────────────────

/**
 * Load the last N messages of a ChatSession (oldest→newest), so the model
 * context never carries full history. N = ai_chatbot_memory_messages
 * PlatformSetting (default 10).
 */
export async function getRecentChatHistory(
  sessionId: string,
  limit?: number
): Promise<AiProviderMessage[]> {
  const n = limit ?? (await getAiChatbotMemoryMessages());

  const rows = await db.chatMessage.findMany({
    where: { sessionId },
    orderBy: { createdAt: "desc" },
    take: n,
    select: { role: true, content: true },
  });

  return rows
    .reverse()
    .map((row) => ({
      role: row.role === "ASSISTANT" ? ("assistant" as const) : ("user" as const),
      content: row.content,
    }));
}

// ─── 7. Full chat history for UI display ──────────────────────────

export interface ChatSessionMessageEntry {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
}

/**
 * Full, oldest-to-newest message history of a ChatSession for the chat UI.
 * Read-only - never creates rows. Distinct from getRecentChatHistory() above,
 * which returns a bounded memory window shaped for the model (last N).
 */
export async function getChatSessionMessages(
  sessionId: string
): Promise<ChatSessionMessageEntry[]> {
  const rows = await db.chatMessage.findMany({
    where: { sessionId },
    orderBy: { createdAt: "asc" },
    select: { id: true, role: true, content: true, createdAt: true },
  });

  return rows.map((row) => ({
    id: row.id,
    role: row.role === "ASSISTANT" ? ("assistant" as const) : ("user" as const),
    content: row.content,
    createdAt: row.createdAt.toISOString(),
  }));
}