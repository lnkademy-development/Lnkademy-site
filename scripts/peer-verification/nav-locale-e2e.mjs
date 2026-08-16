// E2E proof for: (Part A) nav upgrade — Diplomas featured band + primary CTA swap
// + Blog under the Explore mega-menu and mobile drawer; (Part B) site-wide
// en/ar switcher with default-English for fresh anonymous sessions.
//
// Browser A (Arabic locale, fresh profile, desktop): fresh visit MUST be English
//   at "/" with no locale cookie; switching to العربية -> /ar RTL + cookie;
//   cookie persists through unprefixed link navigation; switch back -> unprefixed.
// Browser B (English locale, fresh profile, desktop): Part A mega-menu surface
//   (diplomas band, Blog link, CTA swap, top-level count stays 1) + privacy
//   (no cookie written for anonymous English visitor).
// Browser C (English locale, fresh profile, mobile): drawer shows Diplomas +
//   Blog + segmented EN/AR; switching works with RTL + no horizontal overflow.
// Browser D (Arabic profile, graceful restart): explicit Arabic choice survives
//   a full browser restart (cookie flushed to disk on graceful close).

import { spawn } from "node:child_process";
import { once } from "node:events";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function acceptLanguage(locale) {
  return locale === "ar" ? "ar-EG,ar;q=0.9" : "en-US,en;q=0.9";
}

async function browserSession({ label, locale = "en", width = 1280, height = 800, dir }) {
  dir = dir ?? `/tmp/opencode/cdp-nav-${label}-${Date.now()}`;
  const port = 9540 + Math.floor(Math.random() * 120);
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
      await sleep(500);
    }
  }
  if (!socketUrl) throw new Error("no socket url for " + label);
  const wsPkg2 = await import("./../../node_modules/next/dist/compiled/ws/index.js");
  const { WebSocket } = wsPkg2.default ?? wsPkg2;
  const ws = new WebSocket(socketUrl, { perMessageDeflate: false });
  await once(ws, "open");
  let id = 0;
  const pending = new Map();
  const requests = [];
  ws.on("message", (data) => {
    const msg = JSON.parse(data.toString());
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result);
    } else if (msg.method === "Network.requestWillBeSent") {
      requests.push({
        type: msg.params.type,
        url: msg.params.request.url,
        headers: msg.params.request.headers,
      });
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
  await send("Network.enable");
  await send("Emulation.setDeviceMetricsOverride", {
    width,
    height,
    deviceScaleFactor: 1,
    mobile: width < 640,
  });
  const extraHeaders = { "Accept-Language": acceptLanguage(locale) };
  await send("Network.setExtraHTTPHeaders", { headers: extraHeaders });
  const session = { ws, send, label, chrome, requests, extraHeaders };
  session.lastDocumentHeaders = () => {
    for (let i = requests.length - 1; i >= 0; i--) {
      if (requests[i].type === "Document" && requests[i].url.startsWith("http://localhost:3000")) {
        return requests[i].headers;
      }
    }
    return null;
  };
  session.goto = async (path) => {
    await send("Page.navigate", { url: "http://localhost:3000" + path });
    for (let i = 0; i < 80; i++) {
      const r = await send("Runtime.evaluate", { expression: "document.readyState", returnByValue: true });
      if (r.result?.value === "complete") break;
      await sleep(300);
    }
    await sleep(600);
  };
  session.eval = async (expr) => {
    const r = await send("Runtime.evaluate", { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(label + " eval threw: " + (r.exceptionDetails.exception?.description ?? r.exceptionDetails.text));
    return r.result?.value;
  };
  session.waitHydrated = async () => {
    await waitFor(async () => {
      const r = await session.eval(`!!document.querySelector('button[aria-label="Language"], button[aria-label="اللغة"]')`);
      return r === true;
    }, 20000, label + " hydration");
    await sleep(300);
  };
  session.text = () => session.eval("document.body.innerText");
  session.realClick = async (selectExpr) => {
    const r = await session.eval(`(() => {
      const el = ${selectExpr};
      if (!el) return null;
      const b = el.getBoundingClientRect();
      return { x: b.x + b.width / 2, y: b.y + b.height / 2, text: el.innerText.trim() };
    })()`);
    if (!r) return null;
    await send("Input.dispatchMouseEvent", { type: "mousePressed", x: r.x, y: r.y, button: "left", clickCount: 1 });
    await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: r.x, y: r.y, button: "left", clickCount: 1 });
    await sleep(400);
    return r;
  };
  session.clickByText = async (text, selector = "button") => {
    const r = await session.realClick(
      `[...document.querySelectorAll(${JSON.stringify(selector)})].find((e) => e.innerText.trim().includes(${JSON.stringify(text)}))`
    );
    if (!r) throw new Error(label + ": no " + selector + " with " + text);
  };
  session.clickByAria = async (label) => {
    const r = await session.realClick(`document.querySelector('button[aria-label="${label}"]')`);
    if (!r) throw new Error(label + ": no button aria-label " + label);
  };
  session.close = async () => {
    try {
      const exitP = once(chrome, "exit");
      await send("Browser.close").catch(() => {});
      const t = await Promise.race([exitP.then(() => "exited"), sleep(8000).then(() => "timeout")]);
      if (t === "timeout") chrome.kill("SIGKILL");
      else chrome.kill("SIGTERM");
    } catch {}
    try { ws.close(); } catch {}
  };
  return session;
}

