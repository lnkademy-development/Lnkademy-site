import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { readFileSync } from "node:fs";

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

export async function assertDb(submissionId) {
  const sub = await prisma.projectSubmission.findUnique({
    where: { id: submissionId },
    select: { status: true, reviews: { select: { score: true, rubricScores: true } } },
  });
  if (!sub) throw new Error("submission not found: " + submissionId);
  const scores = sub.reviews.map((r) => r.score);
  return {
    status: sub.status,
    reviewCount: sub.reviews.length,
    avg: scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 0,
    allScored: sub.reviews.every((r) => r.rubricScores && Object.keys(r.rubricScores).length >= 3),
  };
}
