import "dotenv/config";
import { PrismaClient, type Role, type ScopeType } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword } from "better-auth/crypto";
import {
  assertVolunteerSeedEnvironment,
  DEMO_ACCOUNT_PASSWORD_ENV,
  requireDemoAccountPassword,
} from "../src/lib/seed-guards";

// Refuse to run in production, without an explicit opt-in, or against a
// non-local database. This executes before any database connection is opened.
assertVolunteerSeedEnvironment(process.env);

const volunteerPassword = requireDemoAccountPassword(
  process.env,
  "volunteer seeding"
);

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const db = new PrismaClient({ adapter });

async function upsertAccount(userId: string, password: string) {
  const existing = await db.account.findFirst({
    where: { userId, providerId: "credential" },
  });
  if (!existing) {
    const hashed = await hashPassword(password);
    await db.account.create({
      data: { userId, providerId: "credential", accountId: userId, password: hashed },
    });
  }
}

async function upsertUser(email: string, name: string, username: string, password: string) {
  const user = await db.user.upsert({
    where: { email },
    update: {},
    create: { email, name, username, emailVerified: true, locale: "en" },
  });
  await upsertAccount(user.id, password);

  const existingWallet = await db.wallet.findUnique({ where: { userId: user.id } });
  if (!existingWallet) {
    await db.wallet.create({ data: { userId: user.id, balance: 0, currency: "EGP" } });
  }
  return user;
}

async function ensureRole(userId: string, role: Role, scopeType: ScopeType, scopeId: string | null, grantedByUserId: string) {
  const existing = await db.roleAssignment.findFirst({
    where: { userId, role, revokedAt: null, scopeType, scopeId: scopeId ?? undefined },
  });
  if (!existing) {
    await db.roleAssignment.create({
      data: { userId, role, scopeType, scopeId, grantedByUserId },
    });
  }
}

