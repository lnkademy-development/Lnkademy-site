"use server";

import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { resetRateLimitKey } from "@/lib/rate-limit";
import { requireDevActionAccess } from "@/lib/dev-access";
import { db } from "@/lib/db";
import { createAuditLog } from "@/lib/services/audit";
import { serializeSegment } from "@/lib/services/advertising-segments";
import { expireExpiredAdvertisingPurchases } from "@/lib/services/advertising-expiry";
import {
  getAdvertisingPlans,
  getMyCoursesForAdvertising,
  createAdvertisingPurchaseRequest,
  getMyAdvertisingPurchases,
  updateAdvertisingPlan,
  listAdvertisingPlans,
  approveAdvertisingPurchase,
  rejectAdvertisingPurchase,
} from "@/actions/advertising";

export interface TestResult {
  name: string;
  passed: boolean;
  detail: string;
  duration: number;
}

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(`ASSERTION FAILED: ${message}`);
}

const PLAN_NAMES = ["Top Placement", "Email Blast", "Both"];

async function getSessionUser() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id) throw new Error("NO_SESSION");
  return session.user.id;
}

async function resetRateLimitKeys(keys: string[]) {
  for (const k of keys) {
    await resetRateLimitKey(k);
  }
}

async function getBalance(userId: string): Promise<number> {
  const w = await db.wallet.findUnique({ where: { userId } });
  if (!w) throw new Error(`No wallet for ${userId}`);
  return Number(w.balance);
}

async function getLedgerSum(walletId: string): Promise<number> {
  const r = await db.walletLedgerEntry.aggregate({
    where: { walletId },
    _sum: { amount: true },
  });
  return Number(r._sum.amount ?? 0);
}

async function ensureBlastRecipient(studentEmail: string, categoryId: string, instructorId: string): Promise<{ id: string; created: boolean }> {
  const student = await db.user.findUnique({ where: { email: studentEmail } });
  if (!student) throw new Error(`No student ${studentEmail}`);

  const existing = await db.enrollment.findFirst({
    where: {
      userId: student.id,
      status: "ACTIVE",
      course: { status: "PUBLISHED", categoryId },
    },
  });
  if (existing) return { id: "", created: false };

  // Prefer the demo instructor's own published course in the category so
  // cleanup can target the fixture precisely.
  const course = await db.course.findFirst({
    where: { status: "PUBLISHED", categoryId, instructorId },
    select: { id: true },
  });
  if (!course) return { id: "", created: false };

  const created = await db.enrollment.create({
    data: { userId: student.id, courseId: course.id, status: "ACTIVE" },
  });
  return { id: created.id, created: true };
}

// ─── Phase 1: Instructor setup (session = instructor) ──────────────

