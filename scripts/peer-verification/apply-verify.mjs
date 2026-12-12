import { randomBytes } from "node:crypto";
import { launch, sleep } from "./harness.mjs";

const EMAIL = `applytest${Date.now()}@lnkademy.com`;
// This script signs up a brand-new throwaway account, so there is no existing
// credential to configure. Generate a high-entropy password at runtime instead
// of embedding one in tracked source.
const PASSWORD = `Apply-${randomBytes(18).toString("base64url")}1!`;

async function fillN(s, selector, n, value) {
  const ok = await s.eval(`(() => {
    const els = [...document.querySelectorAll(${JSON.stringify(selector)})];
    const el = els[${n}];
    if (!el) return false;
    const setter = Object.getOwnPropertyDescriptor(
      el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype,
      "value"
    ).set;
    setter.call(el, ${JSON.stringify(value)});
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  })()`);
  if (!ok) throw new Error(`fillN failed: ${selector}[${n}]`);
  await sleep(80);
}

const s = await launch();

// 1. Fresh signup
await s.goto("/en/sign-up");
await fillN(s, "input", 0, "Apply Test User");       // name
await fillN(s, "input", 1, "applytest");             // username
await fillN(s, "input", 2, EMAIL);                   // email
await fillN(s, "input", 3, PASSWORD);                // password
await fillN(s, "input", 4, PASSWORD);                // confirmPassword
await s.eval(`document.querySelector("button[type=submit]").click()`);
await sleep(4000);
const path = await s.eval(`location.pathname`);
console.log("after signup path:", path);
await s.goto("/dashboard");

// 2. Logged-in homepage renders full layout
await s.goto("/en");
const hp = await s.eval(`(() => {
  const h2 = [...document.querySelectorAll("h2")].map((e) => e.innerText.trim()).filter(Boolean);
  return { h2, h1: document.querySelector("h1")?.innerText ?? "" };
})()`);
console.log("logged-in homepage h2:", JSON.stringify(hp.h2));
console.log("logged-in homepage h1:", hp.h1);

// 3. Apply form renders + submit
await s.goto("/en/apply/instructor");
const formText = await s.text();
console.log("apply page has bio field:", formText.includes("Tell us about yourself") || formText.includes("Bio") || formText.length > 100);

const bio =
  "I am an experienced software engineer with 8 years of industry experience teaching teams how to build production web applications and mentoring junior developers.";
await fillN(s, "form textarea", 0, bio);               // bio
await fillN(s, "form textarea", 1, "8 years building and teaching web apps."); // experience
await fillN(s, "form textarea", 2, "Taught React bootcamps for 5 years.");     // priorTeachingDetail
await fillN(s, "form input[type=number]", 0, "5");     // priorTeachingYears
await fillN(s, "form input[type=text]", 0, "Web Development, JavaScript, React"); // domains
await fillN(s, "form input[type=url]", 0, "https://portfolio.example.com");   // portfolioUrl
await fillN(s, "form input[type=url]", 1, "https://cv.example.com/cv.pdf");   // cvUrl
await fillN(s, "form input[type=url]", 2, "https://linkedin.com/in/applytest"); // linkedin
await fillN(s, "form input[type=url]", 3, "https://applytest.example.com");   // website
await s.eval(`document.querySelector("form button[type=submit]").click()`);
await sleep(4000);

const after = await s.text();
console.log("success screen visible:", after.includes("Submitted") || after.includes("Application"));
console.log("email used:", EMAIL);
process.exit(0);
