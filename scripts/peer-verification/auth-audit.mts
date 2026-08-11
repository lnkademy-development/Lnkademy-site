import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { readFileSync } from "node:fs";

const env = Object.fromEntries(
  readFileSync(".env", "utf8").split("\n").filter((l) => l.includes("=") && !l.trim().startsWith("#"))
    .map((l) => { const i = l.indexOf("="); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^"|"$/g, "")]; })
);
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: env.DATABASE_URL }) });

async function main() {
  const roles = await prisma.roleAssignment.findMany({
    where: { revokedAt: null },
    select: { userId: true, role: true },
  });
  const byUser = new Map<string, string[]>();
  for (const r of roles) {
    const arr = byUser.get(r.userId) ?? [];
    arr.push(r.role);
    byUser.set(r.userId, arr);
  }
  const userIds = [...byUser.keys()];
  const users = await prisma.user.findMany({
    where: { id: { in: userIds } },
    select: { id: true, email: true, name: true },
  });
  const emailById = new Map(users.map((u) => [u.id, u.email]));
  console.log("ROLE ASSIGNMENTS:");
  for (const [id, roles] of byUser) {
    console.log(`  ${emailById.get(id) ?? id} (${id}) -> ${roles.join(",")}`);
  }
  console.log("\nROLE MODEL (can/review):");
  const perm = await prisma.rolePermission.findMany({ select: { role: true, action: true } });
  for (const p of perm) console.log(`  ${p.role} -> ${p.action}`);
}
main().finally(() => prisma.$disconnect());
