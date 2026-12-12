import { launch, login, sleep } from "./harness.mjs";
import { E2E_ENV, requireEnv } from "./credentials.mjs";

const EMAILS = {
  instructor: "instructor@lnkademy.com",
  submitter: "student@lnkademy.com",
  r1: "peer-r1@lnkademy.com",
  r2: "peer-r2@lnkademy.com",
  r3: "peer-r3@lnkademy.com",
};
const PASS = {
  instructor: requireEnv(E2E_ENV.instructorPassword),
  submitter: requireEnv(E2E_ENV.studentPassword),
  r1: requireEnv(E2E_ENV.peerReviewerPassword),
  r2: requireEnv(E2E_ENV.peerReviewerPassword),
  r3: requireEnv(E2E_ENV.peerReviewerPassword),
};

const steps = [];
function record(name) {
  steps.push(name);
  console.log("  [ok]", name);
}
async function browserSession(label) {
  const dir = `/tmp/opencode/cdp-${label}-${Date.now()}`;
  const { spawn } = await import("node:child_process");
  const { once } = await import("node:events");
  const wsPkg2 = await import("./../../node_modules/next/dist/compiled/ws/index.js");
  const { WebSocket } = wsPkg2.default ?? wsPkg2;
  const port = 9340 + Math.floor(Math.random() * 100);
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

async function submitReview(sess, label, scoreMode) {
  const pickExpr = scoreMode === "full"
    ? `opts.find((o) => o.score === o.max) || opts[opts.length - 1]`
    : `opts.find((o) => o.score === 1) || opts[0]`;
  // score all criteria
  await sess.eval(`(() => {
    const btns = [...document.querySelectorAll('button[role="radio"]')];
    const by = {};
    for (const b of btns) {
      const m = (b.getAttribute("aria-label") || "").match(/^(.+): (\\d+)\\/(\\d+)$/);
      if (m) (by[m[1]] = by[m[1]] || []).push({ score: +m[2], max: +m[3], el: b });
    }
    for (const k of Object.keys(by)) {
      const opts = by[k];
      const pick = ${pickExpr};
      pick.el.click();
    }
    return Object.keys(by).length;
  })()`);
  await sleep(400);
  await sess.fill("#peer-review-feedback", "Review from " + label);
  await sleep(500);
  // wait until submit button becomes enabled
  await waitFor(async () => {
    const d = await sess.eval(`(() => {
      const b = [...document.querySelectorAll('button')].find((x) => x.innerText.trim() === 'Submit Review' && x.type === 'submit');
      return b ? !b.disabled : false;
    })()`);
    return d === true;
  }, 15000);
  await sess.clickByLabel("Submit Review");
  await waitFor(async () => {
    const state = await sess.eval(`(() => {
      const btn = [...document.querySelectorAll('button')].find((x) => x.innerText.trim() === 'Submit Review');
      const text = document.body.innerText;
      return { btnGone: !btn, submitted: text.includes('Review submitted') };
    })()`);
    return state.btnGone || state.submitted;
  }, 25000);
}

let instructor, submitter, r1, r2, r3;
try {
  // ─── 1. INSTRUCTOR: rubric editor on course reviews page ───
  console.log("STEP 1: instructor rubric");
  instructor = await browserSession("instructor");
  await instructor.goto("/en/sign-in");
  await instructor.fill("#email", EMAILS.instructor);
  await instructor.fill("#password", PASS.instructor);
  await instructor.clickByLabel("Sign In");
  await waitFor(async () => {
    const p = await instructor.eval("location.pathname");
    return !p.includes("sign-in");
  });
  await instructor.goto("/en/dashboard/instructor/courses/cms913ryt0000omdcphfv1ecb/reviews");
  await instructor.waitText("Peer Reviews");
  record("instructor: reviews page loads");

  await instructor.clickByText("Rubric");
  await waitFor(async () => {
    const exists = await instructor.eval(`!!document.querySelector('input[aria-label="Criterion title"]')`);
    return exists === true;
  });
  await waitFor(async () => {
    const ok = await instructor.eval(`(() => {
      const input = document.querySelector('input[aria-label="Criterion title"]');
      if (!input) return false;
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
      setter.call(input, "Code Style");
      input.dispatchEvent(new Event("input", { bubbles: true }));
      return true;
    })()`);
    return ok === true;
  });
  await sleep(300);
  await instructor.eval(`(() => {
    const inputs = [...document.querySelectorAll('input[aria-label="Max score"]')];
    if (inputs.length === 0) return false;
    const last = inputs[inputs.length - 1];
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
    setter.call(last, "10");
    last.dispatchEvent(new Event("input", { bubbles: true }));
    last.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  })()`);
  await sleep(300);
  await instructor.clickByLabel("Add criterion");
  await waitFor(async () => (await instructor.text()).includes("Code Style"));
  record("instructor: added rubric criterion 'Code Style'");
  const rubricHtml = await instructor.eval(`document.querySelector('ul[aria-label="Rubric Criteria"]')?.innerText ?? ""`);
  if (!rubricHtml.includes("Code Style")) throw new Error("rubric list does not show Code Style");
  record("instructor: rubric editor renders criteria list");
  await instructor.close();

  // ─── 2. SUBMITTER (demo student): submit a project ───
  console.log("STEP 2: student submits project");
  submitter = await browserSession("submitter");
  await submitter.goto("/en/sign-in");
  await submitter.fill("#email", EMAILS.submitter);
  await submitter.fill("#password", PASS.submitter);
  await submitter.clickByLabel("Sign In");
  await waitFor(async () => {
    const p = await submitter.eval("location.pathname");
    return !p.includes("sign-in");
  });

  await submitter.goto("/en/dashboard/reviews/submit");
  try {
    await submitter.waitText("Submit a Project");
  } catch (e) {
    console.log("SUBMIT DIAG path=", await submitter.eval("location.pathname"));
    console.log("SUBMIT DIAG text=", JSON.stringify((await submitter.text()).slice(0, 500)));
    throw e;
  }
  record("student: submit page loads");
  await submitter.selectOption("#peer-submit-course", "cms913ryt0000omdcphfv1ecb");
  await submitter.waitText("Project Title");
  await submitter.fill("#peer-submission-title", "E2E Banking App");
  await submitter.fill("#peer-submission-description", "A full banking API built in Java with tests.");
  await submitter.fill("#peer-submission-url", "https://github.com/demo/banking-app");
  await submitter.clickByLabel("Submit Project");
  await submitter.waitText("Project submitted successfully!", 25000);
  record("student: submission success shown");

  await submitter.goto("/en/dashboard/reviews");
  await submitter.waitText("E2E Banking App");
  record("student: hub shows my submission");

  const hubStatus = await submitter.eval(`document.body.innerText`);
  const path = await submitter.eval(`location.pathname`);
  if (!path.includes("/dashboard/reviews")) throw new Error("hub path wrong: " + path);
  if (!hubStatus.includes("E2E Banking App")) throw new Error("hub missing submission");
  record("student: hub /dashboard/reviews reachable with submission");

  // ─── 3. REVIEWER 1: sees pending + writes review ───
  console.log("STEP 3: reviewer 1");
  r1 = await browserSession("r1");
  await r1.goto("/en/sign-in");
  await r1.fill("#email", EMAILS.r1);
  await r1.fill("#password", PASS.r1);
  await r1.clickByLabel("Sign In");
  await waitFor(async () => {
    const p = await r1.eval("location.pathname");
    return !p.includes("sign-in");
  });
  await r1.goto("/en/dashboard/reviews");
  await r1.waitText("E2E Banking App", 25000);
  record("r1: pending item visible on hub");

  const subId = await r1.eval(`(() => {
    const a = [...document.querySelectorAll("a")].find((x) => x.getAttribute("href")?.includes("/dashboard/reviews/") && !x.getAttribute("href")?.endsWith("/submit"));
    return a ? a.getAttribute("href").split("/").pop() : null;
  })()`);
  if (!subId) throw new Error("r1: no review link found");
  record("r1: review link resolved " + subId);

  await r1.goto("/en/dashboard/reviews/" + subId);
  await r1.waitText("E2E Banking App");
  record("r1: review page loads with submission view");

  // score each criterion via aria-labels "Criterion title: score/max"
  const scores = await r1.eval(`(() => {
    const btns = [...document.querySelectorAll('button[role="radio"]')];
    const byCriterion = {};
    for (const b of btns) {
      const label = b.getAttribute("aria-label") || "";
      const m = label.match(/^(.+): (\\d+)\\/(\\d+)$/);
      if (m) {
        const key = m[1];
        if (!byCriterion[key]) byCriterion[key] = [];
        byCriterion[key].push({ score: +m[2], max: +m[3], el: b });
      }
    }
    for (const key of Object.keys(byCriterion)) {
      const opts = byCriterion[key];
      const pick = opts.find((o) => o.score === o.max) || opts[opts.length - 1];
      pick.el.click();
    }
    return Object.keys(byCriterion).map((k) => k + ":" + byCriterion[k][0].max);
  })()`);
  if (!scores || scores.length < 3) throw new Error("r1: radiogroup scoring incomplete: " + JSON.stringify(scores));
  record("r1: scored " + scores.length + " criteria (full marks)");

  try {
    await submitReview(r1, "r1", "full");
  } catch (e) {
    console.log("R1 SUBMIT DIAG text=", JSON.stringify((await r1.text()).slice(0, 900)));
    console.log("R1 SUBMIT DIAG submitbtns=", await r1.eval(`JSON.stringify([...document.querySelectorAll('button')].map(b=>({t:b.innerText.trim(),d:b.disabled,type:b.type})).filter(b=>b.t.includes('Submit')))`));
    throw e;
  }
  record("r1: review submitted");

  // ─── 4. REVIEWERS 2,3 complete → status becomes REVIEWED ───
  console.log("STEP 4: reviewers 2 and 3");
  const subPath = "/en/dashboard/reviews/" + subId;
  for (const [label, email, pass] of [
    ["r2", EMAILS.r2, PASS.r2],
    ["r3", EMAILS.r3, PASS.r3],
  ]) {
    const s = await browserSession(label);
    await s.goto("/en/sign-in");
    await s.fill("#email", email);
    await s.fill("#password", pass);
    await s.clickByLabel("Sign In");
    await waitFor(async () => {
      const p = await s.eval("location.pathname");
      return !p.includes("sign-in");
    });
    await s.goto("/en/dashboard/reviews");
    await s.waitText("E2E Banking App", 25000);
    await s.goto(subPath);
    await s.waitText("E2E Banking App");
    await submitReview(s, label, "min");
    await s.close();
  }

  // ─── 5. VERIFY: author view + instructor panel + avg score ───
  console.log("STEP 5: verification");
  await submitter.goto("/en/dashboard/reviews");
  try {
    await submitter.waitText("E2E Banking App", 25000);
  } catch (e) {
    await submitter.goto("/en/dashboard/reviews");
    await submitter.waitText("E2E Banking App", 25000);
  }
  const authorText = await submitter.text();
  if (!authorText.includes("Reviewed")) throw new Error("status chip not Reviewed: " + authorText.slice(-400));
  if (!authorText.includes("3 reviews")) throw new Error("review count not shown as 3 reviews");
  if (!authorText.includes("Average score")) throw new Error("average score not displayed");
  const avgMatch = authorText.match(/\d+\.\d\/5\.0/);
  if (!avgMatch) throw new Error("no /5.0 score found");
  record("submitter: hub shows Reviewed + 3 reviews + average " + avgMatch[0]);

  const instructor2 = await browserSession("instructor2");
  await instructor2.goto("/en/sign-in");
  await instructor2.fill("#email", EMAILS.instructor);
  await instructor2.fill("#password", PASS.instructor);
  await instructor2.clickByLabel("Sign In");
  await waitFor(async () => {
    const p = await instructor2.eval("location.pathname");
    return !p.includes("sign-in");
  });
  await instructor2.goto("/en/dashboard/instructor/courses/cms913ryt0000omdcphfv1ecb/reviews");
  await instructor2.waitText("E2E Banking App");
  const panel = await instructor2.text();
  if (!panel.includes("Reviewed")) throw new Error("instructor panel does not show Reviewed badge");
  record("instructor: panel shows Reviewed status after 3 reviews");
  await instructor2.close();

  // ─── 6. DB assertion: status + scores ───
  console.log("STEP 6: DB assertions");
  const { assertDb } = await import("./assert-db.mjs");
  const summary = await assertDb(subId);
  if (summary.status !== "REVIEWED") throw new Error("status not REVIEWED: " + summary.status);
  if (summary.reviewCount !== 3) throw new Error("reviewCount != 3: " + summary.reviewCount);
  if (summary.avg <= 0 || summary.avg > 5) throw new Error("avg out of range: " + summary.avg);
  if (!summary.allScored) throw new Error("some reviews missing rubricScores");
  record("db: status REVIEWED, 3 reviews, avg " + summary.avg.toFixed(2) + " (0-5 range OK)");

  console.log("\nALL PEER REVIEW E2E STEPS PASSED:");
  for (const s of steps) console.log("  - " + s);
} catch (err) {
  console.error("\nE2E FAILED:", err.message);
  process.exitCode = 1;
} finally {
  for (const s of [instructor, submitter, r1, r2, r3]) {
    if (s) await s.close().catch(() => {});
  }
}
