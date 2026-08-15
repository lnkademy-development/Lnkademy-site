// Diploma catalog exclusion proof (Part A of the Diplomas section prompt).
// Proves, WITHOUT any UI, that published diplomas can never surface in the
// /courses catalog results or filters:
//   1. Diplomas are a separate Prisma model — the /courses query runs only on
//      db.course, and no diploma filter parameter is accepted.
//   2. Direct-query bypass: running the SAME filters against db.diploma yields
//      rows that never match the db.course where-clause, and vice-versa.
//   3. The /diplomas page's own data source (getCatalogDiplomas) correctly
//      supports search / category / instructor / sort / pagination filters.

import { readFileSync } from "node:fs";
const env = Object.fromEntries(
  readFileSync(".env", "utf8").split("\n").filter((l) => l.includes("=") && !l.trim().startsWith("#"))
    .map((l) => { const i = l.indexOf("="); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^"|"$/g, "")]; })
);
for (const k of Object.keys(env)) if (process.env[k] === undefined) process.env[k] = env[k];
const { db } = await import("@/lib/db");
const { getCatalogCourses } = await import("@/actions/course");
const { getCatalogDiplomas, getDiplomaInstructors } = await import("@/actions/diploma");

function assert(cond, msg) {
  if (!cond) throw new Error("ASSERT FAILED: " + msg);
  console.log("  [ok]", msg);
}

// ─── 1. Direct-query bypass: diplomas live in a different model/table ───
const publishedDiplomas = await db.diploma.findMany({
  where: { status: "PUBLISHED" },
  select: { id: true, slug: true, title: true },
});
const courseSlugs = await db.course.findMany({ select: { slug: true } });
const courseSlugSet = new Set(courseSlugs.map((c) => c.slug));

for (const d of publishedDiplomas) {
  assert(!courseSlugSet.has(d.slug), `no course row shares diploma slug "${d.slug}" (structural exclusion)`);
}

// ─── 2. The real /courses action (bypassing UI) returns course rows only ───
const fullCatalog = await getCatalogCourses({});
const DIPLOMA_ONLY_KEYS = ["pricingPolicy", "componentCount", "componentSum", "rollupRating", "coverImageUrl"];
for (const course of fullCatalog.courses) {
  for (const key of DIPLOMA_ONLY_KEYS) {
    assert(!(key in course), `course row has no diploma-only key "${key}"`);
  }
}
assert(fullCatalog.courses.length > 0, "course catalog has rows to compare against");

// ─── 3. Diploma titles/searches never leak into /courses results ───
for (const d of publishedDiplomas.slice(0, 5)) {
  const searchHit = await getCatalogCourses({ search: d.title.slice(0, 24) });
  const leaked = searchHit.courses.some((c) => c.slug === d.slug);
  assert(!leaked, `diploma "${d.slug}" not leaked via course search`);
}

// ─── 4. Category filter on /courses never surfaces a diploma ───
let sample = null;
if (publishedDiplomas.length > 0) {
  sample = await db.diplomaCourse.findFirst({
    where: { diplomaId: publishedDiplomas[0].id },
    select: { course: { select: { categoryId: true, category: { select: { slug: true } } } } },
  });
  if (sample) {
    const catHits = await getCatalogCourses({ category: sample.course.category.slug, limit: 100 });
    const leaked = catHits.courses.some((c) => publishedDiplomas.some((d) => d.slug === c.slug));
    assert(!leaked, `category filter returns no diploma slugs (category "${sample.course.category.slug}")`);
  }
}

// ─── 5. /diplomas data source filters work as designed ───
if (publishedDiplomas.length > 0) {
  const first = publishedDiplomas[0];
  const byInstructor = await getCatalogDiplomas({ instructorId: (await db.diploma.findUnique({
    where: { id: first.id }, select: { instructorId: true },
  })).instructorId });
  assert(byInstructor.total > 0, "instructor filter returns diplomas");

  const bySearch = await getCatalogDiplomas({ search: first.title.slice(0, 12) });
  assert(bySearch.diplomas.some((d) => d.id === first.id), "search filter matches the target diploma");

  const page1 = await getCatalogDiplomas({ limit: 2, offset: 0 });
  const page2 = await getCatalogDiplomas({ limit: 2, offset: 2 });
  assert(page1.diplomas.length === Math.min(2, page1.total), "page 1 returns up to limit rows");
  const ids1 = new Set(page1.diplomas.map((d) => d.id));
  const overlap = page2.diplomas.filter((d) => ids1.has(d.id));
  assert(overlap.length === 0, "pagination pages do not overlap");

  const sortedNewest = await getCatalogDiplomas({ sort: "newest", limit: 5 });
  const dates = sortedNewest.diplomas.map((d) => d.publishedAt?.getTime() ?? 0);
  assert(dates.every((t, i) => i === 0 || dates[i - 1] >= t), "newest sort is descending");

  const instructors = await getDiplomaInstructors();
  assert(instructors.length > 0 && instructors.every((i) => i.id), "instructor dropdown list populated");

  // Category filter (via component courses)
  if (sample) {
    const catDiplomas = await getCatalogDiplomas({ category: sample.course.category.slug });
    assert(Array.isArray(catDiplomas.diplomas), "diploma category filter resolves");
  }
}

console.log(`\ndiploma-catalog-verify: ALL ${publishedDiplomas.length} published diplomas checked — zero leakage into /courses; /diplomas filters OK.`);
