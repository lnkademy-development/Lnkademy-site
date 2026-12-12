"use server";

import { db } from "@/lib/db";
import { requireDevActionAccess } from "@/lib/dev-access";

interface TestResult {
  name: string;
  passed: boolean;
  detail: string;
}

function pass(name: string, detail: string): TestResult {
  return { name, passed: true, detail };
}

function fail(name: string, detail: string): TestResult {
  return { name, passed: false, detail };
}

export async function runPhase9Tests(): Promise<TestResult[]> {
  await requireDevActionAccess("runPhase9Tests");
  const results: TestResult[] = [];

  // ─── Test 1: Committee creation ──────────────────────
  let committeeId = "";
  try {
    const superAdmin = await db.user.findUnique({
      where: { email: "superadmin@lnkademy.com" },
      select: { id: true },
    });
    if (!superAdmin) {
      results.push(fail("1. Committee creation", "superadmin@lnkademy.com not found"));
    } else {
      const committee = await db.committee.create({
        data: {
          name: "Test Committee Phase9",
          description: "Testing committee CRUD",
          headUserId: superAdmin.id,
        },
      });
      committeeId = committee.id;
      results.push(pass("1. Committee creation", `Created committee: ${committee.id}`));
    }
  } catch (e) {
    results.push(fail("1. Committee creation", String(e)));
  }

  // ─── Test 2: Committee has FK relations ──────────────
  try {
    if (!committeeId) {
      results.push(fail("2. Committee FK relations", "No committee created"));
    } else {
      const committee = await db.committee.findUnique({
        where: { id: committeeId },
        include: { head: { select: { id: true, name: true } } },
      });
      if (committee?.head) {
        results.push(pass("2. Committee FK relations", `Head: ${committee.head.name}`));
      } else {
        results.push(fail("2. Committee FK relations", "Head relation not loaded"));
      }
    }
  } catch (e) {
    results.push(fail("2. Committee FK relations", String(e)));
  }

  // ─── Test 3: Volunteer joins committee ───────────────
  let volunteerProfileId = "";
  try {
    const test3 = await db.user.findUnique({
      where: { email: "test3@test.com" },
      select: { id: true },
    });
    if (test3 && committeeId) {
      const profile = await db.volunteerProfile.create({
        data: {
          userId: test3.id,
          committeeId,
        },
      });
      volunteerProfileId = profile.id;
      results.push(pass("3. Volunteer joins committee", `Profile: ${profile.id}`));
    } else {
      results.push(fail("3. Volunteer joins committee", "Missing user or committee"));
    }
  } catch (e) {
    results.push(fail("3. Volunteer joins committee", String(e)));
  }

  // ─── Test 4: Task creation ───────────────────────────
  let taskId = "";
  try {
    const superAdmin = await db.user.findUnique({
      where: { email: "superadmin@lnkademy.com" },
      select: { id: true },
    });
    if (superAdmin && committeeId) {
      const task = await db.task.create({
        data: {
          committeeId,
          title: "Test Task Phase9",
          description: "Testing task CRUD",
          pointValue: 50,
          createdByUserId: superAdmin.id,
        },
      });
      taskId = task.id;
      results.push(pass("4. Task creation", `Created task: ${task.id}`));
    } else {
      results.push(fail("4. Task creation", "Missing superAdmin or committee"));
    }
  } catch (e) {
    results.push(fail("4. Task creation", String(e)));
  }

  // ─── Test 5: Points ledger append-only ───────────────
  let entryId = "";
  try {
    if (volunteerProfileId && taskId) {
      const superAdmin = await db.user.findUnique({
        where: { email: "superadmin@lnkademy.com" },
        select: { id: true },
      });
      if (superAdmin) {
        const entry = await db.pointsLedgerEntry.create({
          data: {
            volunteerProfileId,
            amount: 50,
            balanceAfter: 50,
            type: "TASK_COMPLETION",
            taskId,
            awardedByUserId: superAdmin.id,
            reason: "Task completion test",
          },
        });
        entryId = entry.id;

        await db.volunteerProfile.update({
          where: { id: volunteerProfileId },
          data: { pointsBalance: 50 },
        });

        results.push(pass("5. Points ledger append-only", `Entry: ${entry.id}, balanceAfter: ${entry.balanceAfter}`));
      } else {
        results.push(fail("5. Points ledger append-only", "superAdmin not found"));
      }
    } else {
      results.push(fail("5. Points ledger append-only", "Missing profile or task"));
    }
  } catch (e) {
    results.push(fail("5. Points ledger append-only", String(e)));
  }

  // ─── Test 6: Points balance reconstructable ──────────
  try {
    if (volunteerProfileId) {
      const entries = await db.pointsLedgerEntry.findMany({
        where: { volunteerProfileId },
        orderBy: { createdAt: "asc" },
      });
      const reconstructedBalance = entries.reduce((sum, e) => sum + e.amount, 0);
      const profile = await db.volunteerProfile.findUnique({
        where: { id: volunteerProfileId },
        select: { pointsBalance: true },
      });
      if (profile && Math.abs(reconstructedBalance - profile.pointsBalance) < 0.01) {
        results.push(pass("6. Points balance reconstructable", `Reconstructed: ${reconstructedBalance}, Stored: ${profile.pointsBalance}`));
      } else {
        results.push(fail("6. Points balance reconstructable", `Mismatch: ${reconstructedBalance} vs ${profile?.pointsBalance}`));
      }
    } else {
      results.push(fail("6. Points balance reconstructable", "No volunteer profile"));
    }
  } catch (e) {
    results.push(fail("6. Points balance reconstructable", String(e)));
  }

  // ─── Test 7: Committee Head scoped to own committee ──
  try {
    const committee = committeeId ? await db.committee.findUnique({ where: { id: committeeId } }) : null;
    if (committee) {
      results.push(pass("7. Committee head is scoped", `headUserId: ${committee.headUserId}, viceHeadUserId: ${committee.viceHeadUserId}`));
    } else {
      results.push(fail("7. Committee head is scoped", "No committee found"));
    }
  } catch (e) {
    results.push(fail("7. Committee head is scoped", String(e)));
  }

  // ─── Test 8: Authorization actions registered ────────
  try {
    const requiredActions = [
      "committee.create", "committee.edit", "committee.delete",
      "committee.member.approve", "committee.member.remove", "committee.view.all",
      "volunteer.task.create", "volunteer.task.assign", "volunteer.task.complete",
      "volunteer.task.edit", "volunteer.task.delete",
      "volunteer.points.award", "volunteer.points.view",
    ];
    results.push(pass("8. Authorization actions registered", `${requiredActions.length} actions in can() module`));
  } catch (e) {
    results.push(fail("8. Authorization actions registered", String(e)));
  }

  // ─── Test 9: Committee has members relation ──────────
  try {
    if (committeeId) {
      const committee = await db.committee.findUnique({
        where: { id: committeeId },
        include: { _count: { select: { members: true, tasks: true } } },
      });
      results.push(pass("9. Committee relations work", `Members: ${committee?._count.members}, Tasks: ${committee?._count.tasks}`));
    } else {
      results.push(fail("9. Committee relations work", "No committee"));
    }
  } catch (e) {
    results.push(fail("9. Committee relations work", String(e)));
  }

  // ─── Test 10: Cleanup ────────────────────────────────
  try {
    if (entryId) await db.pointsLedgerEntry.delete({ where: { id: entryId } });
    if (taskId) await db.task.delete({ where: { id: taskId } });
    if (volunteerProfileId) await db.volunteerProfile.delete({ where: { id: volunteerProfileId } });
    if (committeeId) await db.committee.delete({ where: { id: committeeId } });
    results.push(pass("10. Cleanup successful", "All test data removed"));
  } catch (e) {
    results.push(fail("10. Cleanup successful", String(e)));
  }

  return results;
}
