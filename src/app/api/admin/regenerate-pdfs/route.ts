import { NextResponse } from "next/server";
import { adminRegeneratePdfs } from "@/actions/admin-certificates";
import { isAllowedAdminApiOrigin } from "@/lib/certificates/csrf";

const MAX_BODY_BYTES = 16 * 1024;

function errorResponse(status: number, code: string) {
  return NextResponse.json({ error: code }, { status });
}

export async function POST(request: Request) {
  if (!isAllowedAdminApiOrigin(request)) {
    return errorResponse(403, "FORBIDDEN_ORIGIN");
  }

  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return errorResponse(400, "INVALID_REQUEST");
  }

  const rawBody = await request.text();
  if (rawBody.length > MAX_BODY_BYTES) {
    return errorResponse(400, "INVALID_REQUEST");
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return errorResponse(400, "INVALID_REQUEST");
  }

  try {
    const result = await adminRegeneratePdfs(body);
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "";

    if (message.startsWith("UNAUTHORIZED")) {
      return errorResponse(401, "UNAUTHORIZED");
    }
    if (message.startsWith("FORBIDDEN") || message.startsWith("RATE_LIMITED")) {
      return errorResponse(403, "FORBIDDEN");
    }
    if (message.startsWith("BATCH_TOO_LARGE")) {
      return errorResponse(400, "BATCH_TOO_LARGE");
    }
    if (message.startsWith("DUPLICATE_ID")) {
      return errorResponse(400, "DUPLICATE_ID");
    }
    if (message.startsWith("INVALID_REQUEST")) {
      return errorResponse(400, "INVALID_REQUEST");
    }

    // Never return a raw exception from a privileged PDF operation.
    return errorResponse(500, "INTERNAL_ERROR");
  }
}
