import { NextResponse } from "next/server";
import { runEmailCampaignTests } from "@/actions/verify-email-campaigns";
import { DevAccessError, requireDevActionAccess } from "@/lib/dev-access";

export async function GET() {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not available in production" }, { status: 403 });
  }

  try {
    await requireDevActionAccess("dev-verify-email-campaigns");
    const results = await runEmailCampaignTests();
    return NextResponse.json({ ok: true, results });
  } catch (e) {
    if (e instanceof DevAccessError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ ok: false, error: String(e) }, { status: 500 });
  }
}
