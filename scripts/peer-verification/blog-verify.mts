// Blog system (Prompt F) verification — runs WITHOUT any UI/auth session:
//   1. Collision protection: a slug that would shadow a real static route
//      under /blog is rejected (proven with a temporary /blog/archive route).
//   2. Custom-slug live article: published article resolves via the real public
//      action (getPublishedBlogArticles / getPublishedBlogArticleBySlug).
//   3. Real authorship: assigned author surfaces the real user name.
//   4. Volunteer-task award: publishing a task-linked article completes the
//      task, credits the assignee as author, and awards points via the ledger.
//   5. Notifications: first publish + featuring generate real notifications.
// Cleans up all created rows (and the temporary route) afterwards.

import { readFileSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";

const env = Object.fromEntries(
  readFileSync(".env", "utf8").split("\n").filter((l) => l.includes("=") && !l.trim().startsWith("#"))
    .map((l) => { const i = l.indexOf("="); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^"|"$/g, "")]; })
);
for (const k of Object.keys(env)) if (process.env[k] === undefined) process.env[k] = env[k];

const { db } = await import("@/lib/db");
const { checkBlogSlugAvailable, toggleFeaturedCore } = await import("@/actions/blog");
const { publishArticleCore } = await import("@/lib/services/blog-publishing");
const { getPublishedBlogArticles, getPublishedBlogArticleBySlug } = await import("@/actions/blog");
const { getRoutePrefixes } = await import("@/lib/dynamic-form-paths");

const STAMP = Date.now().toString(36);
const ARTICLE_SLUG = `blog-verify-${STAMP}`;
const USER_EMAIL = `blog-verify-${STAMP}@lnkademy.test`;

const ROUTE_DIR = path.join(process.cwd(), "src", "app", "[locale]", "(public)", "blog", "archive");
const ROUTE_FILE = path.join(ROUTE_DIR, "page.tsx");

const created = { user: null, profile: null, task: null, article: null, category: null, tag: null, committee: null };

function assert(cond, msg) {
  if (!cond) throw new Error("ASSERT FAILED: " + msg);
  console.log("  [ok]", msg);
}

async function cleanup() {
  if (created.user) {
    await db.notification
      .deleteMany({
        where: { userId: created.user, OR: [{ type: "blog_published" }, { type: "blog_featured" }] },
      })
      .catch(() => {});
    await db.auditLog
      .deleteMany({
        where: {
          OR: [
            { actorUserId: created.user },
            { targetType: "BlogArticle" },
            { targetType: "BlogCategory" },
            { targetType: "BlogTag" },
          ],
        },
      })
      .catch(() => {});
  }
  if (created.article) {
    await db.blogArticleTag.deleteMany({ where: { articleId: created.article } }).catch(() => {});
    await db.blogArticle.deleteMany({ where: { id: created.article } }).catch(() => {});
  }
  if (created.tag) await db.blogTag.deleteMany({ where: { id: created.tag } }).catch(() => {});
  if (created.category) await db.blogCategory.deleteMany({ where: { id: created.category } }).catch(() => {});
  if (created.task) await db.task.deleteMany({ where: { id: created.task } }).catch(() => {});
  if (created.profile) await db.volunteerProfile.deleteMany({ where: { id: created.profile } }).catch(() => {});
  if (created.committee) await db.committee.deleteMany({ where: { id: created.committee } }).catch(() => {});
  if (created.user) await db.user.deleteMany({ where: { id: created.user } }).catch(() => {});
}

// ─── 1. Collision protection against a real static route ───
console.log("\n[1] Slug collision protection against a real route-name attempt");
try {
  mkdirSync(ROUTE_DIR, { recursive: true });
  writeFileSync(
    ROUTE_FILE,
    'export default function ArchivePage() {\n  return <div>Blog archive</div>;\n}\n',
    "utf8"
  );

  const prefixes = await getRoutePrefixes();
  assert(prefixes.includes("/blog/archive"), `route walker sees the real "/blog/archive" route`);

  let rejected = false;
  try {
    await checkBlogSlugAvailable("archive");
  } catch (e) {
    rejected = String(e).includes("SLUG_TAKEN");
  }
  assert(rejected, 'creating an article with slug "archive" is rejected (shadows real route)');

  await checkBlogSlugAvailable("a-safe-unused-slug");
  console.log("  [ok] a safe slug is accepted");
} finally {
  rmSync(ROUTE_FILE, { force: true });
  try { rmSync(ROUTE_DIR, { recursive: true }); } catch { /* ignore */ }
}

