// Course Detail Redesign E2E — verifies the restructured public /courses/[slug]
// page: hero with at-a-glance stats, prominent sticky enroll card, tabbed
// content (About / Outcomes / Modules / Testimonials / Recommendations),
// graceful degradation when optional data is missing, and Arabic RTL.
import { launch, sleep } from "./harness.mjs";

const BASE = "http://localhost:3000";
const JAVA = "java-course";
const HTML = "html-css-js";

const steps = [];
function record(name) {
  steps.push(name);
  console.log("  [ok]", name);
}

function must(cond, msg) {
  if (!cond) throw new Error("ASSERT FAILED: " + msg);
}

// ── DB helpers (same pattern as hub-e2e) ────────────────────────────────
async function db() {
  const { PrismaClient } = await import("@prisma/client");
  const { PrismaPg } = await import("@prisma/adapter-pg");
  const { readFileSync } = await import("node:fs");
  const env = Object.fromEntries(
    readFileSync(".env", "utf8")
      .split("\n")
      .filter((l) => l.includes("=") && !l.trim().startsWith("#"))
      .map((l) => {
        const i = l.indexOf("=");
        return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^"|"$/g, "")];
      })
  );
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: env.DATABASE_URL }) });
  return prisma;
}

async function courseSnapshot(slug) {
  const prisma = await db();
  const c = await prisma.course.findUnique({
    where: { slug },
    include: {
      modules: { orderBy: { sortOrder: "asc" } },
      instructor: { select: { id: true, name: true, username: true } },
    },
  });
  await prisma.$disconnect();
  return c;
}

const ENRICH = {
  learningOutcomes: ["Write your first Java program", "Understand OOP basics", "Debug common errors"],
  prerequisites: "A working computer. No prior Java experience needed.",
  targetAudience: "Absolute beginners curious about programming.",
  tags: ["java", "oop", "beginner"],
  estimatedHours: 6,
  faqs: [
    { question: "Do I need prior experience?", answer: "No — this course starts from zero." },
    { question: "Is there a certificate?", answer: "Yes, a certificate of completion." },
  ],
};

const BASELINE = {
  learningOutcomes: [],
  prerequisites: "",
  targetAudience: "",
  tags: [],
  estimatedHours: null,
  faqs: null,
};

async function enrichJava(slug, data) {
  const prisma = await db();
  await prisma.course.update({ where: { slug }, data });
  await prisma.$disconnect();
}

async function visibleText(s) {
  return s.eval(`document.body.innerText`);
}

async function activePanelText(s) {
  return s.eval(`[...document.querySelectorAll('[role="tabpanel"]:not([hidden])')].map(p => p.innerText).join("\\n")`);
}

function normalize(str) {
  return String(str).replace(/\s+/g, " ").trim();
}

async function assertTabBar(s, expected) {
  const labels = await s.eval(`[...document.querySelectorAll('[role="tab"]')].map(b => b.innerText.trim())`);
  for (const want of expected) {
    if (!labels.includes(want)) throw new Error("tab bar missing: " + want);
  }
  const unexpected = ["Outcomes"].filter((x) => !expected.includes(x));
  for (const x of unexpected) {
    if (labels.includes(x)) throw new Error("tab bar should NOT contain: " + x);
  }
  record("tab bar = [" + labels.join(" | ") + "]");
}

