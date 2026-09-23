import "dotenv/config";
import { db } from "../src/lib/db";
import {
  chunkFlatTranscript,
  detectCourseInfoQuestion,
  getTranscriptReadiness,
  isTimestampSpecificQuestion,
  retrieveCourseMetadata,
  retrieveCourseTranscriptContent,
} from "../src/lib/services/ai-retrieval";

// ─── Manual smoke test for the retrieval service ────────────────
// Run with the IPv4 DB override (WSL):
//   $env:DATABASE_URL="postgresql://postgres:password@127.0.0.1:5433/lnkademy"
//   npx tsx scripts/test-retrieval.ts
// Creates throwaway fixtures (course + modules/lessons + transcripts),
// exercises all required paths, prints PASS/FAIL per check, and cleans up.

const PASS: string[] = [];
const FAIL: string[] = [];

function check(name: string, condition: boolean, detail?: string) {
  if (condition) {
    PASS.push(name);
    console.log(`  [PASS] ${name}`);
  } else {
    FAIL.push(name);
    console.log(`  [FAIL] ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

const CAP_BLOCK_QUESTION = "What does the CAP theorem say about partition tolerance?";

function buildFlatTranscript(): string {
  const filler = [
    "Welcome to this course about modern software engineering practices.",
    "Before we begin, let us review some basic concepts that will appear later.",
    "Engineering teams often organize their work around small reversible steps.",
    "Testing and review habits help teams move quickly without breaking things.",
    "A good codebase keeps its intentions clear through names and structure.",
    "Communication between team members is part of healthy collaboration.",
    "Documentation should always reflect what the system actually does.",
    "Version control gives every change a reversible, auditable history.",
    "Deployment pipelines turn source changes into running services safely.",
    "Observability helps operators understand behavior after shipping.",
    "Feedback loops shorten the time between a decision and its evaluation.",
    "Incremental delivery reduces risk and keeps stakeholders engaged.",
    "Automation removes repetitive manual effort from critical paths.",
    "Reliability grows from designing for failure rather than avoiding it.",
    "Costs and benefits should be weighed before adopting new tooling.",
    "A shared understanding of the domain is more valuable than prose specs.",
  ];
  const lines: string[] = [];
  for (let b = 0; b < 20; b++) {
    for (const f of filler) lines.push(`${f} (part ${b})`);
  }
  const capSection = [
    "The CAP theorem states that a distributed system cannot simultaneously provide all three of Consistency, Availability, and Partition tolerance.",
    "Partition tolerance means the system continues to operate even when messages between nodes are lost or delayed.",
    "Consistency in the CAP sense means every read sees the most recent write, regardless of which node answers.",
    "Availability means every request receives a response, even if that response does not reflect the very latest write.",
    "When a network partition occurs, the system must choose between consistency and availability; it cannot have both.",
  ];
  // insert the CAP section near the middle so it is not the first chunk
  const midpoint = Math.floor(lines.length / 2);
  lines.splice(midpoint, 0, ...capSection);
  return lines.join("\n\n");
}

async function main(): Promise<void> {
  const uid = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const email = `retrieval-test-instr-${uid}@lnkademy.com`;
  const category = await db.category.findFirst();

  let instructorId = "";
  let courseAId = "";
  let courseBNotReadyId = "";
  let courseCSegmentsId = "";
  const createdCourseIds: string[] = [];
  const createdUserIds: string[] = [];

  try {
    console.log("[test-retrieval] Seeding fixtures…");

    const instructor = await db.user.create({
      data: {
        email,
        name: "Retrieval Test Instructor",
        username: `retrieval-test-${uid}`,
        emailVerified: true,
        locale: "en",
      },
    });
    instructorId = instructor.id;
    createdUserIds.push(instructor.id);

    if (!category) throw new Error("No seeded Category found — run the seed first.");

    // ── Course A: COMPLETED flat transcript (no segments) ──
    const courseA = await db.course.create({
      data: {
        slug: `retrieval-cap-${uid}`,
        title: "Retrieval CAP Course",
        description: "A course about distributed systems and the CAP theorem.",
        categoryId: category.id,
        instructorId,
      },
    });
    courseAId = courseA.id;
    createdCourseIds.push(courseA.id);

    const moduleA1 = await db.module.create({
      data: { courseId: courseA.id, title: "Distributed Systems Basics", sortOrder: 1 },
    });
    const moduleA2 = await db.module.create({
      data: { courseId: courseA.id, title: "The CAP Theorem", sortOrder: 2 },
    });
    await db.lesson.createMany({
      data: [
        { moduleId: moduleA1.id, title: "Introduction", type: "VIDEO", videoDurationSec: 1200, sortOrder: 1 },
        { moduleId: moduleA1.id, title: "Core Concepts", type: "VIDEO", videoDurationSec: 900, sortOrder: 2 },
        { moduleId: moduleA2.id, title: "The Theorem", type: "TEXT", videoDurationSec: 1800, sortOrder: 1 },
        { moduleId: moduleA2.id, title: "Examples in Practice", type: "VIDEO", videoDurationSec: 1500, sortOrder: 2 },
      ],
    });

    const flatTranscript = buildFlatTranscript();
    await db.courseTranscript.create({
      data: {
        courseId: courseA.id,
        language: "EN",
        transcript: flatTranscript,
        processingStatus: "COMPLETED",
        source: "MANUAL",
      },
    });

    // ── Course B: transcript present but NOT_STARTED ──
    const courseB = await db.course.create({
      data: {
        slug: `retrieval-notready-${uid}`,
        title: "Retrieval Not-Ready Course",
        description: "Transcript is not processed yet.",
        categoryId: category.id,
        instructorId,
      },
    });
    courseBNotReadyId = courseB.id;
    createdCourseIds.push(courseB.id);
    await db.courseTranscript.create({
      data: { courseId: courseB.id, language: "EN", transcript: "", processingStatus: "NOT_STARTED" },
    });

    // ── Course C: COMPLETED with real segments ──
    const courseC = await db.course.create({
      data: {
        slug: `retrieval-segments-${uid}`,
        title: "Retrieval Segments Course",
        description: "Transcript with real timestamped segments.",
        categoryId: category.id,
        instructorId,
      },
    });
    courseCSegmentsId = courseC.id;
    createdCourseIds.push(courseC.id);
    await db.courseTranscript.create({
      data: {
        courseId: courseC.id,
        language: "EN",
        transcript: flatTranscript,
        segments: [
          { start: 0, end: 30, text: "Opening remarks about concurrency and the cost of coordination." },
          { start: 30, end: 90, text: "Consistency guarantees and the CAP theorem are discussed next." },
          { start: 90, end: 150, text: "Partition tolerance behavior under a split brain is demonstrated." },
        ],
        processingStatus: "COMPLETED",
        source: "MANUAL",
      },
    });

    console.log("[test-retrieval] Running checks…\n");

    // ── 1. Transcript-status-aware gating ──
    const readinessA = await getTranscriptReadiness(courseAId);
    check("Course A readiness = ready", readinessA.ready === true);
    check("Course A resolved language EN", readinessA.language === "EN");

    const notReady = await retrieveCourseTranscriptContent(
      courseBNotReadyId,
      CAP_BLOCK_QUESTION
    );
    check(
      "NOT_STARTED → not-ready signal (no AI call)",
      notReady.ok === false && notReady.signal === "not-ready",
      JSON.stringify(notReady)
    );

    // ── 2+3. Flat-text retrieval within budget ──
    const result = await retrieveCourseTranscriptContent(courseAId, CAP_BLOCK_QUESTION);
    check("Flat transcript → chunked source", result.ok === true && result.source === "chunked");
    if (result.ok) {
      check(
        "Retrieved content stays under budget",
        result.estimatedTokens <= result.budgetTokens,
        `${result.estimatedTokens} > ${result.budgetTokens}`
      );
      check(
        "Chunking truncated vs full transcript",
        result.unitsKept < result.unitsTotal,
        `kept ${result.unitsKept}/${result.unitsTotal}`
      );
      check(
        "Relevant content contains CAP theorem answer",
        result.content.toLowerCase().includes("cap theorem")
      );
      check(
        "Not the entire transcript as one blob",
        result.content.length < flatTranscript.length / 2,
        `content ${result.content.length} chars vs full ${flatTranscript.length}`
      );
      check("At least one unit returned", result.units.length >= 1);
      check("Budget read via PlatformSetting (4000)", result.budgetTokens === 4000);
    }

    // Chunking unit-level sanity
    const chunks = chunkFlatTranscript(buildFlatTranscript());
    check("chunkFlatTranscript produces multiple units", chunks.length >= 10);
    check("No chunk exceeds hard max size", chunks.every((c) => c.text.length <= 1400));
    check("Chunks are non-empty", chunks.every((c) => c.text.trim().length > 0));

    // ── 5. Course metadata retrieval ──
    check(
      "detectCourseInfoQuestion('how many modules…')",
      detectCourseInfoQuestion("how many modules does this course have") === "module-count"
    );
    check(
      "detectCourseInfoQuestion('who is the instructor…')",
      detectCourseInfoQuestion("who is the instructor of this course") === "instructor"
    );
    const meta = await retrieveCourseMetadata(courseAId);
    check("Metadata returned", meta !== null);
    if (meta) {
      check("Metadata module count = 2", meta.moduleCount === 2, String(meta.moduleCount));
      check("Metadata lesson count = 4", meta.lessonCount === 4, String(meta.lessonCount));
      check(
        "Metadata instructor name",
        meta.instructorName === "Retrieval Test Instructor",
        String(meta.instructorName)
      );
      check("Metadata total video duration = 5400s", meta.totalVideoSeconds === 5400, String(meta.totalVideoSeconds));
      check(
        "Metadata summary mentions modules/lessons",
        meta.summary.includes("Modules: 2") && meta.summary.includes("Lessons: 4")
      );
    }

    // ── 4. Timestamp-specific question → normal retrieval, no fabrication ──
    const tsQuestion = "explain minute 2 of the second lecture";
    check(
      "isTimestampSpecificQuestion detects timestamp ask",
      isTimestampSpecificQuestion(tsQuestion) === true,
      "returned false"
    );
    check(
      "isTimestampSpecificQuestion (plain content) negative",
      isTimestampSpecificQuestion(CAP_BLOCK_QUESTION) === false
    );
    const tsResult = await retrieveCourseTranscriptContent(courseAId, tsQuestion);
    check("Timestamp question → normal content retrieval (ok)", tsResult.ok === true);
    if (tsResult.ok) {
      check(
        "Timestamp question flagged as timestamp-specific",
        tsResult.questionIsTimestampSpecific === true
      );
      check(
        "timestampResolution.resolved === false (no fabricated precision)",
        tsResult.timestampResolution.resolved === false
      );
      check(
        "No fabricated timestamps on flat-text units",
        tsResult.units.every((u) => u.timestamp === null || u.timestamp === undefined)
      );
      check("Timestamp question still returns content", tsResult.content.length > 0);
    }

    // ── Bonus: real segments path ──
    const segResult = await retrieveCourseTranscriptContent(
      courseCSegmentsId,
      "What happens during a split brain with partition tolerance?"
    );
    check("Segments path → source 'segments'", segResult.ok === true && segResult.source === "segments");
    if (segResult.ok) {
      check(
        "Segment units carry real start/end",
        segResult.units.length > 0 && segResult.units[0].timestamp !== null
      );
    }

    console.log(`\n[test-retrieval] PASS ${PASS.length} / ${PASS.length + FAIL.length}`);
  } finally {
    console.log("[test-retrieval] Cleaning up fixtures…");
    for (const id of createdCourseIds) {
      await db.course.delete({ where: { id } }).catch(() => undefined);
    }
    for (const id of createdUserIds) {
      await db.user.delete({ where: { id } }).catch(() => undefined);
    }
  }

  if (FAIL.length > 0) {
    console.error(`[test-retrieval] ${FAIL.length} check(s) FAILED: ${FAIL.join(", ")}`);
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error("[test-retrieval] FAILED:", err instanceof Error ? err.message : err);
  process.exitCode = 1;
});