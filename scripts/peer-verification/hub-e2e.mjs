// Course Hub E2E — verifies the restructured /courses/[slug]/learn experience:
// persistent sidebar, section routing, toggle-gated items, mobile drawer, RTL,
// and DB-backed notes persistence.
import { launch, sleep } from "./harness.mjs";
import { E2E_ENV, requireEnv } from "./credentials.mjs";

const BASE = "http://localhost:3000";
const COURSE = "java-course";
const LEARN = `/courses/${COURSE}/learn`;

async function login(s, email, password) {
  await s.goto("/en/sign-in");
  await s.fill("#email", email);
  await s.fill("#password", password);
  await s.clickByLabel("Sign In");
  const start = Date.now();
  for (;;) {
    const p = await s.eval("location.pathname");
    if (!p.includes("sign-in")) break;
    if (Date.now() - start > 20000) throw new Error("login timed out");
    await sleep(300);
  }
  await s.waitIdle();
}

const steps = [];
function record(name) {
  steps.push(name);
  console.log("  [ok]", name);
}

async function navTexts(s) {
  return s.eval(`[...document.querySelectorAll('nav a')].map(a => a.innerText.trim())`);
}

async function flags() {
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
  const c = await prisma.course.findUnique({ where: { slug: COURSE }, select: { aiAssistantEnabled: true, communityEnabled: true } });
  await prisma.$disconnect();
  return c;
}

async function setFlags(ai, community) {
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
  await prisma.course.update({
    where: { slug: COURSE },
    data: { aiAssistantEnabled: ai, communityEnabled: community },
  });
  await prisma.$disconnect();
}

const ALL_NAV = ["Course Material", "Discussion", "Peer Review", "AI Assistant", "Grades & Progress", "Notes", "Course Info"];

async function navTo(s, label, targetPath) {
  const start = Date.now();
  for (;;) {
    const p = await s.eval(`location.pathname`);
    if (p.endsWith(targetPath)) return;
    if (Date.now() - start > 30000) throw new Error(`nav to ${targetPath} timed out (path=${p})`);
    await s.clickByText(label, "nav a").catch(() => {});
    await sleep(600);
  }
}

const SECTIONS = [
  ["Course Material", LEARN],
  ["Discussion", LEARN + "/discussion"],
  ["AI Assistant", LEARN + "/ai"],
  ["Grades & Progress", LEARN + "/grades"],
  ["Notes", LEARN + "/notes"],
  ["Course Info", LEARN + "/info"],
  ["Peer Review", LEARN + "/peer-review"],
];

