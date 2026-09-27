import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function createPrismaClient() {
  let endpoint = "UNPARSEABLE";
  try {
    const u = new URL(process.env.DATABASE_URL!);
    endpoint = `${u.hostname}:${u.port || "5432"}`;
  } catch {}
  console.log(
    "[db-diag] pid=" + process.pid,
    "NODE_ENV=" + process.env.NODE_ENV,
    "endpoint=" + endpoint,
    "hasUrl=" + Boolean(process.env.DATABASE_URL)
  );
  const adapter = new PrismaPg({
    connectionString: process.env.DATABASE_URL!,
  });
  return new PrismaClient({ adapter });
}

export const db = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
