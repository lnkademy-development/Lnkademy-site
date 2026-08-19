import { NextResponse } from "next/server";
import { adminRegenerateAllPdfs } from "@/actions/admin-certificates";

export async function POST() {
  try {
    const result = await adminRegenerateAllPdfs();
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
