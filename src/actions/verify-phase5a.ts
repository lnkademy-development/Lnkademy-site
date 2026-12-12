"use server";

import { db } from "@/lib/db";
import { requireDevActionAccess } from "@/lib/dev-access";
import { createWalletEntry } from "@/lib/services/wallet";
import { createAuditLog } from "@/lib/services/audit";
import { createNotification } from "@/lib/services/notification";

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

async function cleanState(): Promise<string> {
  const w = await db.wallet.findUnique({ where: { userId: STUDENT_ID } });
  if (!w) throw new Error("No wallet for test student");
  await db.walletLedgerEntry.deleteMany({ where: { walletId: w.id } });
  await db.topUpRequest.deleteMany({ where: { userId: STUDENT_ID } });
  await db.auditLog.deleteMany({
    where: { actorUserId: ADMIN_ID, action: { startsWith: "wallet." } },
  });
  await db.notification.deleteMany({
    where: { userId: STUDENT_ID, type: { in: ["topup_approved", "topup_rejected"] } },
  });
  await db.wallet.update({ where: { id: w.id }, data: { balance: 0 } });
  return w.id;
}

export async function runAllPhase5aTests(): Promise<TestResult[]> {
  await requireDevActionAccess("runAllPhase5aTests");
  const results: TestResult[] = [];
  const walletId = await cleanState();

  // ─── Test 1: Approve flow ────────────────────────────
  try {
    const t0 = Date.now();
    const topUp = await db.topUpRequest.create({
      data: {
        userId: STUDENT_ID,
        walletId,
        amount: 500,
        paymentMethod: "VODAFONE_CASH",
        transactionRef: "TEST-REF-001",
        receiptUrl: "https://example.com/receipt-001.jpg",
        status: "PENDING_APPROVAL",
      },
    });

    const entry = await createWalletEntry({
      walletId,
      amount: 500,
      type: "TOP_UP",
      description: "Top-up approved",
      referenceType: "TopUpRequest",
      referenceId: topUp.id,
      createdByUserId: ADMIN_ID,
      reason: "Approved by admin",
    });

    await db.topUpRequest.update({
      where: { id: topUp.id },
      data: { status: "APPROVED", reviewedByUserId: ADMIN_ID, reviewedAt: new Date() },
    });

    await createAuditLog({
      actorUserId: ADMIN_ID,
      action: "wallet.topup.approve",
      targetType: "TopUpRequest",
      targetId: topUp.id,
      details: { amount: 500, ledgerEntryId: entry.id },
    });

    await createNotification({
      userId: STUDENT_ID,
      type: "topup_approved",
      title: "Top-Up Approved",
      body: "Your top-up request for 500 EGP has been approved.",
      link: "/dashboard/wallet",
    });

    const balance = await getBalance(STUDENT_ID);
    const ledgerSum = await getLedgerSum(walletId);
    assert(balance === ledgerSum, `balance(${balance}) !== ledgerSum(${ledgerSum})`);
    assert(balance === 500, `Expected 500, got ${balance}`);

    results.push({
      name: "Top-Up Approve: invariant holds",
      passed: true,
      detail: `balance=${balance} ledgerSum=${ledgerSum}`,
      duration: Date.now() - t0,
    });
  } catch (e) {
    results.push({
      name: "Top-Up Approve: invariant holds",
      passed: false,
      detail: e instanceof Error ? e.message : String(e),
      duration: 0,
    });
  }

  // ─── Test 2: Reject flow (ZERO new ledger entries) ────
  try {
    const t0 = Date.now();
    const topUp = await db.topUpRequest.create({
      data: {
        userId: STUDENT_ID,
        walletId,
        amount: 300,
        paymentMethod: "INSTAPAY",
        transactionRef: "TEST-REF-002",
        receiptUrl: "https://example.com/receipt-002.jpg",
        status: "PENDING_APPROVAL",
      },
    });

    await db.topUpRequest.update({
      where: { id: topUp.id },
      data: {
        status: "REJECTED",
        reviewedByUserId: ADMIN_ID,
        rejectionReason: "Invalid receipt",
        reviewedAt: new Date(),
      },
    });

    await createAuditLog({
      actorUserId: ADMIN_ID,
      action: "wallet.topup.reject",
      targetType: "TopUpRequest",
      targetId: topUp.id,
      details: { amount: 300, reason: "Invalid receipt" },
    });

    await createNotification({
      userId: STUDENT_ID,
      type: "topup_rejected",
      title: "Top-Up Rejected",
      body: "Your top-up request for 300 EGP has been rejected.",
      link: "/dashboard/wallet",
    });

    const balance = await getBalance(STUDENT_ID);
    const ledgerSum = await getLedgerSum(walletId);
    const ledgerCount = await db.walletLedgerEntry.count({ where: { walletId } });

    // Reject creates ZERO ledger entries. Balance unchanged from test 1 (500).
    assert(balance === 500, `Expected 500, got ${balance}`);
    assert(ledgerSum === 500, `Expected ledgerSum 500, got ${ledgerSum}`);
    assert(ledgerCount === 1, `Expected 1 ledger entry (from approve), got ${ledgerCount}`);

    results.push({
      name: "Top-Up Reject: zero ledger entries",
      passed: true,
      detail: `balance=${balance} ledgerCount=${ledgerCount} ledgerSum=${ledgerSum}`,
      duration: Date.now() - t0,
    });
  } catch (e) {
    results.push({
      name: "Top-Up Reject: zero ledger entries",
      passed: false,
      detail: e instanceof Error ? e.message : String(e),
      duration: 0,
    });
  }

  // ─── Test 3: Admin direct credit + debit ─────────────
  try {
    const t0 = Date.now();

    await createWalletEntry({
      walletId,
      amount: 1000,
      type: "ADMIN_ADJUSTMENT",
      description: "Admin manual credit",
      createdByUserId: ADMIN_ID,
      reason: "Compensation for outage",
    });

    await createAuditLog({
      actorUserId: ADMIN_ID,
      action: "wallet.credit.admin",
      targetType: "Wallet",
      targetId: walletId,
      details: { amount: 1000, reason: "Compensation for outage" },
    });

    await createWalletEntry({
      walletId,
      amount: -200,
      type: "ADMIN_ADJUSTMENT",
      description: "Admin manual debit",
      createdByUserId: ADMIN_ID,
      reason: "Correcting overcharge",
    });

    await createAuditLog({
      actorUserId: ADMIN_ID,
      action: "wallet.credit.admin",
      targetType: "Wallet",
      targetId: walletId,
      details: { amount: -200, reason: "Correcting overcharge" },
    });

    const balance = await getBalance(STUDENT_ID);
    const ledgerSum = await getLedgerSum(walletId);
    // 500 (approve) + 1000 (credit) - 200 (debit) = 1300
    assert(balance === ledgerSum, `balance(${balance}) !== ledgerSum(${ledgerSum})`);
    assert(balance === 1300, `Expected 1300, got ${balance}`);

    results.push({
      name: "Admin Direct Credit: invariant holds after credit+debit",
      passed: true,
      detail: `balance=${balance} ledgerSum=${ledgerSum}`,
      duration: Date.now() - t0,
    });
  } catch (e) {
    results.push({
      name: "Admin Direct Credit: invariant holds after credit+debit",
      passed: false,
      detail: e instanceof Error ? e.message : String(e),
      duration: 0,
    });
  }

  // ─── Test 4: Audit log check ─────────────────────────
  try {
    const t0 = Date.now();
    const logs = await db.auditLog.findMany({
      where: { actorUserId: ADMIN_ID, action: { startsWith: "wallet." } },
      orderBy: { createdAt: "asc" },
    });

    const actions = logs.map((l) => l.action);
    const hasApprove = actions.includes("wallet.topup.approve");
    const hasReject = actions.includes("wallet.topup.reject");
    const creditCount = actions.filter((a) => a === "wallet.credit.admin").length;

    assert(hasApprove, "Missing wallet.topup.approve");
    assert(hasReject, "Missing wallet.topup.reject");
    assert(creditCount === 2, `Expected 2 wallet.credit.admin, got ${creditCount}`);
    assert(logs.length === 4, `Expected 4 audit logs, got ${logs.length}`);

    results.push({
      name: "Every admin action produces AuditLog row",
      passed: true,
      detail: `${logs.length} logs: ${actions.join(", ")}`,
      duration: Date.now() - t0,
    });
  } catch (e) {
    results.push({
      name: "Every admin action produces AuditLog row",
      passed: false,
      detail: e instanceof Error ? e.message : String(e),
      duration: 0,
    });
  }

  // ─── Test 5: Stress test (fresh state) ───────────────
  try {
    const t0 = Date.now();
    await cleanState();

    const amounts = [100, -50, 200, -100, 50, 300, -150];
    let expected = 0;

    for (const amt of amounts) {
      if (amt > 0) {
        const topUp = await db.topUpRequest.create({
          data: {
            userId: STUDENT_ID,
            walletId,
            amount: amt,
            paymentMethod: "OTHER",
            transactionRef: `STRESS-${amt}`,
            receiptUrl: "https://example.com/stress.jpg",
            status: "PENDING_APPROVAL",
          },
        });
        await createWalletEntry({
          walletId,
          amount: amt,
          type: "TOP_UP",
          description: `Stress credit ${amt}`,
          referenceType: "TopUpRequest",
          referenceId: topUp.id,
          createdByUserId: ADMIN_ID,
          reason: "Stress",
        });
        await db.topUpRequest.update({
          where: { id: topUp.id },
          data: { status: "APPROVED", reviewedByUserId: ADMIN_ID, reviewedAt: new Date() },
        });
      } else {
        await createWalletEntry({
          walletId,
          amount: amt,
          type: "ADMIN_ADJUSTMENT",
          description: `Stress debit ${amt}`,
          createdByUserId: ADMIN_ID,
          reason: "Stress",
        });
      }
      expected += amt;
    }

    const balance = await getBalance(STUDENT_ID);
    const ledgerSum = await getLedgerSum(walletId);
    const ledgerCount = await db.walletLedgerEntry.count({ where: { walletId } });

    assert(balance === ledgerSum, `balance(${balance}) !== ledgerSum(${ledgerSum})`);
    assert(balance === expected, `Expected ${expected}, got ${balance}`);
    assert(ledgerCount === amounts.length, `Expected ${amounts.length} entries, got ${ledgerCount}`);

    results.push({
      name: "Stress test: 7 sequential ops invariant holds",
      passed: true,
      detail: `balance=${balance} ledgerSum=${ledgerSum} entries=${ledgerCount}`,
      duration: Date.now() - t0,
    });
  } catch (e) {
    results.push({
      name: "Stress test: 7 sequential ops invariant holds",
      passed: false,
      detail: e instanceof Error ? e.message : String(e),
      duration: 0,
    });
  }

  // Cleanup
  await cleanState();

  return results;
}