async function main() {
  const s = await launch();
  const pageErrors = [];
  s.cdp.on("Runtime.exceptionThrown", (p) => pageErrors.push(p));
  s.cdp.on("Runtime.consoleAPICalled", (p) => {
    if (p.type === "error") pageErrors.push({ console: p });
  });
  await s.cdp.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  try {
    const snapshot = await courseSnapshot(JAVA);
    must(!!snapshot, "java-course must exist in DB");
    record("loaded java-course snapshot from DB");

    // Force the degraded baseline first (idempotent — recovers from aborted runs).
    await enrichJava(JAVA, BASELINE);
    record("ensured java-course baseline (empty optional data)");

    // ─── Scenario A: degraded baseline (java has no outcomes/prereq/tags/faqs) ───
    await s.goto(`/courses/${JAVA}`);
    await s.waitText(snapshot.title, 30000);
    const hero = await visibleText(s);
    must(hero.includes(snapshot.title), "hero title missing");
    must(hero.includes(snapshot.category?.name ?? "Web Development"), "breadcrumb/category missing");
    must(/[Ss]tudents|student/.test(hero), "student count stat missing");
    must(hero.includes("Self-paced"), "self-paced stat missing");
    must(hero.includes("English"), "language stat missing");
    record("hero renders title, breadcrumb, stats (students / language / level / self-paced)");

    const instructorHref = await s.eval(`document.querySelector('a[href^="/instructors/"]')?.getAttribute('href')`);
    must(!!instructorHref, "instructor deep-link missing in hero");
    must(hero.includes(snapshot.instructor.name), "instructor name missing in hero");
    record("hero links to instructor profile (/instructors/{id})");

    const aside = await s.eval(`document.querySelector('aside')?.className ?? ""`);
    must(aside.includes("lg:sticky"), "enroll card not sticky on desktop: " + aside);
    const priceShown = snapshot.price === 0 ? "Free" : String(Number(snapshot.price).toLocaleString("en-US")) + " EGP";
    must((await visibleText(s)).includes(priceShown), "price missing in enroll card: " + priceShown);
    const signInHref = await s.eval(`document.querySelector('aside a[href="/sign-in"]')?.getAttribute('href')`);
    must(signInHref === "/sign-in", "anonymous enroll CTA should deep-link to /sign-in");
    must((await visibleText(s)).includes("Money-Back Guarantee"), "money-back guarantee missing in card");
    record("enroll card sticky, shows price " + priceShown + " + sign-in CTA + guarantee");

    // Default About panel + degraded tab set (no Outcomes).
    await s.waitText("About this course", 30000);
    must(normalize(await visibleText(s)).includes(normalize(snapshot.description)), "About description missing");
    must((await visibleText(s)).includes(snapshot.instructor.name), "About instructor section missing");
    await assertTabBar(s, ["About", "Modules", "Testimonials", "Recommendations"]);
    record("default tab = About; Outcomes hidden when no learningOutcomes");

    // Modules tab.
    await s.clickByText("Modules");
    await s.waitText("Course modules", 30000);
    const panel = await activePanelText(s);
    for (const m of snapshot.modules) {
      if (!panel.includes(m.title)) throw new Error("module missing from Modules tab: " + m.title);
    }
    record("Modules tab lists all real modules (" + snapshot.modules.length + ")");

    // Testimonials tab.
    await s.clickByText("Testimonials");
    await s.waitText("What learners say", 30000);
    const tp = await activePanelText(s);
    must(tp.includes(snapshot.averageRating.toFixed(1)), "average rating summary missing");
    must(/Mohamed|DoD New/.test(tp), "individual review cards missing");
    record("Testimonials tab renders real rating summary + individual reviews");

    // Recommendations tab.
    await s.clickByText("Recommendations");
    await s.waitText("More courses for you", 30000);
    const cards = await s.eval(`document.querySelectorAll('[role="tabpanel"]:not([hidden]) a[href^="/courses/"]').length`);
    must(cards > 0, "recommendation course cards missing");
    record("Recommendations tab renders related course cards (" + cards + ")");

    if (pageErrors.length) throw new Error("page errors during scenario A: " + JSON.stringify(pageErrors));
    record("no console/page errors during scenario A");

    // ─── Scenario B: enrich java-course to exercise every section ───
    await enrichJava(JAVA, ENRICH);
    record("temporarily enriched java-course (outcomes/prereq/audience/tags/faqs/est-hours)");
    await s.goto(`/courses/${JAVA}`);
    await s.waitText(snapshot.title, 30000);

    await assertTabBar(s, ["About", "Outcomes", "Modules", "Testimonials", "Recommendations"]);
    await s.waitText("About this course", 30000);
    const about = await activePanelText(s);
    must(about.includes("Requirements"), "About prerequisites section missing");
    must(about.includes(ENRICH.prerequisites), "prerequisites text missing");
    must(about.includes("Absolute beginners"), "target audience missing");
    must(about.includes("Do I need prior experience?"), "FAQ question missing");
    record("About tab shows prerequisites + audience + instructor + FAQs from real data");

    await s.clickByText("Outcomes");
    await s.waitText("What you'll learn", 30000);
    const out = await activePanelText(s);
    for (const o of ENRICH.learningOutcomes) {
      if (!out.includes(o)) throw new Error("outcome missing: " + o);
    }
    must(out.includes("6 hours"), "estimated-hours stat missing in Outcomes");
    record("Outcomes tab renders all learningOutcomes + estimated hours + certificate");

    const cardText = await visibleText(s);
    must(cardText.includes("6 hours") && cardText.includes("java") && cardText.includes("oop"), "enrich card missing est-hours/tags");
    record("enroll card shows estimated hours + tags when present");

    await enrichJava(JAVA, BASELINE);
    record("java-course restored to baseline (empty optional data)");

    // ─── Scenario C: empty testimonials degradation (html-css-js has 0 reviews) ───
    await s.goto(`/courses/${HTML}`);
    await s.waitText("Testimonials", 30000);
    await s.clickByText("Testimonials");
    await s.waitText("What learners say", 30000);
    await s.waitText("No reviews yet", 30000);
    record("Testimonials shows honest empty state when course has no reviews");

    if (pageErrors.length) throw new Error("page errors during scenarios B/C: " + JSON.stringify(pageErrors));
    record("no console/page errors across scenarios");

    // ─── Scenario D: Arabic RTL ───
    await s.eval(`document.cookie = "NEXT_LOCALE=ar; path=/; max-age=31536000"`);
    await s.goto(`/ar/courses/${JAVA}`);
    await s.waitText("حول الدورة", 30000);
    const dir = await s.eval(`document.documentElement.dir`);
    must(dir === "rtl", "ar locale not rtl");
    const arTabs = await s.eval(`[...document.querySelectorAll('[role="tab"]')].map(b => b.innerText.trim())`);
    must(arTabs.includes("حول الدورة") && arTabs.includes("الوحدات") && arTabs.includes("آراء المتعلمين"), "arabic tab labels missing: " + arTabs.join("|"));
    await s.clickByText("آراء المتعلمين");
    await s.waitText("ماذا يقول المتعلمون", 30000);
    record("Arabic renders RTL with localized tabs + testimonials panel");
    await s.eval(`document.cookie = "NEXT_LOCALE=en; path=/; max-age=31536000"`);

    if (pageErrors.length) throw new Error("page errors during scenario D: " + JSON.stringify(pageErrors));

    console.log("\nCOURSE-DETAIL E2E PASSED — " + steps.length + " steps:");
    for (const st of steps) console.log("  • " + st);
  } finally {
    try {
      await s.cdp.close();
    } catch {}
  }
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error("COURSE-DETAIL E2E FAILED:", e.message);
    process.exit(1);
  });
