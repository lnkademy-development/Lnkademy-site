import { NextRequest, NextResponse } from "next/server";
import { lookupReferralToken } from "@/lib/services/referral";
import { isFeatureEnabled } from "@/lib/services/feature-flags";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ token: string }> },
) {
  if (!(await isFeatureEnabled("instructor_referral"))) {
    return NextResponse.redirect(new URL("/", _req.url));
  }

  const { token } = await params;

  const profile = await lookupReferralToken(token);
  if (!profile) {
    return NextResponse.redirect(new URL("/", _req.url));
  }

  const response = NextResponse.redirect(
    new URL(`/instructors/${profile.userId}`, _req.url),
  );

  response.cookies.set("ref_instructor_id", profile.userId, {
    maxAge: 86400,
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: process.env.NODE_ENV === "production",
  });

  return response;
}
