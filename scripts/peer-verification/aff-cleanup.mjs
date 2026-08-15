import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
require("dotenv").config();
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const db = new PrismaClient({ adapter });

const AFF_PROFILE_ID = "cmsqfwa9z00030edcbizt7twj"; // student@lnkademy.com
const AFF_USER_ID = "cms8zsmu1000126dcfmrtslj2";
const AFF_WALLET_ORIGINAL_BALANCE = 325;

// 1. Restore affiliate profile counters
await db.affiliateProfile.update({
  where: { id: AFF_PROFILE_ID },
  data: { clicks: 0, totalReferrals: 0, totalCommission: 0 },
});
console.log("profile restored (clicks=0, refs=0, comm=0)");

// 2. Remove AFFILIATE_COMMISSION ledger entries created during E2E
const comms = await db.walletLedgerEntry.findMany({
  where: { type: "AFFILIATE_COMMISSION" },
  select: { id: true },
});
console.log("commission entries found:", comms.length);
await db.walletLedgerEntry.deleteMany({ where: { type: "AFFILIATE_COMMISSION" } });

// 3. Restore affiliate wallet balance to original
await db.wallet.update({
  where: { userId: AFF_USER_ID },
  data: { balance: AFF_WALLET_ORIGINAL_BALANCE },
});
console.log("affiliate wallet restored to", AFF_WALLET_ORIGINAL_BALANCE);

// 4. Delete commission rules created during E2E (keep the 12:17:22 seed rule at 0.05)
const testRules = await db.commissionRule.findMany({
  where: { scope: "AFFILIATE", effectiveFrom: { gt: new Date("2026-08-14T16:00:00Z") } },
  select: { id: true, rate: true, effectiveFrom: true },
});
console.log("test rules to delete:", JSON.stringify(testRules.map((r) => ({ id: r.id, rate: Number(r.rate), from: r.effectiveFrom.toISOString() }))));
await db.commissionRule.deleteMany({
  where: { scope: "AFFILIATE", effectiveFrom: { gt: new Date("2026-08-14T16:00:00Z") } },
});

// 5. Delete E2E test courses (slug prefix aff-e2e-paid-)
const courses = await db.course.findMany({ where: { slug: { startsWith: "aff-e2e-paid-" } }, select: { id: true } });
console.log("test courses:", courses.length);
await db.course.deleteMany({ where: { slug: { startsWith: "aff-e2e-paid-" } } });

// 6. Delete E2E test buyers (affbuyer/affbuyer2/affbuyer3 prefix emails)
const buyers = await db.user.findMany({ where: { email: { startsWith: "affbuyer" } }, select: { id: true, email: true } });
console.log("test buyers:", JSON.stringify(buyers.map((b) => b.email)));
for (const b of buyers) {
  await db.referralTracking.deleteMany({ where: { referredUserId: b.id } });
  await db.auditLog.deleteMany({ where: { actorUserId: b.id } });
  await db.walletLedgerEntry.deleteMany({ where: { wallet: { userId: b.id } } });
  await db.enrollment.deleteMany({ where: { userId: b.id } });
  await db.wallet.deleteMany({ where: { userId: b.id } });
  await db.user.delete({ where: { id: b.id } });
}
console.log("buyers deleted");

// 7. Sanity: remaining ReferralTracking rows
const left = await db.referralTracking.count();
console.log("referralTracking rows remaining:", left);

await db.$disconnect();
