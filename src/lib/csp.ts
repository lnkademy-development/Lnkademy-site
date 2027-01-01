import { headers } from "next/headers";

/**
 * The per-request nonce the middleware puts on the `x-nonce` request header.
 *
 * Next applies it to the scripts it injects itself; any inline script the app
 * renders (the theme bootstrap, JSON-LD blocks) has to carry it too, or the
 * browser blocks it once a Content-Security-Policy is in force.
 */
export async function getCspNonce(): Promise<string | undefined> {
  const nonce = (await headers()).get("x-nonce");
  return nonce && nonce.length > 0 ? nonce : undefined;
}
