import { NextResponse } from "next/server";
import { runSiteCmsTests } from "@/actions/verify-site-cms";
import { devApiDenied } from "@/lib/dev-only";

export async function GET() {
  // Unreachable in production whatever the session; admin session required in dev.
  const denied = await devApiDenied();
  if (denied) return denied;

  try {
    const results = await runSiteCmsTests();
    return NextResponse.json({ ok: true, results });
  } catch (e) {
    return NextResponse.json({ ok: false, error: String(e) }, { status: 500 });
  }
}
