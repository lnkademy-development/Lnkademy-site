/**
 * Seed script: Creates the "Course AI Assistant" blog article.
 * Run with: npx tsx scripts/seed-ai-blog.ts
 */
import "dotenv/config";
import { db } from "../src/lib/db";

const AI_BLOG_SLUG = "course-ai-assistant";
const AI_BLOG_TITLE = "Introducing the Course AI Assistant";

const AI_BLOG_CONTENT = [
  {
    type: "heading",
    level: 2,
    text: "A Personalized Tutor, Always Available",
  },
  {
    type: "paragraph",
    text: "We are excited to introduce the Course AI Assistant — an intelligent tutoring companion built directly into every course on LNKADEMY. Powered by course-specific transcripts and learning context, the AI tutor helps students understand difficult concepts, review material, and stay on track without waiting for instructor feedback.",
  },
  {
    type: "heading",
    level: 2,
    text: "How It Works",
  },
  {
    type: "paragraph",
    text: "Each course AI Assistant is grounded in the actual course content. Instructors upload or auto-generate transcripts from their video lessons. The AI uses these transcripts as context, so its answers are always relevant to what was taught — never generic.",
  },
  {
    type: "heading",
    level: 3,
    text: "For Students",
  },
  {
    type: "paragraph",
    text: "Ask questions about any lesson, get explanations in your preferred language, and receive personalized study recommendations based on your progress. The AI tutor is available 24/7, right inside the course player.",
  },
  {
    type: "heading",
    level: 3,
    text: "For Instructors",
  },
  {
    type: "paragraph",
    text: "Upload transcripts for your courses (or let us auto-extract them from your video captions). The AI assistant handles routine student questions, giving you more time to focus on creating great content. You control whether AI is enabled for each of your courses.",
  },
  {
    type: "heading",
    level: 2,
    text: "AI Add-On at Checkout",
  },
  {
    type: "paragraph",
    text: "AI access is offered as an optional add-on during course enrollment. Students can choose a duration that works for them — 1, 3, 6, or 12 months — and pricing adapts to the course length. This ensures fair, transparent pricing for every learner.",
  },
  {
    type: "heading",
    level: 2,
    text: "Your Data, Your Control",
  },
  {
    type: "paragraph",
    text: "All AI interactions are tied to your enrollment and expire with your entitlement. Instructors retain full control over their course transcripts. Admins manage the AI provider connection and platform-wide settings from a dedicated control panel.",
  },
  {
    type: "heading",
    level: 2,
    text: "Coming Soon",
  },
  {
    type: "paragraph",
    text: "The AI Assistant infrastructure is now live on the platform. Full AI provider integration will be enabled once the platform administrator connects a supported provider. Stay tuned for announcements!",
  },
];

async function main() {
  // Find a super admin to be the updatedBy user
  const superAdminAssignment = await db.roleAssignment.findFirst({
    where: { role: "SUPER_ADMIN", revokedAt: null },
    select: { userId: true },
  });
  if (!superAdminAssignment) {
    throw new Error(
      "No SUPER_ADMIN user found. Create a super admin first before seeding the blog article.",
    );
  }
  const adminId = superAdminAssignment.userId;

  const category = await db.blogCategory.upsert({
    where: { slug: "product-updates" },
    update: {},
    create: {
      name: "Product Updates",
      slug: "product-updates",
      sortOrder: 0,
    },
  });

  const existing = await db.blogArticle.findUnique({
    where: { slug: AI_BLOG_SLUG },
  });

  if (existing) {
    await db.blogArticle.update({
      where: { id: existing.id },
      data: {
        title: AI_BLOG_TITLE,
        summary:
          "Meet the Course AI Assistant — a personalized tutor built into every course, powered by course transcripts and available 24/7.",
        content: AI_BLOG_CONTENT as object,
        categoryId: category.id,
        status: "DRAFT",
        featured: false,
        seoTitle: "Course AI Assistant | LNKADEMY",
        seoDescription:
          "A personalized AI tutor built into every LNKADEMY course. Ask questions, review material, and get study help anytime.",
        updatedByUserId: adminId,
      },
    });
    console.log(`Updated existing article: ${AI_BLOG_SLUG}`);
  } else {
    await db.blogArticle.create({
      data: {
        slug: AI_BLOG_SLUG,
        title: AI_BLOG_TITLE,
        summary:
          "Meet the Course AI Assistant — a personalized tutor built into every course, powered by course transcripts and available 24/7.",
        content: AI_BLOG_CONTENT as object,
        categoryId: category.id,
        status: "DRAFT",
        featured: false,
        seoTitle: "Course AI Assistant | LNKADEMY",
        seoDescription:
          "A personalized AI tutor built into every LNKADEMY course. Ask questions, review material, and get study help anytime.",
        updatedByUserId: adminId,
      },
    });
    console.log(`Created article: ${AI_BLOG_SLUG}`);
  }

  console.log("Done. Article is in DRAFT status — publish from the admin panel when ready.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
