"use server";

import { db } from "@/lib/db";
import { requireDevActionAccess } from "@/lib/dev-access";
import { createWalletEntry } from "@/lib/services/wallet";
import { createAuditLog } from "@/lib/services/audit";
import { getNumberSetting } from "@/lib/services/settings";

const STUDENT_ID = "cmrwawhs9000as2dciw47l865";
const INSTRUCTOR_ID = "cmrwawhon0004s2dchu3g86kc";
const ADMIN_ID = "cmrwawhkf0000s2dcifn2ivvd";

export interface TestResult {
  name: string;
  passed: boolean;
  detail: string;
  duration: number;
}

function assert(condition: boolean, message: string): void {
  if (!condition) throw new Error(`ASSERTION FAILED: ${message}`);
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

function calculateDiscount(price: number, discountType: string, discountValue: number): number {
  if (discountType === "PERCENTAGE") return Math.round((price * discountValue) / 100);
  return Math.min(discountValue, price);
}

async function cleanState(): Promise<{
  studentWalletId: string;
  instructorWalletId: string;
  paidCourseId: string;
  paidCoursePrice: number;
  paidCourseTitle: string;
  instructorUserId: string;
}> {
  const sw = await db.wallet.findUnique({ where: { userId: STUDENT_ID } });
  const iw = await db.wallet.findUnique({ where: { userId: INSTRUCTOR_ID } });
  if (!sw || !iw) throw new Error("Missing wallets");

  await db.enrollment.deleteMany({ where: { userId: STUDENT_ID } });
  await db.walletLedgerEntry.deleteMany({ where: { walletId: sw.id } });
  await db.walletLedgerEntry.deleteMany({ where: { walletId: iw.id } });
  await db.wallet.update({ where: { id: sw.id }, data: { balance: 0 } });
  await db.wallet.update({ where: { id: iw.id }, data: { balance: 0 } });
  await db.promoCode.deleteMany({ where: { createdByUserId: ADMIN_ID } });
  await db.sponsoredPlacement.deleteMany({ where: { courseId: { in: [] } } });
  await db.payoutRequest.deleteMany({ where: { userId: INSTRUCTOR_ID } });

  const paidCourse = await db.course.findFirst({
    where: { price: { gt: 0 }, status: "PUBLISHED", instructorId: INSTRUCTOR_ID },
    select: { id: true, price: true, title: true },
  });
  if (!paidCourse) {
    const fallback = await db.course.findFirst({
      where: { price: { gt: 0 }, status: "PUBLISHED" },
      select: { id: true, price: true, title: true, instructorId: true },
    });
    if (!fallback) throw new Error("No paid course found");
    return {
      studentWalletId: sw.id,
      instructorWalletId: iw.id,
      paidCourseId: fallback.id,
      paidCoursePrice: Number(fallback.price),
      paidCourseTitle: fallback.title,
      instructorUserId: fallback.instructorId,
    };
  }

  return {
    studentWalletId: sw.id,
    instructorWalletId: iw.id,
    paidCourseId: paidCourse.id,
    paidCoursePrice: Number(paidCourse.price),
    paidCourseTitle: paidCourse.title,
    instructorUserId: INSTRUCTOR_ID,
  };
}

export async function runAllPhase5cTests(): Promise<TestResult[]> {
  await requireDevActionAccess("runAllPhase5cTests");
  const results: TestResult[] = [];
  const state = await cleanState();
  const instructorEarningPercent = await getNumberSetting("instructor_earning_percent", 70);

  // ─── Test 1: FIXED promo code enrollment — invariant holds ────
  try {
    const t0 = Date.now();

    // Credit student wallet
    await createWalletEntry({
      walletId: state.studentWalletId,
      amount: 1000,
      type: "TOP_UP",
      description: "Test credit",
      createdByUserId: ADMIN_ID,
      reason: "Test",
    });

    // Create FIXED promo code (100 EGP off)
    const promoCode = await db.promoCode.create({
      data: {
        code: "TESTFIXED100",
        discountType: "FIXED",
        discountValue: 100,
        isActive: true,
        createdByUserId: ADMIN_ID,
      },
    });

    const discountAmount = calculateDiscount(state.paidCoursePrice, "FIXED", 100);
    const finalPrice = Math.max(0, state.paidCoursePrice - discountAmount);

    // Enroll with promo code (atomic)
    const result = await db.$transaction(async (tx) => {
      const w = await tx.wallet.findUnique({ where: { id: state.studentWalletId } });
      if (!w) throw new Error("Wallet not found");
      const currentBalance = Number(w.balance);
      if (currentBalance < finalPrice) throw new Error("INSUFFICIENT_BALANCE");

      const newBalance = currentBalance - finalPrice;
      const ledgerEntry = await tx.walletLedgerEntry.create({
        data: {
          walletId: state.studentWalletId,
          amount: -finalPrice,
          balanceAfter: newBalance,
          type: "ENROLLMENT_PURCHASE",
          referenceType: "Course",
          referenceId: state.paidCourseId,
          description: `Enrolled in: ${state.paidCourseTitle} (promo: TESTFIXED100)`,
          createdByUserId: STUDENT_ID,
          reason: `Course purchase: ${state.paidCourseTitle}`,
        },
      });
      await tx.wallet.update({ where: { id: state.studentWalletId }, data: { balance: newBalance } });
      await tx.promoCode.update({ where: { id: promoCode.id }, data: { currentUses: { increment: 1 } } });
      const enrollment = await tx.enrollment.create({
        data: { userId: STUDENT_ID, courseId: state.paidCourseId, status: "ACTIVE", walletDebitEntryId: ledgerEntry.id },
      });
      return { enrollment, ledgerEntry };
    });

    // Accrue instructor earnings
    const earningAmount = Math.round(finalPrice * (instructorEarningPercent / 100));
    const instructorWallet = await db.wallet.findUnique({ where: { userId: state.instructorUserId } });
    if (instructorWallet && earningAmount > 0) {
      await createWalletEntry({
        walletId: instructorWallet.id,
        amount: earningAmount,
        type: "INSTRUCTOR_EARNING",
        description: `Earning from enrollment`,
        referenceType: "Course",
        referenceId: state.paidCourseId,
        createdByUserId: STUDENT_ID,
        reason: `Instructor earning: ${instructorEarningPercent}% of ${finalPrice}`,
      });
    }

    const studentBalance = await getBalance(STUDENT_ID);
    const studentLedgerSum = await getLedgerSum(state.studentWalletId);
    const instructorBalance = await getBalance(state.instructorUserId);
    const instructorLedgerSum = await getLedgerSum(state.instructorWalletId);
    const updatedPromo = await db.promoCode.findUnique({ where: { id: promoCode.id } });

    assert(studentBalance === studentLedgerSum, `Student invariant: balance(${studentBalance}) !== ledgerSum(${studentLedgerSum})`);
    assert(studentBalance === 1000 - finalPrice, `Student balance: expected ${1000 - finalPrice}, got ${studentBalance}`);
    assert(instructorBalance === instructorLedgerSum, `Instructor invariant: balance(${instructorBalance}) !== ledgerSum(${instructorLedgerSum})`);
    assert(instructorBalance === earningAmount, `Instructor balance: expected ${earningAmount}, got ${instructorBalance}`);
    assert(updatedPromo?.currentUses === 1, `Promo currentUses: expected 1, got ${updatedPromo?.currentUses}`);

    results.push({
      name: "FIXED promo enrollment: discounted debit + instructor earning, invariants hold",
      passed: true,
      detail: `studentBalance=${studentBalance} instructorBalance=${instructorBalance} discount=${discountAmount} finalPrice=${finalPrice} earning=${earningAmount} promoUses=${updatedPromo?.currentUses}`,
      duration: Date.now() - t0,
    });
  } catch (e) {
    results.push({
      name: "FIXED promo enrollment: discounted debit + instructor earning, invariants hold",
      passed: false,
      detail: e instanceof Error ? e.message : String(e),
      duration: 0,
    });
  }

  // ─── Test 2: PERCENTAGE promo code — invariant holds ────
  try {
    const t0 = Date.now();
    await cleanState();

    await createWalletEntry({
      walletId: state.studentWalletId,
      amount: 2000,
      type: "TOP_UP",
      description: "Test credit",
      createdByUserId: ADMIN_ID,
      reason: "Test",
    });

    const promoCode = await db.promoCode.create({
      data: {
        code: "TESTPCT20",
        discountType: "PERCENTAGE",
        discountValue: 20,
        isActive: true,
        createdByUserId: ADMIN_ID,
      },
    });

    const discountAmount = calculateDiscount(state.paidCoursePrice, "PERCENTAGE", 20);
    const finalPrice = Math.max(0, state.paidCoursePrice - discountAmount);

    const result = await db.$transaction(async (tx) => {
      const w = await tx.wallet.findUnique({ where: { id: state.studentWalletId } });
      if (!w) throw new Error("Wallet not found");
      const currentBalance = Number(w.balance);
      if (currentBalance < finalPrice) throw new Error("INSUFFICIENT_BALANCE");
      const newBalance = currentBalance - finalPrice;
      const ledgerEntry = await tx.walletLedgerEntry.create({
        data: {
          walletId: state.studentWalletId,
          amount: -finalPrice,
          balanceAfter: newBalance,
          type: "ENROLLMENT_PURCHASE",
          referenceType: "Course",
          referenceId: state.paidCourseId,
          description: `Enrolled in: ${state.paidCourseTitle} (promo: TESTPCT20)`,
          createdByUserId: STUDENT_ID,
          reason: `Course purchase: ${state.paidCourseTitle}`,
        },
      });
      await tx.wallet.update({ where: { id: state.studentWalletId }, data: { balance: newBalance } });
      await tx.promoCode.update({ where: { id: promoCode.id }, data: { currentUses: { increment: 1 } } });
      const enrollment = await tx.enrollment.create({
        data: { userId: STUDENT_ID, courseId: state.paidCourseId, status: "ACTIVE", walletDebitEntryId: ledgerEntry.id },
      });
      return { enrollment, ledgerEntry };
    });

    const earningAmount = Math.round(finalPrice * (instructorEarningPercent / 100));
    const instructorWallet = await db.wallet.findUnique({ where: { userId: state.instructorUserId } });
    if (instructorWallet && earningAmount > 0) {
      await createWalletEntry({
        walletId: instructorWallet.id,
        amount: earningAmount,
        type: "INSTRUCTOR_EARNING",
        description: `Earning from enrollment`,
        referenceType: "Course",
        referenceId: state.paidCourseId,
        createdByUserId: STUDENT_ID,
        reason: `Instructor earning: ${instructorEarningPercent}% of ${finalPrice}`,
      });
    }

    const studentBalance = await getBalance(STUDENT_ID);
    const studentLedgerSum = await getLedgerSum(state.studentWalletId);
    const instructorBalance = await getBalance(state.instructorUserId);
    const instructorLedgerSum = await getLedgerSum(state.instructorWalletId);

    assert(studentBalance === studentLedgerSum, `Student invariant failed`);
    assert(studentBalance === 2000 - finalPrice, `Student balance wrong: ${studentBalance} vs ${2000 - finalPrice}`);
    assert(instructorBalance === instructorLedgerSum, `Instructor invariant failed`);

    results.push({
      name: "PERCENTAGE promo enrollment: discounted debit + instructor earning, invariants hold",
      passed: true,
      detail: `studentBalance=${studentBalance} instructorBalance=${instructorBalance} discount=${discountAmount} finalPrice=${finalPrice} earning=${earningAmount}`,
      duration: Date.now() - t0,
    });
  } catch (e) {
    results.push({
      name: "PERCENTAGE promo enrollment: discounted debit + instructor earning, invariants hold",
      passed: false,
      detail: e instanceof Error ? e.message : String(e),
      duration: 0,
    });
  }

  // ─── Test 3: Sponsored placement purchase — invariant holds ────
  try {
    const t0 = Date.now();
    await cleanState();

    // Credit instructor wallet
    await createWalletEntry({
      walletId: state.instructorWalletId,
      amount: 5000,
      type: "TOP_UP",
      description: "Test credit for instructor",
      createdByUserId: ADMIN_ID,
      reason: "Test",
    });

    // Fetch rate from rate card
    const rateCard = await db.sponsoredPlacementRate.findUnique({
      where: { sectionKey: "homepage_sponsored_rail" },
    });
    if (!rateCard) throw new Error("Rate card not found");
    const pricePerDay = Number(rateCard.pricePerDay);
    const days = 10;
    const totalCost = pricePerDay * days;

    const result = await db.$transaction(async (tx) => {
      const w = await tx.wallet.findUnique({ where: { id: state.instructorWalletId } });
      if (!w) throw new Error("Wallet not found");
      const currentBalance = Number(w.balance);
      if (currentBalance < totalCost) throw new Error("INSUFFICIENT_BALANCE");
      const newBalance = currentBalance - totalCost;
      const ledgerEntry = await tx.walletLedgerEntry.create({
        data: {
          walletId: state.instructorWalletId,
          amount: -totalCost,
          balanceAfter: newBalance,
          type: "SPONSORED_PLACEMENT",
          referenceType: "Course",
          referenceId: state.paidCourseId,
          description: `Sponsored placement: ${days} days in homepage_sponsored_rail`,
          createdByUserId: INSTRUCTOR_ID,
          reason: `Sponsored placement purchase: homepage_sponsored_rail x ${days} days`,
        },
      });
      await tx.wallet.update({ where: { id: state.instructorWalletId }, data: { balance: newBalance } });
      const now = new Date();
      const endDate = new Date(now);
      endDate.setDate(endDate.getDate() + days);
      const placement = await tx.sponsoredPlacement.create({
        data: {
          courseId: state.paidCourseId,
          homepageSection: "homepage_sponsored_rail",
          startDate: now,
          endDate,
          costEntryId: ledgerEntry.id,
        },
      });
      return { placement, ledgerEntry };
    });

    const instructorBalance = await getBalance(state.instructorUserId);
    const instructorLedgerSum = await getLedgerSum(state.instructorWalletId);

    assert(instructorBalance === instructorLedgerSum, `Instructor invariant failed`);
    assert(instructorBalance === 5000 - totalCost, `Instructor balance wrong: ${instructorBalance} vs ${5000 - totalCost}`);
    assert(result.placement.homepageSection === "homepage_sponsored_rail", "Section mismatch");

    await createAuditLog({
      actorUserId: INSTRUCTOR_ID,
      action: "sponsored.purchase",
      targetType: "SponsoredPlacement",
      targetId: result.placement.id,
      details: { courseId: state.paidCourseId, days, pricePerDay, totalCost, ledgerEntryId: result.ledgerEntry.id },
    });

    results.push({
      name: "Sponsored placement purchase: rate card priced, wallet debited, invariant holds",
      passed: true,
      detail: `instructorBalance=${instructorBalance} ledgerSum=${instructorLedgerSum} totalCost=${totalCost} pricePerDay=${pricePerDay} days=${days}`,
      duration: Date.now() - t0,
    });
  } catch (e) {
    results.push({
      name: "Sponsored placement purchase: rate card priced, wallet debited, invariant holds",
      passed: false,
      detail: e instanceof Error ? e.message : String(e),
      duration: 0,
    });
  }

  // ─── Test 4: Payout request + approve — invariant holds ────
  try {
    const t0 = Date.now();
    await cleanState();

    // Credit instructor wallet
    await createWalletEntry({
      walletId: state.instructorWalletId,
      amount: 3000,
      type: "TOP_UP",
      description: "Test credit",
      createdByUserId: ADMIN_ID,
      reason: "Test",
    });

    const minPayout = await getNumberSetting("min_payout_amount_egp", 500);
    const payoutAmount = 800;
    assert(payoutAmount >= minPayout, `Payout ${payoutAmount} < min ${minPayout}`);

    const slaDays = await getNumberSetting("payout_sla_days", 7);
    const dueBy = new Date();
    dueBy.setDate(dueBy.getDate() + slaDays);

    // Create payout request
    const payoutRequest = await db.payoutRequest.create({
      data: {
        userId: INSTRUCTOR_ID,
        walletId: state.instructorWalletId,
        amount: payoutAmount,
        paymentMethod: "BANK_TRANSFER",
        paymentDetails: "Test bank account",
        status: "PENDING_APPROVAL",
        dueBy,
      },
    });

    // Admin approves — debit wallet
    const debitEntry = await createWalletEntry({
      walletId: state.instructorWalletId,
      amount: -payoutAmount,
      type: "PAYOUT",
      description: "Payout processed",
      referenceType: "PayoutRequest",
      referenceId: payoutRequest.id,
      createdByUserId: ADMIN_ID,
      reason: "Payout approved",
    });

    await db.payoutRequest.update({
      where: { id: payoutRequest.id },
      data: { status: "APPROVED", reviewedByUserId: ADMIN_ID, reviewedAt: new Date() },
    });

    const instructorBalance = await getBalance(state.instructorUserId);
    const instructorLedgerSum = await getLedgerSum(state.instructorWalletId);

    assert(instructorBalance === instructorLedgerSum, `Instructor invariant failed`);
    assert(instructorBalance === 3000 - payoutAmount, `Instructor balance wrong: ${instructorBalance} vs ${3000 - payoutAmount}`);

    const updatedPayout = await db.payoutRequest.findUnique({ where: { id: payoutRequest.id } });
    assert(updatedPayout?.status === "APPROVED", `Payout status: ${updatedPayout?.status}`);

    results.push({
      name: "Payout request + approve: wallet debited, invariant holds, SLA dueBy set",
      passed: true,
      detail: `instructorBalance=${instructorBalance} ledgerSum=${instructorLedgerSum} payoutAmount=${payoutAmount} dueBy=${dueBy.toISOString()}`,
      duration: Date.now() - t0,
    });
  } catch (e) {
    results.push({
      name: "Payout request + approve: wallet debited, invariant holds, SLA dueBy set",
      passed: false,
      detail: e instanceof Error ? e.message : String(e),
      duration: 0,
    });
  }

  // ─── Test 5: Stress — mixed operations, invariant holds ────
  try {
    const t0 = Date.now();
    await cleanState();

    // Credit student and instructor wallets
    await createWalletEntry({
      walletId: state.studentWalletId,
      amount: 5000,
      type: "TOP_UP",
      description: "Stress credit",
      createdByUserId: ADMIN_ID,
      reason: "Stress",
    });
    await createWalletEntry({
      walletId: state.instructorWalletId,
      amount: 2000,
      type: "TOP_UP",
      description: "Stress credit",
      createdByUserId: ADMIN_ID,
      reason: "Stress",
    });

    const rateCard = await db.sponsoredPlacementRate.findUnique({
      where: { sectionKey: "homepage_sponsored_rail" },
    });
    const pricePerDay = Number(rateCard!.pricePerDay);

    // 1. Enroll at full price
    const fullPrice = state.paidCoursePrice;
    await db.$transaction(async (tx) => {
      const w = await tx.wallet.findUnique({ where: { id: state.studentWalletId } });
      if (!w) throw new Error("Wallet not found");
      const newBal = Number(w.balance) - fullPrice;
      await tx.walletLedgerEntry.create({
        data: {
          walletId: state.studentWalletId, amount: -fullPrice, balanceAfter: newBal,
          type: "ENROLLMENT_PURCHASE", referenceType: "Course", referenceId: state.paidCourseId,
          description: "Enrolled", createdByUserId: STUDENT_ID, reason: "Course",
        },
      });
      await tx.wallet.update({ where: { id: state.studentWalletId }, data: { balance: newBal } });
      await tx.enrollment.create({
        data: { userId: STUDENT_ID, courseId: state.paidCourseId, status: "ACTIVE" },
      });
    });

    // 2. Purchase sponsored placement (5 days)
    const placementCost = pricePerDay * 5;
    await db.$transaction(async (tx) => {
      const w = await tx.wallet.findUnique({ where: { id: state.instructorWalletId } });
      if (!w) throw new Error("Wallet not found");
      const newBal = Number(w.balance) - placementCost;
      await tx.walletLedgerEntry.create({
        data: {
          walletId: state.instructorWalletId, amount: -placementCost, balanceAfter: newBal,
          type: "SPONSORED_PLACEMENT", referenceType: "Course", referenceId: state.paidCourseId,
          description: "Sponsored", createdByUserId: INSTRUCTOR_ID, reason: "Placement",
        },
      });
      await tx.wallet.update({ where: { id: state.instructorWalletId }, data: { balance: newBal } });
      const now = new Date();
      const endDate = new Date(now); endDate.setDate(endDate.getDate() + 5);
      await tx.sponsoredPlacement.create({
        data: {
          courseId: state.paidCourseId, homepageSection: "homepage_sponsored_rail",
          startDate: now, endDate, costEntryId: "stress-test",
        },
      });
    });

    // 3. Payout request + approve
    const payoutAmt = 500;
    await db.payoutRequest.create({
      data: {
        userId: INSTRUCTOR_ID, walletId: state.instructorWalletId, amount: payoutAmt,
        paymentMethod: "BANK_TRANSFER", paymentDetails: "Test", status: "PENDING_APPROVAL",
      },
    });
    await createWalletEntry({
      walletId: state.instructorWalletId, amount: -payoutAmt, type: "PAYOUT",
      description: "Payout", referenceType: "PayoutRequest", referenceId: "stress-test",
      createdByUserId: ADMIN_ID, reason: "Approved",
    });
    await db.payoutRequest.updateMany({
      where: { userId: INSTRUCTOR_ID, status: "PENDING_APPROVAL" },
      data: { status: "APPROVED", reviewedByUserId: ADMIN_ID, reviewedAt: new Date() },
    });

    // 4. Instructor earning from the enrollment
    const earningAmount = Math.round(fullPrice * (instructorEarningPercent / 100));
    await createWalletEntry({
      walletId: state.instructorWalletId, amount: earningAmount, type: "INSTRUCTOR_EARNING",
      description: "Earning", referenceType: "Course", referenceId: state.paidCourseId,
      createdByUserId: STUDENT_ID, reason: "Earning",
    });

    // Verify all invariants
    const sBal = await getBalance(STUDENT_ID);
    const sLedger = await getLedgerSum(state.studentWalletId);
    const iBal = await getBalance(INSTRUCTOR_ID);
    const iLedger = await getLedgerSum(state.instructorWalletId);

    assert(sBal === sLedger, `Student invariant: ${sBal} !== ${sLedger}`);
    assert(iBal === iLedger, `Instructor invariant: ${iBal} !== ${iLedger}`);
    assert(sBal === 5000 - fullPrice, `Student balance wrong: ${sBal}`);
    assert(iBal === 2000 - placementCost - payoutAmt + earningAmount, `Instructor balance wrong: ${iBal}`);

    const sEntries = await db.walletLedgerEntry.count({ where: { walletId: state.studentWalletId } });
    const iEntries = await db.walletLedgerEntry.count({ where: { walletId: state.instructorWalletId } });

    results.push({
      name: "Stress test: mixed operations (enroll, sponsored, payout, earning), invariants hold",
      passed: true,
      detail: `student=${sBal}/${sLedger}/${sEntries}E instructor=${iBal}/${iLedger}/${iEntries}E earning=${earningAmount} placement=${placementCost} payout=${payoutAmt}`,
      duration: Date.now() - t0,
    });
  } catch (e) {
    results.push({
      name: "Stress test: mixed operations (enroll, sponsored, payout, earning), invariants hold",
      passed: false,
      detail: e instanceof Error ? e.message : String(e),
      duration: 0,
    });
  }

  // Cleanup
  await cleanState();

  return results;
}