export async function runAdvertisingInstructorSetup(): Promise<TestResult[]> {
  await requireDevActionAccess(
    "runAdvertisingInstructorSetup",
    "advertising.purchase.create"
  );
  const userId = await getSessionUser();
  await resetRateLimitKeys([`advertisingPurchase:${userId}`]);
  const results: TestResult[] = [];

  // S1 — Calculator lists active plans with server-side prices
  try {
    const t0 = Date.now();
    const plans = await getAdvertisingPlans();
    const top = plans.find((p) => p.adType === "TOP_PLACEMENT");
    const email = plans.find((p) => p.adType === "EMAIL_BLAST");
    assert(!!top && !!email, "Top Placement + Email Blast plans not active");
    assert(plans.length >= 3, `Expected >=3 active plans, got ${plans.length}`);
    assert(Number(top?.price) === 100, `Top Placement price: expected 100, got ${top?.price}`);
    assert(Number(email?.price) === 50, `Email Blast price: expected 50, got ${email?.price}`);
    results.push({
      name: "S1 Calculator: active plans listed with server-side prices",
      passed: true,
      detail: `plans=${plans.length} topPlacement=${top?.price} emailBlast=${email?.price}`,
      duration: Date.now() - t0,
    });
  } catch (e) {
    results.push({ name: "S1 Calculator: active plans listed with server-side prices", passed: false, detail: e instanceof Error ? e.message : String(e), duration: 0 });
  }

  const course = await db.course.findFirst({ where: { instructorId: userId, status: "PUBLISHED" }, select: { id: true, title: true } });
  if (!course) throw new Error("Instructor has no published course");

  const plansAll = await db.advertisingPlan.findMany({ where: { isActive: true } });

  // S2 — TOP_PLACEMENT purchase request → PENDING_APPROVAL, no debit
  try {
    const t0 = Date.now();
    const balanceBefore = await getBalance(userId);
    const topPlan = plansAll.find((p) => p.adType === "TOP_PLACEMENT")!;
    const res = await createAdvertisingPurchaseRequest({ planId: topPlan.id, courseId: course.id });
    const purchase = await db.advertisingPurchase.findUnique({ where: { id: res.id } });
    assert(purchase?.status === "PENDING_APPROVAL", `status: ${purchase?.status}`);
    assert(Number(purchase?.price) === 100, `snapshot price: ${purchase?.price}`);
    assert(purchase?.startDate === null && purchase?.endDate === null, "start/endDate must be null pre-approval");
    const balanceAfter = await getBalance(userId);
    assert(balanceAfter === balanceBefore, `wallet changed: ${balanceBefore} -> ${balanceAfter}`);
    const ledger = await db.walletLedgerEntry.count({ where: { walletId: (await db.wallet.findUnique({ where: { userId } }))!.id, type: "ADVERTISING" } });
    assert(ledger === 0, `ADVERTISING ledger entries before approval: ${ledger}`);
    const placements = await db.sponsoredPlacement.count({ where: { courseId: course.id } });
    assert(placements === 0, `placements before approval: ${placements}`);
    results.push({
      name: "S2 TOP_PLACEMENT request: PENDING_APPROVAL, no debit, no placement",
      passed: true,
      detail: `id=${res.id} snapshotPrice=${res.price} walletUnchanged=${balanceAfter}`,
      duration: Date.now() - t0,
    });
  } catch (e) {
    results.push({ name: "S2 TOP_PLACEMENT request: PENDING_APPROVAL, no debit, no placement", passed: false, detail: e instanceof Error ? e.message : String(e), duration: 0 });
  }

  const categories = await db.category.findMany({ select: { id: true } });
  const targetCategoryId = categories[0]?.id;
  assert(!!targetCategoryId, "No categories exist");

  // S3 — EMAIL_BLAST request with targeting segment
  try {
    const t0 = Date.now();
    const emailPlan = plansAll.find((p) => p.adType === "EMAIL_BLAST")!;
    const res = await createAdvertisingPurchaseRequest({ planId: emailPlan.id, courseId: course.id, targetCategoryId });
    const purchase = await db.advertisingPurchase.findUnique({ where: { id: res.id } });
    const seg = purchase?.targetingSegment ? JSON.parse(purchase.targetingSegment) : null;
    assert(seg && seg.categoryId === targetCategoryId, `segment: ${purchase?.targetingSegment}`);
    assert(Number(purchase?.price) === 50, `snapshot price: ${purchase?.price}`);
    results.push({
      name: "S3 EMAIL_BLAST request: targeting segment serialized",
      passed: true,
      detail: `segment=${JSON.stringify(seg)} snapshotPrice=${res.price}`,
      duration: Date.now() - t0,
    });
  } catch (e) {
    results.push({ name: "S3 EMAIL_BLAST request: targeting segment serialized", passed: false, detail: e instanceof Error ? e.message : String(e), duration: 0 });
  }

  // S4 — BOTH request
  try {
    const t0 = Date.now();
    const bothPlan = plansAll.find((p) => p.adType === "BOTH")!;
    const res = await createAdvertisingPurchaseRequest({ planId: bothPlan.id, courseId: course.id, targetCategoryId });
    const purchase = await db.advertisingPurchase.findUnique({ where: { id: res.id } });
    assert(purchase?.status === "PENDING_APPROVAL", `status: ${purchase?.status}`);
    results.push({
      name: "S4 BOTH request created as PENDING_APPROVAL",
      passed: true,
      detail: `id=${res.id} snapshotPrice=${res.price}`,
      duration: Date.now() - t0,
    });
  } catch (e) {
    results.push({ name: "S4 BOTH request created as PENDING_APPROVAL", passed: false, detail: e instanceof Error ? e.message : String(e), duration: 0 });
  }

  // S5 — Validation guards: unknown plan, missing target category
  try {
    const t0 = Date.now();
    await resetRateLimitKeys([`advertisingPurchase:${userId}`]);
    let threw = false;
    let err1 = "";
    try {
      await createAdvertisingPurchaseRequest({ planId: "does-not-exist", courseId: course.id });
    } catch (err) {
      err1 = err instanceof Error ? err.message : String(err);
      threw = err1.includes("NOT_FOUND");
    }
    assert(threw, `unknown plan should throw NOT_FOUND (got: ${err1})`);

    const emailPlan = plansAll.find((p) => p.adType === "EMAIL_BLAST")!;
    let threw2 = false;
    let err2 = "";
    await resetRateLimitKeys([`advertisingPurchase:${userId}`]);
    try {
      await createAdvertisingPurchaseRequest({ planId: emailPlan.id, courseId: course.id });
    } catch (err) {
      err2 = err instanceof Error ? err.message : String(err);
      threw2 = err2.includes("BAD_REQUEST");
    }
    assert(threw2, `EMAIL_BLAST without target category should throw BAD_REQUEST (got: ${err2})`);

    let threw3 = false;
    let err3 = "";
    await resetRateLimitKeys([`advertisingPurchase:${userId}`]);
    try {
      await createAdvertisingPurchaseRequest({ planId: "not-a-real-id", courseId: "nope" });
    } catch (err) {
      err3 = err instanceof Error ? err.message : String(err);
      threw3 = err3.includes("NOT_FOUND");
    }
    assert(threw3, `bad course should throw NOT_FOUND (got: ${err3})`);
    results.push({
      name: "S5 Validation guards: unknown plan/course + missing segment category",
      passed: true,
      detail: "all three rejected",
      duration: Date.now() - t0,
    });
  } catch (e) {
    results.push({ name: "S5 Validation guards: unknown plan/course + missing segment category", passed: false, detail: e instanceof Error ? e.message : String(e), duration: 0 });
  }

  // S6 — Ensure a blast recipient exists in the target category
  try {
    const t0 = Date.now();
    const r = await ensureBlastRecipient("student@lnkademy.com", targetCategoryId, userId);
    results.push({
      name: "S6 Blast recipient seed present",
      passed: true,
      detail: r.created ? `created enrollment ${r.id}` : "existing enrollment reused",
      duration: Date.now() - t0,
    });
  } catch (e) {
    results.push({ name: "S6 Blast recipient seed present", passed: false, detail: e instanceof Error ? e.message : String(e), duration: 0 });
  }

  return results;
}

