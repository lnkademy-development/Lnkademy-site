import "dotenv/config";
import { PrismaClient, Role, ScopeType } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword } from "better-auth/crypto";

const adapter = new PrismaPg({
  connectionString: process.env.DATABASE_URL!,
});
const prisma = new PrismaClient({ adapter });

const PLATFORM_SETTINGS = [
  { key: "min_payout_amount_egp", value: "500", valueType: "NUMBER" as const, description: "Minimum payout amount in EGP" },
  { key: "enrollment_requires_approval", value: "false", valueType: "BOOLEAN" as const, description: "Whether enrollment requires admin approval after wallet debit" },
  { key: "certificate_min_progress", value: "100", valueType: "NUMBER" as const, description: "Minimum progress percentage to issue certificate" },
  { key: "lesson_completion_threshold", value: "80", valueType: "NUMBER" as const, description: "Watch time percentage to auto-complete a lesson" },
  { key: "sponsored_placement_default_days", value: "30", valueType: "NUMBER" as const, description: "Default sponsored placement duration in days" },
  { key: "max_video_url_requests_per_hour", value: "60", valueType: "NUMBER" as const, description: "Rate limit for video URL requests per user per hour" },
  { key: "platform_currency", value: "EGP", valueType: "STRING" as const, description: "Platform default currency" },
  { key: "platform_name", value: "LNKADEMY", valueType: "STRING" as const, description: "Platform display name" },
  { key: "support_email", value: "support@lnkademy.com", valueType: "STRING" as const, description: "Support contact email" },
  { key: "instructor_earning_percent", value: "70", valueType: "NUMBER" as const, description: "Percentage of enrollment price credited to instructor as earning" },
  { key: "payout_sla_days", value: "7", valueType: "NUMBER" as const, description: "SLA window in days for admin to process payout requests" },
  { key: "admin_max_commission_rate", value: "0.5", valueType: "NUMBER" as const, description: "Maximum commission rate (0-1) that Admins can set for per-instructor overrides" },
  { key: "instructor_badge_weight", value: "0.05", valueType: "NUMBER" as const, description: "Weight (0-1) of instructor badge standing inside the Phase 11 recommendation composite score" },
  { key: "default_homepage_layout", value: JSON.stringify([
    { type: "search_hero", enabled: true, order: 0, config: {} },
    { type: "category_pills", enabled: true, order: 1, config: {} },
    { type: "trending_courses", enabled: true, order: 2, config: {} },
    { type: "popular_courses", enabled: true, order: 3, config: {} },
    { type: "new_releases", enabled: true, order: 4, config: {} },
    { type: "category_browser", enabled: true, order: 5, config: {} },
    { type: "sponsored", enabled: true, order: 6, config: {} },
    { type: "why_lnkademy", enabled: true, order: 7, config: {} },
    { type: "best_instructors", enabled: true, order: 8, config: {} },
  ]), valueType: "JSON" as const, description: "Default homepage section layout" },
];

const DEFAULT_CATEGORIES = [
  { name: "Web Development", slug: "web-development", icon: "Globe", sortOrder: 0 },
  { name: "Mobile Development", slug: "mobile-development", icon: "Smartphone", sortOrder: 1 },
  { name: "Data Science", slug: "data-science", icon: "BarChart3", sortOrder: 2 },
  { name: "AI & Machine Learning", slug: "ai-machine-learning", icon: "Brain", sortOrder: 3 },
  { name: "Design", slug: "design", icon: "Palette", sortOrder: 4 },
  { name: "Business", slug: "business", icon: "Briefcase", sortOrder: 5 },
  { name: "Marketing", slug: "marketing", icon: "Megaphone", sortOrder: 6 },
  { name: "Cybersecurity", slug: "cybersecurity", icon: "Shield", sortOrder: 7 },
  { name: "DevOps", slug: "devops", icon: "Server", sortOrder: 8 },
  { name: "Database", slug: "database", icon: "Database", sortOrder: 9 },
];

