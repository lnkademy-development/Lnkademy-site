"use server";

import { db } from "@/lib/db";
import { requireDevActionAccess } from "@/lib/dev-access";
import { recordWatchPing, markLessonComplete } from "@/actions/learning";
import { getNumberSetting } from "@/lib/services/settings";

const STUDENT_ID = "cmrwawhs9000as2dciw47l865";

export interface TestResult {
  name: string;
  passed: boolean;
  detail: string;
  duration: number;
}

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(`ASSERTION FAILED: ${message}`);
}

async function requireVideoLesson() {
  const lesson = await db.lesson.findFirst({
    where: { type: "VIDEO", videoUrl: { not: null } },
    select: { id: true, videoDurationSec: true },
  });
  if (!lesson) throw new Error("Need a VIDEO lesson with videoUrl");
  return lesson;
}

async function cleanState(lessonId: string) {
  await db.lessonProgress.deleteMany({
    where: { userId: STUDENT_ID, lessonId },
  });
}

async function getProgress(lessonId: string) {
  return db.lessonProgress.findUnique({
    where: { userId_lessonId: { userId: STUDENT_ID, lessonId } },
  });
}

// ─── Test 1: Scrubbing Forward Does Not Count ─────────

async function testScrubForwardDoesNotCount(): Promise<TestResult> {
  const start = Date.now();

  const lesson = await requireVideoLesson();
  const lessonId = lesson.id;
  const duration = lesson.videoDurationSec ?? 300;

  await cleanState(lessonId);

  // Simulate: watch 0→10s, then scrub to 200s
  await recordWatchPing({ lessonId, currentPositionSec: 10, durationSec: duration });
  const p1 = await getProgress(lessonId);
  assert(p1 !== null, "Progress should exist after first ping");
  assert(p1!.watchedDurationSec === 10, `After 0→10s ping, watched should be 10, got ${p1!.watchedDurationSec}`);

  // Scrub forward: ping at 200s (delta = 190s > duration * 0.5 = 150s, should be rejected)
  await recordWatchPing({ lessonId, currentPositionSec: 200, durationSec: duration });
  const p2 = await getProgress(lessonId);
  assert(p2!.watchedDurationSec === 10, `After scrub to 200s, watched should stay 10, got ${p2!.watchedDurationSec}`);

  await cleanState(lessonId);

  return {
    name: "Scrubbing forward does not inflate watched time",
    passed: true,
    detail: `Watched stayed at 10s after scrub from 10s to 200s (duration=${duration}s, maxDelta=${duration * 0.5}s)`,
    duration: Date.now() - start,
  };
}

// ─── Test 2: Real Watch Time Accumulates ──────────────

async function testRealWatchAccumulates(): Promise<TestResult> {
  const start = Date.now();

  const lesson = await requireVideoLesson();
  const lessonId = lesson.id;
  const duration = lesson.videoDurationSec ?? 300;

  await cleanState(lessonId);

  // Simulate 3 pings of real playback: 0→30, 30→60, 60→90
  await recordWatchPing({ lessonId, currentPositionSec: 30, durationSec: duration });
  const p1 = await getProgress(lessonId);
  assert(p1!.watchedDurationSec === 30, `After 0→30, expected 30, got ${p1!.watchedDurationSec}`);

  await recordWatchPing({ lessonId, currentPositionSec: 60, durationSec: duration });
  const p2 = await getProgress(lessonId);
  assert(p2!.watchedDurationSec === 60, `After 30→60, expected 60, got ${p2!.watchedDurationSec}`);

  await recordWatchPing({ lessonId, currentPositionSec: 90, durationSec: duration });
  const p3 = await getProgress(lessonId);
  assert(p3!.watchedDurationSec === 90, `After 60→90, expected 90, got ${p3!.watchedDurationSec}`);

  await cleanState(lessonId);

  return {
    name: "Real watch time accumulates correctly",
    passed: true,
    detail: `Three 30s pings accumulated to 90s correctly`,
    duration: Date.now() - start,
  };
}

// ─── Test 3: Auto-Complete at Threshold ───────────────

