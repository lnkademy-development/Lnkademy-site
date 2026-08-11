import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { readFileSync } from "node:fs";
const env = Object.fromEntries(
  readFileSync(".env", "utf8").split("\n").filter((l) => l.includes("=") && !l.trim().startsWith("#"))
    .map((l) => { const i = l.indexOf("="); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^"|"$/g, "")]; })
);
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: env.DATABASE_URL }) });
const reviews = await prisma.peerReview.findMany({
  where: { submission: { courseId: "cms913ryt0000omdcphfv1ecb" } },
  select: { id: true, submissionId: true, reviewerId: true, createdAt: true },
});
console.log("ALL PEER REVIEWS (any submission, java course):");
for (const r of reviews) console.log(" ", r.submissionId, "reviewer", r.reviewerId, "at", r.createdAt.toISOString());
await prisma.$disconnect();
