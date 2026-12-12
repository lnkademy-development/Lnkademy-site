/**
 * Same-origin check for the admin bulk regeneration API. Better Auth provides
 * session identity, but a state-changing JSON POST still needs an Origin check
 * so a cross-site page cannot reuse an authenticated cookie.
 */
export function isAllowedAdminApiOrigin(request: Request): boolean {
  const originHeader = request.headers.get("origin");
  if (!originHeader) return false;

  let origin: URL;
  try {
    origin = new URL(originHeader);
  } catch {
    return false;
  }

  const configured = process.env.NEXT_PUBLIC_APP_URL;
  let expectedOrigin: string;
  try {
    expectedOrigin = configured
      ? new URL(configured).origin
      : new URL(request.url).origin;
  } catch {
    return false;
  }

  if (origin.origin !== expectedOrigin) return false;

  // When present, Sec-Fetch-Site gives an independent browser-enforced signal.
  const fetchSite = request.headers.get("sec-fetch-site");
  return !fetchSite || fetchSite === "same-origin" || fetchSite === "none";
}