// ─── Phase 2: Admin review (session = admin) ───────────────────────

export async function runAdvertisingAdminReview(): Promise<TestResult[]> {
  await requireDevActionAccess(
    "runAdvertisingAdminReview",
    "advertising.purchase.approve"
  );
  const adminId = await getSessionUser();
  await resetRateLimitKeys([`adminAdvertising:${adminId}`]);
  const results: TestResult[] = [];

  const pending = await db.advertisingPurchase.findMany({
    where: { status: "PENDING_APPROVAL" },
    include: { plan: true },
    orderBy: { createdAt: "asc" },
  });
  const top = pending.find((p) => p.plan.adType === "TOP_PLACEMENT");
  const email = pending.find((p) => p.plan.adType === "EMAIL_BLAST");
  const both = pending.find((p) => p.plan.adType === "BOTH");
  if (!top || !email || !both) {
    results.push({
      name: "ADMIN PRECONDITION",
      passed: false,
      detail: "Run instructor setup first (needs TOP + EMAIL_BLAST + BOTH pending purchases)",
      duration: 0,
    });
    return results;
  }

  const wallet = await db.wallet.findUnique({ where: { userId: top.instructorId } });
  const walletId = wallet!.id;
  const balanceBefore = Number(wallet!.balance);

  // A1 — Admin edits plan price (100 -> 120); edits reflect immediately
  try {
    const t0 = Date.now();
    await updateAdvertisingPlan({ id: top.planId, price: 120 });
    const plans = await listAdvertisingPlans();
    const updated = plans.find((p) => p.id === top.planId);
    assert(Number(updated?.price) === 120, `plan price after edit: ${updated?.price}`);
    results.push({
      name: "A1 Admin plan edit (100 -> 120) reflected in plan list",
      passed: true,
      detail: `price=${updated?.price}`,
      duration: Date.now() - t0,
    });
  } catch (e) {
    results.push({ name: "A1 Admin plan edit (100 -> 120) reflected in plan list", passed: false, detail: e instanceof Error ? e.message : String(e), duration: 0 });
  }

  // A2 — Approve TOP_PLACEMENT: debits CURRENT plan price (120, not snapshot 100)
  try {
    const t0 = Date.now();
    const res = await approveAdvertisingPurchase({ advertisingPurchaseId: top.id });
    assert(res.price === 120, `debited price: ${res.price}`);

    const purchase = await db.advertisingPurchase.findUnique({ where: { id: top.id } });
    assert(purchase?.status === "APPROVED", `status: ${purchase?.status}`);
    assert(!!purchase?.startDate && !!purchase?.endDate, "start/endDate not set");
    const dayDiff = Math.round((purchase!.endDate!.getTime() - purchase!.startDate!.getTime()) / 86400000);
    assert(dayDiff === 7, `duration: expected 7 days, got ${dayDiff}`);
    assert(Number(purchase!.price) === 120, `purchase price: ${purchase!.price}`);

    const placement = await db.sponsoredPlacement.findFirst({ where: { courseId: purchase!.courseId, homepageSection: "sponsored" } });
    assert(!!placement, "no sponsored placement created");
    const now = new Date();
    assert(placement!.startDate.getTime() <= now.getTime() && now.getTime() <= placement!.endDate.getTime(), "placement window does not cover now");

    const ledger = await db.walletLedgerEntry.findFirst({ where: { referenceType: "AdvertisingPurchase", referenceId: top.id } });
    assert(!!ledger, "no ADVERTISING ledger entry");
    assert(ledger!.type === "ADVERTISING" && Number(ledger!.amount) === -120, `ledger: ${ledger!.type}/${ledger!.amount}`);
    assert(placement!.costEntryId === ledger!.id, "placement costEntryId != ledger id");

    const balanceAfter = await getBalance(top.instructorId);
    const ledgerSum = await getLedgerSum(walletId);
    assert(balanceAfter === ledgerSum, `invariant: balance(${balanceAfter}) != ledgerSum(${ledgerSum})`);
    assert(balanceAfter === balanceBefore - 120, `balance: expected ${balanceBefore - 120}, got ${balanceAfter}`);

    const notif = await db.notification.count({ where: { userId: top.instructorId, type: "advertising_purchase_approved" } });
    assert(notif >= 1, `approved notification: ${notif}`);
    const audit = await db.auditLog.count({ where: { action: "advertising.purchase.approve", targetId: top.id } });
    assert(audit >= 1, `approve audit: ${audit}`);

    results.push({
      name: "A2 Approve TOP_PLACEMENT: debits current price 120, live placement, invariant holds",
      passed: true,
      detail: `balance=${balanceAfter} ledgerSum=${ledgerSum} price=${res.price} windowDays=${dayDiff} placementId=${placement!.id}`,
      duration: Date.now() - t0,
    });
  } catch (e) {
    results.push({ name: "A2 Approve TOP_PLACEMENT: debits current price 120, live placement, invariant holds", passed: false, detail: e instanceof Error ? e.message : String(e), duration: 0 });
  }

  // A3 — Approve EMAIL_BLAST: blast enqueued, delivered async
  try {
    const t0 = Date.now();
    const res = await approveAdvertisingPurchase({ advertisingPurchaseId: email.id });
    const purchase = await db.advertisingPurchase.findUnique({ where: { id: email.id } });
    assert(purchase?.status === "APPROVED", `status: ${purchase?.status}`);
    const seg = purchase?.targetingSegment ? JSON.parse(purchase.targetingSegment) : null;
    assert(seg && seg.categoryId, `segment missing: ${purchase?.targetingSegment}`);

    let dispatchedAt: Date | null = null;
    const deadline = Date.now() + 15000;
    while (Date.now() < deadline) {
      const cur = await db.advertisingPurchase.findUnique({ where: { id: email.id }, select: { blastDispatchedAt: true } });
      if (cur?.blastDispatchedAt) {
        dispatchedAt = cur.blastDispatchedAt;
        break;
      }
      await new Promise((r) => setTimeout(r, 500));
    }
    assert(!!dispatchedAt, "blast not dispatched within 15s");

    const student = await db.user.findUnique({ where: { email: "student@lnkademy.com" } });
    const blastNotifs = await db.notification.count({ where: { userId: student!.id, type: "advertising_blast_sent" } });
    assert(blastNotifs >= 1, `blast notifications: ${blastNotifs}`);

    const balanceAfter = await getBalance(email.instructorId);
    const ledgerSum = await getLedgerSum(walletId);
    assert(balanceAfter === ledgerSum, `invariant: ${balanceAfter} != ${ledgerSum}`);
    assert(balanceAfter === balanceBefore - 120 - 50, `balance: ${balanceAfter}`);

    results.push({
      name: "A3 Approve EMAIL_BLAST: segment delivered via transport, invariant holds",
      passed: true,
      detail: `blastDispatchedAt=${dispatchedAt?.toISOString()} notifications=${blastNotifs} balance=${balanceAfter}`,
      duration: Date.now() - t0,
    });
  } catch (e) {
    results.push({ name: "A3 Approve EMAIL_BLAST: segment delivered via transport, invariant holds", passed: false, detail: e instanceof Error ? e.message : String(e), duration: 0 });
  }

  // A4 — Reject BOTH: wallet untouched, no placement
  try {
    const t0 = Date.now();
    const balAt = await getBalance(both.instructorId);
    await rejectAdvertisingPurchase({ advertisingPurchaseId: both.id, reason: "Test rejection" });
    const purchase = await db.advertisingPurchase.findUnique({ where: { id: both.id } });
    assert(purchase?.status === "REJECTED", `status: ${purchase?.status}`);
    assert(purchase?.rejectionReason === "Test rejection", `reason: ${purchase?.rejectionReason}`);
    assert(!!purchase?.reviewedAt, "reviewedAt not set");
    const bothLedger = await db.walletLedgerEntry.findFirst({ where: { referenceType: "AdvertisingPurchase", referenceId: both.id } });
    assert(!bothLedger, "rejected purchase must have no ledger entry");
    const bothPlacements = await db.sponsoredPlacement.findMany({ where: { costEntryId: { in: bothLedger ? [bothLedger.id] : [] } } });
    assert(bothPlacements.length === 0, `placements for rejected purchase: ${bothPlacements.length}`);
    const balAfter = await getBalance(both.instructorId);
    assert(balAfter === balAt, `wallet changed on reject: ${balAt} -> ${balAfter}`);
    const notif = await db.notification.count({ where: { userId: both.instructorId, type: "advertising_purchase_rejected" } });
    assert(notif >= 1, `reject notification: ${notif}`);
    results.push({
      name: "A4 Reject BOTH: status REJECTED, wallet untouched, no placement",
      passed: true,
      detail: `walletStable=${balAfter} reason=${purchase?.rejectionReason}`,
      duration: Date.now() - t0,
    });
  } catch (e) {
    results.push({ name: "A4 Reject BOTH: status REJECTED, wallet untouched, no placement", passed: false, detail: e instanceof Error ? e.message : String(e), duration: 0 });
  }

  // A5 — Re-approve an already-reviewed purchase → CONFLICT
  try {
    const t0 = Date.now();
    let threw = false;
    try {
      await approveAdvertisingPurchase({ advertisingPurchaseId: top.id });
    } catch (err) {
      threw = String(err instanceof Error ? err.message : err).includes("already reviewed");
    }
    assert(threw, "double-approve should throw CONFLICT");
    results.push({
      name: "A5 Double-approve guarded (CONFLICT)",
      passed: true,
      detail: "second approve rejected",
      duration: Date.now() - t0,
    });
  } catch (e) {
    results.push({ name: "A5 Double-approve guarded (CONFLICT)", passed: false, detail: e instanceof Error ? e.message : String(e), duration: 0 });
  }

  // A6 — Expiry: synthetic past-dated APPROVED purchase → EXPIRED + rail-safe
  try {
    const t0 = Date.now();
    const bothPlan = await db.advertisingPlan.findFirst({ where: { adType: "BOTH" } });
    const now = new Date();
    const pastStart = new Date(now.getTime() - 10 * 86400000);
    const pastEnd = new Date(now.getTime() - 86400000);

    const synthetic = await db.$transaction(async (tx) => {
      const w = await tx.wallet.findUnique({ where: { id: walletId } });
      const cur = Number(w!.balance);
      const newBalance = cur - 130;
      const entry = await tx.walletLedgerEntry.create({
        data: {
          walletId,
          amount: -130,
          balanceAfter: newBalance,
          type: "ADVERTISING",
          referenceType: "AdvertisingPurchase",
          referenceId: "SYNTHETIC-EXPIRY",
          description: "Advertising (synthetic expiry fixture)",
          createdByUserId: adminId,
          reason: "Expiry test fixture",
        },
      });
      await tx.wallet.update({ where: { id: walletId }, data: { balance: newBalance } });
      const purchase = await tx.advertisingPurchase.create({
        data: {
          instructorId: both.instructorId,
          planId: bothPlan!.id,
          courseId: both.courseId,
          price: 130,
          status: "APPROVED",
          startDate: pastStart,
          endDate: pastEnd,
          targetingSegment: serializeSegment({ categoryId: "cms8zsmxu000i26dcq6cy4zjm" }),
          reviewedByUserId: adminId,
          reviewedAt: pastStart,
        },
      });
      const placement = await tx.sponsoredPlacement.create({
        data: {
          courseId: both.courseId,
          homepageSection: "sponsored",
          startDate: pastStart,
          endDate: pastEnd,
          costEntryId: entry.id,
        },
      });
      return { purchase, entry, placement };
    });

    const expiredCount = await expireExpiredAdvertisingPurchases();
    assert(expiredCount >= 1, `expired count: ${expiredCount}`);

    const after = await db.advertisingPurchase.findUnique({ where: { id: synthetic.purchase.id } });
    assert(after?.status === "EXPIRED", `status after expiry: ${after?.status}`);
    const notif = await db.notification.count({ where: { userId: synthetic.purchase.instructorId, type: "advertising_expired" } });
    assert(notif >= 1, `expiry notification: ${notif}`);
    const audit = await db.auditLog.count({ where: { action: "advertising.purchase.expire", targetId: synthetic.purchase.id } });
    assert(audit >= 1, `expire audit: ${audit}`);

    // Rail query (homepage section "sponsored") must filter the past-dated placement out
    const livePlacements = await db.sponsoredPlacement.count({
      where: { homepageSection: "sponsored", startDate: { lte: now }, endDate: { gte: now } },
    });
    assert(livePlacements >= 1, `no live placements remain (expected >=1, the approved TOP_PLACEMENT)`);

    const balanceAfter = await getBalance(top.instructorId);
    const ledgerSum = await getLedgerSum(walletId);
    assert(balanceAfter === ledgerSum, `invariant after expiry: ${balanceAfter} != ${ledgerSum}`);

    results.push({
      name: "A6 Expiry: past-window APPROVED -> EXPIRED, notification + audit, rail filters by dates",
      passed: true,
      detail: `expired=${expiredCount} livePlacements=${livePlacements} invariant=${balanceAfter}/${ledgerSum}`,
      duration: Date.now() - t0,
    });
  } catch (e) {
    results.push({ name: "A6 Expiry: past-window APPROVED -> EXPIRED, notification + audit, rail filters by dates", passed: false, detail: e instanceof Error ? e.message : String(e), duration: 0 });
  }

  // A7 — Insufficient balance guard (synthetic): approve with a huge plan price must throw
  try {
    const t0 = Date.now();
    const topPlan = await db.advertisingPlan.findUnique({ where: { id: top.planId } });
    await db.advertisingPlan.update({ where: { id: topPlan!.id }, data: { price: 999999 } });
    const extra = await db.advertisingPurchase.create({
      data: {
        instructorId: top.instructorId,
        planId: topPlan!.id,
        courseId: top.courseId,
        price: 999999,
        status: "PENDING_APPROVAL",
      },
    });
    let threw = false;
    try {
      await approveAdvertisingPurchase({ advertisingPurchaseId: extra.id });
    } catch (err) {
      threw = String(err instanceof Error ? err.message : err).includes("Insufficient wallet balance");
    }
    await db.advertisingPurchase.delete({ where: { id: extra.id } });
    await db.advertisingPlan.update({ where: { id: topPlan!.id }, data: { price: 120 } });
    assert(threw, "insufficient balance should throw CONFLICT");
    results.push({
      name: "A7 Insufficient balance guard blocks approval",
      passed: true,
      detail: "approve with unaffordable price rejected",
      duration: Date.now() - t0,
    });
  } catch (e) {
    results.push({ name: "A7 Insufficient balance guard blocks approval", passed: false, detail: e instanceof Error ? e.message : String(e), duration: 0 });
  }

  return results;
}

