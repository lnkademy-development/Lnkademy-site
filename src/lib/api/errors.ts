import { NextResponse } from "next/server";
import { ZodError } from "zod";

/**
 * One place that turns a thrown error into an HTTP response for a route handler.
 *
 * The server actions in this codebase signal failure with a `CODE: detail`
 * message ("UNAUTHORIZED: No session", "FORBIDDEN: Admin role required",
 * "CONFLICT: ..."). A route that catches those and answers 500 tells the caller
 * the server broke when it actually refused, and a route that puts the message
 * in the body leaks internal detail to whoever asked. This maps the known codes
 * to their status and keeps everything else a generic 500, with the real error
 * logged server-side where it belongs.
 */
const STATUS_BY_CODE: Record<string, number> = {
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  RATE_LIMITED: 429,
  VALIDATION: 400,
  INVALID_REQUEST: 400,
  BAD_REQUEST: 400,
  FILE_TOO_LARGE: 413,
  UNSUPPORTED_FILE_TYPE: 415,
};

export function apiErrorResponse(error: unknown, context: string): NextResponse {
  console.error(`[api] ${context} failed:`, error instanceof Error ? error.message : error);

  if (error instanceof ZodError) {
    return NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 });
  }

  // A body that cannot be parsed is the caller's mistake, not ours: invalid
  // JSON, a missing multipart body, a form part that is not a file.
  const bodyError =
    error instanceof SyntaxError ||
    (error instanceof TypeError && /content-type|multipart|urlencoded|body|json|parse/i.test(error.message));
  if (bodyError) {
    return NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 });
  }

  const message = error instanceof Error ? error.message : typeof error === "string" ? error : "";
  const code = message.match(/^([A-Z][A-Z_]+):/)?.[1];
  const status = code ? STATUS_BY_CODE[code] : undefined;

  if (status) {
    // The code is the API's own vocabulary, not an internal detail.
    return NextResponse.json({ error: code }, { status });
  }

  return NextResponse.json({ error: "INTERNAL_ERROR" }, { status: 500 });
}
