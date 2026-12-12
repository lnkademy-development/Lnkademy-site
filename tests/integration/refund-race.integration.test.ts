import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  applyTestDatabaseEnvironment,
  getSafeTestDatabaseUrl,
  resetTestDatabase,
  uniqueTestId,
} from "./helpers/test-database";

const state = vi.hoisted(() => ({ actorId: "" }));

vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
}));

vi.mock("@/lib/auth", () => ({
  auth: {
    api: {
      getSession: async () => ({ user: { id: state.actorId } }),
    },
  },
}));

type Db = (typeof import("@/lib/db"))["db"];
type WalletService = typeof import("@/lib/services/wallet");
type EnrollmentActions = typeof import("@/actions/enrollment");

const databaseUrl = getSafeTestDatabaseUrl();
const describeDb = databaseUrl ? describe : describe.skip;

describeDb("TS-03 real PostgreSQL enrollment refund race", () => {
  let db!: Db;
  let wallet!: WalletService;
  let refundEnrollment!: EnrollmentActions["refundEnrollment"];
  let walletId!: string;
  let enrollmentId!: string;
  let courseId!: string;
  let instructorId!: string;

  beforeAll(async () => {
    if (!databaseUrl) return;
    applyTestDatabaseEnvironment(databaseUrl);
    ({ db } = await import("@/lib/db"));
    wallet = await import("@/lib/services/wallet");
    ({ refundEnrollment } = await import("@/actions/enrollment"));
  });

  afterAll(async () => {
    if (databaseUrl) await db.$disconnect();
  });

  beforeEach(async () => {
    await resetTestDatabase(db);

    const admin = await db.user.create({
      data: {
        email: `${uniqueTestId("admin")}@example.test`,
        name: "Refund Admin",
        username: uniqueTestId("admin"),
        emailVerified: true,
      },
    });
    await db.roleAssignment.create({
      data: { userId: admin.id, role: "SUPER_ADMIN", scopeType: "GLOBAL" },
    });
    state.actorId = admin.id;

    const instructor = await db.user.create({
      data: {
        email: `${uniqueTestId("instructor")}@example.test`,
        name: "Refund Instructor",
        username: uniqueTestId("instructor"),
        emailVerified: true,
      },
    });
    instructorId = instructor.id;
    await db.instructorProfile.create({
      data: { userId: instructor.id, bio: "Integration test instructor", totalStudents: 1 },
    });

    const student = await db.user.create({
      data: {
        email: `${uniqueTestId("student")}@example.test`,
        name: "Refund Student",
        username: uniqueTestId("student"),
        emailVerified: true,
      },
    });

    const category = await db.category.create({
      data: { name: "Integration", slug: uniqueTestId("category") },
    });

    const course = await db.course.create({
      data: {
        slug: uniqueTestId("course"),
        title: "Refund Race Course",
        description: "Integration test course",
        categoryId: category.id,
        instructorId: instructor.id,
        price: 100,
        status: "PUBLISHED",
        enrolledCount: 1,
      },
    });
    courseId = course.id;

    const createdWallet = await db.wallet.create({ data: { userId: student.id } });
    walletId = createdWallet.id;

    await wallet.createWalletEntry({
      walletId,
      amount: 100,
      type: "TOP_UP",
      referenceType: "IntegrationSeed",
      referenceId: uniqueTestId("seed"),
      description: "Integration test seed balance",
    });

    const debit = await wallet.createWalletEntry({
      walletId,
      amount: -100,
      type: "ENROLLMENT_PURCHASE",
      referenceType: "Course",
      referenceId: course.id,
      description: "Enrollment purchase",
    });

    const enrollment = await db.enrollment.create({
      data: {
        userId: student.id,
        courseId: course.id,
        walletDebitEntryId: debit.id,
        status: "ACTIVE",
      },
    });
    enrollmentId = enrollment.id;
  });

  it("refunds exactly once when two refunds race on the same enrollment", async () => {
    const results = await Promise.allSettled([
      refundEnrollment({ enrollmentId, reason: "Integration test refund" }),
      refundEnrollment({ enrollmentId, reason: "Integration test refund" }),
    ]);

    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const rejected = results.find((r) => r.status === "rejected");
    expect(String((rejected as PromiseRejectedResult).reason)).toMatch(/CONFLICT/);

    const stored = await db.wallet.findUniqueOrThrow({ where: { id: walletId } });
    expect(Number(stored.balance)).toBe(100);

    const refunds = await db.walletLedgerEntry.findMany({
      where: { walletId, type: "ENROLLMENT_REFUND" },
    });
    expect(refunds).toHaveLength(1);
    expect(Number(refunds[0].amount)).toBe(100);

    const enrollment = await db.enrollment.findUniqueOrThrow({
      where: { id: enrollmentId },
    });
    expect(enrollment.status).toBe("CANCELLED");

    const course = await db.course.findUniqueOrThrow({ where: { id: courseId } });
    expect(course.enrolledCount).toBe(0);

    const profile = await db.instructorProfile.findUniqueOrThrow({
      where: { userId: instructorId },
    });
    expect(profile.totalStudents).toBe(0);
    expect(await wallet.verifyWalletBalance(walletId)).toBe(true);
  });

  it("rejects a second sequential refund without moving money again", async () => {
    await refundEnrollment({ enrollmentId, reason: "First refund" });

    await expect(
      refundEnrollment({ enrollmentId, reason: "Second refund" })
    ).rejects.toThrow(/CONFLICT/);

    const stored = await db.wallet.findUniqueOrThrow({ where: { id: walletId } });
    expect(Number(stored.balance)).toBe(100);
    expect(
      await db.walletLedgerEntry.count({
        where: { walletId, type: "ENROLLMENT_REFUND" },
      })
    ).toBe(1);
  });
});
