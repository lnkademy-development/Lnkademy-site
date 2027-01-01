/**
 * Reference data: the rows the platform needs to function.
 *
 * Shared by both seeds so there is one definition of the settings, categories,
 * commission rules, promo pricing, validity tiers, payment methods and the rest:
 *
 *   prisma/seed.ts             development: reference data + demo accounts,
 *                              courses and hub content
 *   prisma/seed-production.ts  production: reference data only, no users
 *                              (beyond the system revenue account), no demo
 *                              content, no fake courses
 */
import { Prisma, PrismaClient, CertificateTemplateType } from "@prisma/client";
import { LEGACY_RULES } from "../src/lib/services/hub-assistant";

export const PLATFORM_SETTINGS = [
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

export const FEATURE_FLAGS_SEED = [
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

// Only methods with a real receiving account carry a transfer number here. InstaPay
// holds the account students pay into; the others stay empty and are therefore not
// offered in the top-up flow until an admin sets them at
// /dashboard/admin/payment-methods. Never seed an invented number: it would look
// real, belong to nobody, and be shown to students as the place to send money.
export const PAYMENT_METHOD_SEED = [
  { code: "VODAFONE_CASH", label: "Vodafone Cash", transferNumber: "", instructions: "Send via Vodafone Cash to the number above, then enter the transaction reference.", sortOrder: 0 },
  { code: "INSTAPAY", label: "InstaPay", transferNumber: "01030037036", instructions: "Transfer via InstaPay to the account above, then enter the transaction reference.", sortOrder: 1 },
  { code: "BANK_TRANSFER", label: "Bank Transfer", transferNumber: "", instructions: "Transfer via your bank to the account number above, then enter the transaction reference.", sortOrder: 2 },
  { code: "OTHER", label: "Other", transferNumber: "", instructions: "Use any supported method and enter the transaction reference.", sortOrder: 3 },
];

export const DEFAULT_CATEGORIES = [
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

export const DEFAULT_BADGES = [
  { key: "first_published", title: "First Published Course", description: "Published your first course on the platform.", metric: "PUBLISHED_COURSES" as const, threshold: 1, points: 5, icon: "Rocket", sortOrder: 1 },
  { key: "published_author", title: "Published Author", description: "Published 5 courses on the platform.", metric: "PUBLISHED_COURSES" as const, threshold: 5, points: 15, icon: "BookOpen", sortOrder: 2 },
  { key: "students_100", title: "100 Students Taught", description: "Taught 100 students across your courses.", metric: "TOTAL_STUDENTS" as const, threshold: 100, points: 15, icon: "Users", sortOrder: 3 },
  { key: "students_500", title: "500 Students Taught", description: "Taught 500 students across your courses.", metric: "TOTAL_STUDENTS" as const, threshold: 500, points: 25, icon: "Users", sortOrder: 4 },
  { key: "top_rated", title: "Top-Rated Instructor", description: "Maintain an average rating of 4.5 or higher.", metric: "AVERAGE_RATING" as const, threshold: 4.5, points: 15, icon: "Star", sortOrder: 5 },
  { key: "community_trusted", title: "Community Trusted", description: "Collected 20 reviews across your courses.", metric: "TOTAL_REVIEWS" as const, threshold: 20, points: 15, icon: "MessageSquareHeart", sortOrder: 6 },
  { key: "certified_completions", title: "Certified Completions", description: "Graduated 10 students with certificates.", metric: "CERTIFIED_STUDENTS" as const, threshold: 10, points: 10, icon: "GraduationCap", sortOrder: 7 },
];

export const DEFAULT_CERT_TEMPLATES: {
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

export const DEFAULT_COMMISSION_RULES = [
  { scope: "GLOBAL" as const, instructorId: null, rate: 0.30 },
  { scope: "REFERRAL" as const, instructorId: null, rate: 0.15 },
  { scope: "AFFILIATE" as const, instructorId: null, rate: 0.05 },
];

export const PROMO_CODE_PRICING = { baseFee: 2, perHourFee: 0.5 };

export const PROMO_CODE_VALIDITY_TIERS = [
  { label: "1 Month", months: 1, multiplier: 1.0, sortOrder: 0 },
  { label: "3 Months", months: 3, multiplier: 1.25, sortOrder: 1 },
  { label: "6 Months", months: 6, multiplier: 1.5, sortOrder: 2 },
  { label: "12 Months", months: 12, multiplier: 2.0, sortOrder: 3 },
  { label: "2 Weeks (Custom)", months: 0.5, multiplier: 0.75, sortOrder: 4 },
];

export type ReferenceDataOptions = {
  /**
   * User id recorded as the creator/updater of these rows. Some of the tables
   * require it (certificate templates, homepage layout, commission rules), so
   * even a database with no human accounts needs one system actor.
   */
  actorUserId: string;
  /**
   * Whether the seeded payment methods carry the receiving numbers above.
   * Production passes false: the transfer numbers are the owner's to set at
   * /dashboard/admin/payment-methods, and an invented number would be shown to
   * students as the place to send money.
   */
  transferNumbers?: boolean;
  log?: (message: string) => void;
};

export type ReferenceDataSummary = {
  platformSettings: number;
  featureFlags: number;
  paymentMethods: number;
  categories: number;
  instructorBadges: number;
  certificateTemplates: number;
  homepageLayouts: number;
  sponsoredPlacementRates: number;
  commissionRules: number;
  promoCodePricing: number;
  promoCodeValidityTiers: number;
  hubAssistantRules: number;
  instructorHubPolicy: number;
};

/**
 * Write the reference data. Idempotent: every row is matched by its natural key
 * and re-running only fills in what is missing, never overwrites an admin's
 * later edits (payment transfer numbers are never updated, for example).
 */
export async function seedReferenceData(
  prisma: PrismaClient,
  options: ReferenceDataOptions
): Promise<ReferenceDataSummary> {
  const { actorUserId, transferNumbers = true, log = console.log } = options;

  const summary: ReferenceDataSummary = {
    platformSettings: 0,
    featureFlags: 0,
    paymentMethods: 0,
    categories: 0,
    instructorBadges: 0,
    certificateTemplates: 0,
    homepageLayouts: 0,
    sponsoredPlacementRates: 0,
    commissionRules: 0,
    promoCodePricing: 0,
    promoCodeValidityTiers: 0,
    hubAssistantRules: 0,
    instructorHubPolicy: 0,
  };

  for (const setting of PLATFORM_SETTINGS) {
    await prisma.platformSetting.upsert({
      where: { key: setting.key },
      update: { value: setting.value },
      create: { ...setting, updatedByUserId: actorUserId },
    });
    summary.platformSettings += 1;
  }
  log(`${summary.platformSettings} platform settings seeded`);

  for (const flag of FEATURE_FLAGS_SEED) {
    await prisma.featureFlag.upsert({
      where: { key: flag.key },
      update: { enabled: flag.enabled, updatedByUserId: actorUserId },
      create: { ...flag, updatedByUserId: actorUserId },
    });
    summary.featureFlags += 1;
  }
  log(`${summary.featureFlags} feature flags seeded`);

  for (const method of PAYMENT_METHOD_SEED) {
    await prisma.paymentMethodConfig.upsert({
      where: { code: method.code },
      // transferNumber is intentionally absent from the update branch: re-seeding
      // a live database must never overwrite the number an admin has already set.
      update: {
        label: method.label,
        instructions: method.instructions,
        sortOrder: method.sortOrder,
        updatedByUserId: actorUserId,
      },
      create: {
        ...method,
        transferNumber: transferNumbers ? method.transferNumber : "",
        isActive: true,
        updatedByUserId: actorUserId,
      },
    });
    summary.paymentMethods += 1;
  }
  log(
    `${summary.paymentMethods} payment method configs seeded${
      transferNumbers ? "" : " (no transfer numbers: set them in the admin panel)"
    }`
  );

  for (const category of DEFAULT_CATEGORIES) {
    await prisma.category.upsert({
      where: { slug: category.slug },
      update: {},
      create: { ...category, createdByUserId: actorUserId },
    });
    summary.categories += 1;
  }
  log(`${summary.categories} categories seeded`);

  for (const badge of DEFAULT_BADGES) {
    await prisma.instructorBadge.upsert({
      where: { key: badge.key },
      update: {},
      create: badge,
    });
    summary.instructorBadges += 1;
  }
  log(`${summary.instructorBadges} instructor badges seeded`);

  for (const template of DEFAULT_CERT_TEMPLATES) {
    await prisma.certificateTemplate.upsert({
      where: { name: template.name },
      update: {},
      create: { ...template, updatedByUserId: actorUserId },
    });
    summary.certificateTemplates += 1;
  }
  log(`${summary.certificateTemplates} certificate templates seeded`);

  const defaultLayout =
    PLATFORM_SETTINGS.find((setting) => setting.key === "default_homepage_layout")?.value ?? "[]";
  for (const locale of ["en", "ar"]) {
    await prisma.homepageLayoutConfig.upsert({
      where: { locale },
      update: {},
      create: { locale, sections: defaultLayout, updatedByUserId: actorUserId },
    });
    summary.homepageLayouts += 1;
  }
  log(`${summary.homepageLayouts} homepage layout configs seeded (en, ar)`);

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
  summary.sponsoredPlacementRates += 1;
  log(`${summary.sponsoredPlacementRates} sponsored placement rate seeded`);

  for (const rule of DEFAULT_COMMISSION_RULES) {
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
      summary.commissionRules += 1;
    }
  }
  log(`${summary.commissionRules} commission rules seeded (GLOBAL 30%, REFERRAL 15%, AFFILIATE 5%)`);

  const existingPricing = await prisma.promoCodePricingSetting.findFirst();
  if (!existingPricing) {
    await prisma.promoCodePricingSetting.create({
      data: { ...PROMO_CODE_PRICING, updatedByUserId: actorUserId },
    });
    summary.promoCodePricing += 1;
  }
  log(`${summary.promoCodePricing} promo code pricing setting seeded`);

  for (const tier of PROMO_CODE_VALIDITY_TIERS) {
    const existing = await prisma.promoCodeValidityTier.findFirst({ where: { label: tier.label } });
    if (!existing) {
      await prisma.promoCodeValidityTier.create({ data: tier });
      summary.promoCodeValidityTiers += 1;
    }
  }
  log(`${summary.promoCodeValidityTiers} validity tiers seeded (including custom 2-week tier)`);

  await prisma.instructorHubPolicy.upsert({
    where: { id: "singleton" },
    update: {},
    create: {
      id: "singleton",
      minYearsForAdvanced: 2,
      priorTeachingRequiredForAdvanced: true,
      courseCreationRequiredForAdvanced: true,
      publishedCoursesForExempt: 1,
      updatedById: actorUserId,
    },
  });
  summary.instructorHubPolicy += 1;
  log("Instructor Hub policy seeded (singleton)");

  for (const [index, rule] of LEGACY_RULES.entries()) {
    await prisma.hubAssistantIntentRule.upsert({
      where: { ruleKey: rule.ruleKey },
      update: {
        messageKey: rule.messageKey,
        keywords: rule.keywords,
        actionSpec: rule.actionSpec as unknown as Prisma.InputJsonValue,
        enabled: true,
        sortOrder: index,
      },
      create: {
        ruleKey: rule.ruleKey,
        messageKey: rule.messageKey,
        keywords: rule.keywords,
        actionSpec: rule.actionSpec as unknown as Prisma.InputJsonValue,
        enabled: true,
        sortOrder: index,
      },
    });
    summary.hubAssistantRules += 1;
  }
  log(`${summary.hubAssistantRules} Hub Assistant intent rules seeded`);

  return summary;
}
