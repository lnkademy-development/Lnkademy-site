import { readFileSync } from "node:fs";
const env = Object.fromEntries(
  readFileSync(".env", "utf8").split("\n").filter((l) => l.includes("=") && !l.trim().startsWith("#"))
    .map((l) => { const i = l.indexOf("="); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^"|"$/g, "")]; })
);
for (const k of Object.keys(env)) if (process.env[k] === undefined) process.env[k] = env[k];
const { db } = await import("@/lib/db");
const ds = await db.diploma.findMany({ select: { id: true, slug: true, title: true } });
console.log("found:", JSON.stringify(ds));
for (const d of ds) {
  await db.diplomaCourse.deleteMany({ where: { diplomaId: d.id } });
  await db.diploma.delete({ where: { id: d.id } });
  console.log("deleted", d.title);
}
await db.$disconnect();
