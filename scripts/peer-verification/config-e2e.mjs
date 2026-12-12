import { sleep } from "./harness.mjs";
import { E2E_ENV, requireEnv } from "./credentials.mjs";

// DoD proof for the second, genuinely-different course config:
//   html css js (cms91yku900022fdc8pjd8jed)
//   - rubric: Pass/Fail + required Text criterion
//   - config: minReviews 2, anonymous TRUE, deadline 14d, minFeedbackLength 20
// Proves: config editor saves; pass/fail + text rendering; anonymous masking for
// the author; report flow visible to instructor AND admin; resolve by admin.

const HTML_COURSE_ID = "cms91yku900022fdc8pjd8jed";
const EMAILS = {
  instructor: "instructor@lnkademy.com",
  admin: "admin@lnkademy.com",
  r1: "peer-r1@lnkademy.com",
  r2: "peer-r2@lnkademy.com",
};
const PASS = {
  instructor: requireEnv(E2E_ENV.instructorPassword),
  admin: requireEnv(E2E_ENV.adminPassword),
  r1: requireEnv(E2E_ENV.peerReviewerPassword),
  r2: requireEnv(E2E_ENV.peerReviewerPassword),
};

const steps = [];
function record(name) {
  steps.push(name);
  console.log("  [ok]", name);
}

