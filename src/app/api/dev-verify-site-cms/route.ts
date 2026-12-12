import { NextResponse } from "next/server";
import { runSiteCmsTests } from "@/actions/verify-site-cms";
import { DevAccessError, requireDevActionAccess } from "@/lib/dev-access";

export async function GET() {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not available in production" }, { status: 403 });
  }

  try {
    await requireDevActionAccess("dev-verify-site-cms");
    const results = await runSiteCmsTests();
    return NextResponse.json({ ok: true, results });
  } catch (e) {
    if (e instanceof DevAccessError) {
      return NextResponse.json({ error: e.message }, { status: e.status });
    }
    return NextResponse.json({ ok: false, error: String(e) }, { status: 500 });
  }
}
