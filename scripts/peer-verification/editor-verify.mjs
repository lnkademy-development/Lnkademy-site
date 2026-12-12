import { launch, sleep } from "./harness.mjs";
import { E2E_ENV, requireEnv } from "./credentials.mjs";

const s = await launch();
await s.goto("/en/sign-in");
await s.fill("#email", "admin@lnkademy.com");
await s.fill("#password", requireEnv(E2E_ENV.adminPassword));
await s.eval(`document.querySelector("button[type=submit]").click()`);
await sleep(3500);
console.log("post-login path:", await s.eval(`location.pathname`));

await s.goto("/en/dashboard/admin/homepage-editor");
await sleep(3500);

const count = await s.eval(`document.querySelectorAll("[data-rfd-draggable-id]").length`);
console.log("sections loaded in editor (draggables):", count);

const labels = await s.eval(`[...document.querySelectorAll("span.font-mono, .font-mono")].map((e) => e.innerText.trim()).filter(Boolean)`);
console.log("section type labels:", JSON.stringify(labels));
console.log("save button present:", await s.eval(`document.body.innerText.includes("Save Layout")`));
process.exit(0);