// ─── Phase 3: Instructor verify (session = instructor) ─────────────

export async function runAdvertisingInstructorVerify(): Promise<TestResult[]> {
  await requireDevActionAccess(
    "runAdvertisingInstructorVerify",
    "advertising.purchase.create"
  );
  const userId = await getSessionUser();
  const results: TestResult[] = [];

  // V1 — Calculator reflects the admin's plan edit immediately
  try {
    const t0 = Date.now();
    const plans = await getAdvertisingPlans();
    const top = plans.find((p) => p.adType === "TOP_PLACEMENT");
    assert(Number(top?.price) === 120, `calculator price: ${top?.price} (expected 120 after admin edit)`);
    results.push({
      name: "V1 Calculator reflects admin plan edit immediately",
      passed: true,
      detail: `topPlacement.price=${top?.price}`,
      duration: Date.now() - t0,
    });
  } catch (e) {
    results.push({ name: "V1 Calculator reflects admin plan edit immediately", passed: false, detail: e instanceof Error ? e.message : String(e), duration: 0 });
  }

  // V2 — My purchases: APPROVED + REJECTED statuses, ISO date serialization
  try {
    const t0 = Date.now();
    const purchases = await getMyAdvertisingPurchases();
    assert(purchases.length >= 3, `purchases: ${purchases.length}`);
    const approved = purchases.filter((p) => p.status === "APPROVED");
    const rejected = purchases.filter((p) => p.status === "REJECTED");
    assert(approved.length === 2, `approved: ${approved.length}`);
    assert(rejected.length === 1, `rejected: ${rejected.length}`);
    assert(approved.every((p) => typeof p.endDate === "string" && !Number.isNaN(Date.parse(p.endDate))), "approved endDate not ISO serialized");
    assert(approved.every((p) => typeof p.startDate === "string"), "approved startDate not ISO serialized");
    assert(rejected.every((p) => p.endDate === null), "rejected should have no endDate");
    results.push({
      name: "V2 My purchases: statuses APPROVED(2)/REJECTED(1), ISO dates",
      passed: true,
      detail: `approved=${approved.length} rejected=${rejected.length} sampleEnd=${approved[0]?.endDate}`,
      duration: Date.now() - t0,
    });
  } catch (e) {
    results.push({ name: "V2 My purchases: statuses APPROVED(2)/REJECTED(1), ISO dates", passed: false, detail: e instanceof Error ? e.message : String(e), duration: 0 });
  }

  // V3 — My published courses available for advertising
  try {
    const t0 = Date.now();
    const courses = await getMyCoursesForAdvertising();
    assert(courses.length >= 1, `courses: ${courses.length}`);
    assert(courses.every((c) => c.categoryId), "course without category");
    results.push({
      name: "V3 Published courses surfaced for ad selection",
      passed: true,
      detail: `courses=${courses.length}`,
      duration: Date.now() - t0,
    });
  } catch (e) {
    results.push({ name: "V3 Published courses surfaced for ad selection", passed: false, detail: e instanceof Error ? e.message : String(e), duration: 0 });
  }

  return results;
}

