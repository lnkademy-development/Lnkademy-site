"use server";

import { calculatePromoPackagePrice, getActiveValidityTiers, getPricingSettings } from "@/lib/services/promo-pricing";
import { resolveCommissionRate, resolveTransactionCommission } from "@/lib/services/commission";
import {
  createWalletEntry,
  getWalletBalance,
  getWithdrawableBalance,
  assertSufficientWithdrawableBalance,
  settleCourseCommission,
  verifyWalletBalance,
} from "@/lib/services/wallet";
import { db } from "@/lib/db";
import { requireDevActionAccess } from "@/lib/dev-access";

interface TestResult {
  name: string;
  status: "PASS" | "FAIL";
  detail: string;
}

export async function runFinancialPolicyTests(): Promise<TestResult[]> {
  await requireDevActionAccess("runFinancialPolicyTests");
  const results: TestResult[] = [];

  // Test 1: 4-hour course, 100 students, 1 month → 400 EGP
  try {
    const tiers = await getActiveValidityTiers();
    const oneMonth = tiers.find(t => t.months === 1);
    if (!oneMonth) throw new Error("1-month tier not found");

    const result = await calculatePromoPackagePrice({
      courseHours: 4,
      studentCount: 100,
      validityTierId: oneMonth.id,
    });

    const pass = result.packagePrice === 400;
    results.push({
      name: "Promo pricing: 4hr × 100 students × 1 month = 400 EGP",
      status: pass ? "PASS" : "FAIL",
      detail: pass ? `packagePrice=${result.packagePrice}` : `expected 400, got ${result.packagePrice}`,
    });
  } catch (e) {
    results.push({ name: "Promo pricing: 4hr × 100 students × 1 month", status: "FAIL", detail: String(e) });
  }

  // Test 2: 4-hour course, 100 students, 3 months → 500 EGP
  try {
    const tiers = await getActiveValidityTiers();
    const threeMonth = tiers.find(t => t.months === 3);
    if (!threeMonth) throw new Error("3-month tier not found");

    const result = await calculatePromoPackagePrice({
      courseHours: 4,
      studentCount: 100,
      validityTierId: threeMonth.id,
    });

    const pass = result.packagePrice === 500;
    results.push({
      name: "Promo pricing: 4hr × 100 students × 3 months = 500 EGP",
      status: pass ? "PASS" : "FAIL",
      detail: pass ? `packagePrice=${result.packagePrice}` : `expected 500, got ${result.packagePrice}`,
    });
  } catch (e) {
    results.push({ name: "Promo pricing: 4hr × 100 students × 3 months", status: "FAIL", detail: String(e) });
  }

  // Test 3: 4-hour course, 100 students, 12 months → 800 EGP
  try {
    const tiers = await getActiveValidityTiers();
    const twelveMonth = tiers.find(t => t.months === 12);
    if (!twelveMonth) throw new Error("12-month tier not found");

    const result = await calculatePromoPackagePrice({
      courseHours: 4,
      studentCount: 100,
      validityTierId: twelveMonth.id,
    });

    const pass = result.packagePrice === 800;
    results.push({
      name: "Promo pricing: 4hr × 100 students × 12 months = 800 EGP",
      status: pass ? "PASS" : "FAIL",
      detail: pass ? `packagePrice=${result.packagePrice}` : `expected 800, got ${result.packagePrice}`,
    });
  } catch (e) {
    results.push({ name: "Promo pricing: 4hr × 100 students × 12 months", status: "FAIL", detail: String(e) });
  }

  // Test 4: Custom tier — 2 weeks (0.5 months, multiplier 0.75) → 300 EGP
  try {
    const tiers = await getActiveValidityTiers();
    const customTier = tiers.find(t => t.months === 0.5);
    if (!customTier) throw new Error("Custom 2-week tier not found");

    const result = await calculatePromoPackagePrice({
      courseHours: 4,
      studentCount: 100,
      validityTierId: customTier.id,
    });

    const pass = result.packagePrice === 300;
    results.push({
      name: "Promo pricing: 4hr × 100 students × custom 2-week (×0.75) = 300 EGP",
      status: pass ? "PASS" : "FAIL",
      detail: pass ? `packagePrice=${result.packagePrice}` : `expected 300, got ${result.packagePrice}`,
    });
  } catch (e) {
    results.push({ name: "Promo pricing: custom tier test", status: "FAIL", detail: String(e) });
  }

  // Test 5: Pricing settings read from DB (not hardcoded)
  try {
    const settings = await getPricingSettings();
    const pass = Number(settings.baseFee) === 2 && Number(settings.perHourFee) === 0.5;
    results.push({
      name: "Pricing settings read from DB (baseFee=2, perHourFee=0.5)",
      status: pass ? "PASS" : "FAIL",
      detail: `baseFee=${settings.baseFee}, perHourFee=${settings.perHourFee}`,
    });
  } catch (e) {
    results.push({ name: "Pricing settings from DB", status: "FAIL", detail: String(e) });
  }

  // Test 6: Validity tiers are dynamic (5 tiers seeded, not hardcoded 4)
  try {
    const tiers = await getActiveValidityTiers();
    const pass = tiers.length >= 5;
    results.push({
      name: `Validity tiers dynamic (${tiers.length} tiers including custom)`,
      status: pass ? "PASS" : "FAIL",
      detail: `tiers: ${tiers.map(t => t.label).join(", ")}`,
    });
  } catch (e) {
    results.push({ name: "Validity tiers dynamic", status: "FAIL", detail: String(e) });
  }

  // Test 7: Commission GLOBAL default (30%)
  try {
    const rate = await resolveCommissionRate("GLOBAL");
    const pass = rate.rate === 0.3;
    results.push({
      name: "Commission: GLOBAL rate = 30%",
      status: pass ? "PASS" : "FAIL",
      detail: `rate=${rate.rate}`,
    });
  } catch (e) {
    results.push({ name: "Commission GLOBAL rate", status: "FAIL", detail: String(e) });
  }

  // Test 8: Commission REFERRAL rate (15%)
  try {
    const rate = await resolveCommissionRate("REFERRAL");
    const pass = rate.rate === 0.15;
    results.push({
      name: "Commission: REFERRAL rate = 15%",
      status: pass ? "PASS" : "FAIL",
      detail: `rate=${rate.rate}`,
    });
  } catch (e) {
    results.push({ name: "Commission REFERRAL rate", status: "FAIL", detail: String(e) });
  }

  // Test 9: Transaction commission precedence — no instructor override → falls to GLOBAL
  try {
    const result = await resolveTransactionCommission("nonexistent-instructor-id", false);
    const pass = result.scope === "GLOBAL" && result.rate === 0.3;
    results.push({
      name: "Commission precedence: no instructor override → GLOBAL",
      status: pass ? "PASS" : "FAIL",
      detail: `scope=${result.scope}, rate=${result.rate}`,
    });
  } catch (e) {
    results.push({ name: "Commission precedence test", status: "FAIL", detail: String(e) });
  }

  // Test 10: Historical correctness — query before rule creation should throw
  try {
    const pastDate = new Date("2026-01-01");
    await resolveCommissionRate("GLOBAL", undefined, pastDate);
    results.push({
      name: "Commission historical: past-date query should throw",
      status: "FAIL",
      detail: "Expected error but got a result",
    });
  } catch {
    results.push({
      name: "Commission historical: past-date query throws error",
      status: "PASS",
      detail: "Correctly threw for date before any rule was effective",
    });
  }

  // ─── Wallet policy (Prompt 4) — live fixtures, cleaned up ───
  const stamp = Date.now();
  let policyStudentId: string | null = null;
  let policyInstructorId: string | null = null;
  let policyEnrollmentId: string | null = null;
  let policyPlatformEntryIds: string[] = [];

  // Test 11: Admin-granted credit is NOT withdrawable; invariant holds
  try {
    const student = await db.user.create({
      data: {
        email: `wallet-policy-${stamp}@test.local`,
        name: "Wallet Policy Student",
        username: `wallet-policy-${stamp}`,
        emailVerified: true,
        locale: "en",
      },
    });
    policyStudentId = student.id;
    const wallet = await db.wallet.create({ data: { userId: student.id, balance: 0, currency: "EGP" } });

    await createWalletEntry({ walletId: wallet.id, amount: 100, type: "TOP_UP", description: "test deposit", createdByUserId: student.id });
    await createWalletEntry({ walletId: wallet.id, amount: 200, type: "ADMIN_ADJUSTMENT", description: "test admin grant", createdByUserId: student.id });

    const balance = await getWalletBalance(wallet.id);
    const withdrawable = await getWithdrawableBalance(wallet.id);
    const invariant = await verifyWalletBalance(wallet.id);
    const pass = balance === 300 && withdrawable === 100 && invariant;
    results.push({
      name: "Wallet: admin grant non-withdrawable, sum===balance (balance 300, withdrawable 100)",
      status: pass ? "PASS" : "FAIL",
      detail: `balance=${balance}, withdrawable=${withdrawable}, invariant=${invariant}`,
    });
  } catch (e) {
    results.push({ name: "Wallet: admin grant non-withdrawable", status: "FAIL", detail: String(e) });
  }

  // Test 12: Withdrawable is min(total, self-funded) — spending/top-ups respected
  try {
    const wallet = await db.wallet.findUnique({ where: { userId: policyStudentId! } });
    if (!wallet) throw new Error("student wallet missing");

    await createWalletEntry({ walletId: wallet.id, amount: -150, type: "ENROLLMENT_PURCHASE", description: "test spend", createdByUserId: policyStudentId! });
    const afterSpend = await getWithdrawableBalance(wallet.id);

    await createWalletEntry({ walletId: wallet.id, amount: 100, type: "TOP_UP", description: "test deposit 2", createdByUserId: policyStudentId! });
    const afterTopUp = await getWithdrawableBalance(wallet.id);
    const invariant = await verifyWalletBalance(wallet.id);

    const pass = afterSpend === 100 && afterTopUp === 200 && invariant;
    results.push({
      name: "Wallet: withdrawable = min(balance, self-funded) across spend + top-up",
      status: pass ? "PASS" : "FAIL",
      detail: `afterSpend=${afterSpend}, afterTopUp=${afterTopUp}, invariant=${invariant}`,
    });
  } catch (e) {
    results.push({ name: "Wallet: withdrawable min() rule", status: "FAIL", detail: String(e) });
  }

  // Test 13: Commission settlement is atomic — earning + platform commission + record
  try {
    const instructor = await db.user.create({
      data: {
        email: `wallet-instr-${stamp}@test.local`,
        name: "Wallet Policy Instructor",
        username: `wallet-instr-${stamp}`,
        emailVerified: true,
        locale: "en",
      },
    });
    policyInstructorId = instructor.id;
    const instructorWallet = await db.wallet.create({ data: { userId: instructor.id, balance: 0, currency: "EGP" } });

    const course = await db.course.findFirst({ where: { status: "PUBLISHED" }, select: { id: true } });
    if (!course) throw new Error("no published course for fixture enrollment");
    const enrollment = await db.enrollment.create({
      data: { userId: policyStudentId!, courseId: course.id, status: "ACTIVE" },
    });
    policyEnrollmentId = enrollment.id;

    const settled = await settleCourseCommission({
      instructorWalletId: instructorWallet.id,
      instructorUserId: instructor.id,
      enrollmentId: enrollment.id,
      courseTitle: "Fixture Course",
      grossAmount: 1000,
      commissionRate: 0.3,
      createdByUserId: instructor.id,
    });
    if (!settled) throw new Error("settleCourseCommission returned null");
    if (settled.platformEntry) policyPlatformEntryIds.push(settled.platformEntry.id);

    const record = await db.commissionSettlement.findUnique({ where: { enrollmentId: enrollment.id } });
    const instructorBalance = await getWalletBalance(instructorWallet.id);
    const instructorInvariant = await verifyWalletBalance(instructorWallet.id);

    const platformEntry = settled.platformEntry
      ? await db.walletLedgerEntry.findUnique({ where: { id: settled.platformEntry.id } })
      : null;
    const instructorEntry = settled.instructorEntry
      ? await db.walletLedgerEntry.findUnique({ where: { id: settled.instructorEntry.id } })
      : null;

    const pass =
      !!record &&
      Number(record.grossAmount) === 1000 &&
      Number(record.commissionAmount) === 300 &&
      Number(record.netAmount) === 700 &&
      Number(record.grossAmount) === Number(record.commissionAmount) + Number(record.netAmount) &&
      instructorBalance === 700 &&
      instructorInvariant &&
      Number(instructorEntry?.amount) === 700 &&
      Number(platformEntry?.amount) === 300 &&
      !!settled.instructorEntry &&
      !!settled.platformEntry;

    results.push({
      name: "Commission: atomic settlement (instructor net 700 + platform 300, gross=net+commission)",
      status: pass ? "PASS" : "FAIL",
      detail: pass
        ? `net=${settled.netAmount}, commission=${settled.commissionAmount}, instructorBalance=${instructorBalance}, invariant=${instructorInvariant}`
        : `record=${JSON.stringify(record)}, settled=${JSON.stringify(settled)}, instructorBalance=${instructorBalance}, invariant=${instructorInvariant}`,
    });
  } catch (e) {
    results.push({ name: "Commission: atomic settlement", status: "FAIL", detail: String(e) });
  }

  // Test 14: Payout guard blocks at exactly the self-funded boundary
  try {
    const wallet = await db.wallet.findUnique({ where: { userId: policyStudentId! } });
    if (!wallet) throw new Error("student wallet missing");

    const atCap = await assertSufficientWithdrawableBalance(wallet.id, 200);
    let blockedAtOverCap = false;
    try {
      await assertSufficientWithdrawableBalance(wallet.id, 200.01);
    } catch {
      blockedAtOverCap = true;
    }

    const pass = atCap === 200 && blockedAtOverCap;
    results.push({
      name: "Payout guard: 200 allowed at cap, 200.01 blocked (self-deposited boundary)",
      status: pass ? "PASS" : "FAIL",
      detail: `cap=${atCap}, blockedAtOverCap=${blockedAtOverCap}`,
    });
  } catch (e) {
    results.push({ name: "Payout guard boundary", status: "FAIL", detail: String(e) });
  }

  // Test 15: A payout reduces the self-funded pool — admin-granted funds stay
  // non-withdrawable even AFTER the user's own deposits are cashed out.
  let policyPoolUserId: string | null = null;
  try {
    const poolUser = await db.user.create({
      data: {
        email: `wallet-pool-${stamp}@test.local`,
        name: "Wallet Pool Student",
        username: `wallet-pool-${stamp}`,
        emailVerified: true,
        locale: "en",
      },
    });
    policyPoolUserId = poolUser.id;
    const wallet = await db.wallet.create({ data: { userId: poolUser.id, balance: 0, currency: "EGP" } });

    await createWalletEntry({ walletId: wallet.id, amount: 300, type: "TOP_UP", description: "own deposit", createdByUserId: poolUser.id });
    await createWalletEntry({ walletId: wallet.id, amount: 700, type: "ADMIN_ADJUSTMENT", description: "admin grant", createdByUserId: poolUser.id });

    const capBefore = await getWithdrawableBalance(wallet.id);

    await createWalletEntry({ walletId: wallet.id, amount: -300, type: "PAYOUT", description: "payout", createdByUserId: poolUser.id });

    const balanceAfter = await getWalletBalance(wallet.id);
    const capAfter = await getWithdrawableBalance(wallet.id);
    const invariant = await verifyWalletBalance(wallet.id);

    let reWithdrawBlocked = false;
    try {
      await assertSufficientWithdrawableBalance(wallet.id, 300);
    } catch {
      reWithdrawBlocked = true;
    }

    const pass =
      capBefore === 300 &&
      balanceAfter === 700 &&
      capAfter === 0 &&
      reWithdrawBlocked &&
      invariant;
    results.push({
      name: "Wallet: payout shrinks the pool — admin grant not cash-out-able after own funds withdrawn",
      status: pass ? "PASS" : "FAIL",
      detail: `capBefore=${capBefore}, balanceAfter=${balanceAfter}, capAfter=${capAfter}, reWithdrawBlocked=${reWithdrawBlocked}, invariant=${invariant}`,
    });
  } catch (e) {
    results.push({ name: "Wallet: payout shrinks the pool", status: "FAIL", detail: String(e) });
  }

  // ─── Cleanup fixtures (settlement cascades via enrollment) ───
  try {
    if (policyStudentId) {
      const enrollments = await db.enrollment.findMany({ where: { userId: policyStudentId } });
      for (const en of enrollments) {
        await db.commissionSettlement.deleteMany({ where: { enrollmentId: en.id } });
      }
      await db.user.delete({ where: { id: policyStudentId } });
    }
  } catch (e) {
    results.push({ name: "Cleanup: policy fixtures", status: "FAIL", detail: String(e) });
  }
  try {
    if (policyInstructorId) {
      await db.commissionSettlement.deleteMany({ where: { instructorId: policyInstructorId } });
      await db.user.delete({ where: { id: policyInstructorId } });
    }
  } catch (e) {
    results.push({ name: "Cleanup: instructor fixture", status: "FAIL", detail: String(e) });
  }
  try {
    if (policyPoolUserId) {
      await db.user.delete({ where: { id: policyPoolUserId } });
    }
  } catch (e) {
    results.push({ name: "Cleanup: pool fixture", status: "FAIL", detail: String(e) });
  }
  try {
    if (policyPlatformEntryIds.length > 0) {
      const entries = await db.walletLedgerEntry.findMany({
        where: { id: { in: policyPlatformEntryIds } },
        select: { id: true, walletId: true, amount: true },
      });
      for (const entry of entries) {
        await db.walletLedgerEntry.delete({ where: { id: entry.id } });
        await db.wallet.update({
          where: { id: entry.walletId },
          data: { balance: { decrement: Number(entry.amount) } },
        });
      }
    }
  } catch (e) {
    results.push({ name: "Cleanup: platform commission entries", status: "FAIL", detail: String(e) });
  }

  return results;
}
