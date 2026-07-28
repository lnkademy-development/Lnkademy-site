import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword } from "better-auth/crypto";
import dotenv from "dotenv";

dotenv.config();

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const db = new PrismaClient({ adapter });

const INSTRUCTOR_ID = "cmrwawhon0004s2dchu3g86kc";
const STUDENT_ID = "cmrwawhs9000as2dciw47l865";

// Category IDs from seed
const CATS: Record<string, string> = {
  "web-dev": "cmrwawhwp000os2dczz6s79wh",
  "mobile": "cmrwawhwt000ps2dclttl8sh0",
  "data-science": "cmrwawhwx000qs2dcbpb6hrjf",
  "ai-ml": "cmrwawhx1000rs2dcbinsazjx",
  "design": "cmrwawhx5000ss2dc1de6witw",
  "business": "cmrwawhx8000ts2dcrtw5tc94",
  "marketing": "cmrwawhxc000us2dc4e540o5u",
  "cyber": "cmrwawhxh000vs2dcxopzlicb",
  "devops": "cmrwawhxm000ws2dct83p2tsf",
  "database": "cmrwawhxs000xs2dcf7ttpmsx",
};

const COURSES = [
  {
    title: "Complete Web Development Bootcamp 2026",
    slug: "complete-web-development-bootcamp-2026",
    description: "Master HTML, CSS, JavaScript, React, Node.js, and more. Build 16 real projects from scratch. This comprehensive course takes you from absolute beginner to job-ready web developer.",
    categoryId: CATS["web-dev"],
    price: 499,
    level: "BEGINNER" as const,
    language: "EN" as const,
    status: "PUBLISHED" as const,
    enrolledCount: 1247,
    averageRating: 4.7,
    publishedAt: new Date("2026-01-15"),
    thumbnailUrl: null,
    previewVideoUrl: null,
  },
  {
    title: "Advanced React Patterns & Architecture",
    slug: "advanced-react-patterns-architecture",
    description: "Deep dive into advanced React patterns: compound components, render props, custom hooks, state machines, and performance optimization. For experienced React developers.",
    categoryId: CATS["web-dev"],
    price: 349,
    level: "ADVANCED" as const,
    language: "EN" as const,
    status: "PUBLISHED" as const,
    enrolledCount: 834,
    averageRating: 4.9,
    publishedAt: new Date("2026-02-10"),
    thumbnailUrl: null,
    previewVideoUrl: null,
  },
  {
    title: "Flutter & Dart: The Complete Guide",
    slug: "flutter-dart-complete-guide",
    description: "Build beautiful, natively compiled mobile applications for iOS and Android from a single codebase. Learn Flutter widgets, state management, navigation, and deployment.",
    categoryId: CATS["mobile"],
    price: 399,
    level: "BEGINNER" as const,
    language: "EN" as const,
    status: "PUBLISHED" as const,
    enrolledCount: 2103,
    averageRating: 4.6,
    publishedAt: new Date("2026-01-20"),
    thumbnailUrl: null,
    previewVideoUrl: null,
  },
  {
    title: "Python for Data Science & Machine Learning",
    slug: "python-data-science-machine-learning",
    description: "Learn Python, Pandas, NumPy, Matplotlib, Scikit-Learn, and TensorFlow. Build real ML models and data pipelines. Includes capstone project with real-world dataset.",
    categoryId: CATS["data-science"],
    price: 599,
    level: "INTERMEDIATE" as const,
    language: "EN" as const,
    status: "PUBLISHED" as const,
    enrolledCount: 3421,
    averageRating: 4.8,
    publishedAt: new Date("2026-03-01"),
    thumbnailUrl: null,
    previewVideoUrl: null,
  },
  {
    title: "دورة تعلم التصميم من الصفر",
    slug: "design-course-from-scratch-ar",
    description: "تعلم أساسيات التصميم الجرافيكي وأدوات فوتوشوب و illustrator من الصفر. مسار تعليمي متكامل لتصبح مصمماً محترفاً.",
    categoryId: CATS["design"],
    price: 299,
    level: "BEGINNER" as const,
    language: "AR" as const,
    status: "PUBLISHED" as const,
    enrolledCount: 892,
    averageRating: 4.5,
    publishedAt: new Date("2026-02-05"),
    thumbnailUrl: null,
    previewVideoUrl: null,
  },
  {
    title: "Cybersecurity Fundamentals & Ethical Hacking",
    slug: "cybersecurity-fundamentals-ethical-hacking",
    description: "Learn network security, penetration testing, vulnerability assessment, and defensive security strategies. Prepare for CompTIA Security+ and CEH certifications.",
    categoryId: CATS["cyber"],
    price: 749,
    level: "INTERMEDIATE" as const,
    language: "EN" as const,
    status: "PUBLISHED" as const,
    enrolledCount: 567,
    averageRating: 4.4,
    publishedAt: new Date("2026-03-15"),
    thumbnailUrl: null,
    previewVideoUrl: null,
  },
  {
    title: "Digital Marketing Masterclass",
    slug: "digital-marketing-masterclass",
    description: "Master SEO, social media marketing, Google Ads, Facebook Ads, email marketing, and analytics. Real campaigns, real budgets, real results.",
    categoryId: CATS["marketing"],
    price: 0,
    level: "BEGINNER" as const,
    language: "EN" as const,
    status: "PUBLISHED" as const,
    enrolledCount: 5678,
    averageRating: 4.3,
    publishedAt: new Date("2026-01-10"),
    thumbnailUrl: null,
    previewVideoUrl: null,
  },
  {
    title: "DevOps Engineering: Docker, Kubernetes & CI/CD",
    slug: "devops-engineering-docker-kubernetes-cicd",
    description: "Complete DevOps pipeline from development to production. Docker containers, Kubernetes orchestration, GitHub Actions, Terraform, and monitoring.",
    categoryId: CATS["devops"],
    price: 699,
    level: "ADVANCED" as const,
    language: "EN" as const,
    status: "PUBLISHED" as const,
    enrolledCount: 445,
    averageRating: 4.7,
    publishedAt: new Date("2026-04-01"),
    thumbnailUrl: null,
    previewVideoUrl: null,
  },
  {
    title: "PostgreSQL & Database Design Mastery",
    slug: "postgresql-database-design-mastery",
    description: "Database design principles, SQL optimization, indexing strategies, stored procedures, and scaling PostgreSQL for production workloads.",
    categoryId: CATS["database"],
    price: 249,
    level: "INTERMEDIATE" as const,
    language: "EN" as const,
    status: "PUBLISHED" as const,
    enrolledCount: 312,
    averageRating: 4.6,
    publishedAt: new Date("2026-03-20"),
    thumbnailUrl: null,
    previewVideoUrl: null,
  },
  {
    title: "دورة الذكاء الاصطناعي وتعلم الآلة",
    slug: "ai-machine-learning-course-ar",
    description: "مقدمة شاملة في الذكاء الاصطناعي وتعلم الآلة باستخدام بايثون. تعلم بناء النماذج التنبؤية والشبكات العصبية الاصطناعية.",
    categoryId: CATS["ai-ml"],
    price: 449,
    level: "INTERMEDIATE" as const,
    language: "AR" as const,
    status: "PUBLISHED" as const,
    enrolledCount: 678,
    averageRating: 4.8,
    publishedAt: new Date("2026-02-28"),
    thumbnailUrl: null,
    previewVideoUrl: null,
  },
  // DRAFT courses (should 404 for non-owner)
  {
    title: "Upcoming Rust Systems Programming",
    slug: "upcoming-rust-systems-programming",
    description: "Learn Rust for systems programming, memory safety, and high-performance applications. Coming soon.",
    categoryId: CATS["web-dev"],
    price: 399,
    level: "ADVANCED" as const,
    language: "EN" as const,
    status: "DRAFT" as const,
    enrolledCount: 0,
    averageRating: 0,
    publishedAt: null,
    thumbnailUrl: null,
    previewVideoUrl: null,
  },
  {
    title: "GraphQL & Apollo Masterclass (Review)",
    slug: "graphql-apollo-masterclass-review",
    description: "Build type-safe APIs with GraphQL, Apollo Server, and Apollo Client. Currently under review.",
    categoryId: CATS["web-dev"],
    price: 299,
    level: "INTERMEDIATE" as const,
    language: "EN" as const,
    status: "PENDING_REVIEW" as const,
    enrolledCount: 0,
    averageRating: 0,
    publishedAt: null,
    thumbnailUrl: null,
    previewVideoUrl: null,
  },
];

