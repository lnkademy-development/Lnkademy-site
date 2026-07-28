import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const db = new PrismaClient({ adapter });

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

  const test3 = await db.user.findUnique({
    where: { email: "test3@test.com" },
    select: { id: true },
  });

  // Create committees
  const eventsCommittee = await db.committee.upsert({
    where: { id: "seed-events-committee" },
    update: {},
    create: {
      id: "seed-events-committee",
      name: "Events Committee",
      description: "Organizes community events and workshops",
      headUserId: superAdmin.id,
    },
  });

  const contentCommittee = await db.committee.upsert({
    where: { id: "seed-content-committee" },
    update: {},
    create: {
      id: "seed-content-committee",
      name: "Content Committee",
      description: "Creates educational content and tutorials",
      headUserId: superAdmin.id,
    },
  });

  // Create volunteer profile for test3
  let volunteerProfile = null;
  if (test3) {
    volunteerProfile = await db.volunteerProfile.upsert({
      where: { userId: test3.id },
      update: {},
      create: {
        userId: test3.id,
        committeeId: eventsCommittee.id,
        pointsBalance: 150,
      },
    });
  }

  // Create tasks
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

  const task3 = await db.task.upsert({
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

  // Create points ledger entries
  if (volunteerProfile) {
    const existingEntry = await db.pointsLedgerEntry.findFirst({
      where: {
        volunteerProfileId: volunteerProfile.id,
        taskId: task3.id,
      },
    });

    if (!existingEntry) {
      await db.pointsLedgerEntry.create({
        data: {
          volunteerProfileId: volunteerProfile.id,
          amount: 75,
          balanceAfter: 75,
          type: "TASK_COMPLETION",
          taskId: task3.id,
          awardedByUserId: superAdmin.id,
          reason: "Completed blog post task",
        },
      });

      await db.pointsLedgerEntry.create({
        data: {
          volunteerProfileId: volunteerProfile.id,
          amount: 50,
          balanceAfter: 125,
          type: "BONUS",
          awardedByUserId: superAdmin.id,
          reason: "Bonus for early completion",
        },
      });

      await db.pointsLedgerEntry.create({
        data: {
          volunteerProfileId: volunteerProfile.id,
          amount: 25,
          balanceAfter: 150,
          type: "TASK_COMPLETION",
          taskId: task1.id,
          awardedByUserId: superAdmin.id,
          reason: "Partial credit for workshop planning",
        },
      });
    }
  }

  // Assign roles for test3 if not already
  if (test3) {
    const existingRole = await db.roleAssignment.findFirst({
      where: {
        userId: test3.id,
        role: "VOLUNTEER",
        scopeType: "COMMITTEE",
        scopeId: eventsCommittee.id,
      },
    });

    if (!existingRole) {
      await db.roleAssignment.create({
        data: {
          userId: test3.id,
          role: "VOLUNTEER",
          scopeType: "COMMITTEE",
          scopeId: eventsCommittee.id,
          grantedByUserId: superAdmin.id,
        },
      });
    }
  }

  console.log(`Created ${2} committees, ${1} volunteer profile, ${3} tasks, ${3} points entries`);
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