// ─── 2–5. Full lifecycle ───
console.log("\n[2] Volunteer-task publish: author credit + points award");
try {
  const user = await db.user.create({
    data: {
      email: USER_EMAIL,
      name: "Blog Verify Author",
      username: `blogverify${STAMP}`,
      emailVerified: true,
      locale: "en",
    },
  });
  created.user = user.id;

  const committee = await db.committee.create({
    data: { name: `Blog Verify Committee ${STAMP}` },
  });
  created.committee = committee.id;
  const profile = await db.volunteerProfile.create({
    data: { userId: user.id, committeeId: committee.id, pointsBalance: 10 },
  });
  created.profile = profile.id;

  const task = await db.task.create({
    data: {
      committeeId: committee.id,
      title: `Blog verify task ${STAMP}`,
      description: "Write a blog article",
      pointValue: 25,
      assignedToUserId: user.id,
      status: "TO_DO",
      createdByUserId: user.id,
    },
  });
  created.task = task.id;

  const category = await db.blogCategory.create({
    data: { name: `Verify Cat ${STAMP}`, slug: `verify-cat-${STAMP}` },
  });
  created.category = category.id;

  const tag = await db.blogTag.create({ data: { name: `Verify Tag ${STAMP}`, slug: `verify-tag-${STAMP}` } });
  created.tag = tag.id;

  const article = await db.blogArticle.create({
    data: {
      slug: ARTICLE_SLUG,
      title: "Blog verify article",
      summary: "Verification summary",
      content: [{ id: "b1", type: "paragraph", text: "Hello from the blog verify script." }],
      categoryId: category.id,
      taskId: task.id,
      status: "DRAFT",
      updatedByUserId: user.id,
    },
  });
  created.article = article.id;

  await db.blogArticleTag.create({ data: { articleId: article.id, tagId: tag.id } });

  // Draft must NOT be public yet.
  const draftList = await getPublishedBlogArticles({ page: 1, pageSize: 9 });
  assert(
    !draftList.articles.some((a) => a.slug === ARTICLE_SLUG),
    "draft article is not listed on the public blog"
  );

  const published = await publishArticleCore(article.id, true, user.id);
  assert(published.pointsAwarded === true, "publishing a task-linked article awards points");
  assert(published.status === "PUBLISHED", "article status is PUBLISHED");

  const taskAfter = await db.task.findUnique({ where: { id: task.id } });
  assert(taskAfter.status === "DONE", "linked volunteer task is completed");
  assert(taskAfter.completedAt != null, "linked task has a completion timestamp");

  const profileAfter = await db.volunteerProfile.findUnique({ where: { id: profile.id } });
  assert(profileAfter.pointsBalance === 35, `volunteer points balance rose 10 → 35 (got ${profileAfter.pointsBalance})`);

  const ledger = await db.pointsLedgerEntry.findFirst({
    where: { taskId: task.id, type: "TASK_COMPLETION" },
  });
  assert(ledger != null && ledger.amount === 25, "TASK_COMPLETION ledger entry exists with the task point value");

  const creditedArticle = await db.blogArticle.findUnique({ where: { id: article.id } });
  assert(creditedArticle.authorId === user.id, "volunteer is credited as the article author");

  // ─── Public reachability + real name ───
  console.log("\n[3] Custom-slug live article + real author name");
  const detail = await getPublishedBlogArticleBySlug(ARTICLE_SLUG);
  assert(detail != null, `article is live at /blog/${ARTICLE_SLUG}`);
  assert(detail.authorName === "Blog Verify Author", `author shows the real name (got "${detail.authorName}")`);
  assert(detail.category && detail.category.name.includes("Verify Cat"), "category is attached");
  assert(detail.tags.length === 1 && detail.tags[0].name.includes("Verify Tag"), "tag is attached");
  assert(Array.isArray(detail.content) && detail.content[0].text.includes("Hello"), "content blocks render from JSON");

  const listed = await getPublishedBlogArticles({ page: 1, pageSize: 9, categorySlug: category.slug });
  assert(listed.articles.some((a) => a.slug === ARTICLE_SLUG), "article appears in the category-filtered listing");

  // ─── 4. Notifications ───
  console.log("\n[4] Publish + feature notifications are real rows");
  const publishedNotif = await db.notification.findFirst({
    where: { userId: user.id, type: "blog_published" },
  });
  assert(publishedNotif != null, "blog_published notification exists for the author");
  assert(publishedNotif.link === `/blog/${ARTICLE_SLUG}`, "notification links to the live article");

  await toggleFeaturedCore(article.id, true, user.id);
  const featuredNotif = await db.notification.findFirst({
    where: { userId: user.id, type: "blog_featured" },
  });
  assert(featuredNotif != null, "blog_featured notification exists after featuring");

  console.log("\nAll blog verifications passed.");
} finally {
  await cleanup();
  console.log("\nCleanup complete.");
}
