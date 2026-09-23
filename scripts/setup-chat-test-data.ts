import "dotenv/config";
import { randomBytes } from "node:crypto";
import { PrismaClient, Prisma } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword } from "better-auth/crypto";

/**
 * One-off: create end-to-end browser test data for the AI chat UI (Prompt 5).
 *  - Enables (and reports) the legacy flag/setting rows that gate widget
 *    visibility: featureFlag course_ai_assistant + PlatformSettings
 *    ai_enabled, ai_student_visible, ai_instructor_toggle.
 *  - Creates 3 credential accounts (student / instructor / super admin),
 *    each with a RoleAssignment + Wallet, mirroring scripts/create-admin.ts.
 *  - Creates one PUBLISHED demo course owned by the instructor with modules
 *    and lessons, a COMPLETED EN manual transcript, and an ACTIVE enrollment
 *    for the student.
 * Idempotent: safe to re-run; passwords rotate on every run.
 * Usage: npx tsx scripts/setup-chat-test-data.ts
 */
const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL!,
});
const prisma = new PrismaClient({ adapter });

// ─── Test accounts ────────────────────────────────────────────────────

interface TestAccount {
  email: string;
  name: string;
  username: string;
  role: string;
  password: string;
}

function makePassword(): string {
  return `Lnk${randomBytes(12).toString("base64url")}!7`;
}

const ACCOUNTS: TestAccount[] = [
  {
    email: "student-test@lnkademy.com",
    name: "Student Test",
    username: "student-test",
    role: "STUDENT",
    password: makePassword(),
  },
  {
    email: "instructor-test@lnkademy.com",
    name: "Instructor Test",
    username: "instructor-test",
    role: "INSTRUCTOR",
    password: makePassword(),
  },
  {
    email: "superadmin-test@lnkademy.com",
    name: "Super Admin Test",
    username: "superadmin-test",
    role: "SUPER_ADMIN",
    password: makePassword(),
  },
];

// ─── Flag/setting rows checked by the chat widget ─────────────────────

const FLAG_KEY = "course_ai_assistant";
const SETTING_GATES = [
  {
    key: "ai_enabled",
    description:
      "Master switch for Course AI Assistant. When false, all AI features are disabled platform-wide.",
  },
  {
    key: "ai_student_visible",
    description: "Students see AI assistant UI in the player.",
  },
  {
    key: "ai_instructor_toggle",
    description: "Instructors may toggle AI assistant per-course.",
  },
] as const;

// ─── Demo course data ─────────────────────────────────────────────────

const COURSE_SLUG = "introduction-to-digital-marketing";
const COURSE_TITLE = "Introduction to Digital Marketing";

const MODULES: {
  title: string;
  lessons: { title: string; sortOrder: number; videoDurationSec: number }[];
}[] = [
  {
    title: "Foundations of Digital Marketing",
    lessons: [
      { title: "What is Digital Marketing?", sortOrder: 1, videoDurationSec: 540 },
      { title: "The Marketing Funnel and AIDA", sortOrder: 2, videoDurationSec: 600 },
      { title: "Defining Goals and KPIs", sortOrder: 3, videoDurationSec: 480 },
    ],
  },
  {
    title: "Search and Social Campaigns",
    lessons: [
      { title: "Search Ads: CPC and CTR", sortOrder: 1, videoDurationSec: 660 },
      { title: "Social Media Marketing Basics", sortOrder: 2, videoDurationSec: 570 },
    ],
  },
];

