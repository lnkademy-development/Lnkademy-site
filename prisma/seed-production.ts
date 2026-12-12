import type { CertificateTemplateType, PrismaClient } from "@prisma/client";

/**
 * Production-safe platform initialization.
 *
 * This module deliberately contains NO user, credential-account, role
 * assignment, or demo-account creation. Running it can never create a user
 * row. The system-owned platform revenue account is created only by the
 * separate, explicit operator bootstrap script
 * (`scripts/bootstrap-platform-account.ts`).
 */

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
  { key: "affiliate_program_enabled", value: "true", valueType: "BOOLEAN" as const, description: "Whether the affiliate program is active platform-wide (paused disables new commission attribution)" },
  { key: "affiliate_attribution_window_days", value: "7", valueType: "NUMBER" as const, description: "Attribution window in days: a referred user's first purchase must happen within this window to earn the affiliate commission" },
  { key: "signup_verification_enabled", value: "true", valueType: "BOOLEAN" as const, description: "Whether new users must verify their email before accessing the dashboard. Disable to allow immediate access." },
  { key: "deep_analysis_course_price", value: "50", valueType: "NUMBER" as const, description: "Price in EGP for an instructor deep analysis request per standard course" },
  { key: "deep_analysis_diploma_price", value: "100", valueType: "NUMBER" as const, description: "Price in EGP for an instructor deep analysis request per diploma/bundle" },
  { key: "topup_phone_required", value: "true", valueType: "BOOLEAN" as const, description: "Whether the phone number used to top up is required in the top-up form" },
  { key: "topup_info_text", value: "We are transitioning from Egyptian wallets to International payment methods. International will work soon.", valueType: "STRING" as const, description: "Informational text displayed on the top-up form" },
  { key: "help_content", value: JSON.stringify({ student: { en: { videoUrl: "", videoTitle: "", articles: [] }, ar: { videoUrl: "", videoTitle: "", articles: [] } }, instructor: { en: { videoUrl: "", videoTitle: "", articles: [] }, ar: { videoUrl: "", videoTitle: "", articles: [] } }, volunteer: { en: { videoUrl: "", videoTitle: "", articles: [] }, ar: { videoUrl: "", videoTitle: "", articles: [] } }, affiliate: { en: { videoUrl: "", videoTitle: "", articles: [] }, ar: { videoUrl: "", videoTitle: "", articles: [] } } }), valueType: "JSON" as const, description: "Per-role help/How-to content for the LNKADEMY help tab (video + articles per role per language)" },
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
  { key: "ai_student_daily_limit", value: "30", valueType: "NUMBER" as const, description: "Max student-bot messages per user per course per day" },
  { key: "ai_student_lifetime_limit", value: "300", valueType: "NUMBER" as const, description: "Max student-bot messages per user per course lifetime" },
  { key: "ai_instructor_daily_limit", value: "50", valueType: "NUMBER" as const, description: "Max instructor-bot messages per user per course per day" },
  { key: "ai_instructor_general_daily_limit", value: "30", valueType: "NUMBER" as const, description: "Max instructor-bot messages per user per day across all courses" },
  { key: "ai_max_input_tokens_per_message", value: "4000", valueType: "NUMBER" as const, description: "Max input tokens per outbound AI request message" },
  { key: "ai_max_messages_per_minute", value: "8", valueType: "NUMBER" as const, description: "Max AI chatbot messages per user per minute" },
  { key: "ai_chatbot_memory_messages", value: "10", valueType: "NUMBER" as const, description: "Max conversation history messages included as model context (last N)" },
];

