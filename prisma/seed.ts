import "dotenv/config";
import { Prisma, PrismaClient, Role, ScopeType, CertificateTemplateType } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword } from "better-auth/crypto";
import { LEGACY_RULES } from "../src/lib/services/hub-assistant";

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

// Only methods with a real receiving account carry a transfer number here. InstaPay
// holds the account students pay into; the others stay empty and are therefore not
// offered in the top-up flow until an admin sets them at
// /dashboard/admin/payment-methods. Never seed an invented number: it would look
// real, belong to nobody, and be shown to students as the place to send money.
const PAYMENT_METHOD_SEED = [
  { code: "VODAFONE_CASH", label: "Vodafone Cash", transferNumber: "", instructions: "Send via Vodafone Cash to the number above, then enter the transaction reference.", sortOrder: 0 },
  { code: "INSTAPAY", label: "InstaPay", transferNumber: "01030037036", instructions: "Transfer via InstaPay to the account above, then enter the transaction reference.", sortOrder: 1 },
  { code: "BANK_TRANSFER", label: "Bank Transfer", transferNumber: "", instructions: "Transfer via your bank to the account number above, then enter the transaction reference.", sortOrder: 2 },
  { code: "OTHER", label: "Other", transferNumber: "", instructions: "Use any supported method and enter the transaction reference.", sortOrder: 3 },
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

// ─── Instructor Success Hub: policy, track backfill, placeholder programs ──

async function seedInstructorHub(superAdminId: string) {
  const policy = await prisma.instructorHubPolicy.upsert({
    where: { id: "singleton" },
    update: {},
    create: {
      id: "singleton",
      minYearsForAdvanced: 2,
      priorTeachingRequiredForAdvanced: true,
      courseCreationRequiredForAdvanced: true,
      publishedCoursesForExempt: 1,
      updatedById: superAdminId,
    },
  });
  console.log("Instructor Hub policy seeded (singleton)");

  const profiles = await prisma.instructorProfile.findMany({
    where: { hubTrack: null },
    select: { id: true, userId: true, experience: true },
  });

  for (const profile of profiles) {
    const publishedCourses = await prisma.course.count({
      where: { instructorId: profile.userId, status: "PUBLISHED" },
    });

    let track: "BEGINNER" | "ADVANCED" | "EXEMPT";
    let reason: string;
    if (publishedCourses >= policy.publishedCoursesForExempt) {
      track = "EXEMPT";
      reason = `Backfilled: ${publishedCourses} published course(s) >= exempt threshold ${policy.publishedCoursesForExempt}`;
    } else if (profile.experience) {
      track = "ADVANCED";
      reason = "Backfilled: prior teaching experience recorded on profile";
    } else {
      track = "BEGINNER";
      reason = "Backfilled: no recorded experience";
    }

    await prisma.instructorProfile.update({
      where: { id: profile.id },
      data: { hubTrack: track, hubTrackAssignedAt: new Date(), hubTrackReason: reason },
    });
  }
  if (profiles.length > 0) {
    console.log(`Instructor Hub track backfilled for ${profiles.length} existing instructor profile(s)`);
  }

  const programs = [
    {
      slug: "instructor-success-basics",
      title: "Instructor Success Foundations",
      description:
        "Foundations for every new instructor: getting around the platform, building your first course, explaining clearly, and using AI tools well.",
      track: "BEGINNER" as const,
      status: "PUBLISHED" as const,
      sortOrder: 0,
      modules: [
        {
          title: "Getting Started on the Platform",
          isExemptSkippable: true,
          lessons: [
            {
              title: "Welcome to the Learning Center",
              type: "TEXT" as const,
              content:
                "<h3>Where you are right now</h3><p>The Learning Center is lnkademy's internal training for instructors. Everything here is meant to be practical: read it, apply it, and come back when you need a refresher.</p><h3>How to use this program</h3><ul><li>Work through the lessons in order.</li><li>Lessons marked complete stay complete — progress is tracked per lesson.</li><li>Your track determines which programs are unlocked for you.</li></ul><p>This first module covers platform fundamentals. If your track already exempted you from it, it will be marked as skipped for you.</p>",
            },
            {
              title: "Your Instructor Dashboard Tour",
              type: "VIDEO" as const,
              videoUrl: "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4",
              videoDurationSec: 120,
              content:
                "<p>Watch this short tour of the instructor dashboard. It shows where your courses, analytics, earnings and the Learning Center live.</p>",
            },
            {
              title: "Understanding Your Track",
              type: "TEXT" as const,
              content:
                "<h3>Beginner, Advanced and Exempt</h3><p>Your track reflects your experience at approval time. It decides which programs appear in your Learning Center.</p><ul><li><strong>Beginner</strong> — start with this program.</li><li><strong>Advanced</strong> — you already meet advanced thresholds, so advanced content is unlocked.</li><li><strong>Exempt</strong> — platform fundamentals are skipped; you go straight to advanced and tools content.</li></ul><p>As you complete your program, the next track's content unlocks.</p>",
            },
          ],
        },
        {
          title: "Building Your First Course",
          isExemptSkippable: false,
          lessons: [
            {
              title: "Planning a Course Students Want",
              type: "TEXT" as const,
              content:
                "<h3>Start with the outcome, not the outline</h3><p>A course students finish answers one clear question: <em>what will I be able to do at the end?</em> Write that sentence before you plan a single lesson.</p><ul><li>Name the real problem your students have.</li><li>Break it into the smallest useful skills.</li><li>Cut anything that does not serve the outcome.</li></ul><h3>Avoid the kitchen-sink course</h3><p>More topics is not more value. A focused course with ten excellent lessons beats a broad course with forty thin ones.</p>",
            },
            {
              title: "Structuring Modules and Lessons",
              type: "TEXT" as const,
              content:
                "<h3>Modules are chapters, lessons are scenes</h3><p>Each module should cover one major idea; each lesson should teach one thing you can demonstrate.</p><ul><li>3–5 modules per course is a good range.</li><li>5–10 minute lessons are easier to finish than 40-minute marathons.</li><li>Always put an example next to an explanation.</li></ul><p>When in doubt, ask: can a student finish this lesson during a coffee break?</p>",
            },
            {
              title: "Writing Clear Learning Outcomes",
              type: "TEXT" as const,
              content:
                "<h3>Outcomes are promises</h3><p>A learning outcome names the skill, the context, and the standard. Weak: <em>understand marketing</em>. Strong: <em>write a course description that converts in under 15 minutes</em>.</p><ul><li>Use action verbs: build, explain, troubleshoot, design.</li><li>One outcome per lesson keeps lessons focused.</li><li>Show the outcomes to students before they enroll — it sets the right expectation.</li></ul>",
            },
          ],
        },
        {
          title: "Presenting and Explaining Clearly",
          isExemptSkippable: false,
          lessons: [
            {
              title: "Explain Like Your Students Are New",
              type: "TEXT" as const,
              content:
                "<h3>Teach the person, not the slide</h3><p>New learners don't have your context. Introduce each idea with the minimum background needed — nothing less, nothing more.</p><ul><li>Define jargon the first time you use it.</li><li>Give one concrete example per abstract idea.</li><li>Pause at natural points: <em>let's check that you have this</em>.</li></ul><h3>The explain-apply-reflect loop</h3><p>Explain briefly, show a worked example, then set a small task. Reflection is where real learning happens.</p>",
            },
            {
              title: "Voice, Pacing and Storytelling",
              type: "TEXT" as const,
              content:
                "<h3>How you say it matters as much as what you say</h3><ul><li><strong>Pace</strong> — slow down for new ideas, speed up for reviews.</li><li><strong>Pauses</strong> — two silent seconds after a key point lets it land.</li><li><strong>Story</strong> — open with a problem a student would recognise, close by resolving it.</li></ul><h3>Record yourself once</h3><p>Listen back for filler words and flat sections. You don't need a studio voice — you need clear structure and warmth.</p>",
            },
          ],
        },
        {
          title: "Using AI Tools in Your Teaching",
          isExemptSkippable: false,
          lessons: [
            {
              title: "Using AI to Draft and Polish Content",
              type: "TEXT" as const,
              content:
                "<h3>AI is a co-writer, not the author</h3><p>Use AI to draft explanations, generate analogies, or tighten your prose — then make it yours. Your expertise is the part AI cannot provide.</p><ul><li>Ask for three alternative explanations of one concept, then keep the best.</li><li>Ask AI to find jargon you used without defining it.</li><li>Fact-check everything; AI can sound confident and be wrong.</li></ul><h3>A useful prompt</h3><p><em>Here is a concept I teach. Explain it to a beginner in two short paragraphs with one concrete example, using plain language.</em></p>",
            },
            {
              title: "AI-Assisted Quizzes and Practice",
              type: "TEXT" as const,
              content:
                "<h3>Practice makes completion</h3><p>Students who practice are students who finish. AI can generate quiz questions and scenarios quickly — review them before publishing.</p><ul><li>Generate questions from your lesson outcomes.</li><li>Prefer scenario questions: <em>a student reports X, what do you do?</em></li><li>Remove any question you wouldn't defend in a review.</li></ul>",
            },
          ],
        },
      ],
    },
    {
      slug: "advanced-teaching-mastery",
      title: "Advanced Teaching Mastery",
      description:
        "For instructors ready to level up: professional video quality, a brand and marketing plan, and student retention that lifts completion rates.",
      track: "ADVANCED" as const,
      status: "PUBLISHED" as const,
      sortOrder: 1,
      modules: [
        {
          title: "Video Quality That Holds Attention",
          isExemptSkippable: false,
          lessons: [
            {
              title: "Lighting, Audio and Framing Basics",
              type: "TEXT" as const,
              content:
                "<h3>Audio beats video</h3><p>Students forgive bad lighting far faster than bad sound. A cheap microphone is the highest-impact upgrade you can buy.</p><ul><li><strong>Audio</strong> — record close to a decent mic; keep background noise out.</li><li><strong>Light</strong> — light your face, not the wall; window light at an angle is a good start.</li><li><strong>Framing</strong> — eyes near the upper third of the frame, plenty of headroom.</li></ul>",
            },
            {
              title: "Screen Recording That Looks Professional",
              type: "TEXT" as const,
              content:
                "<h3>Record the screen, not your mess</h3><ul><li>Close notifications and unrelated tabs before you start.</li><li>Zoom the capture to the area that matters — don't record 4K to show a 200px button.</li><li>Cursor settings: enlarge and highlight so students can follow.</li><li>Do a 30-second test clip and check it before recording the whole lesson.</li></ul>",
            },
            {
              title: "Editing for Pace",
              type: "TEXT" as const,
              content:
                "<h3>Cut the thinking, keep the teaching</h3><p>Long silences, false starts and fumbled words are normal while recording — edit them out. Every cut should keep the lesson moving.</p><ul><li>Remove dead air and repeated words.</li><li>Keep genuine pauses; they help comprehension.</li><li>Add chapter markers for long lessons.</li></ul>",
            },
          ],
        },
        {
          title: "Your Brand and Your Market",
          isExemptSkippable: false,
          lessons: [
            {
              title: "Personal Branding for Instructors",
              type: "TEXT" as const,
              content:
                "<h3>Your name is a course asset</h3><p>A clear, consistent instructor brand helps students trust you before they click enroll.</p><ul><li>One line that says who you teach and what you get them.</li><li>Consistent name, photo and tone across your profile and lessons.</li><li>Share a short 'why I teach this' note on your profile.</li></ul>",
            },
            {
              title: "Marketing Your Course Without Spam",
              type: "TEXT" as const,
              content:
                "<h3>Marketing is teaching, louder</h3><p>The best course marketing is a sample of the teaching: a free lesson, a strong description, a student result.</p><ul><li>Write a description around outcomes and proof, not adjectives.</li><li>Offer a preview of your best lesson.</li><li>Collect and (with permission) share student wins.</li></ul>",
            },
          ],
        },
        {
          title: "Student Success and Retention",
          isExemptSkippable: false,
          lessons: [
            {
              title: "Handling Student Questions and Feedback",
              type: "TEXT" as const,
              content:
                "<h3>Fast, kind, useful</h3><p>Students who get a helpful answer feel seen — and they finish the course.</p><ul><li>Reply within 24–48 hours even if it's 'I'm on it'.</li><li>Answer the question, then add the two-sentence context that prevents the next one.</li><li>Treat negative feedback as a free usability test.</li></ul>",
            },
            {
              title: "Improving Course Completion Rates",
              type: "TEXT" as const,
              content:
                "<h3>Finishing is a design problem</h3><p>Students drop out when the path forward is unclear or the effort spikes.</p><ul><li>Keep lessons short and satisfying.</li><li>Tell students what's next at the end of each lesson.</li><li>Use practice and quizzes to convert passive watching into learning.</li><li>Review your drop-off points and shorten or rework them.</li></ul>",
            },
          ],
        },
      ],
    },
    {
      slug: "exempt-path-tools-networks",
      title: "Exempt Path — Tools & Networks",
      description:
        "For exempt instructors: partner-delivered services, production tools, and the resource library. Content is being authored — coming soon.",
      track: "EXEMPT" as const,
      status: "DRAFT" as const,
      sortOrder: 2,
      modules: [
        {
          title: "Partner Network",
          isExemptSkippable: false,
          lessons: [
            {
              title: "Partner Services Overview",
              type: "TEXT" as const,
              content:
                "<p>Preview: partner-delivered services for production, marketing and more. This program is still being authored — check back soon.</p>",
            },
            {
              title: "Resource Library Orientation",
              type: "TEXT" as const,
              content:
                "<p>Preview: templates, toolkits and guidance in the resource library. This program is still being authored — check back soon.</p>",
            },
          ],
        },
      ],
    },
  ];

  for (const program of programs) {
    const saved = await prisma.learningProgram.upsert({
      where: { slug: program.slug },
      update: {
        title: program.title,
        description: program.description,
        track: program.track,
        status: program.status,
        sortOrder: program.sortOrder,
      },
      create: {
        slug: program.slug,
        title: program.title,
        description: program.description,
        track: program.track,
        status: program.status,
        sortOrder: program.sortOrder,
      },
    });

    const existingModules = await prisma.learningModule.findMany({
      where: { programId: saved.id },
      include: { lessons: { select: { id: true, title: true } } },
    });

    for (let m = 0; m < program.modules.length; m++) {
      const mod = program.modules[m];
      const existingModule = existingModules.find((em) => em.title === mod.title);
      const module =
        existingModule ??
        (await prisma.learningModule.create({
          data: { programId: saved.id, title: mod.title, sortOrder: m, isExemptSkippable: mod.isExemptSkippable },
        }));

      if (existingModule) {
        await prisma.learningModule.update({
          where: { id: module.id },
          data: { sortOrder: m, isExemptSkippable: mod.isExemptSkippable },
        });
      }

      const existingLessons = existingModule?.lessons ?? [];

      for (let l = 0; l < mod.lessons.length; l++) {
        const lesson = mod.lessons[l];
        const existingLesson = existingLessons.find((el) => el.title === lesson.title);
        const data = {
          title: lesson.title,
          type: lesson.type,
          content: lesson.content,
          videoUrl: "videoUrl" in lesson ? (lesson.videoUrl ?? null) : null,
          videoDurationSec:
            "videoDurationSec" in lesson ? (lesson.videoDurationSec ?? null) : null,
          sortOrder: l,
        };
        if (existingLesson) {
          await prisma.learningLesson.update({ where: { id: existingLesson.id }, data });
        } else {
          await prisma.learningLesson.create({ data: { moduleId: module.id, ...data } });
        }
      }

      const lessonIds = new Set(mod.lessons.map((l) => l.title));
      const staleLessons = existingLessons.filter((el) => !lessonIds.has(el.title));
      if (staleLessons.length > 0) {
        await prisma.learningLesson.deleteMany({
          where: { id: { in: staleLessons.map((sl) => sl.id) } },
        });
      }
    }

    const moduleIds = new Set(program.modules.map((m) => m.title));
    const staleModules = existingModules.filter((em) => !moduleIds.has(em.title));
    if (staleModules.length > 0) {
      await prisma.learningModule.deleteMany({
        where: { id: { in: staleModules.map((sm) => sm.id) } },
      });
    }
  }
  console.log(`Instructor Hub Learning Center programs authored (${programs.length})`);
}

async function seedHubAssistantData() {
  const partners = [
    {
      name: "ProCut Studio",
      description: "Professional video post-production for course creators.",
      websiteUrl: "https://lnkademy.com/partners/procut",
      contactName: "Rana Mostafa",
      contactEmail: "procut@lnkademy.com",
      categoriesServed: ["recording", "video", "production"],
      slaText: "First cut within 3 business days of receiving raw footage.",
      averageTurnaroundDays: 5,
      integrationMode: "MANUAL" as const,
      apiEndpointUrl: undefined,
      apiSharedSecret: undefined,
      services: [
        { name: "Video Editing", description: "Full lesson edits with pacing fixes, captions and b-roll.", pricingInfo: "From $40 per lesson", deliveryNote: "3–5 business days" },
        { name: "Audio Enhancement", description: "Noise removal, levelling and final mastering for your recordings.", pricingInfo: "From $15 per lesson", deliveryNote: "1–2 business days" },
      ],
    },
    {
      name: "BrandBloom Agency",
      description: "Thumbnails and launch marketing that get your course noticed.",
      websiteUrl: "https://lnkademy.com/partners/brandbloom",
      contactName: "Omar Hamed",
      contactEmail: "brandbloom@lnkademy.com",
      categoriesServed: ["design", "marketing", "launch"],
      slaText: "First draft delivered within 2 business days of a signed brief.",
      averageTurnaroundDays: 3,
      integrationMode: "DEEP_LINK" as const,
      apiEndpointUrl: undefined,
      apiSharedSecret: undefined,
      services: [
        { name: "Thumbnail Design", description: "Custom thumbnails sized for every placement on the platform.", pricingInfo: "$25 per thumbnail", deliveryNote: "48 hours" },
        { name: "Marketing / Promo Package", description: "Launch checklist, social copy and promo assets for your course.", pricingInfo: "From $120 per launch", deliveryNote: "5–7 business days" },
      ],
    },
    {
      name: "ClearReview Co.",
      description: "Independent course quality reviews and localization support.",
      websiteUrl: "https://lnkademy.com/partners/clearreview",
      contactName: "Salma Eid",
      contactEmail: "clearreview@lnkademy.com",
      categoriesServed: ["review", "quality", "localization"],
      slaText: "Review report within 2 business days of upload.",
      averageTurnaroundDays: 2,
      integrationMode: "MANUAL" as const,
      apiEndpointUrl: undefined,
      apiSharedSecret: undefined,
      services: [
        { name: "Content Review", description: "Pre-publish review against platform quality standards and clear outcomes.", pricingInfo: "$25 per review", deliveryNote: "2 business days" },
        { name: "Translation / Localization", description: "Course audio scripts and subtitles translated between Arabic and English.", pricingInfo: "From $0.08/word", deliveryNote: "Per project" },
      ],
    },
    {
      name: "PixelPerfect Media",
      description: "Design studio for course covers, banners and social graphics.",
      websiteUrl: "https://lnkademy.com/partners/pixelperfect",
      contactName: "Laila Nour",
      contactEmail: "pixelperfect@lnkademy.com",
      categoriesServed: ["design", "branding", "graphics"],
      slaText: "Final assets within 4 business days; one revision round included.",
      averageTurnaroundDays: 4,
      integrationMode: "MANUAL" as const,
      apiEndpointUrl: undefined,
      apiSharedSecret: undefined,
      services: [
        { name: "Thumbnail Design", description: "Premium thumbnail design with a dedicated revision round.", pricingInfo: "$35 per thumbnail", deliveryNote: "72 hours" },
        { name: "Course Cover Design", description: "Hero banners and course listing artwork.", pricingInfo: "$60 per set", deliveryNote: "4 business days" },
      ],
    },
    {
      name: "QuickForge Automation",
      description: "Automated subtitling and transcription through the QuickForge API.",
      websiteUrl: "https://lnkademy.com/partners/quickforge",
      contactName: "API Support",
      contactEmail: "api@quickforge.example.com",
      categoriesServed: ["automation", "subtitles", "transcription"],
      slaText: "Requests are auto-acknowledged by the API; status is pollable by reference id.",
      averageTurnaroundDays: 2,
      integrationMode: "API" as const,
      apiEndpointUrl: "http://localhost:9999/api/lnkademy/handoff",
      apiSharedSecret: "seed-api-shared-secret",
      services: [
        { name: "Subtitles & Captions", description: "Automatic subtitle generation in English and Arabic, delivered via API.", pricingInfo: "From $0.05/word", deliveryNote: "24–48 hours" },
        { name: "Transcription", description: "Accurate lesson transcription with speaker labels, delivered via API.", pricingInfo: "From $0.10/min", deliveryNote: "24 hours" },
      ],
    },
  ];

  const partnerId = (name: string) =>
    `seed-partner-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;

  const serviceSlug = (partnerName: string, serviceName: string) =>
    `${partnerName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${serviceName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;

  for (const partner of partners) {
    const savedPartner = await prisma.partnerProfile.upsert({
      where: { id: partnerId(partner.name) },
      update: {
        name: partner.name,
        description: partner.description,
        websiteUrl: partner.websiteUrl,
        contactName: partner.contactName,
        contactEmail: partner.contactEmail,
        categoriesServed: partner.categoriesServed,
        slaText: partner.slaText,
        averageTurnaroundDays: partner.averageTurnaroundDays,
        integrationMode: partner.integrationMode,
        apiEndpointUrl: partner.apiEndpointUrl ?? null,
        apiSharedSecret: partner.apiSharedSecret ?? null,
        isActive: true,
      },
      create: {
        id: partnerId(partner.name),
        name: partner.name,
        description: partner.description,
        websiteUrl: partner.websiteUrl,
        contactName: partner.contactName,
        contactEmail: partner.contactEmail,
        categoriesServed: partner.categoriesServed,
        slaText: partner.slaText,
        averageTurnaroundDays: partner.averageTurnaroundDays,
        integrationMode: partner.integrationMode,
        apiEndpointUrl: partner.apiEndpointUrl ?? null,
        apiSharedSecret: partner.apiSharedSecret ?? null,
        isActive: true,
      },
    });

    // Match pre-existing seeded services by name within this partner's offers
    // (older rows carry cuid ids), otherwise fall back to a deterministic id.
    const existingServices = await prisma.partnerServiceOffer.findMany({
      where: { partnerId: savedPartner.id },
      include: { serviceType: true },
    });
    const serviceByTitle = new Map<string, { id: string; name: string }>();
    for (const offer of existingServices) {
      serviceByTitle.set(offer.serviceType.name, offer.serviceType);
    }

    for (const svc of partner.services) {
      const existing = serviceByTitle.get(svc.name);
      const id = existing?.id ?? `seed-service-${serviceSlug(partner.name, svc.name)}`;
      const data = {
        name: svc.name,
        description: svc.description,
        pricingInfo: svc.pricingInfo,
        deliveryNote: svc.deliveryNote,
        isActive: true,
      };
      await prisma.serviceType.upsert({
        where: { id },
        update: data,
        create: { id, ...data },
      });
      await prisma.partnerServiceOffer.upsert({
        where: { partnerId_serviceTypeId: { partnerId: savedPartner.id, serviceTypeId: id } },
        update: { isActive: true },
        create: {
          id: `seed-offer-${serviceSlug(partner.name, svc.name)}`,
          partnerId: savedPartner.id,
          serviceTypeId: id,
          isActive: true,
          sortOrder: 0,
        },
      });
    }
  }
  console.log(`Partner profiles and service types seeded (${partners.length} partners)`);

  const categories = [
    { slug: "planning-templates", name: "Planning & Templates", sortOrder: 0 },
    { slug: "recording-production", name: "Recording & Production", sortOrder: 1 },
    { slug: "marketing-growth", name: "Marketing & Growth", sortOrder: 2 },
    { slug: "tools-ai", name: "Tools & AI", sortOrder: 3 },
    { slug: "policies-compliance", name: "Policies & Compliance", sortOrder: 4 },
  ];

  const savedCategories: Record<string, string> = {};
  for (const cat of categories) {
    const saved = await prisma.resourceLibraryCategory.upsert({
      where: { slug: cat.slug },
      update: { name: cat.name, sortOrder: cat.sortOrder },
      create: cat,
    });
    savedCategories[cat.slug] = saved.id;
  }

  const items = [
    {
      title: "Lesson Plan Template",
      category: "planning-templates",
      itemType: "TEMPLATE" as const,
      description: "A fill-in-the-blank template to map every lesson: outcome, hook, demonstration, practice and recap.",
      tags: ["template", "plan", "lesson", "structure"],
    },
    {
      title: "Course Launch Checklist",
      category: "planning-templates",
      itemType: "TEMPLATE" as const,
      description: "Everything to check before going live — pricing, preview lesson, captions and listing quality.",
      tags: ["launch", "checklist", "publish", "preview"],
    },
    {
      title: "Recording Setup Checklist",
      category: "recording-production",
      itemType: "TEMPLATE" as const,
      description: "Lighting, audio and framing basics to run through before every recording session.",
      tags: ["recording", "lighting", "audio", "microphone", "framing"],
    },
    {
      title: "AI Tools Starter Guide",
      category: "tools-ai",
      itemType: "DOCUMENT" as const,
      description: "A practical starter guide to drafting scripts, polishing content and building quizzes with AI.",
      tags: ["ai", "tools", "draft", "quiz", "content"],
    },
    {
      title: "Marketing Your Course — Starter Guide",
      category: "marketing-growth",
      itemType: "DOCUMENT" as const,
      description: "How to attract your first students honestly: social posts, preview content and community basics.",
      tags: ["marketing", "promo", "sales", "students", "social"],
    },
    {
      title: "Pricing Your Course",
      category: "marketing-growth",
      itemType: "DOCUMENT" as const,
      description: "A simple framework for setting a fair price that matches the value and effort of your course.",
      tags: ["pricing", "price", "money", "value"],
    },
    {
      title: "Copyright & Licensing Guide",
      category: "policies-compliance",
      itemType: "DOCUMENT" as const,
      description: "What you can and cannot use in your lessons, and how to license assets safely.",
      tags: ["copyright", "license", "music", "assets", "legal"],
    },
    {
      title: "Free Music for Course Videos",
      category: "recording-production",
      itemType: "LINK" as const,
      description: "A royalty-free music library you can search by mood and genre for your lesson videos.",
      tags: ["music", "audio", "royalty-free", "background"],
      externalUrl: "https://pixabay.com/music/",
    },
    {
      title: "Thumbnail Template Pack",
      category: "marketing-growth",
      itemType: "LINK" as const,
      description: "Ready-to-customize thumbnail templates sized for course placements on the platform.",
      tags: ["thumbnail", "design", "canva", "template"],
      externalUrl: "https://www.canva.com/templates/",
    },
    {
      title: "Presentation Template Pack",
      category: "planning-templates",
      itemType: "LINK" as const,
      description: "Clean, professional slide decks you can copy and fill with your course outline.",
      tags: ["presentation", "slides", "template", "outline"],
      externalUrl: "https://slidesgo.com/",
    },
  ];

  for (const item of items) {
    await prisma.resourceLibraryItem.upsert({
      where: { id: `seed-resource-${item.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}` },
      update: {
        title: item.title,
        description: item.description,
        categoryId: savedCategories[item.category],
        itemType: item.itemType,
        tags: item.tags,
        isActive: true,
        ...("externalUrl" in item ? { externalUrl: item.externalUrl } : {}),
      },
      create: {
        id: `seed-resource-${item.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`,
        title: item.title,
        description: item.description,
        categoryId: savedCategories[item.category],
        itemType: item.itemType,
        tags: item.tags,
        isActive: true,
        ...("externalUrl" in item ? { externalUrl: item.externalUrl } : {}),
      },
    });
  }
  console.log(`Resource library seeded (${items.length} items across ${categories.length} categories)`);
}

async function seedHubAssistantRules() {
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
  }
  console.log(`${LEGACY_RULES.length} Hub Assistant intent rules seeded`);
}

/**
 * The seed creates login-ready demo accounts (admin@lnkademy.com / Admin123!,
 * student, instructor, affiliates). Those must never exist on a production
 * database, so the seed refuses to run at all when the target looks like
 * production, and it fails loudly instead of continuing quietly: a silent skip
 * would leave an operator believing the seed ran when the accounts it expects
 * were never created (or, worse, the reverse).
 */
function assertSeedTargetIsDevelopment(): void {
  const databaseUrl = process.env.DATABASE_URL ?? "";
  const localHosts = new Set(["localhost", "127.0.0.1", "::1", "0.0.0.0", "host.docker.internal"]);
  const reasons: string[] = [];

  if (process.env.NODE_ENV === "production") {
    reasons.push("NODE_ENV is \"production\"");
  }

  let host = "";
  try {
    host = databaseUrl ? new URL(databaseUrl).hostname.replace(/^\[|\]$/g, "") : "";
  } catch {
    reasons.push("DATABASE_URL is not a parseable connection string");
  }
  if (databaseUrl && host && !localHosts.has(host)) {
    reasons.push(`DATABASE_URL points at ${host}, which is not a local database`);
  }
  if (!databaseUrl) {
    reasons.push("DATABASE_URL is not set");
  }

  if (reasons.length === 0) return;

  console.error("");
  console.error("================================================================");
  console.error("SEED REFUSED: this database does not look like a development database.");
  console.error("  " + reasons.join("\n  "));
  console.error("");
  console.error("The seed creates login-ready demo accounts, including");
  console.error("  admin@lnkademy.com / Admin123!  (SUPER_ADMIN)");
  console.error("  student@lnkademy.com / Student123!");
  console.error("  instructor@lnkademy.com / Instructor123!");
  console.error("Creating those on a production database hands out admin access.");
  console.error("");
  console.error("Point DATABASE_URL at a local database, or seed production data");
  console.error("through a separate, non-demo path. Nothing was written.");
  console.error("================================================================");
  console.error("");
  throw new Error("SEED_REFUSED_NON_DEVELOPMENT_DATABASE");
}

async function main() {
  assertSeedTargetIsDevelopment();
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

  for (const flag of FEATURE_FLAGS_SEED) {
    await prisma.featureFlag.upsert({
      where: { key: flag.key },
      update: { enabled: flag.enabled, updatedByUserId: superAdmin.id },
      create: { ...flag, updatedByUserId: superAdmin.id },
    });
  }
  console.log(`${FEATURE_FLAGS_SEED.length} feature flags seeded`);

  for (const pm of PAYMENT_METHOD_SEED) {
    await prisma.paymentMethodConfig.upsert({
      where: { code: pm.code },
      // transferNumber is intentionally absent from the update branch: re-seeding a
      // live database must never overwrite the number an admin has already set.
      update: { label: pm.label, instructions: pm.instructions, sortOrder: pm.sortOrder, updatedByUserId: superAdmin.id },
      create: { ...pm, isActive: true, updatedByUserId: superAdmin.id },
    });
  }
  console.log(`${PAYMENT_METHOD_SEED.length} payment method configs seeded`);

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

  // ─── Certificate Templates ─────────────────────────────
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
  for (const template of DEFAULT_CERT_TEMPLATES) {
    await prisma.certificateTemplate.upsert({
      where: { name: template.name },
      update: {},
      create: { ...template, updatedByUserId: superAdmin.id },
    });
  }
  console.log(`${DEFAULT_CERT_TEMPLATES.length} certificate templates seeded`);

  await seedInstructorHub(superAdmin.id);
  await seedHubAssistantData();
  await seedHubAssistantRules();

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
