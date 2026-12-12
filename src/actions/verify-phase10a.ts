"use server";

import { db } from "@/lib/db";
import { getUserWithRoles } from "@/lib/authorization";
import { requireDevActionAccess } from "@/lib/dev-access";
import { getAllSettings, setSetting } from "@/lib/services/settings";
import { getAuditLogs } from "@/lib/services/audit";

type Result = { name: string; status: "PASS" | "FAIL"; detail: string };

const TEST_TARGET_EMAIL = "student@lnkademy.com";
const TEST_ROLE = "VOLUNTEER" as const;
const TEST_ROLE_SCOPE = "GLOBAL" as const;

function pass(name: string, detail: string): Result {
  return { name, status: "PASS", detail };
}
function fail(name: string, detail: string): Result {
  return { name, status: "FAIL", detail };
}

export async function runPhase10aTests(): Promise<Result[]> {
  const results: Result[] = [];
  // SA-01/SA-10: dev-only, session-derived actor, explicit admin permissions.
  const { userId: actorUserId } = await requireDevActionAccess(
    "runPhase10aTests",
    ["admin.users.manage", "admin.settings.edit"]
  );

  // Test 1: Dashboard stats
  try {
    const [totalUsers, totalCourses, totalEnrollments] = await Promise.all([
      db.user.count(),
      db.course.count(),
      db.enrollment.count(),
    ]);
    if (totalUsers > 0) {
      results.push(pass("1. Dashboard stats query", `Users: ${totalUsers}, Courses: ${totalCourses}, Enrollments: ${totalEnrollments}`));
    } else {
      results.push(fail("1. Dashboard stats query", "Zero users found"));
    }
  } catch (e) {
    results.push(fail("1. Dashboard stats query", String(e)));
  }

  // Test 2: User list
  try {
    const users = await db.user.findMany({
      take: 5,
      include: { roleAssignments: { select: { role: true, revokedAt: true } } },
    });
    if (users.length > 0) {
      results.push(pass("2. User list with roles", `Found ${users.length} users`));
    } else {
      results.push(fail("2. User list with roles", "No users found"));
    }
  } catch (e) {
    results.push(fail("2. User list with roles", String(e)));
  }

  // Test 3: Role assignment (grant + revoke cycle)
  try {
    const student = await db.user.findUnique({
      where: { email: TEST_TARGET_EMAIL },
      select: { id: true },
    });
    if (!student) throw new Error("Test target user not found");
    const targetUser = await getUserWithRoles(student.id);
    if (!targetUser) throw new Error("Test target user is not eligible");

    const assignment = await db.roleAssignment.create({
      data: {
        userId: targetUser.id,
        role: TEST_ROLE,
        scopeType: TEST_ROLE_SCOPE,
        grantedByUserId: actorUserId,
        notes: "Phase 10a test grant",
      },
    });

    if (
      assignment.userId !== targetUser.id ||
      assignment.role !== TEST_ROLE ||
      assignment.scopeType !== TEST_ROLE_SCOPE
    ) {
      throw new Error("Role assignment target/scope validation failed");
    }

    await db.roleAssignment.update({
      where: { id: assignment.id },
      data: { revokedAt: new Date() },
    });

    const check = await db.roleAssignment.findUnique({ where: { id: assignment.id } });
    if (check?.userId !== targetUser.id || check?.role !== TEST_ROLE) {
      throw new Error("Role assignment revoke validation failed");
    }
    if (check?.revokedAt) {
      results.push(pass("3. Role grant/revoke cycle", `Granted VOLUNTEER, revoked at ${check.revokedAt.toISOString()}`));
    } else {
      results.push(fail("3. Role grant/revoke cycle", "revokedAt not set"));
    }
  } catch (e) {
    results.push(fail("3. Role grant/revoke cycle", String(e)));
  }

  // Test 4: Course listing (all statuses)
  try {
    const [draft, pending, published, archived] = await Promise.all([
      db.course.count({ where: { status: "DRAFT" } }),
      db.course.count({ where: { status: "PENDING_REVIEW" } }),
      db.course.count({ where: { status: "PUBLISHED" } }),
      db.course.count({ where: { status: "ARCHIVED" } }),
    ]);
    results.push(pass("4. Course listing (all statuses)", `DRAFT:${draft} PENDING:${pending} PUBLISHED:${published} ARCHIVED:${archived}`));
  } catch (e) {
    results.push(fail("4. Course listing (all statuses)", String(e)));
  }

  // Test 5: Settings read/write round-trip
  try {
    const original = await getAllSettings();
    const testKey = "phase10a_test_setting";
    const originalValue = "999";

    await setSetting(testKey, originalValue, "NUMBER", "Phase 10a test setting", actorUserId);

    const settings = await getAllSettings();
    const found = settings.find((s) => s.key === testKey);
    if (found && found.value === originalValue) {
      // Clean up
      await db.platformSetting.delete({ where: { key: testKey } });
      results.push(pass("5. Settings read/write round-trip", `Wrote ${testKey}=${originalValue}, read back ${found.value}`));
    } else {
      results.push(fail("5. Settings read/write round-trip", `Expected ${originalValue}, got ${found?.value ?? "null"}`));
    }
  } catch (e) {
    results.push(fail("5. Settings read/write round-trip", String(e)));
  }

  // Test 6: Audit log entries exist from prior phases
  try {
    const logs = await getAuditLogs({ limit: 100 });
    const actionTypes = [...new Set(logs.map((l) => l.action))];
    if (logs.length > 0) {
      results.push(pass("6. Audit log entries exist", `${logs.length} entries, ${actionTypes.length} unique actions: ${actionTypes.slice(0, 8).join(", ")}${actionTypes.length > 8 ? "..." : ""}`));
    } else {
      results.push(fail("6. Audit log entries exist", "No audit entries found"));
    }
  } catch (e) {
    results.push(fail("6. Audit log entries exist", String(e)));
  }

  // Test 7: Audit log date range filter
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const logs = await getAuditLogs({ startDate: today, limit: 50 });
    results.push(pass("7. Audit log date range filter", `Found ${logs.length} entries since today`));
  } catch (e) {
    results.push(fail("7. Audit log date range filter", String(e)));
  }

  // Test 8: Audit log action prefix filter
  try {
    const walletLogs = await getAuditLogs({ actionPrefix: "wallet", limit: 50 });
    results.push(pass("8. Audit log action prefix filter", `Found ${walletLogs.length} wallet.* entries`));
  } catch (e) {
    results.push(fail("8. Audit log action prefix filter", String(e)));
  }

  // Test 9: Settings keys exist
  try {
    const settings = await getAllSettings();
    const requiredKeys = [
      "min_payout_amount_egp",
      "instructor_earning_percent",
      "payout_sla_days",
      "lesson_completion_threshold",
      "certificate_min_progress",
    ];
    const foundKeys = settings.map((s) => s.key);
    const missing = requiredKeys.filter((k) => !foundKeys.includes(k));
    if (missing.length === 0) {
      results.push(pass("9. Required settings keys present", `All ${requiredKeys.length} keys found`));
    } else {
      results.push(fail("9. Required settings keys present", `Missing: ${missing.join(", ")}`));
    }
  } catch (e) {
    results.push(fail("9. Required settings keys present", String(e)));
  }

  // Test 10: Top-up requests queryable
  try {
    const pendingTopUps = await db.topUpRequest.count({ where: { status: "PENDING_APPROVAL" } });
    results.push(pass("10. Top-up requests queryable", `${pendingTopUps} pending top-up requests`));
  } catch (e) {
    results.push(fail("10. Top-up requests queryable", String(e)));
  }

  return results;
}