const FEATURE_FLAGS_SEED = [
  { key: "affiliate_program", label: "Affiliate Program", description: "Enables the affiliate program: referral links, commission attribution, and the affiliate dashboard platform-wide.", enabled: true, defaultValue: true },
  { key: "ai_hub_assistant", label: "AI Hub Assistant", description: "Enables the instructor Hub Assistant AI chat and AI-assisted hub service requests.", enabled: true, defaultValue: true },
  { key: "code_execution", label: "Code Execution", description: "Enables running student code in code exercises (sandboxed execution).", enabled: true, defaultValue: true },
  { key: "diplomas", label: "Diplomas", description: "Enables diplomas platform-wide: creation, catalog pages, enrollment, and purchase.", enabled: true, defaultValue: true },
  { key: "promo_codes", label: "Promo Codes", description: "Enables promo code redemption on course/diploma purchases and instructor promo-code package purchases.", enabled: true, defaultValue: true },
  { key: "advertising_purchases", label: "Advertising / Boost Purchases", description: "Enables instructor purchases of sponsored placements and advertising campaigns.", enabled: true, defaultValue: true },
  { key: "explore_menu", label: "Explore Menu", description: "Shows the Explore mega-menu in the main navigation.", enabled: true, defaultValue: true },
  { key: "help_tab", label: "Help / How To Use LNKADEMY", description: "Shows the 'How to use LNKADEMY' help tab in all user dashboards.", enabled: true, defaultValue: true },
  { key: "instructor_referral", label: "Instructor Referral Program", description: "Enables the instructor referral program: referral links, referral stats, and balances for referring new instructors.", enabled: true, defaultValue: true },
  { key: "instructor_assistants", label: "Instructor Assistants (Team Roles)", description: "Enables instructor assistants: inviting assistant accounts and delegating course management tasks (editing, analytics, replies).", enabled: true, defaultValue: true },
  { key: "recording_places", label: "Nearby Recording Places", description: "Shows the 'Nearby Recording Places' tab in the Instructor Hub.", enabled: true, defaultValue: true },
];

