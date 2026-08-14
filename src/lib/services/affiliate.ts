import crypto from "node:crypto";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { resolveCommissionRate } from "@/lib/services/commission";
import { getBooleanSetting, getNumberSetting } from "@/lib/services/settings";
import { createWalletEntryTx, type WalletOperationParams } from "@/lib/services/wallet";

// ─── Program settings (admin-editable, never hardcoded in the feature) ─────
export const AFFILIATE_PROGRAM_ENABLED_KEY = "affiliate_program_enabled";
export const AFFILIATE_ATTRIBUTION_WINDOW_DAYS_KEY = "affiliate_attribution_window_days";

const DEFAULT_PROGRAM_ENABLED = true;
const DEFAULT_WINDOW_DAYS = 7;

// ─── Attribution cookie (explicit marker, same discipline as the instructor
//     referral cookie — never a referrer-header guess) ───────────────────────
export const AFFILIATE_COOKIE = "aff_attribution";

export interface AffiliateAttributionCookie {
  affiliateProfileId: string;
  firstVisitAt: number;
}

export async function getAffiliateProgramEnabled(): Promise<boolean> {
  return getBooleanSetting(AFFILIATE_PROGRAM_ENABLED_KEY, DEFAULT_PROGRAM_ENABLED);
}

export async function getAffiliateAttributionWindowDays(): Promise<number> {
  const days = await getNumberSetting(AFFILIATE_ATTRIBUTION_WINDOW_DAYS_KEY, DEFAULT_WINDOW_DAYS);
  return Math.max(1, Math.floor(days || DEFAULT_WINDOW_DAYS));
}

export function generateAffiliateCode(name: string): string {
  const nameTag = (name ?? "")
    .replace(/[^a-zA-Z0-9]/g, "")
    .substring(0, 4)
    .toUpperCase();
  const randomTag = crypto.randomBytes(4).toString("hex").toUpperCase().slice(0, 6);
  return `${nameTag || "AFF"}${randomTag}`;
}

export async function setAffiliateCookie(affiliateProfileId: string) {
  const windowDays = await getAffiliateAttributionWindowDays();
  const payload: AffiliateAttributionCookie = {
    affiliateProfileId,
    firstVisitAt: Date.now(),
  };
  const c = await cookies();
  c.set(AFFILIATE_COOKIE, JSON.stringify(payload), {
    maxAge: Math.max(86400, windowDays * 86400),
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
  });
}

export async function clearAffiliateCookie() {
  const c = await cookies();
  c.delete(AFFILIATE_COOKIE);
}

export async function getAffiliateAttributionCookie(): Promise<AffiliateAttributionCookie | null> {
  const c = await cookies();
  const raw = c.get(AFFILIATE_COOKIE)?.value;
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<AffiliateAttributionCookie>;
    if (
      typeof parsed.affiliateProfileId === "string" &&
      typeof parsed.firstVisitAt === "number" &&
      Number.isFinite(parsed.firstVisitAt)
    ) {
      return {
        affiliateProfileId: parsed.affiliateProfileId,
        firstVisitAt: parsed.firstVisitAt,
      };
    }
  } catch {
    // corrupt cookie — treat as no attribution
  }
  return null;
}

// ─── Affiliate resolution ───────────────────────────────────────────────────

export interface AffiliateAttribution {
  affiliateId: string;
  affiliateUserId: string;
}

async function hasActiveAffiliateRole(userId: string): Promise<boolean> {
  const count = await db.roleAssignment.count({
    where: { userId, role: "AFFILIATE", revokedAt: null },
  });
  return count > 0;
}

/**
 * Resolves the affiliate attribution for a purchase.
 * Preferred source: the `aff_attribution` cookie (link visit, window-enforced via
 * firstVisitAt). Fallback: an explicit manual `referralCode` (no window — treated
 * as a direct code entry at purchase time). Returns null when the program is
 * paused, the affiliate is not active, the window has passed, or the buyer is the
 * affiliate themself.
 */
export async function resolveAffiliateAttribution(
  referredUserId: string,
  manualReferralCode?: string | null,
): Promise<AffiliateAttribution | null> {
  if (!(await getAffiliateProgramEnabled())) return null;

  let profile:
    | { id: string; userId: string; referralCode: string }
    | null = null;
  let firstVisitAt: number | null = null;

  const cookie = await getAffiliateAttributionCookie();
  if (cookie) {
    const p = await db.affiliateProfile.findUnique({
      where: { id: cookie.affiliateProfileId },
      select: { id: true, userId: true, referralCode: true },
    });
    if (p) {
      profile = p;
      firstVisitAt = cookie.firstVisitAt;
    }
  } else if (manualReferralCode) {
    const p = await db.affiliateProfile.findUnique({
      where: { referralCode: manualReferralCode },
      select: { id: true, userId: true, referralCode: true },
    });
    if (p) {
      profile = p;
      firstVisitAt = null; // manual entry: no window constraint
    }
  }

  if (!profile) return null;
  if (profile.userId === referredUserId) return null; // self-referral guard
  if (!(await hasActiveAffiliateRole(profile.userId))) return null;

  // Attribution window enforcement (cookie-sourced attribution only).
  if (firstVisitAt !== null) {
    const windowDays = await getAffiliateAttributionWindowDays();
    const elapsedMs = Date.now() - firstVisitAt;
    if (elapsedMs > windowDays * 86400_000) {
      // Expired attribution — close the pending tracking row if one exists.
      await db.referralTracking
        .updateMany({
          where: {
            affiliateId: profile.id,
            referredUserId,
            status: "PENDING",
          },
          data: { status: "EXPIRED" },
        })
        .catch(() => {});
      clearAffiliateCookie().catch(() => {});
      return null;
    }
  }

  return { affiliateId: profile.id, affiliateUserId: profile.userId };
}

