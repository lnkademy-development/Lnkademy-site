"use server";

import { db } from "@/lib/db";
import { requireDevActionAccess } from "@/lib/dev-access";
import { getChannels, getMessages, createMessage, pinMessage } from "@/actions/discussion";
import { getRubric, createCriterion, deleteCriterion } from "@/actions/rubric";
import { submitProject, getSubmissions } from "@/actions/submission";
import { getReviews } from "@/actions/review";

const INSTRUCTOR_ID = "cmrwawhon0004s2dchu3g86kc";
const STUDENT_ID = "cmrwawhs9000as2dciw47l865";
const ADMIN_ID = "cmrwawhkf0000s2dcifn2ivvd";

export async function runPhase7Tests() {
  await requireDevActionAccess("runPhase7Tests");
  const results: { name: string; passed: boolean; detail: string }[] = [];

  const course = await db.course.findFirst({
    where: { status: "PUBLISHED" },
    select: { id: true, slug: true },
  });
  if (!course) {
    return [{ name: "Setup", passed: false, detail: "No published course found" }];
  }

  const channel = await db.discussionChannel.findFirst({
    where: { courseId: course.id },
    select: { id: true },
  });
  if (!channel) {
    return [{ name: "Setup", passed: false, detail: "No discussion channel found" }];
  }

  // ─── Test 1: Get Channels ────────────────────────────
  try {
    const channels = await getChannels(course.id);
    results.push({
      name: "Get channels returns seeded channel",
      passed: channels.length >= 1 && channels[0].id === channel.id,
      detail: `found=${channels.length} channels, firstId=${channels[0]?.id ?? "none"}`,
    });
  } catch (e) {
    results.push({ name: "Get channels returns seeded channel", passed: false, detail: `ERROR: ${e}` });
  }

  // ─── Test 2: Get Messages ────────────────────────────
  try {
    const messages = await getMessages(channel.id);
    const topLevel = messages.filter((m) => !m.parentMessageId);
    results.push({
      name: "Get messages returns threaded messages",
      passed: topLevel.length >= 2 && messages.some((m) => m.replies.length > 0),
      detail: `topLevel=${topLevel.length}, withReplies=${messages.some((m) => m.replies.length > 0)}`,
    });
  } catch (e) {
    results.push({ name: "Get messages returns threaded messages", passed: false, detail: `ERROR: ${e}` });
  }

  // ─── Test 3: Create Message ──────────────────────────
  let newMsgId = "";
  try {
    const msg = await createMessage({
      channelId: channel.id,
      content: "Test message from Phase 7 verification",
    });
    newMsgId = msg.id;
    results.push({
      name: "Create message succeeds",
      passed: msg.id.length > 0 && msg.content === "Test message from Phase 7 verification",
      detail: `id=${msg.id}, content=${msg.content.slice(0, 40)}`,
    });
  } catch (e) {
    results.push({ name: "Create message succeeds", passed: false, detail: `ERROR: ${e}` });
  }

  // ─── Test 4: Pin Message ─────────────────────────────
  try {
    const pinned = await pinMessage({ messageId: newMsgId, isPinned: true });
    results.push({
      name: "Pin message sets isPinned",
      passed: pinned.isPinned === true,
      detail: `isPinned=${pinned.isPinned}`,
    });
  } catch (e) {
    results.push({ name: "Pin message sets isPinned", passed: false, detail: `ERROR: ${e}` });
  }

  // ─── Test 5: Get Rubric ──────────────────────────────
  try {
    const rubric = await getRubric(course.id);
    results.push({
      name: "Get rubric returns seeded criteria",
      passed: rubric.length >= 4 && rubric[0].title === "Code Quality",
      detail: `count=${rubric.length}, first=${rubric[0]?.title ?? "none"}`,
    });
  } catch (e) {
    results.push({ name: "Get rubric returns seeded criteria", passed: false, detail: `ERROR: ${e}` });
  }

  // ─── Test 6: Create Rubric Criterion ─────────────────
  let newCriterionId = "";
  try {
    const criterion = await createCriterion({
      courseId: course.id,
      title: "Test Criterion",
      maxScore: 5,
      sortOrder: 99,
    });
    newCriterionId = criterion.id;
    results.push({
      name: "Create rubric criterion succeeds",
      passed: criterion.title === "Test Criterion" && criterion.maxScore === 5,
      detail: `id=${criterion.id}, title=${criterion.title}`,
    });
  } catch (e) {
    results.push({ name: "Create rubric criterion succeeds", passed: false, detail: `ERROR: ${e}` });
  }

  // ─── Test 7: Delete Rubric Criterion ─────────────────
  try {
    const deleted = await deleteCriterion({ id: newCriterionId });
    results.push({
      name: "Delete rubric criterion succeeds",
      passed: deleted.deleted === true,
      detail: `deleted=${deleted.deleted}`,
    });
  } catch (e) {
    results.push({ name: "Delete rubric criterion succeeds", passed: false, detail: `ERROR: ${e}` });
  }

  // ─── Test 8: Get Submissions ─────────────────────────
  try {
    const submissions = await getSubmissions(course.id);
    results.push({
      name: "Get submissions returns seeded submission",
      passed: submissions.length >= 1 && submissions[0].title === "E-Commerce Dashboard",
      detail: `count=${submissions.length}, first=${submissions[0]?.title ?? "none"}`,
    });
  } catch (e) {
    results.push({ name: "Get submissions returns seeded submission", passed: false, detail: `ERROR: ${e}` });
  }

  // ─── Test 9: Get Reviews ─────────────────────────────
  try {
    const submission = await db.projectSubmission.findFirst({
      where: { courseId: course.id },
      select: { id: true },
    });
    if (submission) {
      const reviews = await getReviews(submission.id);
      results.push({
        name: "Get reviews returns seeded review",
        passed: reviews.length >= 1 && reviews[0].score === 4.0,
        detail: `count=${reviews.length}, score=${reviews[0]?.score ?? "none"}`,
      });
    } else {
      results.push({ name: "Get reviews returns seeded review", passed: false, detail: "No submission found" });
    }
  } catch (e) {
    results.push({ name: "Get reviews returns seeded review", passed: false, detail: `ERROR: ${e}` });
  }

  // ─── Test 10: Cleanup ────────────────────────────────
  try {
    await db.peerReview.deleteMany({ where: { submission: { courseId: course.id } } });
    await db.projectSubmission.deleteMany({ where: { courseId: course.id } });
    await db.rubricCriterion.deleteMany({ where: { courseId: course.id } });
    await db.discussionMessage.deleteMany({ where: { channel: { courseId: course.id } } });
    await db.discussionChannel.deleteMany({ where: { courseId: course.id } });
    results.push({
      name: "Cleanup succeeds",
      passed: true,
      detail: "All Phase 7 test data cleaned up",
    });
  } catch (e) {
    results.push({ name: "Cleanup succeeds", passed: false, detail: `ERROR: ${e}` });
  }

  return results;
}