async function waitFor(cond, timeout = 25000, label = "") {
  const start = Date.now();
  for (;;) {
    const v = await cond();
    if (v) return v;
    if (Date.now() - start > timeout) throw new Error(label + " waitFor timed out");
    await sleep(300);
  }
}

const record = (name) => console.log("  [ok]", name);
const steps = [];

let a, b, c, d;
try {
  // ─── BROWSER A: Arabic browser locale, fresh profile, desktop ────────────
  console.log("BROWSER A: Arabic locale (ar-EG), fresh profile, desktop");
  a = await browserSession({ label: "A-ar", locale: "ar" });
  await a.goto("/");
  await a.waitHydrated();
  const sent = a.lastDocumentHeaders();
  if (!sent || !(sent["accept-language"] ?? sent["Accept-Language"] ?? "").toLowerCase().startsWith("ar")) {
    throw new Error("browser did not send Arabic Accept-Language: " + JSON.stringify(sent));
  }
  record("browser sent Arabic Accept-Language on navigation");

  const s1 = await a.eval(`(() => ({
    path: location.pathname,
    lang: document.documentElement.lang,
    dir: document.documentElement.dir,
    cookie: document.cookie,
    hasArabic: /[\\u0600-\\u06FF]/.test(document.body.innerText),
  }))()`);
  if (s1.path !== "/") throw new Error("fresh Arabic visit redirected: " + s1.path);
  if (s1.lang !== "en") throw new Error("fresh Arabic visit not English: " + s1.lang);
  if (s1.cookie.includes("NEXT_LOCALE")) throw new Error("fresh English visit wrote locale cookie: " + s1.cookie);
  if (s1.hasArabic) throw new Error("fresh Arabic visit shows Arabic UI");
  record("fresh Arabic browser -> English at /, no cookie, no redirect");

  const trigEn = await a.eval(`(() => {
    const b = document.querySelector('button[aria-label="Language"]');
    return b ? b.innerText.trim() : null;
  })()`);
  if (trigEn !== "EN") throw new Error("switcher trigger not EN: " + trigEn);
  record("switcher trigger shows EN");
  await a.clickByAria("Language");
  const opts = await a.eval(`(() => {
    const menu = document.querySelector('button[aria-label="Language"]').parentElement.querySelector('[role="menu"]');
    return menu ? [...menu.querySelectorAll("button")].map((x) => x.innerText.trim()) : null;
  })()`);
  if (!opts || opts.join("|") !== "English|Arabic") throw new Error("menu options wrong: " + JSON.stringify(opts));
  record("menu options: English + Arabic");

  await a.clickByText("Arabic");
  await waitFor(async () => (await a.eval("location.pathname")) === "/ar", 25000, "A");
  await a.waitHydrated();
  const s2 = await a.eval(`(() => ({
    lang: document.documentElement.lang,
    dir: document.documentElement.dir,
    cookie: document.cookie,
  }))()`);
  if (s2.lang !== "ar" || s2.dir !== "rtl") throw new Error("not RTL Arabic: " + JSON.stringify(s2));
  if (!s2.cookie.includes("NEXT_LOCALE=ar")) throw new Error("NEXT_LOCALE=ar cookie missing");
  record("switch to العربية -> /ar, RTL, cookie NEXT_LOCALE=ar");

  const trigAr = await a.eval(`(() => {
    const b = document.querySelector('button[aria-label="اللغة"]');
    return b ? b.innerText.trim() : null;
  })()`);
  if (trigAr !== "AR") throw new Error("switcher trigger not AR after switch: " + trigAr);
  record("switcher trigger shows AR");

  // mega menu in Arabic: featured band + Blog + CTA swap + persistence
  await a.clickByText("استكشف");
  const panelAr = await a.eval(`(() => {
    const panel = document.querySelector('[role="menu"][aria-label="استكشف"]');
    if (!panel) return null;
    const diplomas = panel.querySelectorAll('a[href="/diplomas"]');
    const blog = panel.querySelector('a[href="/blog"]');
    const band = [...diplomas].find((x) => x.innerText.includes("شهادات"));
    const cta = [...diplomas].find((x) => x.innerText.includes("تصفح"));
    const courses = [...panel.querySelectorAll("a[href=\\"/courses\\"]")].find((x) => x.innerText.includes("عرض جميع"));
    return {
      bandTagline: band ? band.innerText.includes("برامج متعددة المسارات مع شهادات") : false,
      bandCount: diplomas.length,
      blog: blog ? blog.innerText.trim() : null,
      ctaBg: cta ? cta.className.includes("bg-primary") : false,
      coursesOutline: courses ? courses.className.includes("border") && courses.className.includes("text-primary") : false,
    };
  })()`);
  if (!panelAr) throw new Error("Arabic mega menu panel not found");
  if (!panelAr.bandTagline) throw new Error("Arabic featured band/tagline missing");
  if (panelAr.blog !== "المدونة") throw new Error("Arabic Blog link missing: " + panelAr.blog);
  if (!panelAr.ctaBg) throw new Error("Arabic Browse Diplomas not filled primary");
  if (!panelAr.coursesOutline) throw new Error("Arabic View All Courses not outline");
  record("Arabic mega menu: featured band + Blog + CTA swap present");

  await a.clickByText("عرض جميع الدورات", "a");
  await waitFor(async () => (await a.eval("location.pathname")) === "/ar/courses", 25000, "A");
  const s3 = await a.eval(`(() => ({ lang: document.documentElement.lang, cookie: document.cookie }))()`);
  if (s3.lang !== "ar") throw new Error("cookie did not persist locale on unprefixed link: " + JSON.stringify(s3));
  if (!s3.cookie.includes("NEXT_LOCALE=ar")) throw new Error("cookie lost after navigation");
  record("unprefixed link navigation keeps Arabic (/ar/courses)");

  await a.clickByAria("اللغة");
  await a.clickByText("الإنجليزية");
  await waitFor(async () => (await a.eval("location.pathname")) === "/courses", 25000, "A");
  await a.waitHydrated();
  const s4 = await a.eval(`(() => ({
    lang: document.documentElement.lang,
    dir: document.documentElement.dir,
    cookie: document.cookie,
  }))()`);
  if (s4.lang !== "en" || s4.dir !== "ltr") throw new Error("switch back to EN failed: " + JSON.stringify(s4));
  if (!s4.cookie.includes("NEXT_LOCALE=en")) throw new Error("NEXT_LOCALE=en not persisted");
  if ((await a.eval("location.pathname")) !== "/courses") throw new Error("switch back to EN not unprefixed");
  record("switch back to English -> unprefixed /courses, LTR, cookie= en");

  // ─── BROWSER B: English locale, fresh profile, desktop ───────────────────
  console.log("BROWSER B: English locale, fresh profile, desktop");
  b = await browserSession({ label: "B-en", locale: "en-US" });
  await b.goto("/");
  await b.waitHydrated();
  const s5 = await b.eval(`(() => ({ lang: document.documentElement.lang, cookie: document.cookie }))()`);
  if (s5.lang !== "en") throw new Error("English visit not en");
  if (s5.cookie.includes("NEXT_LOCALE")) throw new Error("anonymous English visit wrote cookie (privacy)");
  record("anonymous English: no locale cookie written (privacy)");

  const navChildren = await b.eval(`(() => {
    const nav = document.querySelector("header nav");
    return nav ? nav.children.length : -1;
  })()`);
  if (navChildren !== 1) throw new Error("desktop nav should have 1 top-level item, got " + navChildren);
  record("desktop top-level nav count = 1 (Explore only)");

  await b.clickByText("Explore");
  const panelEn = await b.eval(`(() => {
    const panel = document.querySelector('[role="menu"][aria-label="Explore"]');
    if (!panel) return null;
    const diplomas = panel.querySelectorAll('a[href="/diplomas"]');
    const band = [...diplomas].find((x) => x.innerText.includes("certificates"));
    const cta = [...diplomas].find((x) => x.innerText.includes("Browse"));
    const courses = [...panel.querySelectorAll("a[href=\\"/courses\\"]")].find((x) => x.innerText.includes("View All"));
    const blog = panel.querySelector('a[href="/blog"]');
    return {
      bandTagline: band ? band.innerText.includes("Structured multi-course programs with certificates") : false,
      bandCount: diplomas.length,
      blogHref: blog ? blog.href : null,
      ctaBg: cta ? cta.className.includes("bg-primary") : false,
      coursesOutline: courses ? courses.className.includes("border") && courses.className.includes("text-primary") : false,
      trending: panel.innerText.toLowerCase().includes("trending"),
      categories: panel.innerText.toLowerCase().includes("categories"),
    };
  })()`);
  if (!panelEn) throw new Error("English mega menu panel not found");
  if (!panelEn.bandTagline) throw new Error("featured band tagline missing");
  if (panelEn.bandCount < 2) throw new Error("expected band + CTA diplomas links, got " + panelEn.bandCount);
  if (!panelEn.blogHref || !panelEn.blogHref.endsWith("/blog")) throw new Error("Blog link missing: " + panelEn.blogHref);
  if (!panelEn.ctaBg) throw new Error("Browse Diplomas CTA not filled primary");
  if (!panelEn.coursesOutline) throw new Error("View All Courses not outline");
  if (!panelEn.trending || !panelEn.categories) throw new Error("trending/categories sections missing");
  record("English mega menu: featured band + Blog + Browse Diplomas primary + outline courses");
  record("mega menu still shows Trending + Categories");

  // ─── BROWSER C: English locale, fresh profile, mobile ────────────────────
  console.log("BROWSER C: English locale, fresh profile, mobile 390x844");
  c = await browserSession({ label: "C-mob", locale: "en-US", width: 390, height: 844 });
  await c.goto("/");
  await c.waitHydrated();
  await c.clickByAria("Menu");
  const drawer = await c.eval(`(() => {
    const t = document.body.innerText;
    const diplomas = document.querySelector('a[href="/diplomas"]');
    const blog = document.querySelector('a[href="/blog"]');
    const seg = [...document.querySelectorAll("button")].filter((x) => !x.closest("header") && (x.innerText.trim() === "EN" || x.innerText.trim() === "AR"));
    return {
      hasDiplomas: t.includes("Diplomas"),
      hasBlog: t.includes("Blog"),
      hasLanguage: t.includes("Language"),
      diplomasHref: diplomas ? diplomas.href : null,
      blogHref: blog ? blog.href : null,
      segCount: seg.length,
    };
  })()`);
  if (!drawer.hasDiplomas || !drawer.hasBlog || !drawer.hasLanguage) throw new Error("drawer missing rows: " + JSON.stringify(drawer));
  if (!drawer.diplomasHref?.endsWith("/diplomas") || !drawer.blogHref?.endsWith("/blog")) throw new Error("drawer hrefs wrong");
  if (drawer.segCount !== 2) throw new Error("language segmented control not present");
  record("mobile drawer: Diplomas + Blog rows + EN/AR segmented control");

  await c.clickByText("AR");
  await waitFor(async () => (await c.eval("location.pathname")) === "/ar", 25000, "C");
  await c.waitHydrated();
  const s6 = await c.eval(`(() => ({
    lang: document.documentElement.lang,
    dir: document.documentElement.dir,
    overflow: document.documentElement.scrollWidth > window.innerWidth,
    cookie: document.cookie,
  }))()`);
  if (s6.lang !== "ar" || s6.dir !== "rtl") throw new Error("mobile AR switch failed: " + JSON.stringify(s6));
  if (s6.overflow) throw new Error("horizontal overflow on Arabic mobile");
  if (!s6.cookie.includes("NEXT_LOCALE=ar")) throw new Error("mobile cookie not set");
  record("mobile AR switch -> /ar RTL, no horizontal overflow");

  await c.clickByAria("القائمة");
  await c.clickByText("EN");
  await waitFor(async () => (await c.eval("location.pathname")) === "/", 25000, "C");
  const s7 = await c.eval(`(() => ({ lang: document.documentElement.lang, dir: document.documentElement.dir }))()`);
  if (s7.lang !== "en" || s7.dir !== "ltr") throw new Error("mobile EN switch failed: " + JSON.stringify(s7));
  record("mobile EN switch back -> / LTR");

  steps.push("A: fresh Arabic -> English default, no cookie");
  steps.push("A: switch to Arabic -> /ar RTL + cookie; persists via unprefixed link; switch back unprefixed");
  steps.push("B: mega menu diplomas band, Blog, CTA swap, top-level count 1, no cookie for anonymous EN");
  steps.push("C: mobile drawer Diplomas/Blog/EN-AR + RTL no overflow");

  // ─── BROWSER D: Arabic choice survives a full browser restart ────────────
  console.log("BROWSER D: Arabic profile, graceful restart (persistence)");
  const persistDir = `/tmp/opencode/cdp-nav-D-persist-${Date.now()}`;
  d = await browserSession({ label: "D1", locale: "ar", dir: persistDir });
  await d.goto("/");
  await d.waitHydrated();
  await d.clickByAria("Language");
  await d.clickByText("Arabic");
  await waitFor(async () => (await d.eval("location.pathname")) === "/ar", 25000, "D1");
  const s8 = await d.eval(`(() => ({ cookie: document.cookie, path: location.pathname }))()`);
  if (!s8.cookie.includes("NEXT_LOCALE=ar")) throw new Error("D: cookie not set before restart");
  record("D: switch to Arabic -> /ar + cookie set");
  await d.close();
  await sleep(1500);

  d = await browserSession({ label: "D2", locale: "en", dir: persistDir });
  await d.goto("/");
  await d.waitHydrated();
  const s9 = await d.eval(`(() => ({ path: location.pathname, lang: document.documentElement.lang, dir: document.documentElement.dir }))()`);
  if (s9.path !== "/ar" || s9.lang !== "ar" || s9.dir !== "rtl")
    throw new Error("D: Arabic choice lost after browser restart: " + JSON.stringify(s9));
  record("D: reopen same profile with EN locale -> still /ar RTL (cookie survived restart)");
  steps.push("D: explicit Arabic choice survives full browser restart");

  console.log("\nALL NAV+LOCALE E2E STEPS PASSED:");
  for (const s of steps) console.log("  - " + s);
} catch (err) {
  console.error("\nNAV+LOCALE E2E FAILED:", err.message);
  process.exitCode = 1;
} finally {
  for (const s of [a, b, c, d]) {
    if (s) await s.close().catch(() => {});
  }
}
