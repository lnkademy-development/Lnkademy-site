import { NextResponse } from "next/server";
import { runEmailCampaignTests } from "@/actions/verify-email-campaigns";

export async function GET() {
  try {
    const results = await runEmailCampaignTests();
    return NextResponse.json({ ok: true, results });
  } catch (e) {
    return NextResponse.json({ ok: false, error: String(e) }, { status: 500 });
  }
}
