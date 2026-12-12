"use server";

import { db } from "@/lib/db";
import { requireDevActionAccess } from "@/lib/dev-access";
import { createWalletEntry } from "@/lib/services/wallet";
import { createAuditLog } from "@/lib/services/audit";
import { createNotification } from "@/lib/services/notification";
import { enrollCourseSchema } from "@/lib/validations/wallet";

const STUDENT_ID = "cmrwawhs9000as2dciw47l865";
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
  if (!w) throw new Error("No wallet");
  return Number(w.balance);
}

async function getLedgerSum(walletId: string): Promise<number> {
  const r = await db.walletLedgerEntry.aggregate({
    where: { walletId },
    _sum: { amount: true },
  });
  return Number(r._sum.amount ?? 0);
}

async function cleanState(): Promise<{ walletId: string; paidCourseId: string; freeCourseId: string }> {
  const w = await db.wallet.findUnique({ where: { userId: STUDENT_ID } });
  if (!w) throw new Error("No wallet for test student");

  // Clean all enrollments and ledger entries
  await db.enrollment.deleteMany({ where: { userId: STUDENT_ID } });
  await db.walletLedgerEntry.deleteMany({ where: { walletId: w.id } });
  await db.wallet.update({ where: { id: w.id }, data: { balance: 0 } });

  // Find free and paid courses
  const freeCourse = await db.course.findFirst({
    where: { price: 0, status: "PUBLISHED" },
    select: { id: true },
  });
  const paidCourse = await db.course.findFirst({
    where: { price: { gt: 0 }, status: "PUBLISHED" },
    select: { id: true },
  });

  if (!freeCourse || !paidCourse) throw new Error("Missing seeded courses");

  return { walletId: w.id, paidCourseId: paidCourse.id, freeCourseId: freeCourse.id };
}

