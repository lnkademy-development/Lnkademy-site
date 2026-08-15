import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import {
  getAffiliateAttributionCookie,
  getAffiliateProgramEnabled,
  recordAffiliateClick,
  setAffiliateCookie,
  upsertAffiliateTrackingPending,
} from "@/lib/services/affiliate";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code } = await params;

  if (!(await getAffiliateProgramEnabled())) {
    return NextResponse.redirect(new URL("/", req.url));
  }

  const profile = await db.affiliateProfile.findUnique({
    where: { referralCode: code },
    select: { id: true, userId: true },
  });
  if (!profile) {
    return NextResponse.redirect(new URL("/", req.url));
  }

  // First-touch attribution: never overwrite an existing marker.
  const existing = await getAffiliateAttributionCookie();
  if (!existing) {
    await setAffiliateCookie(profile.id);
  }

  await recordAffiliateClick(profile.id);

  // Authenticated visitors get a server-side PENDING attribution row immediately.
  const session = await auth.api.getSession({ headers: await headers() });
  if (session?.user?.id && session.user.id !== profile.userId) {
    await upsertAffiliateTrackingPending(profile.id, session.user.id);
  }

  return NextResponse.redirect(new URL("/", req.url));
}
