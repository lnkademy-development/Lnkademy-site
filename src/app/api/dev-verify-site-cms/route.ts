import { NextResponse } from "next/server";
import { runSiteCmsTests } from "@/actions/verify-site-cms";

export async function GET() {
  try {
    const results = await runSiteCmsTests();
    return NextResponse.json({ ok: true, results });
  } catch (e) {
    return NextResponse.json({ ok: false, error: String(e) }, { status: 500 });
  }
}