const DEFAULT_BADGES = [
  { key: "first_published", title: "First Published Course", description: "Published your first course on the platform.", metric: "PUBLISHED_COURSES" as const, threshold: 1, points: 5, icon: "Rocket", sortOrder: 1 },
  { key: "published_author", title: "Published Author", description: "Published 5 courses on the platform.", metric: "PUBLISHED_COURSES" as const, threshold: 5, points: 15, icon: "BookOpen", sortOrder: 2 },
  { key: "students_100", title: "100 Students Taught", description: "Taught 100 students across your courses.", metric: "TOTAL_STUDENTS" as const, threshold: 100, points: 15, icon: "Users", sortOrder: 3 },
  { key: "students_500", title: "500 Students Taught", description: "Taught 500 students across your courses.", metric: "TOTAL_STUDENTS" as const, threshold: 500, points: 25, icon: "Users", sortOrder: 4 },
  { key: "top_rated", title: "Top-Rated Instructor", description: "Maintain an average rating of 4.5 or higher.", metric: "AVERAGE_RATING" as const, threshold: 4.5, points: 15, icon: "Star", sortOrder: 5 },
  { key: "community_trusted", title: "Community Trusted", description: "Collected 20 reviews across your courses.", metric: "TOTAL_REVIEWS" as const, threshold: 20, points: 15, icon: "MessageSquareHeart", sortOrder: 6 },
  { key: "certified_completions", title: "Certified Completions", description: "Graduated 10 students with certificates.", metric: "CERTIFIED_STUDENTS" as const, threshold: 10, points: 10, icon: "GraduationCap", sortOrder: 7 },
];

async function seedUser(
  email: string,
  name: string,
  username: string,
  password: string,
  roles: { role: Role; scopeType?: ScopeType; notes?: string }[],
  grantedByUserId: string | null,
) {
  const user = await prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      email,
      name,
      username,
      emailVerified: true,
      locale: "en",
    },
  });

  const existingAccount = await prisma.account.findFirst({
    where: { userId: user.id, providerId: "credential" },
  });

  if (!existingAccount) {
    const hashedPassword = await hashPassword(password);
    await prisma.account.create({
      data: {
        accountId: user.id,
        providerId: "credential",
        userId: user.id,
        password: hashedPassword,
      },
    });
    console.log(`  Credential account created for ${email}`);
  }

  for (const { role, scopeType = "GLOBAL" as ScopeType, notes } of roles) {
    const existing = await prisma.roleAssignment.findFirst({
      where: { userId: user.id, role, revokedAt: null },
    });
    if (!existing) {
      await prisma.roleAssignment.create({
        data: {
          userId: user.id,
          role,
          scopeType,
          grantedByUserId: grantedByUserId || null,
          notes,
        },
      });
    }
  }

  const existingWallet = await prisma.wallet.findUnique({
    where: { userId: user.id },
  });
  if (!existingWallet) {
    await prisma.wallet.create({
      data: { userId: user.id, balance: 0, currency: "EGP" },
    });
  }

  return user;
}