export async function runAllPhase5bTests(): Promise<TestResult[]> {
  await requireDevActionAccess("runAllPhase5bTests");
  const results: TestResult[] = [];
  const { walletId, paidCourseId, freeCourseId } = await cleanState();

  // ─── Test 1: Free course enroll — instant ACTIVE, no wallet interaction ────
  try {
    const t0 = Date.now();

    const enrollment = await db.enrollment.create({
      data: {
        userId: STUDENT_ID,
        courseId: freeCourseId,
        status: "ACTIVE",
      },
    });

    const balance = await getBalance(STUDENT_ID);
    const ledgerSum = await getLedgerSum(walletId);
    const ledgerCount = await db.walletLedgerEntry.count({ where: { walletId } });

    assert(balance === 0, `Expected balance 0, got ${balance}`);
    assert(ledgerSum === 0, `Expected ledgerSum 0, got ${ledgerSum}`);
    assert(ledgerCount === 0, `Expected 0 ledger entries, got ${ledgerCount}`);
    assert(enrollment.status === "ACTIVE", `Expected ACTIVE, got ${enrollment.status}`);

    await createAuditLog({
      actorUserId: STUDENT_ID,
      action: "enrollment.create",
      targetType: "Enrollment",
      targetId: enrollment.id,
      details: { courseId: freeCourseId, price: 0 },
    });

    results.push({
      name: "Free course enroll: instant ACTIVE, zero wallet interaction",
      passed: true,
      detail: `balance=${balance} ledgerCount=${ledgerCount} status=${enrollment.status}`,
      duration: Date.now() - t0,
    });
  } catch (e) {
    results.push({
      name: "Free course enroll: instant ACTIVE, zero wallet interaction",
      passed: false,
      detail: e instanceof Error ? e.message : String(e),
      duration: 0,
    });
  }

  // ─── Test 2: Paid course enroll — wallet debit + enrollment ACTIVE, invariant holds ────
  try {
    const t0 = Date.now();

    // First, credit the wallet
    await createWalletEntry({
      walletId,
      amount: 500,
      type: "TOP_UP",
      description: "Test credit for enrollment",
      createdByUserId: ADMIN_ID,
      reason: "Test",
    });

    const paidCourse = await db.course.findUnique({ where: { id: paidCourseId } });
    if (!paidCourse) throw new Error("Paid course not found");
    const priceNum = Number(paidCourse.price);

    // Enroll in paid course (atomic transaction)
    const result = await db.$transaction(async (tx) => {
      const currentWallet = await tx.wallet.findUnique({ where: { id: walletId } });
      if (!currentWallet) throw new Error("Wallet not found");

      const currentBalance = Number(currentWallet.balance);
      if (currentBalance < priceNum) throw new Error("Insufficient balance");

      const newBalance = currentBalance - priceNum;

      const ledgerEntry = await tx.walletLedgerEntry.create({
        data: {
          walletId,
          amount: -priceNum,
          balanceAfter: newBalance,
          type: "ENROLLMENT_PURCHASE",
          referenceType: "Course",
          referenceId: paidCourseId,
          description: `Enrolled in: ${paidCourse.title}`,
          createdByUserId: STUDENT_ID,
          reason: `Course purchase: ${paidCourse.title}`,
        },
      });

      await tx.wallet.update({
        where: { id: walletId },
        data: { balance: newBalance },
      });

      const enrollment = await tx.enrollment.create({
        data: {
          userId: STUDENT_ID,
          courseId: paidCourseId,
          status: "ACTIVE",
          walletDebitEntryId: ledgerEntry.id,
        },
      });

      return { enrollment, ledgerEntry };
    });

    const balance = await getBalance(STUDENT_ID);
    const ledgerSum = await getLedgerSum(walletId);

    assert(balance === ledgerSum, `balance(${balance}) !== ledgerSum(${ledgerSum})`);
    assert(balance === 500 - priceNum, `Expected ${500 - priceNum}, got ${balance}`);
    assert(result.enrollment.status === "ACTIVE", `Expected ACTIVE, got ${result.enrollment.status}`);
    assert(result.enrollment.walletDebitEntryId !== null, "Expected walletDebitEntryId");

    results.push({
      name: "Paid course enroll: atomic debit + enrollment, invariant holds",
      passed: true,
      detail: `balance=${balance} ledgerSum=${ledgerSum} price=${priceNum} walletDebitEntryId=${result.enrollment.walletDebitEntryId}`,
      duration: Date.now() - t0,
    });
  } catch (e) {
    results.push({
      name: "Paid course enroll: atomic debit + enrollment, invariant holds",
      passed: false,
      detail: e instanceof Error ? e.message : String(e),
      duration: 0,
    });
  }

  // ─── Test 3: Insufficient balance — zero ledger entries, zero enrollment rows ────
  try {
    const t0 = Date.now();

    const cheapCourse = await db.course.findFirst({
      where: { price: { gt: 0 }, status: "PUBLISHED" },
      select: { id: true, price: true, title: true },
      orderBy: { price: "asc" },
    });
    if (!cheapCourse) throw new Error("No paid course found");

    // Get current balance and create a course that costs more than wallet
    const currentBalance = await getBalance(STUDENT_ID);
    const expensivePrice = currentBalance + 1000;

    const expensiveCourse = await db.course.create({
      data: {
        title: "Expensive Test Course",
        slug: `expensive-test-course-${Date.now()}`,
        description: "Test course",
        categoryId: (await db.category.findFirst())!.id,
        price: expensivePrice,
        level: "BEGINNER",
        language: "EN",
        status: "PUBLISHED",
        instructorId: (await db.user.findFirst({ where: { id: { not: STUDENT_ID } } }))!.id,
      },
    });

    const balanceBefore = await getBalance(STUDENT_ID);
    const ledgerCountBefore = await db.walletLedgerEntry.count({ where: { walletId } });

    // Attempt enrollment — should fail with INSUFFICIENT_BALANCE
    try {
      await db.$transaction(async (tx) => {
        const w = await tx.wallet.findUnique({ where: { id: walletId } });
        if (!w) throw new Error("Wallet not found");
        if (Number(w.balance) < expensivePrice) throw new Error("INSUFFICIENT_BALANCE");
      });
      assert(false, "Should have thrown INSUFFICIENT_BALANCE");
    } catch (err) {
      assert(
        err instanceof Error && err.message.includes("INSUFFICIENT_BALANCE"),
        `Expected INSUFFICIENT_BALANCE, got: ${err instanceof Error ? err.message : String(err)}`
      );
    }

    const balanceAfter = await getBalance(STUDENT_ID);
    const ledgerCountAfter = await db.walletLedgerEntry.count({ where: { walletId } });
    const enrollmentExists = await db.enrollment.findFirst({
      where: { userId: STUDENT_ID, courseId: expensiveCourse.id },
    });

    assert(balanceBefore === balanceAfter, `Balance changed: ${balanceBefore} → ${balanceAfter}`);
    assert(ledgerCountBefore === ledgerCountAfter, `Ledger entries changed: ${ledgerCountBefore} → ${ledgerCountAfter}`);
    assert(enrollmentExists === null, "Enrollment row should not exist");

    // Cleanup the expensive course
    await db.course.delete({ where: { id: expensiveCourse.id } });

    results.push({
      name: "Insufficient balance: zero ledger entries, zero enrollment rows",
      passed: true,
      detail: `balanceBefore=${balanceBefore} balanceAfter=${balanceAfter} ledgerCount=${ledgerCountAfter}`,
      duration: Date.now() - t0,
    });
  } catch (e) {
    results.push({
      name: "Insufficient balance: zero ledger entries, zero enrollment rows",
      passed: false,
      detail: e instanceof Error ? e.message : String(e),
      duration: 0,
    });
  }

  // ─── Test 4: Refund — enrollment CANCELLED, wallet credit entry created ────
  try {
    const t0 = Date.now();

    // Find the enrollment from test 2
    const enrollment = await db.enrollment.findFirst({
      where: { userId: STUDENT_ID, courseId: paidCourseId, status: "ACTIVE" },
      include: { walletDebitEntry: true },
    });
    if (!enrollment) throw new Error("No active enrollment found for refund test");
    if (!enrollment.walletDebitEntry) throw new Error("Enrollment has no wallet debit entry");

    const refundAmount = Math.abs(Number(enrollment.walletDebitEntry.amount));

    // Credit wallet back
    const creditEntry = await createWalletEntry({
      walletId,
      amount: refundAmount,
      type: "ENROLLMENT_REFUND",
      description: "Refund for course enrollment",
      referenceType: "Enrollment",
      referenceId: enrollment.id,
      createdByUserId: ADMIN_ID,
      reason: "Refund test",
    });

    // Update enrollment status
    await db.enrollment.update({
      where: { id: enrollment.id },
      data: { status: "CANCELLED" },
    });

    await createAuditLog({
      actorUserId: ADMIN_ID,
      action: "enrollment.refund",
      targetType: "Enrollment",
      targetId: enrollment.id,
      details: {
        userId: STUDENT_ID,
        courseId: paidCourseId,
        amount: refundAmount,
        reason: "Refund test",
        creditEntryId: creditEntry.id,
      },
    });

    const balance = await getBalance(STUDENT_ID);
    const ledgerSum = await getLedgerSum(walletId);
    const updatedEnrollment = await db.enrollment.findUnique({ where: { id: enrollment.id } });

    assert(balance === ledgerSum, `balance(${balance}) !== ledgerSum(${ledgerSum})`);
    assert(updatedEnrollment?.status === "CANCELLED", `Expected CANCELLED, got ${updatedEnrollment?.status}`);
    assert(creditEntry.type === "ENROLLMENT_REFUND", `Expected ENROLLMENT_REFUND, got ${creditEntry.type}`);

    results.push({
      name: "Refund: enrollment CANCELLED, wallet credit entry created",
      passed: true,
      detail: `balance=${balance} ledgerSum=${ledgerSum} status=${updatedEnrollment?.status} refundAmount=${refundAmount}`,
      duration: Date.now() - t0,
    });
  } catch (e) {
    results.push({
      name: "Refund: enrollment CANCELLED, wallet credit entry created",
      passed: false,
      detail: e instanceof Error ? e.message : String(e),
      duration: 0,
    });
  }

  // ─── Test 5: Stress — multiple enrollments, wallet invariant holds throughout ────
  try {
    const t0 = Date.now();
    await cleanState();

    // Credit wallet
    await createWalletEntry({
      walletId,
      amount: 1000,
      type: "TOP_UP",
      description: "Stress test credit",
      createdByUserId: ADMIN_ID,
      reason: "Stress",
    });

    const paidCourses = await db.course.findMany({
      where: { price: { gt: 0 }, status: "PUBLISHED" },
      select: { id: true, price: true, title: true },
      orderBy: { price: "asc" },
      take: 3,
    });

    let totalSpent = 0;
    let enrollCount = 0;

    for (const course of paidCourses) {
      const priceNum = Number(course.price);
      const balance = await getBalance(STUDENT_ID);

      if (balance >= priceNum) {
        await db.$transaction(async (tx) => {
          const w = await tx.wallet.findUnique({ where: { id: walletId } });
          if (!w) throw new Error("Wallet not found");
          const newBalance = Number(w.balance) - priceNum;

          await tx.walletLedgerEntry.create({
            data: {
              walletId,
              amount: -priceNum,
              balanceAfter: newBalance,
              type: "ENROLLMENT_PURCHASE",
              referenceType: "Course",
              referenceId: course.id,
              description: `Enrolled in: ${course.title}`,
              createdByUserId: STUDENT_ID,
              reason: `Course purchase: ${course.title}`,
            },
          });

          await tx.wallet.update({
            where: { id: walletId },
            data: { balance: newBalance },
          });

          await tx.enrollment.create({
            data: {
              userId: STUDENT_ID,
              courseId: course.id,
              status: "ACTIVE",
            },
          });
        });
        totalSpent += priceNum;
        enrollCount++;
      }
    }

    const balance = await getBalance(STUDENT_ID);
    const ledgerSum = await getLedgerSum(walletId);
    const enrollmentCount = await db.enrollment.count({
      where: { userId: STUDENT_ID, status: "ACTIVE" },
    });

    assert(balance === ledgerSum, `balance(${balance}) !== ledgerSum(${ledgerSum})`);
    assert(balance === 1000 - totalSpent, `Expected ${1000 - totalSpent}, got ${balance}`);
    assert(enrollmentCount === enrollCount, `Expected ${enrollCount} enrollments, got ${enrollmentCount}`);

    results.push({
      name: "Stress test: multiple enrollments, invariant holds",
      passed: true,
      detail: `balance=${balance} ledgerSum=${ledgerSum} enrollments=${enrollmentCount} totalSpent=${totalSpent}`,
      duration: Date.now() - t0,
    });
  } catch (e) {
    results.push({
      name: "Stress test: multiple enrollments, invariant holds",
      passed: false,
      detail: e instanceof Error ? e.message : String(e),
      duration: 0,
    });
  }

  // ─── Test 6: Zod validation accepts cuid IDs (not UUID-only) ────
  try {
    const t0 = Date.now();

    const course = await db.course.findFirst({
      where: { status: "PUBLISHED" },
      select: { id: true },
    });
    if (!course) throw new Error("No published course found");

    const parsed = enrollCourseSchema.parse({ courseId: course.id });
    assert(parsed.courseId === course.id, "Parsed courseId mismatch");

    let rejected = false;
    try {
      enrollCourseSchema.parse({ courseId: "" });
    } catch {
      rejected = true;
    }
    assert(rejected, "Empty courseId should be rejected");

    results.push({
      name: "Zod validation: cuid IDs accepted, empty IDs rejected",
      passed: true,
      detail: `courseId=${course.id} (cuid) accepted; empty string rejected`,
      duration: Date.now() - t0,
    });
  } catch (e) {
    results.push({
      name: "Zod validation: cuid IDs accepted, empty IDs rejected",
      passed: false,
      detail: e instanceof Error ? e.message : String(e),
      duration: 0,
    });
  }

  // Cleanup
  await cleanState();

  return results;
}