async function browserSession(label) {
  const dir = `/tmp/opencode/cdp-cfg-${label}-${Date.now()}`;
  const { spawn } = await import("node:child_process");
  const { once } = await import("node:events");
  const wsPkg2 = await import("./../../node_modules/next/dist/compiled/ws/index.js");
  const { WebSocket } = wsPkg2.default ?? wsPkg2;
  const port = 9440 + Math.floor(Math.random() * 80);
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
  const session = { ws, send, label, chrome };
  session.goto = async (path) => {
    await send("Page.navigate", { url: "http://localhost:3000" + path });
    for (let i = 0; i < 60; i++) {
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
      if (!el) return false;
      el.value = ${JSON.stringify(value)};
      el.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    })()`);
    if (!ok) throw new Error(label + ": no select " + selector);
    await sleep(200);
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
  return session;
}

async function waitFor(cond, timeout = 20000) {
  const start = Date.now();
  for (;;) {
    if (await cond()) return;
    if (Date.now() - start > timeout) throw new Error("waitFor timed out");
    await sleep(300);
  }
}

async function signIn(sess, email, password) {
  await sess.goto("/en/sign-in");
  await sess.fill("#email", email);
  await sess.fill("#password", password);
  await sess.clickByLabel("Sign In");
  await waitFor(async () => {
    const p = await sess.eval("location.pathname");
    return !p.includes("sign-in");
  });
}

let instructor, r1, r2, admin;
try {
  // ─── 1. INSTRUCTOR: config editor saves + rubric renders pass/fail ───
  console.log("STEP 1: instructor config + rubric (html css js course)");
  instructor = await browserSession("instructor");
  await signIn(instructor, EMAILS.instructor, PASS.instructor);
  await instructor.goto("/en/dashboard/instructor/courses/" + HTML_COURSE_ID + "/reviews");
  await instructor.waitText("Peer Reviews");

  await instructor.clickByText("Review Settings");
  await waitFor(async () => (await instructor.eval(`!!document.querySelector('#review-config-min-reviews')`)) === true);
  const cfgValues = await instructor.eval(`(() => ({
    minReviews: document.querySelector('#review-config-min-reviews').value,
    deadline: document.querySelector('#review-config-deadline').value,
    minFeedback: document.querySelector('#review-config-min-feedback').value,
    eligibility: document.querySelector('#review-config-eligibility').value,
  }))()`);
  if (cfgValues.minReviews !== "2") throw new Error("config minReviews not 2: " + JSON.stringify(cfgValues));
  if (cfgValues.deadline !== "14") throw new Error("config deadline not 14: " + JSON.stringify(cfgValues));
  if (cfgValues.minFeedback !== "20") throw new Error("config minFeedback not 20: " + JSON.stringify(cfgValues));
  record("instructor: config editor loads seeded values (2 / 14d / 20 chars)");

  // change the deadline to 7 and save
  await instructor.fill("#review-config-deadline", "7");
  await instructor.clickByText("Save settings");
  await instructor.waitText("Settings saved");
  record("instructor: config save works (deadline -> 7 days)");

  await instructor.clickByText("Rubric");
  await waitFor(async () => {
    const text = await instructor.text();
    return text.includes("Code Review") && text.includes("Accessibility") && text.includes("Written Feedback");
  });
  const rubricText = await instructor.text();
  if (!rubricText.includes("Pass / Fail")) throw new Error("rubric does not show Pass/Fail type: " + rubricText.slice(0, 600));
  record("instructor: rubric shows pass/fail + text criteria");

  // ─── 2. REVIEWER r1: submits own capstone in html course ───
  console.log("STEP 2: r1 submits capstone in html course");
  r1 = await browserSession("r1");
  await signIn(r1, EMAILS.r1, PASS.r1);
  await r1.goto("/en/dashboard/reviews/submit");
  await r1.waitText("Submit a Project");
  await r1.selectOption("#peer-submit-course", HTML_COURSE_ID);
  await r1.waitText("Project Title");
  await r1.fill("#peer-submission-title", "E2E Config Landing Page");
  await r1.fill("#peer-submission-description", "A responsive landing page built with HTML, CSS and vanilla JS for the config E2E scenario.");
  await r1.fill("#peer-submission-url", "https://github.com/demo/config-landing");
  await r1.clickByLabel("Submit Project");
  await r1.waitText("Project submitted successfully!", 25000);
  record("r1: submitted capstone in html course");

  // ─── 3. REVIEWER r2: pass/fail + text review on r1's submission ───
  console.log("STEP 3: r2 writes pass/fail + text review");
  r2 = await browserSession("r2");
  await signIn(r2, EMAILS.r2, PASS.r2);
  await r2.goto("/en/dashboard/reviews");
  await r2.waitText("E2E Config Landing Page", 25000);
  record("r2: pending item visible on hub");

  const subId = await r2.eval(`(() => {
    const a = [...document.querySelectorAll("a")].find((x) => x.getAttribute("href")?.includes("/dashboard/reviews/") && !x.getAttribute("href")?.endsWith("/submit"));
    return a ? a.getAttribute("href").split("/").pop() : null;
  })()`);
  if (!subId) throw new Error("r2: no review link found");
  await r2.goto("/en/dashboard/reviews/" + subId);
  await r2.waitText("E2E Config Landing Page");

  // pass on Code Review, fail on Accessibility
  const pf = await r2.eval(`(() => {
    const containers = [...document.querySelectorAll('div.bg-surface-alt')];
    const target = (title, pick) => {
      const c = containers.find((x) => x.innerText.includes(title));
      if (!c) return title + ':notfound';
      const b = [...c.querySelectorAll('button[role="radio"]')].find((x) => x.innerText.trim() === pick);
      if (!b) return title + ':btn-notfound';
      b.click();
      return title + ':ok';
    };
    return [target('Code Review', 'Pass'), target('Accessibility', 'Fail')];
  })()`);
  if (!pf.every((x) => x.endsWith(":ok"))) throw new Error("pass/fail scoring failed: " + JSON.stringify(pf));
  await sleep(400);

  const textOk = await r2.eval(`(() => {
    const ta = document.querySelector('textarea[aria-label="Written Feedback"]');
    if (!ta) return false;
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
    setter.call(ta, 'Great structure and clean semantics; accessibility needs contrast fixes.');
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  })()`);
  if (!textOk) throw new Error("text criterion textarea not found");
  await sleep(200);

  await r2.fill("#peer-review-feedback", "Solid landing page with a clear layout. Please improve color contrast for accessibility compliance.");
  await waitFor(async () => {
    const d = await r2.eval(`(() => {
      const b = [...document.querySelectorAll('button')].find((x) => x.innerText.trim() === 'Submit Review' && x.type === 'submit');
      return b ? !b.disabled : false;
    })()`);
    return d === true;
  }, 15000);
  await r2.clickByLabel("Submit Review");
  await r2.waitText("Review submitted", 25000);
  record("r2: pass/fail + text review submitted");

  // ─── 4. AUTHOR r1: anonymous masking + report ───
  console.log("STEP 4: r1 sees anonymous review + reports it");
  await r1.goto("/en/dashboard/reviews/" + subId);
  await r1.waitText("E2E Config Landing Page");
  await r1.waitText("Anonymous reviewer");
  record("r1: author sees anonymous reviewer (not 'Peer Reviewer Two')");

  await r1.clickByText("Report");
  await waitFor(async () => (await r1.eval(`!!document.querySelector('textarea[id^="report-reason-"]')`)) === true);
  await r1.fill('textarea[id^="report-reason-"]', "This review is unfair and ignores the rubric requirements.");
  await r1.clickByText("Submit report");
  await r1.waitText("Report submitted", 20000);
  record("r1: report submitted");

  // ─── 5. INSTRUCTOR sees the report on course panel ───
  console.log("STEP 5: instructor sees reported review");
  await instructor.goto("/en/dashboard/instructor/courses/" + HTML_COURSE_ID + "/reviews");
  await instructor.clickByText("Reported Reviews");
  await instructor.waitText("This review is unfair and ignores the rubric requirements.");
  record("instructor: reported review visible on course panel");

  // ─── 6. ADMIN sees + resolves the report ───
  console.log("STEP 6: admin resolves report");
  admin = await browserSession("admin");
  await signIn(admin, EMAILS.admin, PASS.admin);
  await admin.goto("/en/dashboard/admin/reported-reviews");
  await admin.waitText("Reported Peer Reviews");
  await admin.waitText("This review is unfair and ignores the rubric requirements.");
  record("admin: reported review visible on admin page");
  await admin.clickByText("Resolve");
  await admin.waitText("No reported reviews pending review.", 20000);
  record("admin: report resolved");

  // ─── 7. Instructor panel now empty ───
  console.log("STEP 7: instructor panel empty after resolution");
  await instructor.goto("/en/dashboard/instructor/courses/" + HTML_COURSE_ID + "/reviews");
  await instructor.clickByText("Reported Reviews");
  await instructor.waitText("No reported reviews");
  record("instructor: panel shows no open reports after resolution");

  console.log("\nALL CONFIG E2E STEPS PASSED:");
  for (const s of steps) console.log("  - " + s);
} catch (err) {
  console.error("\nCONFIG E2E FAILED:", err.message);
  process.exitCode = 1;
} finally {
  for (const s of [instructor, r1, r2, admin]) {
    if (s) await s.close().catch(() => {});
  }
}
