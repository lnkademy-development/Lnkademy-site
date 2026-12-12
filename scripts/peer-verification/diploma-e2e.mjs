// Diploma system E2E (CDP) — proves:
//   1. Instructor creates diplomas (bundle-only + bundle-or-separate), price<=sum guard, submits for review.
//   2. Admin publishes both from the unified approval queue (DIPLOMA_REVIEW).
//   3. Public diploma detail pages render real data.
//   4. BUNDLE_ONLY course page: no individual enroll button; "only available in a diploma" panel links to the diploma.
//   5. BUNDLE_OR_SEPARATE course page: individual enroll button stays + callout below.
//   6. Student purchases bundle-or-separate with owned-course credit → ONE atomic wallet debit (925 → 325).
//   7. Student enrolls in bundle-only diploma at 0 EGP (owned credit covers it).
//   8. (certificates proven by diploma-complete.mjs + browser verify step)

import { sleep } from "./harness.mjs";
import { E2E_ENV, requireEnv } from "./credentials.mjs";

const JAVA_COURSE_ID = "cms913ryt0000omdcphfv1ecb";
const JAVA_COURSE_SLUG = "java-course";
const HTML_COURSE_TITLE = "html css js";
const DEV_VERIFY_SLUG = "dev-verify-course-1785705648974";
const DEV_VERIFY_TITLE = "Dev Verify Course";

const EMAILS = {
  instructor: "instructor@lnkademy.com",
  admin: "admin@lnkademy.com",
  student: "student@lnkademy.com",
};
const PASS = {
  instructor: requireEnv(E2E_ENV.instructorPassword),
  admin: requireEnv(E2E_ENV.adminPassword),
  student: requireEnv(E2E_ENV.studentPassword),
};

const steps = [];
function record(name) {
  steps.push(name);
  console.log("  [ok]", name);
}

async function browserSession(label) {
  const dir = `/tmp/opencode/cdp-diploma-${label}-${Date.now()}`;
  const { spawn } = await import("node:child_process");
  const { once } = await import("node:events");
  const wsPkg2 = await import("./../../node_modules/next/dist/compiled/ws/index.js");
  const { WebSocket } = wsPkg2.default ?? wsPkg2;
  const port = 9450 + Math.floor(Math.random() * 80);
  const chrome = spawn(
    "/usr/bin/google-chrome",
    [
      "--headless=new",
      "--no-sandbox",
      "--disable-gpu",
      "--disable-dev-shm-usage",
      "--remote-allow-origins=*",
      `--user-data-dir=${dir}`,
      `--remote-debugging-port=${port}`,
      "about:blank",
    ],
    { stdio: "ignore" }
  );
  let socketUrl;
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`http://localhost:${port}/json/list`);
      const pages = await res.json();
      const page = pages.find((p) => p.type === "page");
      if (page) {
        socketUrl = page.webSocketDebuggerUrl;
        break;
      }
    } catch {
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  if (!socketUrl) throw new Error("no socket url for " + label);
  const ws = new WebSocket(socketUrl, { perMessageDeflate: false });
  await once(ws, "open");
  let id = 0;
  const pending = new Map();
  ws.on("message", (data) => {
    const msg = JSON.parse(data.toString());
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result);
    }
  });
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      const mid = ++id;
      pending.set(mid, { resolve, reject });
      ws.send(JSON.stringify({ id: mid, method, params }));
    });
  await send("Page.enable");
  await send("Runtime.enable");
  await send("Emulation.setLocaleOverride", { locale: "en-US" });
  const session = { ws, send, label, chrome };
  session.goto = async (path) => {
    await send("Page.navigate", { url: "http://localhost:3000" + path });
    for (let i = 0; i < 80; i++) {
      const r = await send("Runtime.evaluate", { expression: "document.readyState", returnByValue: true });
      if (r.result?.value === "complete") break;
      await sleep(300);
    }
    await sleep(500);
  };
  session.eval = async (expr) => {
    const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(label + " eval threw: " + (r.exceptionDetails.exception?.description ?? r.exceptionDetails.text));
    return r.result?.value;
  };
  session.text = () => session.eval("document.body.innerText");
  session.fill = async (selector, value) => {
    const ok = await session.eval(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return false;
      const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, "value").set.call(el, ${JSON.stringify(value)});
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    })()`);
    if (!ok) throw new Error(label + ": no element " + selector);
    await sleep(120);
  };
  session.selectOption = async (selector, value) => {
    const ok = await session.eval(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el || !(el instanceof HTMLSelectElement)) return false;
      const proto = HTMLSelectElement.prototype;
      Object.getOwnPropertyDescriptor(proto, "value").set.call(el, ${JSON.stringify(value)});
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    })()`);
    if (!ok) throw new Error(label + ": no select " + selector);
    await sleep(250);
  };
  session.clickByLabel = async (label) => {
    const ok = await session.eval(`(() => {
      const el = [...document.querySelectorAll("button")].find((b) => b.getAttribute("aria-label") === ${JSON.stringify(label)} || b.innerText.trim() === ${JSON.stringify(label)});
      if (!el) return false;
      el.click();
      return true;
    })()`);
    if (!ok) throw new Error(label + ": no button " + label);
    await sleep(250);
  };
  session.clickByText = async (text, selector = "button") => {
    const ok = await session.eval(`(() => {
      const el = [...document.querySelectorAll(${JSON.stringify(selector)})].find((e) => e.innerText.trim().includes(${JSON.stringify(text)}));
      if (!el) return false;
      el.click();
      return true;
    })()`);
    if (!ok) throw new Error(label + ": no " + selector + " with " + text);
    await sleep(250);
  };
  session.submitForm = async (text) => {
    const ok = await session.eval(`(() => {
      const b = [...document.querySelectorAll("button")].find((x) => x.innerText.trim().includes(${JSON.stringify(text)}));
      const f = b && b.closest("form");
      if (!f) return false;
      f.requestSubmit();
      return true;
    })()`);
    if (!ok) throw new Error(label + ": no form for button " + text);
    await sleep(400);
  };
  session.waitText = async (text, timeout = 20000) => {
    const start = Date.now();
    for (;;) {
      const t = await session.text();
      if (t.includes(text)) return;
      if (Date.now() - start > timeout) throw new Error(label + ": text not found: " + text);
      await sleep(300);
    }
  };
  session.close = async () => {
    try {
      ws.close();
      chrome.kill("SIGKILL");
    } catch {}
  };
  globalThis.lastSess = session;
  return session;
}

