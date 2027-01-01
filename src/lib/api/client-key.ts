/**
 * Identify the caller of a public endpoint for rate limiting.
 *
 * A public form upload has no session, so the only stable handle is the client
 * address. Behind the reverse proxy in production that is the first hop in
 * x-forwarded-for; locally there may be none, in which case everyone shares the
 * "unknown" bucket, which is exactly what a single-tenant dev box should do.
 */
export function clientKeyFromHeaders(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim();
  const real = headers.get("x-real-ip")?.trim();
  return first || real || "unknown";
}

export function clientKey(req: Request): string {
  return clientKeyFromHeaders(req.headers);
}