async function recomputeBadgesFor(instructorId: string) {
  const badges = await prisma.instructorBadge.findMany({ where: { enabled: true } });
  if (badges.length === 0) return;

  const [publishedCount, enrollments, ratingAgg, reviewCount, certCount] = await Promise.all([
    prisma.course.count({ where: { instructorId, status: "PUBLISHED" } }),
    prisma.enrollment.findMany({
      where: {
        course: { instructorId, status: "PUBLISHED" },
        status: { in: ["ACTIVE", "COMPLETED"] },
      },
      select: { userId: true },
    }),
    prisma.course.aggregate({
      where: { instructorId, status: "PUBLISHED", averageRating: { gt: 0 } },
      _avg: { averageRating: true },
    }),
    prisma.courseReview.count({
      where: { course: { instructorId, status: "PUBLISHED" } },
    }),
    prisma.certificate.count({
      where: { course: { instructorId, status: "PUBLISHED" } },
    }),
  ]);

  const metricValues: Record<string, number> = {
    PUBLISHED_COURSES: publishedCount,
    TOTAL_STUDENTS: new Set(enrollments.map((e) => e.userId)).size,
    AVERAGE_RATING: ratingAgg._avg.averageRating ?? 0,
    TOTAL_REVIEWS: reviewCount,
    CERTIFIED_STUDENTS: certCount,
  };

  const earned = badges
    .filter((b) => metricValues[b.metric] >= b.threshold)
    .map((b) => ({ instructorId, badgeId: b.id, metricValue: metricValues[b.metric] }));

  if (earned.length > 0) {
    await prisma.instructorBadgeAward.createMany({ data: earned, skipDuplicates: true });
  }
}