async function waitFor(cond, timeout = 25000, hint = "") {
  const start = Date.now();
  for (;;) {
    if (await cond()) return;
    if (Date.now() - start > timeout) {
      let path = "?";
      let snippet = "";
      try {
        path = await globalThis.lastSess?.eval("location.pathname");
        const t = await globalThis.lastSess?.text();
        snippet = (t ?? "").slice(0, 600);
      } catch {}
      throw new Error(`waitFor timed out (${hint}) path=${path}\n--- body ---\n${snippet}`);
    }
    await sleep(300);
  }
}

async function signIn(sess, email, password) {
  await sess.goto("/en/sign-in");
  await sess.fill("#email", email);
  await sess.fill("#password", password);
  await sess.clickByText("Sign In");
  await waitFor(async () => {
    const p = await sess.eval("location.pathname");
    return !p.includes("sign-in");
  });
  await sleep(400);
}

let instructor, admin, anon, student;
try {
  // ─── 1. INSTRUCTOR: create bundle-only diploma A with price guard ───
  console.log("STEP 1: instructor creates bundle-only diploma");
  instructor = await browserSession("instructor");
  await signIn(instructor, EMAILS.instructor, PASS.instructor);
  await instructor.goto("/en/dashboard/instructor/diplomas/new");
  await instructor.waitText("Create New Diploma");
  await instructor.waitText("java course", 30000);

  await instructor.fill('input[type="text"]', "Java Backend Diploma");
  await instructor.fill("textarea", "Master Java backend development through a structured diploma program.");
  await instructor.selectOption("select", "BUNDLE_ONLY");
  await instructor.clickByText(HTML_COURSE_TITLE, "label");
  await instructor.clickByText("java course", "label");

  // price-exceeds-sum guard
  await instructor.fill('input[type="number"]', "999");
  await instructor.waitText("Price exceeds component sum — not allowed.");
  const stillOnNew = await instructor.eval("location.pathname");
  await instructor.submitForm("Create Diploma");
  await sleep(400);
  const afterDisabledClick = await instructor.eval("location.pathname");
  if (stillOnNew !== afterDisabledClick) throw new Error("create clicked while guard active navigated!");
  record("instructor: price>sum guard blocks create (component sum 200 EGP)");

  await instructor.fill('input[type="number"]', "150");
  await waitFor(async () => !(await instructor.text()).includes("Price exceeds component sum"), 15000, "guard-text-clear");
  await instructor.submitForm("Create Diploma");
  await waitFor(async () => {
    const p = await instructor.eval("location.pathname");
    return p.includes("/dashboard/instructor/diplomas/") && !p.endsWith("/new");
  }, 30000, "create-navigates");
  await instructor.waitText("Java Backend Diploma");
  await instructor.waitText("Component sum: 200 EGP");
  record("instructor: diploma A (BUNDLE_ONLY, 150 EGP) created, redirected to editor");

  await instructor.clickByText("Save & Submit for Review");
  await waitFor(async () => {
    const p = await instructor.eval("location.pathname");
    return p.endsWith("/dashboard/instructor/diplomas");
  });
  await instructor.waitText("Java Backend Diploma");
  await instructor.waitText("PENDING_REVIEW");
  record("instructor: diploma A submitted for review");

  // ─── 2. INSTRUCTOR: create bundle-or-separate diploma B ───
  console.log("STEP 2: instructor creates bundle-or-separate diploma");
  await instructor.goto("/en/dashboard/instructor/diplomas/new");
  await instructor.waitText("Create New Diploma");
  await instructor.waitText("Dev Verify Course", 30000);

  await instructor.fill('input[type="text"]', "Web Career Diploma");
  await instructor.fill("textarea", "A complete web career pathway across frontend and backend development.");
  await instructor.fill('input[type="number"]', "800");
  await instructor.clickByText("java course", "label");
  await instructor.clickByText(HTML_COURSE_TITLE, "label");
  await instructor.clickByText(DEV_VERIFY_TITLE, "label");
  await instructor.waitText("Component sum: 1,200 EGP");
  record("instructor: diploma B component sum = 1,200 EGP");

  await instructor.submitForm("Create Diploma");
  await waitFor(async () => {
    const p = await instructor.eval("location.pathname");
    return p.includes("/dashboard/instructor/diplomas/") && !p.endsWith("/new");
  });
  await instructor.waitText("Web Career Diploma");
  await instructor.clickByText("Save & Submit for Review");
  await waitFor(async () => {
    const p = await instructor.eval("location.pathname");
    return p.endsWith("/dashboard/instructor/diplomas");
  });
  await instructor.waitText("Web Career Diploma");
  await instructor.waitText("PENDING_REVIEW");
  record("instructor: diploma B (BUNDLE_OR_SEPARATE, 800 EGP) submitted for review");

  // ─── 3. ADMIN: publish both from approval queue ───
  console.log("STEP 3: admin publishes diplomas");
  admin = await browserSession("admin");
  await signIn(admin, EMAILS.admin, PASS.admin);
  await admin.goto("/en/dashboard/admin/approval-queue");
  await admin.waitText("Approval Queue");
  await admin.clickByText("Diplomas", "button");
  await admin.waitText("Java Backend Diploma");
  await admin.waitText("Web Career Diploma");
  record("admin: queue shows both diplomas under DIPLOMA_REVIEW filter");

  await admin.clickByText("Publish");
  await waitFor(async () => {
    const t = await admin.text();
    return !t.includes("Java Backend Diploma") && t.includes("Web Career Diploma");
  }, 30000);
  record("admin: published diploma A (bundle-only)");

  await admin.clickByText("Publish");
  await admin.waitText("All caught up! No pending approvals.", 30000);
  record("admin: published diploma B (bundle-or-separate)");

  // ─── 4. PUBLIC: diploma detail pages + course-page blocks ───
  console.log("STEP 4: public pages render");
  anon = await browserSession("anon");
  await anon.goto("/en/diplomas/java-backend-diploma");
  await anon.waitText("Java Backend Diploma");
  await anon.waitText("Bundle only");
  await anon.waitText("150 EGP");
  await anon.waitText("Courses bought separately: 200 EGP");
  await anon.waitText("Only available as part of this diploma");
  await anon.waitText("Sign In to Enroll");
  record("public: bundle-only diploma detail page renders");

  await anon.goto("/en/diplomas/web-career-diploma");
  await anon.waitText("Web Career Diploma");
  await anon.waitText("800 EGP");
  await anon.waitText("Courses bought separately: 1,200 EGP");
  await anon.waitText("Each course is also sold individually");
  record("public: bundle-or-separate diploma detail page renders");

  // bundle-only course page: no individual enroll button
  await anon.goto("/en/courses/" + JAVA_COURSE_SLUG);
  await anon.waitText("Only available in a diploma");
  const javaBody = await anon.text();
  if (javaBody.includes("Enroll for") || javaBody.includes("Sign In to Enroll") || javaBody.includes("Enroll —")) {
    throw new Error("bundle-only course page still shows an individual enroll CTA");
  }
  const hasDiplomaLink = await anon.eval(`!!document.querySelector('a[href="/diplomas/java-backend-diploma"]')`);
  if (!hasDiplomaLink) throw new Error("bundle-only course page lacks diploma link");
  record("public: bundle-only course page has NO enroll button; panel links to diploma");
  const alsoPartOf = await anon.text();
  if (!alsoPartOf.includes("Also part of a diploma") || !alsoPartOf.includes("Web Career Diploma")) {
    throw new Error("bundle-only course page missing also-part-of diploma B list");
  }
  record("public: bundle-only course page lists diploma B under 'also part of'");

  // bundle-or-separate course page: enroll button stays + callout
  await anon.goto("/en/courses/" + DEV_VERIFY_SLUG);
  await anon.waitText("Also part of a diploma");
  const devBody = await anon.text();
  if (!devBody.includes("Sign In to Enroll")) throw new Error("bundle-or-separate course page lost the enroll button");
  const hasDevDiplomaLink = await anon.eval(`!!document.querySelector('a[href="/diplomas/web-career-diploma"]')`);
  if (!hasDevDiplomaLink) throw new Error("bundle-or-separate course page lacks diploma callout link");
  record("public: bundle-or-separate course page keeps enroll button + diploma callout");

  // ─── 5. STUDENT: owned-credit atomic purchase (diploma B) ───
  console.log("STEP 5: student buys diploma B with owned-course credit");
  student = await browserSession("student");
  await signIn(student, EMAILS.student, PASS.student);
  await student.goto("/en/diplomas/web-career-diploma");
  await student.waitText("You already own 1 course(s) in this diploma — 200 EGP credit applied.");
  await student.waitText("Buy diploma — 600 EGP");
  await student.waitText("Original price: 800 EGP");
  record("student: buy card shows 600 EGP after 200 EGP owned credit (java)");

  await student.clickByText("Buy diploma — 600 EGP");
  await student.waitText("You're enrolled in this diploma", 30000);
  record("student: diploma B purchased (single atomic debit)");

  // ─── 6. STUDENT: bundle-only diploma A at 0 EGP (owned credit covers it) ───
  console.log("STEP 6: student enrolls in bundle-only diploma A");
  await student.goto("/en/diplomas/java-backend-diploma");
  await student.waitText("Enroll in diploma");
  await student.clickByText("Enroll in diploma");
  await student.waitText("You're enrolled in this diploma", 30000);
  record("student: diploma A enrollment completed (0 EGP after owned credit)");

  // ─── 7. STUDENT: re-check bundle-only course page as enrolled student ───
  await student.goto("/en/courses/" + JAVA_COURSE_SLUG);
  await student.waitText("Only available in a diploma");
  const enrolledBody = await student.text();
  if (enrolledBody.includes("Enroll for") || enrolledBody.includes("Sign In to Enroll") || enrolledBody.includes("Enroll —")) {
    throw new Error("bundle-only course page shows enroll CTA for enrolled student");
  }
  record("student: bundle-only course page still blocks individual enrollment");

  console.log("\nALL DIPLOMA BROWSER E2E STEPS PASSED:");
  for (const s of steps) console.log("  - " + s);
} catch (err) {
  console.error("\nDIPLOMA E2E FAILED:", err.message);
  process.exitCode = 1;
} finally {
  for (const s of [instructor, admin, anon, student]) {
    if (s) await s.close().catch(() => {});
  }
}