async function main() {
  console.log("Seeding committees, volunteers, tasks, and points...");

  const superAdmin = await db.user.findUnique({
    where: { email: "admin@lnkademy.com" },
    select: { id: true },
  });
  if (!superAdmin) {
    console.error("admin@lnkademy.com not found — run seed.ts first");
    return;
  }

  // ─── Create leadership test accounts ──────────────────

  const headOfVolunteers = await upsertUser(
    "hov@lnkademy.com", "Head of Volunteers", "head-of-volunteers", volunteerPassword,
  );
  await ensureRole(headOfVolunteers.id, "HEAD_OF_VOLUNTEERS", "GLOBAL", null, superAdmin.id);

  const committeeHead = await upsertUser(
    "chead@lnkademy.com", "Committee Head", "committee-head", volunteerPassword,
  );
  await ensureRole(committeeHead.id, "COMMITTEE_HEAD", "COMMITTEE", null, superAdmin.id);

  const viceHead = await upsertUser(
    "vicehead@lnkademy.com", "Vice Committee Head", "vice-committee-head", volunteerPassword,
  );
  await ensureRole(viceHead.id, "COMMITTEE_VICE_HEAD", "COMMITTEE", null, superAdmin.id);

  const volunteer2 = await upsertUser(
    "volunteer@lnkademy.com", "Alice Volunteer", "alice-volunteer", volunteerPassword,
  );

  const volunteer3 = await upsertUser(
    "vol2@lnkademy.com", "Bob Volunteer", "bob-volunteer", volunteerPassword,
  );

  const test3 = await upsertUser(
    "test3@test.com", "Test Volunteer", "test-volunteer", volunteerPassword,
  );

  // ─── Create committees ────────────────────────────────

  const eventsCommittee = await db.committee.upsert({
    where: { id: "seed-events-committee" },
    update: { headUserId: superAdmin.id },
    create: {
      id: "seed-events-committee",
      name: "Events Committee",
      description: "Organizes community events and workshops",
      headUserId: superAdmin.id,
    },
  });

  const contentCommittee = await db.committee.upsert({
    where: { id: "seed-content-committee" },
    update: { headUserId: committeeHead.id, viceHeadUserId: viceHead.id },
    create: {
      id: "seed-content-committee",
      name: "Content Committee",
      description: "Creates educational content and tutorials",
      headUserId: committeeHead.id,
      viceHeadUserId: viceHead.id,
    },
  });

  // ─── Volunteer profiles ───────────────────────────────

  const eventsProfiles = [test3?.id, volunteer3.id].filter(Boolean);
  const contentProfiles = [volunteer2.id];

  for (const uid of eventsProfiles) {
    if (!uid) continue;
    const volunteerProfile = await db.volunteerProfile.upsert({
      where: { userId: uid },
      update: {},
      create: { userId: uid, committeeId: eventsCommittee.id, pointsBalance: 0 },
    });
    await ensureRole(uid, "VOLUNTEER", "COMMITTEE", eventsCommittee.id, superAdmin.id);

    if (uid === test3?.id) {
      await db.volunteerProfile.update({
        where: { userId: uid },
        data: { pointsBalance: 150 },
      });
    }
  }

  for (const uid of contentProfiles) {
    if (!uid) continue;
    await db.volunteerProfile.upsert({
      where: { userId: uid },
      update: {},
      create: { userId: uid, committeeId: contentCommittee.id, pointsBalance: 0 },
    });
    await ensureRole(uid, "VOLUNTEER", "COMMITTEE", contentCommittee.id, superAdmin.id);
  }

  // ─── Tasks ────────────────────────────────────────────

  const task1 = await db.task.upsert({
    where: { id: "seed-task-1" },
    update: {},
    create: {
      id: "seed-task-1",
      committeeId: eventsCommittee.id,
      title: "Organize Monthly Workshop",
      description: "Plan and execute the monthly community workshop",
      pointValue: 100,
      assignedToUserId: test3?.id,
      status: "IN_PROGRESS",
      createdByUserId: superAdmin.id,
    },
  });

  const task2 = await db.task.upsert({
    where: { id: "seed-task-2" },
    update: {},
    create: {
      id: "seed-task-2",
      committeeId: eventsCommittee.id,
      title: "Update Event Posters",
      description: "Design and update event promotional materials",
      pointValue: 50,
      status: "TO_DO",
      createdByUserId: superAdmin.id,
    },
  });

  await db.task.upsert({
    where: { id: "seed-task-3" },
    update: {},
    create: {
      id: "seed-task-3",
      committeeId: contentCommittee.id,
      title: "Write Blog Post",
      description: "Write a blog post about community achievements",
      pointValue: 75,
      status: "DONE",
      completedAt: new Date(),
      createdByUserId: superAdmin.id,
    },
  });

  await db.task.upsert({
    where: { id: "seed-task-4" },
    update: {},
    create: {
      id: "seed-task-4",
      committeeId: contentCommittee.id,
      title: "Create Social Media Content",
      description: "Design graphics for upcoming event promotion",
      pointValue: 60,
      assignedToUserId: volunteer2.id,
      status: "TO_DO",
      createdByUserId: committeeHead.id,
    },
  });

  // ─── Points ledger entries ────────────────────────────

  if (test3) {
    const volunteerProfile = await db.volunteerProfile.findUnique({
      where: { userId: test3.id },
    });
    if (volunteerProfile) {
      const existingEntry = await db.pointsLedgerEntry.findFirst({
        where: { volunteerProfileId: volunteerProfile.id, taskId: task1.id },
      });
      if (!existingEntry) {
        await db.pointsLedgerEntry.createMany({
          data: [
            { volunteerProfileId: volunteerProfile.id, amount: 75, balanceAfter: 75, type: "TASK_COMPLETION", taskId: task1.id, awardedByUserId: superAdmin.id, reason: "Completed blog post task" },
            { volunteerProfileId: volunteerProfile.id, amount: 50, balanceAfter: 125, type: "BONUS", awardedByUserId: superAdmin.id, reason: "Bonus for early completion" },
            { volunteerProfileId: volunteerProfile.id, amount: 25, balanceAfter: 150, type: "TASK_COMPLETION", taskId: task1.id, awardedByUserId: superAdmin.id, reason: "Partial credit for workshop planning" },
          ],
        });
      }
    }
  }

  console.log(`
Leadership demo accounts prepared (development only).
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Created 2 committees, 5 volunteer profiles, 4 tasks, and points entries.
Credentials come from ${DEMO_ACCOUNT_PASSWORD_ENV} and are not printed.`);
}

main()
  .then(async () => {
    await db.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await db.$disconnect();
    process.exit(1);
  });