const MODULES = [
  { courseSlug: "complete-web-development-bootcamp-2026", modules: [
    { title: "Getting Started with HTML", sortOrder: 0, lessons: ["HTML Document Structure", "Forms & Inputs", "Semantic HTML"] },
    { title: "CSS Fundamentals", sortOrder: 1, lessons: ["Box Model & Layout", "Flexbox & Grid", "Responsive Design"] },
    { title: "JavaScript Essentials", sortOrder: 2, lessons: ["Variables & Functions", "DOM Manipulation", "Async/Await"] },
  ]},
  { courseSlug: "python-data-science-machine-learning", modules: [
    { title: "Python Fundamentals", sortOrder: 0, lessons: ["Data Types & Structures", "Functions & Classes", "File I/O"] },
    { title: "Data Analysis with Pandas", sortOrder: 1, lessons: ["DataFrames", "Data Cleaning", "GroupBy & Aggregation"] },
    { title: "Machine Learning", sortOrder: 2, lessons: ["Linear Regression", "Classification", "Model Evaluation"] },
  ]},
];

const REVIEWS = [
  { courseSlug: "complete-web-development-bootcamp-2026", rating: 5, comment: "Best web dev course I've ever taken. The projects are real-world and practical." },
  { courseSlug: "complete-web-development-bootcamp-2026", rating: 5, comment: "Incredible depth. Went from knowing nothing to building full-stack apps." },
  { courseSlug: "complete-web-development-bootcamp-2026", rating: 4, comment: "Great content but could use more exercises. The video explanations are excellent." },
  { courseSlug: "python-data-science-machine-learning", rating: 5, comment: "The ML section alone is worth the price. Real datasets, real models." },
  { courseSlug: "python-data-science-machine-learning", rating: 5, comment: "Finally a course that explains the math behind ML without being overwhelming." },
  { courseSlug: "python-data-science-machine-learning", rating: 4, comment: "Solid course. The Pandas section could be longer but overall very good." },
  { courseSlug: "flutter-dart-complete-guide", rating: 5, comment: "Built my first mobile app in week 2. The pace is perfect." },
  { courseSlug: "flutter-dart-complete-guide", rating: 4, comment: "Good beginner course. Wish there was more on state management." },
  { courseSlug: "advanced-react-patterns-architecture", rating: 5, comment: "This changed how I write React. Compound components are a game changer." },
  { courseSlug: "advanced-react-patterns-architecture", rating: 5, comment: "Essential for any senior React developer. Every pattern is practical." },
  { courseSlug: "design-course-from-scratch-ar", rating: 5, comment: "ممتاز! الشرح بالعربي سهل وواضح جداً." },
  { courseSlug: "design-course-from-scratch-ar", rating: 4, comment: "_course很好，希望能有更多高级技巧的内容。" },
  { courseSlug: "cybersecurity-fundamentals-ethical-hacking", rating: 4, comment: "Comprehensive intro to cybersecurity. The lab exercises are hands-on." },
  { courseSlug: "cybersecurity-fundamentals-ethical-hacking", rating: 5, comment: "Prepared me for my Security+ exam. Highly recommend." },
  { courseSlug: "digital-marketing-masterclass", rating: 4, comment: "Practical and actionable. Already seeing results from the SEO module." },
  { courseSlug: "digital-marketing-masterclass", rating: 5, comment: "Best free course on the platform. Incredibly generous." },
  { courseSlug: "devops-engineering-docker-kubernetes-cicd", rating: 5, comment: "From zero to deploying on Kubernetes. The CI/CD pipeline section is gold." },
  { courseSlug: "postgresql-database-design-mastery", rating: 4, comment: "Deep PostgreSQL knowledge. The indexing strategies module was eye-opening." },
  { courseSlug: "ai-machine-learning-course-ar", rating: 5, comment: "أفضل دورة ذكاء اصطناعي بالعربي. المحتوى ممتاز." },
];