const PAYMENT_METHOD_SEED = [
  { code: "VODAFONE_CASH", label: "Vodafone Cash", transferNumber: "+20 100 123 4567", instructions: "Send via Vodafone Cash to the number above, then enter the transaction reference.", sortOrder: 0 },
  { code: "INSTAPAY", label: "InstaPay", transferNumber: "+20 123 456 7890", instructions: "Transfer via InstaPay to the account above, then enter the transaction reference.", sortOrder: 1 },
  { code: "BANK_TRANSFER", label: "Bank Transfer", transferNumber: "+20 111 222 3334", instructions: "Transfer via your bank to the account number above, then enter the transaction reference.", sortOrder: 2 },
  { code: "OTHER", label: "Other", transferNumber: "+20 100 000 0000", instructions: "Use any supported method and enter the transaction reference.", sortOrder: 3 },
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

const DEFAULT_CERT_TEMPLATES: {
  type: CertificateTemplateType;
  name: string;
  organizationName: string;
  title: string;
  recipientLabel: string;
  achievementLabel: string;
  accentColor: string;
  fontFamily: string;
  isDefault: boolean;
}[] = [
  {
    type: "COURSE",
    name: "Course Completion",
    organizationName: "LNKADEMY",
    title: "Certificate of Completion",
    recipientLabel: "This is to certify that",
    achievementLabel: "has successfully completed the course",
    accentColor: "#1a3a8f",
    fontFamily: "Inter",
    isDefault: true,
  },
  {
    type: "VOLUNTEER",
    name: "Volunteer Service",
    organizationName: "LNKADEMY",
    title: "Certificate of Volunteer Service",
    recipientLabel: "This is to certify that",
    achievementLabel: "for their valuable contribution to",
    accentColor: "#14b8a6",
    fontFamily: "Inter",
    isDefault: true,
  },
  {
    type: "HUB",
    name: "Program Completion",
    organizationName: "LNKADEMY",
    title: "Certificate of Program Completion",
    recipientLabel: "This is to certify that",
    achievementLabel: "has successfully completed the instructor program",
    accentColor: "#6366f1",
    fontFamily: "Inter",
    isDefault: true,
  },
];

export interface SeedProductionOptions {
  actorUserId: string | null;
}

/**
 * Resolve the existing admin used to attribute audit-style foreign keys
 * (updatedByUserId / createdByUserId). Never creates a user.
 */
export async function resolveProductionSeedActor(
  prisma: PrismaClient,
  explicitUserId: string | undefined = process.env.SEED_ADMIN_USER_ID
): Promise<string | null> {
  const explicit = explicitUserId?.trim();
  if (explicit) {
    const user = await prisma.user.findUnique({
      where: { id: explicit },
      select: { id: true },
    });
    if (!user) {
      throw new Error(
        `SEED_ADMIN_USER_ID "${explicit}" does not match any existing user.`
      );
    }
    return user.id;
  }

  const assignment = await prisma.roleAssignment.findFirst({
    where: {
      role: { in: ["SUPER_ADMIN", "ADMIN"] },
      revokedAt: null,
      user: { deletedAt: null },
    },
    orderBy: { grantedAt: "asc" },
    select: { userId: true },
  });

  return assignment?.userId ?? null;
}

export async function seedProductionCore(
  prisma: PrismaClient,
  options: SeedProductionOptions
): Promise<void> {
  const { actorUserId } = options;

  if (!actorUserId) {
    console.warn(
      "[seed] No existing ADMIN/SUPER_ADMIN actor found; skipping settings, " +
        "certificate templates, homepage layout, commission rules, and promo pricing. " +
        "Create the first administrator (scripts/create-admin.ts) and re-run to complete initialization."
    );
  }

  if (actorUserId) {
    for (const setting of PLATFORM_SETTINGS) {
      await prisma.platformSetting.upsert({
        where: { key: setting.key },
        update: { value: setting.value, updatedByUserId: actorUserId },
        create: { ...setting, updatedByUserId: actorUserId },
      });
    }
    console.log(`${PLATFORM_SETTINGS.length} platform settings seeded`);
  }

  for (const flag of FEATURE_FLAGS_SEED) {
    await prisma.featureFlag.upsert({
      where: { key: flag.key },
      update: { enabled: flag.enabled, updatedByUserId: actorUserId ?? undefined },
      create: { ...flag, updatedByUserId: actorUserId ?? undefined },
    });
  }
  console.log(`${FEATURE_FLAGS_SEED.length} feature flags seeded`);

  for (const pm of PAYMENT_METHOD_SEED) {
    await prisma.paymentMethodConfig.upsert({
      where: { code: pm.code },
      update: {
        label: pm.label,
        transferNumber: pm.transferNumber,
        instructions: pm.instructions,
        sortOrder: pm.sortOrder,
        updatedByUserId: actorUserId ?? undefined,
      },
      create: { ...pm, isActive: true, updatedByUserId: actorUserId ?? undefined },
    });
  }
  console.log(`${PAYMENT_METHOD_SEED.length} payment method configs seeded`);

  for (const category of DEFAULT_CATEGORIES) {
    await prisma.category.upsert({
      where: { slug: category.slug },
      update: {},
      create: { ...category, createdByUserId: actorUserId ?? undefined },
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

  if (actorUserId) {
    for (const template of DEFAULT_CERT_TEMPLATES) {
      await prisma.certificateTemplate.upsert({
        where: { name: template.name },
        update: {},
        create: { ...template, updatedByUserId: actorUserId },
      });
    }
    console.log(`${DEFAULT_CERT_TEMPLATES.length} certificate templates seeded`);

    const defaultLayout = PLATFORM_SETTINGS.find((s) => s.key === "default_homepage_layout")?.value ?? "[]";

    await prisma.homepageLayoutConfig.upsert({
      where: { locale: "en" },
      update: {},
      create: { locale: "en", sections: defaultLayout, updatedByUserId: actorUserId },
    });

    await prisma.homepageLayoutConfig.upsert({
      where: { locale: "ar" },
      update: {},
      create: { locale: "ar", sections: defaultLayout, updatedByUserId: actorUserId },
    });
    console.log("Homepage layout configs seeded (en, ar)");

    await prisma.sponsoredPlacementRate.upsert({
      where: { sectionKey: "homepage_sponsored_rail" },
      update: {},
      create: {
        sectionKey: "homepage_sponsored_rail",
        pricePerDay: 50,
        isActive: true,
        updatedByUserId: actorUserId,
      },
    });
    console.log("Sponsored placement rate seeded");

    const defaultCommissionRules = [
      { scope: "GLOBAL" as const, instructorId: null, rate: 0.30 },
      { scope: "REFERRAL" as const, instructorId: null, rate: 0.15 },
      { scope: "AFFILIATE" as const, instructorId: null, rate: 0.05 },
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
            createdByUserId: actorUserId,
          },
        });
      }
    }
    console.log("Default commission rules seeded (GLOBAL 30%, REFERRAL 15%)");

    const existingPricing = await prisma.promoCodePricingSetting.findFirst();
    if (!existingPricing) {
      await prisma.promoCodePricingSetting.create({
        data: { baseFee: 2, perHourFee: 0.5, updatedByUserId: actorUserId },
      });
      console.log("Promo code pricing settings seeded (baseFee=2, perHourFee=0.5)");
    }
  }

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
}