// ─── Commission rate (CommissionRule engine, AFFILIATE scope) ───────────────

export async function resolveAffiliateCommissionRate(): Promise<number> {
  try {
    const { rate } = await resolveCommissionRate("AFFILIATE");
    return rate;
  } catch {
    return 0;
  }
}

// ─── Click / visit bookkeeping ──────────────────────────────────────────────

export async function recordAffiliateClick(affiliateProfileId: string) {
  await db.affiliateProfile.update({
    where: { id: affiliateProfileId },
    data: { clicks: { increment: 1 } },
  });
}

/**
 * Records an authenticated visitor's arrival via the affiliate link as a PENDING
 * ReferralTracking row (the server-side attribution marker). First-touch: re-visits
 * never reset the original anchor (createdAt). Anonymous visitors only get the cookie;
 * their tracking row is created lazily at purchase time.
 */
export async function upsertAffiliateTrackingPending(
  affiliateProfileId: string,
  referredUserId: string,
) {
  await db.referralTracking.upsert({
    where: { affiliateId_referredUserId: { affiliateId: affiliateProfileId, referredUserId } },
    create: {
      affiliateId: affiliateProfileId,
      referredUserId,
      commissionAmount: 0,
      status: "PENDING",
    },
    update: {},
  });
}

// ─── Post-purchase settlement (one-time, window + closure enforced) ─────────

export async function creditAffiliateCommission(params: {
  affiliateProfileId: string;
  affiliateUserId: string;
  referredUserId: string;
  courseId: string;
  courseTitle: string;
  enrollmentId: string;
  finalPrice: number;
  referenceType?: string;
}): Promise<{ credited: boolean; amount: number }> {
  const rate = await resolveAffiliateCommissionRate();
  const amount = Math.round(params.finalPrice * rate * 100) / 100;
  if (amount <= 0) return { credited: false, amount: 0 };

  try {
    return await db.$transaction(async (tx) => {
      // One-time closure: a prior PAID (or EXPIRED) conversion closes this pair.
      const existing = await tx.referralTracking.findUnique({
        where: {
          affiliateId_referredUserId: {
            affiliateId: params.affiliateProfileId,
            referredUserId: params.referredUserId,
          },
        },
        select: { status: true },
      });
      if (existing && existing.status !== "PENDING") {
        return { credited: false, amount: 0 };
      }

      const affiliateWallet = await tx.wallet.findUnique({
        where: { userId: params.affiliateUserId },
        select: { id: true },
      });
      if (!affiliateWallet) return { credited: false, amount: 0 };

      const entryParams: WalletOperationParams = {
        walletId: affiliateWallet.id,
        amount,
        type: "AFFILIATE_COMMISSION",
        description: `Commission from referred purchase: ${params.courseTitle}`,
        referenceType: params.referenceType ?? "Enrollment",
        referenceId: params.enrollmentId,
        createdByUserId: params.referredUserId,
        reason: `Affiliate commission: ${rate * 100}% of ${params.finalPrice} EGP`,
      };

      if (existing) {
        await tx.referralTracking.update({
          where: {
            affiliateId_referredUserId: {
              affiliateId: params.affiliateProfileId,
              referredUserId: params.referredUserId,
            },
          },
          data: {
            status: "PAID",
            courseId: params.courseId,
            enrollmentId: params.enrollmentId,
            commissionAmount: amount,
          },
        });
      } else {
        await tx.referralTracking.create({
          data: {
            affiliateId: params.affiliateProfileId,
            referredUserId: params.referredUserId,
            courseId: params.courseId,
            enrollmentId: params.enrollmentId,
            commissionAmount: amount,
            status: "PAID",
          },
        });
      }

      await createWalletEntryTx(tx, entryParams);

      await tx.affiliateProfile.update({
        where: { id: params.affiliateProfileId },
        data: {
          totalReferrals: { increment: 1 },
          totalCommission: { increment: amount },
        },
      });

      return { credited: true, amount };
    });
  } catch (err) {
    // Concurrent double-credit attempt on the same (affiliate, referred user) pair:
    // the unique constraint already closed it — a lost race is not a new commission.
    if (err instanceof Error && err.message.includes("P2002")) {
      return { credited: false, amount: 0 };
    }
    throw err;
  }
}
