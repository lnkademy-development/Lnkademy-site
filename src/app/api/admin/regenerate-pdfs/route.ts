import { NextResponse } from "next/server";
import { apiErrorResponse } from "@/lib/api/errors";
import { adminRegenerateAllPdfs } from "@/actions/admin-certificates";

export async function POST() {
  try {
    const result = await adminRegenerateAllPdfs();
    return NextResponse.json(result);
  } catch (err) {
    return apiErrorResponse(err, "admin/regenerate-pdfs");
  }
}