const TRANSCRIPT = `Welcome to Introduction to Digital Marketing. In this first module you will learn what digital marketing actually is, why modern businesses need it, and how to plan a campaign with clear goals instead of guessing. Throughout this course we refer to a single definition: digital marketing is the use of digital channels and technologies to reach, engage, and convert a target audience. In this course we use the terms organic reach and paid reach. Organic reach means communicating with an audience without paying for distribution, for example through a well-ranked blog post. Paid reach means buying visibility, for example through search ads or boosted social posts.

We build every campaign in this course on the AIDA model, which stands for Attention, Interest, Desire, and Action. Attention is the first step: your audience must notice your message. Interest means they understand why your offer matters. Desire means they want what you provide. Action is the final step: the click, sign-up, or purchase. In this course we treat AIDA as a checklist: if a part of your funnel is weak, identify which of the four stages is broken and fix that stage first.

A clear goal is more valuable than a large budget. In this course we define a marketing KPI as a measurable number that shows whether a campaign objective is being met. We recommend you define at least one primary KPI before launching, such as cost per acquisition or click-through rate. Without a baseline, you cannot judge whether a change helped or hurt the campaign.

Now we move to search advertising, where two of the most important metrics in this course appear: cost per click and click-through rate. In this course we define cost per click, or CPC, as the amount an advertiser pays each time a user clicks on their ad. We define click-through rate, or CTR, as the percentage of people who see an ad and then click it. In this course we use a healthy CTR benchmark of 2 to 3 percent for text search ads; anything noticeably below that usually means the ad copy or the keyword match is weak. Remember the difference: CPC tells you about cost, while CTR tells you about relevance and appeal.

Finally, we discuss money. In this course we define customer acquisition cost, or CAC, as the total marketing spend divided by the number of new customers gained from that spend. If you spend two thousand dollars on a campaign and gain forty customers, your CAC is fifty dollars per customer. We also define conversion rate as the percentage of visitors who complete the desired action, and in this course we set a baseline landing page conversion rate of 1.5 percent as a realistic starting point for a new campaign. Use the numbers and definitions from this course as your own baseline, then improve them with experiments and honest measurement.`;

const COURSE_DESCRIPTION =
  "Learn how modern digital marketing works end to end: the digital channels, the AIDA funnel, the KPIs you must track, and how search and social campaigns are actually planned and measured. A practical, definition-driven introduction for beginners with no prior marketing experience.";

// ─── Helpers ──────────────────────────────────────────────────────────

function effectiveBoolean(value: string | null, fallback: boolean): boolean {
  if (value === null) return fallback;
  return value === "true";
}

async function flagActorId(): Promise<string> {
  const superAdmin = await prisma.user.findFirst({
    where: { roleAssignments: { some: { role: "SUPER_ADMIN", revokedAt: null } } },
    select: { id: true },
  });
  return superAdmin?.id ?? "user-flag-actor-fallback";
}

// ─── Main ─────────────────────────────────────────────────────────────