async function main() {
  const s = await launch();
  await s.cdp.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 900, deviceScaleFactor: 1, mobile: false });
  try {
    await login(s, "student@lnkademy.com", requireEnv(E2E_ENV.studentPassword));
    record("student logged in");

    const initial = await flags();
    if (!initial.aiAssistantEnabled || !initial.communityEnabled) {
      await setFlags(true, true);
      record("ensured toggles are ON for scenario A");
    }

    // Precompile every section route so client-side nav never races a cold build.
    for (const [, url] of SECTIONS) {
      await s.goto(url);
      await s.waitIdle();
      await sleep(200);
    }
    record("all section routes precompiled");

    // ─── Scenario A: full navigation with all sections enabled ───
    await s.goto(LEARN);
    await s.waitText("Course Material", 30000);
    let nav = await navTexts(s);
    for (const label of ALL_NAV) {
      if (!nav.includes(label)) throw new Error("sidebar missing item: " + label);
    }
    record("sidebar shows all 7 sections (toggles on)");
    await s.waitText("Course Content", 30000);
    record("Course Material renders the embedded player + lesson tree");

    await navTo(s, "Discussion", "/learn/discussion");
    await s.waitText("Course Discussion", 30000);
    record("Discussion section reachable at /learn/discussion");

    await navTo(s, "AI Assistant", "/learn/ai");
    await s.waitText("Coming soon", 30000);
    record("AI Assistant section opens the panel at /learn/ai");

    await navTo(s, "Grades & Progress", "/learn/grades");
    await s.waitText("Overall progress", 30000);
    record("Grades & Progress section reachable at /learn/grades");

    await navTo(s, "Notes", "/learn/notes");
    await s.waitText("My Notes", 30000);
    const noteText = "hub-e2e note " + Date.now();
    await s.fill("#course-note-input", noteText);
    await s.clickByText("Add note");
    await s.waitText(noteText, 30000);
    record("note added from Notes section");
    await s.goto(LEARN + "/notes");
    await s.waitText(noteText, 30000);
    record("note persists after reload (DB-backed per student per course)");

    await navTo(s, "Course Info", "/learn/info");
    await s.waitText("About This Course", 30000);
    await s.waitText("Your Instructor", 30000);
    record("Course Info section reachable at /learn/info");

    await navTo(s, "Peer Review", "/learn/peer-review");
    const peerBody = await s.text();
    if (!/(Reviews Due|My Submissions|Submit a Project)/.test(peerBody)) throw new Error("peer-review content missing");
    record("Peer Review section reachable at /learn/peer-review");

    await navTo(s, "Course Material", LEARN);
    await s.waitText("Course Content", 30000);
    record("return to Course Material preserves shell");

    // ─── Mobile drawer ───
    await s.cdp.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await s.goto(LEARN);
    await s.waitText("Course Material", 30000);
    await s.clickByLabel("Open course menu");
    await sleep(400);
    const drawerHidden = await s.eval(`document.getElementById('course-hub-drawer').getAttribute('aria-hidden')`);
    if (drawerHidden !== "false") throw new Error("mobile drawer did not open");
    const drawerHasNav = await s.eval(`[...document.querySelectorAll('#course-hub-drawer nav a')].some(a => a.innerText.includes('Grades & Progress'))`);
    if (!drawerHasNav) throw new Error("mobile drawer nav missing sections");
    record("mobile drawer opens with full section nav");
    await s.cdp.send("Emulation.clearDeviceMetricsOverride");

    // ─── RTL ───
    await s.goto(`/ar/courses/${COURSE}/learn`);
    await s.waitText("الملاحظات", 30000);
    const dir = await s.eval(`document.documentElement.dir`);
    if (dir !== "rtl") throw new Error("ar locale not rtl");
    record("Arabic locale renders the hub in RTL");

    // ─── Scenario B: toggles hide sidebar items + direct URLs redirect ───
    await s.eval(`document.cookie = "NEXT_LOCALE=en; path=/; max-age=31536000"`);
    await s.goto("/en");
    await s.waitIdle();
    await setFlags(false, false);
    await s.goto(LEARN);
    await s.waitText("Course Material", 30000);
    nav = await navTexts(s);
    if (nav.includes("Discussion") || nav.includes("AI Assistant")) throw new Error("disabled sections still in sidebar: " + nav.join("|"));
    record("communityEnabled/aiAssistantEnabled=false hide Discussion + AI Assistant items");

    await s.goto(LEARN + "/discussion");
    await s.waitIdle();
    if ((await s.eval(`location.pathname`)) !== LEARN) throw new Error("discussion did not redirect when disabled");
    await s.goto(LEARN + "/ai");
    await s.waitIdle();
    if ((await s.eval(`location.pathname`)) !== LEARN) throw new Error("ai did not redirect when disabled");
    record("direct navigation to disabled sections redirects to Course Material");

    await setFlags(true, true);
    record("toggles restored");

    console.log("\nHUB E2E PASSED — " + steps.length + " steps:");
    for (const st of steps) console.log("  • " + st);
  } finally {
    try {
      await s.cdp.close();
    } catch {}
  }
}

main().then(() => process.exit(0)).catch((e) => {
  console.error("HUB E2E FAILED:", e.message);
  process.exit(1);
});