async function main() {
  console.log("Seeding database...");

  const superAdmin = await seedUser(
    "admin@lnkademy.com",
    "Super Admin",
    "superadmin",
    "Admin123!",
    [{ role: "SUPER_ADMIN", notes: "Initial super admin from seed" }],
    null,
  );
  console.log(`Super admin: ${superAdmin.email} (id: ${superAdmin.id})`);

  // ─── System-owned Platform Revenue wallet ───────────────
  // No login/account — it only accumulates PLATFORM_COMMISSION ledger entries.
  const platformUser = await prisma.user.upsert({
    where: { email: "platform@lnkademy.com" },
    update: {},
    create: {
      email: "platform@lnkademy.com",
      name: "Platform Revenue",
      username: "platform-revenue",
      emailVerified: true,
      locale: "en",
      isSystem: true,
    },
  });
  const existingPlatformWallet = await prisma.wallet.findUnique({
    where: { userId: platformUser.id },
  });
  if (!existingPlatformWallet) {
    await prisma.wallet.create({
      data: { userId: platformUser.id, balance: 0, currency: "EGP" },
    });
  }
  console.log(`Platform revenue wallet: ${platformUser.id}`);

  const demoInstructor = await seedUser(
    "instructor@lnkademy.com",
    "Demo Instructor",
    "demo-instructor",
    "Instructor123!",
    [
      { role: "STUDENT" },
      { role: "INSTRUCTOR" },
    ],
    superAdmin.id,
  );

  await prisma.instructorProfile.upsert({
    where: { userId: demoInstructor.id },
    update: {},
    create: {
      userId: demoInstructor.id,
      bio: "Senior software engineer with 10+ years of experience in full-stack development.",
      experience: "10+ years",
      domains: ["Web Development", "TypeScript", "React", "Node.js"],
      verified: true,
      referralToken: crypto.randomUUID().replace(/-/g, "").slice(0, 16),
      socialLinks: { twitter: "https://twitter.com/demo", linkedin: "https://linkedin.com/in/demo" },
    },
  });
  console.log(`Demo instructor: ${demoInstructor.email} (id: ${demoInstructor.id})`);

  const demoStudent = await seedUser(
    "student@lnkademy.com",
    "Demo Student",
    "demo-student",
    "Student123!",
    [{ role: "STUDENT" }],
    superAdmin.id,
  );
  console.log(`Demo student: ${demoStudent.email} (id: ${demoStudent.id})`);

  for (const setting of PLATFORM_SETTINGS) {
    await prisma.platformSetting.upsert({
      where: { key: setting.key },
      update: { value: setting.value },
      create: { ...setting, updatedByUserId: superAdmin.id },
    });
  }
  console.log(`${PLATFORM_SETTINGS.length} platform settings seeded`);

  for (const category of DEFAULT_CATEGORIES) {
    await prisma.category.upsert({
      where: { slug: category.slug },
      update: {},
      create: { ...category, createdByUserId: superAdmin.id },
    });
  }
  console.log(`${DEFAULT_CATEGORIES.length} categories seeded`);

  for (const badge of DEFAULT_BADGES) {
    await prisma.instructorBadge.upsert({
      where: { key: badge.key },
      update: {},
      create: badge,
    });
  }
  console.log(`${DEFAULT_BADGES.length} instructor badges seeded`);

  await recomputeBadgesFor(demoInstructor.id);
  console.log(`Demo instructor badges recomputed`);

  const defaultLayout = PLATFORM_SETTINGS.find(s => s.key === "default_homepage_layout")?.value ?? "[]";

  await prisma.homepageLayoutConfig.upsert({
    where: { locale: "en" },
    update: {},
    create: { locale: "en", sections: defaultLayout, updatedByUserId: superAdmin.id },
  });

  await prisma.homepageLayoutConfig.upsert({
    where: { locale: "ar" },
    update: {},
    create: { locale: "ar", sections: defaultLayout, updatedByUserId: superAdmin.id },
  });
  console.log("Homepage layout configs seeded (en, ar)");

  await prisma.sponsoredPlacementRate.upsert({
    where: { sectionKey: "homepage_sponsored_rail" },
    update: {},
    create: {
      sectionKey: "homepage_sponsored_rail",
      pricePerDay: 50,
      isActive: true,
      updatedByUserId: superAdmin.id,
    },
  });
  console.log("Sponsored placement rate seeded");

  // ─── Financial Policy Engine: Commission Rules ──────────
  const defaultCommissionRules = [
    { scope: "GLOBAL" as const, instructorId: null, rate: 0.30 },
    { scope: "REFERRAL" as const, instructorId: null, rate: 0.15 },
  ];
  for (const rule of defaultCommissionRules) {
    const existing = await prisma.commissionRule.findFirst({
      where: { scope: rule.scope, instructorId: rule.instructorId, effectiveTo: null },
    });
    if (!existing) {
      await prisma.commissionRule.create({
        data: {
          scope: rule.scope,
          instructorId: rule.instructorId,
          rate: rule.rate,
          createdByUserId: superAdmin.id,
        },
      });
    }
  }
  console.log("Default commission rules seeded (GLOBAL 30%, REFERRAL 15%)");

  // ─── Financial Policy Engine: Promo Code Pricing ────────
  let existingPricing = await prisma.promoCodePricingSetting.findFirst();
  if (!existingPricing) {
    await prisma.promoCodePricingSetting.create({
      data: { baseFee: 2, perHourFee: 0.5, updatedByUserId: superAdmin.id },
    });
    console.log("Promo code pricing settings seeded (baseFee=2, perHourFee=0.5)");
  }

  // ─── Financial Policy Engine: Validity Tiers ────────────
  const defaultTiers = [
    { label: "1 Month", months: 1, multiplier: 1.0, sortOrder: 0 },
    { label: "3 Months", months: 3, multiplier: 1.25, sortOrder: 1 },
    { label: "6 Months", months: 6, multiplier: 1.5, sortOrder: 2 },
    { label: "12 Months", months: 12, multiplier: 2.0, sortOrder: 3 },
    { label: "2 Weeks (Custom)", months: 0.5, multiplier: 0.75, sortOrder: 4 },
  ];
  for (const tier of defaultTiers) {
    const existing = await prisma.promoCodeValidityTier.findFirst({
      where: { label: tier.label },
    });
    if (!existing) {
      await prisma.promoCodeValidityTier.create({ data: tier });
    }
  }
  console.log(`${defaultTiers.length} validity tiers seeded (including custom 2-week tier)`);

  console.log("\nSeed completed successfully!");
  console.log("\nTest accounts:");
  console.log("  Super Admin: admin@lnkademy.com / Admin123!");
  console.log("  Instructor:  instructor@lnkademy.com / Instructor123!");
  console.log("  Student:     student@lnkademy.com / Student123!");
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