async function main(): Promise<void> {
  // ── Step 1a: report current gate values (before any change) ──
  const flagRow = await prisma.featureFlag.findUnique({ where: { key: FLAG_KEY } });
  const settingRows = await prisma.platformSetting.findMany({
    where: { key: { in: SETTING_GATES.map((s) => s.key) } },
  });
  const byKey = new Map(settingRows.map((r) => [r.key, r.value]));

  const flagCurrent = flagRow?.enabled ?? true;
  const settingCurrent: Record<string, boolean> = {};
  for (const s of SETTING_GATES) {
    settingCurrent[s.key] = effectiveBoolean(byKey.get(s.key) ?? null, true);
  }

  console.log("CURRENT GATE VALUES");
  console.log(`  featureFlag ${FLAG_KEY}: ${flagCurrent}`);
  for (const s of SETTING_GATES) {
    console.log(
      `  setting ${s.key}: ${settingCurrent[s.key]} (row present: ${byKey.has(s.key)})`
    );
  }

  // ── Step 1b/3/4: ensure accounts exist (actor for gate changes) ──
  const createdAccounts: { account: TestAccount; id: string; created: boolean }[] = [];
  let instructorId = "";

  for (const account of ACCOUNTS) {
    const user = await prisma.user.upsert({
      where: { email: account.email },
      update: { name: account.name, username: account.username },
      create: {
        email: account.email,
        name: account.name,
        username: account.username,
        emailVerified: true,
        locale: "en",
      },
    });

    let created = false;
    const existingAccount = await prisma.account.findFirst({
      where: { userId: user.id, providerId: "credential" },
    });
    const passwordHash = await hashPassword(account.password);
    if (!existingAccount) {
      await prisma.account.create({
        data: {
          providerId: "credential",
          accountId: user.id,
          userId: user.id,
          password: passwordHash,
        },
      });
      created = true;
      console.log(`  credential created for ${account.email}`);
    } else {
      await prisma.account.update({
        where: { id: existingAccount.id },
        data: { password: passwordHash },
      });
      console.log(`  credential password rotated for ${account.email}`);
    }

    const existingRole = await prisma.roleAssignment.findFirst({
      where: { userId: user.id, role: account.role as never, revokedAt: null },
    });
    if (!existingRole) {
      await prisma.roleAssignment.create({
        data: {
          userId: user.id,
          role: account.role as never,
          scopeType: "GLOBAL",
          grantedByUserId: null,
          notes: "Test account for AI chat UI verification",
        },
      });
      console.log(`  ${account.role} role assigned to ${account.email}`);
    }

    const existingWallet = await prisma.wallet.findUnique({ where: { userId: user.id } });
    if (!existingWallet) {
      await prisma.wallet.create({ data: { userId: user.id, balance: 0, currency: "EGP" } });
    }

    // Every INSTRUCTOR account must have an InstructorProfile: the enrollment
    // flow increments instructorProfile.totalStudents on every paid enrollment,
    // so a missing row crashes enrollCourse() with a Prisma P2025.
    if (account.role === "INSTRUCTOR") {
      const existingProfile = await prisma.instructorProfile.findUnique({
        where: { userId: user.id },
      });
      if (!existingProfile) {
        await prisma.instructorProfile.create({
          data: {
            userId: user.id,
            bio: "",
            experience: null,
            domains: [],
            cvUrl: null,
            socialLinks: {},
          },
        });
        console.log(`  instructor profile created for ${account.email}`);
      }
    }

    if (account.role === "INSTRUCTOR") instructorId = user.id;
    createdAccounts.push({ account, id: user.id, created });
  }

  const actorId = createdAccounts.find((a) => a.account.role === "SUPER_ADMIN")!.id;

  // ── Step 1c: enable any gate that is currently effectively false ──
  const changed: string[] = [];
  if (!flagCurrent) {
    await prisma.featureFlag.upsert({
      where: { key: FLAG_KEY },
      update: { enabled: true, updatedByUserId: actorId, updatedAt: new Date() },
      create: {
        key: FLAG_KEY,
        label: "Course AI Assistant",
        description:
          "Enables the AI tutor feature for courses: add-on purchase, daily message limits, and AI chat in the learning area.",
        enabled: true,
        defaultValue: true,
        updatedByUserId: actorId,
      },
    });
    changed.push(FLAG_KEY);
  }
  for (const s of SETTING_GATES) {
    if (!settingCurrent[s.key]) {
      await prisma.platformSetting.upsert({
        where: { key: s.key },
        update: {
          value: "true",
          valueType: "BOOLEAN",
          description: s.description,
          updatedByUserId: actorId,
          updatedAt: new Date(),
        },
        create: {
          key: s.key,
          value: "true",
          valueType: "BOOLEAN",
          description: s.description,
          updatedByUserId: actorId,
        },
      });
      changed.push(s.key);
    }
  }
  console.log(
    changed.length === 0
      ? "GATES: all already enabled — no changes needed"
      : `GATES ENABLED: ${changed.join(", ")}`
  );

  // ── Step 2: category (reuse existing, else create) ──
  let category = await prisma.category.findFirst({
    where: { slug: "marketing" },
  });
  if (!category) {
    category = await prisma.category.findFirst();
  }
  if (!category) {
    category = await prisma.category.create({
      data: { name: "Marketing", slug: "marketing", icon: "Megaphone", sortOrder: 6 },
    });
    console.log("  category created (marketing)");
  } else {
    console.log(`  category reused: ${category.name} (${category.slug}, id ${category.id})`);
  }

  // ── Step 4: demo course (PUBLISHED, instructor-owned) ──
  const course = await prisma.course.upsert({
    where: { slug: COURSE_SLUG },
    update: {
      title: COURSE_TITLE,
      description: COURSE_DESCRIPTION,
      categoryId: category.id,
      instructorId,
      status: "PUBLISHED",
      publishedAt: new Date(),
      level: "BEGINNER",
      language: "EN",
      price: new Prisma.Decimal("300.00"),
      aiAssistantEnabled: true,
      communityEnabled: true,
      estimatedHours: 6,
      learningOutcomes: [
        "Understand what digital marketing is and how digital channels work",
        "Apply the AIDA model to structure any campaign",
        "Define and measure marketing KPIs such as CPC, CTR, and CAC",
        "Plan a basic search and social media campaign with realistic benchmarks",
      ],
      prerequisites: "No prior marketing knowledge required.",
      targetAudience: "Beginners who want a practical introduction to digital marketing.",
      tags: ["marketing", "digital-marketing", "ads", "beginner"],
    },
    create: {
      slug: COURSE_SLUG,
      title: COURSE_TITLE,
      description: COURSE_DESCRIPTION,
      categoryId: category.id,
      instructorId,
      status: "PUBLISHED",
      publishedAt: new Date(),
      level: "BEGINNER",
      language: "EN",
      price: new Prisma.Decimal("300.00"),
      aiAssistantEnabled: true,
      communityEnabled: true,
      estimatedHours: 6,
      learningOutcomes: [
        "Understand what digital marketing is and how digital channels work",
        "Apply the AIDA model to structure any campaign",
        "Define and measure marketing KPIs such as CPC, CTR, and CAC",
        "Plan a basic search and social media campaign with realistic benchmarks",
      ],
      prerequisites: "No prior marketing knowledge required.",
      targetAudience: "Beginners who want a practical introduction to digital marketing.",
      tags: ["marketing", "digital-marketing", "ads", "beginner"],
    },
  });
  console.log(`  course ready: ${COURSE_SLUG} (${course.status}, id ${course.id})`);

  // ── Modules + lessons ── (delete-and-rebuild keeps them in sync)
  await prisma.lesson.deleteMany({ where: { module: { courseId: course.id } } });
  await prisma.module.deleteMany({ where: { courseId: course.id } });
  for (const [mi, mod] of MODULES.entries()) {
    const module = await prisma.module.create({
      data: { courseId: course.id, title: mod.title, sortOrder: mi + 1 },
    });
    for (const lesson of mod.lessons) {
      await prisma.lesson.create({
        data: {
          moduleId: module.id,
          title: lesson.title,
          type: "VIDEO",
          videoUrl: `https://example.com/videos/${COURSE_SLUG}/lesson-${lesson.sortOrder}.mp4`,
          videoDurationSec: lesson.videoDurationSec,
          sortOrder: lesson.sortOrder,
          isPreview: mi === 0 && lesson.sortOrder === 1,
        },
      });
    }
  }
  console.log("  course modules/lessons rebuilt (2 modules, 5 lessons)");

  // ── Step 5: COMPLETED EN manual transcript ──
  await prisma.courseTranscript.upsert({
    where: { courseId_language: { courseId: course.id, language: "EN" } },
    update: {
      transcript: TRANSCRIPT,
      processingStatus: "COMPLETED",
      source: "MANUAL",
      uploadedById: instructorId,
    },
    create: {
      courseId: course.id,
      language: "EN",
      transcript: TRANSCRIPT,
      processingStatus: "COMPLETED",
      source: "MANUAL",
      uploadedById: instructorId,
    },
  });
  console.log("  transcript ready: EN / COMPLETED / MANUAL");

  // ── Step 6: ACTIVE enrollment for the student ──
  const student = createdAccounts.find((a) => a.account.role === "STUDENT")!;
  await prisma.enrollment.upsert({
    where: { userId_courseId: { userId: student.id, courseId: course.id } },
    update: { status: "ACTIVE", completedAt: null },
    create: {
      userId: student.id,
      courseId: course.id,
      status: "ACTIVE",
      progressPercent: 0,
    },
  });
  console.log(`  enrollment ready: ${student.account.email} → ACTIVE in ${COURSE_SLUG}`);

  // ── Report ──
  console.log("\n=== MANUAL TESTING NOTE ===");
  console.log("Accounts (plaintext passwords — for manual login only):");
  for (const { account, id, created } of createdAccounts) {
    console.log(`  ${account.email} | password: ${account.password} | ${account.role} | id ${id}${created ? " (new)" : ""}`);
  }
  console.log(`Student course page URL (en): /en/courses/${COURSE_SLUG}/learn`);
  console.log("Widget flags after run:");
  console.log(`  featureFlag ${FLAG_KEY}: ${flagCurrent ? "true (was already true)" : "true (enabled now)"}`);
  for (const s of SETTING_GATES) {
    console.log(`  setting ${s.key}: ${settingCurrent[s.key] ? "true (was already true)" : "true (enabled now)"}`);
  }
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());