// ─── Cleanup ────────────────────────────────────────────────────────

export async function cleanupAdvertisingVerification(): Promise<void> {
  await requireDevActionAccess(
    "cleanupAdvertisingVerification",
    "advertising.purchase.approve"
  );
  const adminId = await getSessionUser();

  const purchases = await db.advertisingPurchase.findMany();
  const purchaseIds = purchases.map((p) => p.id);

  const adLedger = await db.walletLedgerEntry.findMany({ where: { type: "ADVERTISING" } });

  await db.sponsoredPlacement.deleteMany({ where: { costEntryId: { in: adLedger.map((e) => e.id) } } });

  // Restore wallet balances: add back the sum of every ADVERTISING debit removed.
  const byWallet = new Map<string, number>();
  for (const e of adLedger) {
    byWallet.set(e.walletId, (byWallet.get(e.walletId) ?? 0) + Number(e.amount));
  }
  for (const [walletId, delta] of byWallet) {
    const w = await db.wallet.findUnique({ where: { id: walletId } });
    if (w) {
      await db.wallet.update({ where: { id: walletId }, data: { balance: Number(w.balance) - delta } });
    }
  }

  await db.walletLedgerEntry.deleteMany({ where: { id: { in: adLedger.map((e) => e.id) } } });
  await db.advertisingPurchase.deleteMany({ where: { id: { in: purchaseIds } } });
  await db.advertisingPlan.deleteMany({ where: { name: { in: PLAN_NAMES } } });

  await db.notification.deleteMany({
    where: { type: { in: ["advertising_purchase_approved", "advertising_purchase_rejected", "advertising_expired", "advertising_blast_sent"] } },
  });
  await db.auditLog.deleteMany({
    where: { action: { in: ["advertising.purchase.request", "advertising.plan.create", "advertising.plan.update", "advertising.purchase.approve", "advertising.purchase.reject", "advertising.purchase.expire", "advertising.blast.dispatch"] } },
  });

  // Remove the blast-recipient enrollment we may have created for the student
  // (only fixture enrollments: free, in the demo instructor's courses).
  const demoInstructor = await db.user.findUnique({ where: { email: "instructor@lnkademy.com" } });
  if (demoInstructor) {
    await db.enrollment.deleteMany({
      where: {
        user: { email: "student@lnkademy.com" },
        walletDebitEntryId: null,
        course: { instructorId: demoInstructor.id },
      },
    });
  }

  await createAuditLog({
    actorUserId: adminId,
    action: "advertising.verify.cleanup",
    targetType: "System",
    targetId: "advertising-verification",
    details: { purchases: purchaseIds.length, ledgerEntries: adLedger.length },
  });

  const instructor = await db.user.findUnique({ where: { email: "instructor@lnkademy.com" } });
  await resetRateLimitKeys([
    `advertisingPurchase:${adminId}`,
    `adminAdvertising:${adminId}`,
    ...(instructor ? [`advertisingPurchase:${instructor.id}`] : []),
  ]);
}