async function testAutoCompleteAtThreshold(): Promise<TestResult> {
  const start = Date.now();

  const lesson = await requireVideoLesson();
  const lessonId = lesson.id;
  const duration = lesson.videoDurationSec ?? 300;
  const threshold = await getNumberSetting("lesson_completion_threshold", 80);

  await cleanState(lessonId);

  // Watch up to just below threshold
  const belowThreshold = Math.floor(duration * (threshold / 100)) - 5;
  await recordWatchPing({ lessonId, currentPositionSec: belowThreshold, durationSec: duration });
  const p1 = await getProgress(lessonId);
  assert(p1!.completed === false, `At ${belowThreshold}s (below ${threshold}%), should not be completed`);

  // Watch to exactly threshold
  const atThreshold = Math.floor(duration * (threshold / 100));
  await recordWatchPing({ lessonId, currentPositionSec: atThreshold, durationSec: duration });
  const p2 = await getProgress(lessonId);
  assert(p2!.completed === true, `At ${atThreshold}s (at ${threshold}%), should auto-complete`);

  await cleanState(lessonId);

  return {
    name: "Auto-complete triggers at threshold",
    passed: true,
    detail: `Lesson auto-completed at ${atThreshold}s (${threshold}% of ${duration}s)`,
    duration: Date.now() - start,
  };
}

// ─── Test 4: Manual Mark Complete Works ───────────────

async function testManualMarkComplete(): Promise<TestResult> {
  const start = Date.now();

  const lesson = await requireVideoLesson();
  const lessonId = lesson.id;

  await cleanState(lessonId);

  // Manual complete
  const result = await markLessonComplete({ lessonId });
  assert(result.completed === true, "Manual mark complete should set completed=true");

  const p = await getProgress(lessonId);
  assert(p!.completed === true, "DB should show completed=true");
  assert(p!.completedAt !== null, "completedAt should be set");

  await cleanState(lessonId);

  return {
    name: "Manual mark complete works",
    passed: true,
    detail: `Manual complete set completed=true and completedAt`,
    duration: Date.now() - start,
  };
}

// ─── Test 5: Seeking Backward Does Not Reduce Progress ─

async function testSeekBackwardDoesNotReduce(): Promise<TestResult> {
  const start = Date.now();

  const lesson = await requireVideoLesson();
  const lessonId = lesson.id;
  const duration = lesson.videoDurationSec ?? 300;

  await cleanState(lessonId);

  // Watch to 60s, then seek back to 20s, then watch to 80s
  await recordWatchPing({ lessonId, currentPositionSec: 60, durationSec: duration });
  const p1 = await getProgress(lessonId);
  assert(p1!.watchedDurationSec === 60, `After 0→60s, expected 60, got ${p1!.watchedDurationSec}`);

  // Seek back: ping at 20s (delta = -40, should be rejected)
  await recordWatchPing({ lessonId, currentPositionSec: 20, durationSec: duration });
  const p2 = await getProgress(lessonId);
  assert(p2!.watchedDurationSec === 60, `After seek back to 20s, watched should stay 60, got ${p2!.watchedDurationSec}`);

  // Continue watching: ping at 80s (delta = 20, should count)
  await recordWatchPing({ lessonId, currentPositionSec: 80, durationSec: duration });
  const p3 = await getProgress(lessonId);
  assert(p3!.watchedDurationSec === 80, `After 60→80s, expected 80, got ${p3!.watchedDurationSec}`);

  await cleanState(lessonId);

  return {
    name: "Seeking backward does not reduce watched time",
    passed: true,
    detail: `Watched accumulated: 0→60, seek back to 20 (stayed 60), then 60→80 (accumulated to 80)`,
    duration: Date.now() - start,
  };
}

// ─── Run All Tests ────────────────────────────────────

export async function runAllPhase6aTests(): Promise<TestResult[]> {
  await requireDevActionAccess("runAllPhase6aTests");
  const results: TestResult[] = [];
  const tests = [
    testScrubForwardDoesNotCount,
    testRealWatchAccumulates,
    testAutoCompleteAtThreshold,
    testManualMarkComplete,
    testSeekBackwardDoesNotReduce,
  ];

  for (const test of tests) {
    try {
      results.push(await test());
    } catch (e) {
      results.push({
        name: test.name,
        passed: false,
        detail: e instanceof Error ? e.message : String(e),
        duration: 0,
      });
    }
  }

  return results;
}
