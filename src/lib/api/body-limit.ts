/**
 * Refuse an oversized upload before it is read.
 *
 * Every upload route checks the file it parsed, but by then the whole body has
 * already been received and buffered, so a large POST costs the server memory
 * before anything looks at its size. Content-Length is not proof of anything
 * (a client can lie), but when it is present and already over the limit there
 * is no reason to read the body at all. The per-file check stays the real
 * enforcement.
 */

/** Room for multipart boundaries and field headers around the file itself. */
const MULTIPART_OVERHEAD_BYTES = 1024 * 1024;

export function declaredBodyTooLarge(req: Request, maxBytes: number): boolean {
  const declared = Number(req.headers.get("content-length"));
  if (!Number.isFinite(declared) || declared <= 0) return false;
  return declared > maxBytes + MULTIPART_OVERHEAD_BYTES;
}

export function payloadTooLarge(maxBytes: number): Response {
  const mb = Math.round(maxBytes / (1024 * 1024));
  return new Response(
    JSON.stringify({ error: "FILE_TOO_LARGE", message: `Uploads are limited to ${mb} MB.` }),
    { status: 413, headers: { "content-type": "application/json" } }
  );
}
