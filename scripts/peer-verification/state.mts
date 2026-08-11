import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { readFileSync } from "node:fs";
const env = Object.fromEntries(
  readFileSync(".env", "utf8").split("\n").filter((l) => l.includes("=") && !l.trim().startsWith("#"))
    .map((l) => { const i = l.indexOf("="); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^"|"$/g, "")]; })
);
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: env.DATABASE_URL }) });
const subs = await prisma.projectSubmission.findMany({
  where: { courseId: "cms913ryt0000omdcphfv1ecb" },
  select: { id: true, title: true, status: true, userId: true, reviews: { select: { reviewerId: true, score: true, createdAt: true } } },
});
for (const s of subs) {
  console.log("SUB", s.id, "|", s.title, "|", s.status, "| reviews:", s.reviews.length);
  for (const r of s.reviews) console.log("   reviewer", r.reviewerId, "score", r.score.toFixed(2), "at", r.createdAt.toISOString());
}
await prisma.$disconnect();