async function main() {
  console.log("Seeding courses...");

  for (const courseData of COURSES) {
    const existing = await db.course.findUnique({ where: { slug: courseData.slug } });
    if (existing) {
      console.log(`  Course "${courseData.slug}" already exists, skipping.`);
      continue;
    }

    const course = await db.course.create({
      data: {
        ...courseData,
        instructorId: INSTRUCTOR_ID,
      },
    });
    console.log(`  Created course: ${course.title} (${course.status})`);

    // Create modules + lessons for specific courses
    const moduleData = MODULES.find((m) => m.courseSlug === courseData.slug);
    if (moduleData) {
      for (const mod of moduleData.modules) {
        const createdModule = await db.module.create({
          data: {
            courseId: course.id,
            title: mod.title,
            sortOrder: mod.sortOrder,
          },
        });
        for (let i = 0; i < mod.lessons.length; i++) {
          await db.lesson.create({
            data: {
              moduleId: createdModule.id,
              title: mod.lessons[i],
              type: "VIDEO",
              sortOrder: i,
              isPreview: i === 0,
              videoDurationSec: 600 + i * 120,
            },
          });
        }
      }
    }
  }

  // Create reviews
  console.log("\nSeeding reviews...");
  for (const review of REVIEWS) {
    const course = await db.course.findUnique({ where: { slug: review.courseSlug } });
    if (!course) continue;

    const existingReview = await db.courseReview.findUnique({
      where: { courseId_userId: { courseId: course.id, userId: STUDENT_ID } },
    });
    if (existingReview) continue;

    await db.courseReview.create({
      data: {
        courseId: course.id,
        userId: STUDENT_ID,
        rating: review.rating,
        comment: review.comment,
      },
    });
  }
  console.log(`  Created ${REVIEWS.length} reviews`);

  console.log("\nDone!");
  await db.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
