import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
require("dotenv").config();
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
const db = new PrismaClient({ adapter });

const BUYER_EMAIL = process.argv[2] ?? "affbuyer1786727979436@lnkademy.com";

const buyer = await db.user.findUnique({
  where: { email: BUYER_EMAIL },
  select: { id: true },
});
const affUser = await db.user.findUnique({
  where: { email: "student@lnkademy.com" },
  select: { id: true },
});

const ledgers = await db.walletLedgerEntry.findMany({
  where: { type: "AFFILIATE_COMMISSION" },
  orderBy: { createdAt: "desc" },
  take: 5,
  select: { amount: true, description: true, referenceType: true, referenceId: true, createdByUserId: true },
});
console.log("LEDGER AFFILIATE_COMMISSION:", JSON.stringify(
  ledgers.map((l) => ({ amount: Number(l.amount), refType: l.referenceType, refId: l.referenceId, byBuyer: l.createdByUserId === buyer.id, desc: l.description }))
));

const tracking = await db.referralTracking.findMany({
  where: { referredUserId: buyer.id },
  select: { status: true, commissionAmount: true, courseId: true, enrollmentId: true },
});
console.log("TRACKING:", JSON.stringify(
  tracking.map((t) => ({ status: t.status, amount: Number(t.commissionAmount), courseId: t.courseId, hasEnrollment: !!t.enrollmentId }))
));

const profile = await db.affiliateProfile.findUnique({
  where: { userId: affUser.id },
  select: { clicks: true, totalReferrals: true, totalCommission: true },
});
console.log("PROFILE:", JSON.stringify({
  clicks: Number(profile.clicks),
  totalReferrals: Number(profile.totalReferrals),
  totalCommission: Number(profile.totalCommission),
}));

const wallet = await db.wallet.findUnique({ where: { userId: affUser.id }, select: { balance: true } });
console.log("AFF_WALLET balance:", Number(wallet.balance));

const enrollment = await db.enrollment.findFirst({
  where: { userId: buyer.id },
  orderBy: { enrolledAt: "desc" },
  select: { id: true, status: true, courseId: true, referredByUserId: true },
});
console.log("ENROLLMENT:", JSON.stringify({
  id: enrollment.id, status: enrollment.status, courseId: enrollment.courseId,
  referredByUserId: enrollment.referredByUserId,
}));

await db.$disconnect();
