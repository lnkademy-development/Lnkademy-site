import { NextRequest, NextResponse } from "next/server";
import { getSessionCookie } from "better-auth/cookies";
import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";
import { NEXT_LOCALE_COOKIE } from "./lib/locale";

const intlMiddleware = createMiddleware(routing);

const PROTECTED_PREFIXES = ["/dashboard"];
const AUTH_PATHS = ["/sign-in", "/sign-up", "/check-email", "/verify-email"];

function stripLocale(pathname: string): string {
  const match = pathname.match(/^\/(en|ar)(\/.*|$)/);
  if (match) return match[2] || "/";
  return pathname;
}

function getLocaleFromPath(pathname: string): string | null {
  const match = pathname.match(/^\/(en|ar)(\/|$)/);
  return match?.[1] ?? null;
}

/**
 * Content-Security-Policy.
 *
 * Scripts are nonce-based: the middleware mints a nonce per request, Next puts
 * it on the scripts it injects, and src/lib/csp.ts hands the same value to the
 * inline scripts the app renders itself (the theme bootstrap and the JSON-LD
 * blocks). 'strict-dynamic' lets those scripts load the chunks they need
 * without listing every build asset.
 *
 * Development needs 'unsafe-eval': the dev bundler evaluates modules at runtime.
 * Production does not get it.
 *
 * The relaxations, and why each is here:
 *   style-src 'unsafe-inline'  React and the UI set style attributes; nonces do
 *                              not cover attributes, and hashing every style
 *                              attribute is not practical.
 *   img-src https:             avatars, certificate logos and S3/R2-signed
 *                              images are served from the storage host.
 *   media-src https: blob:     Bunny-hosted lesson video, plus blob previews.
 *   connect-src https:         signed storage uploads go straight to the bucket.
 *   frame-src 'self'           the sandboxed srcdoc iframe on the instructor
 *                              profile page.
 */
function buildCsp(nonce: string, isDev: boolean): string {
  const scriptSrc = isDev
    ? `'self' 'nonce-${nonce}' 'strict-dynamic' 'unsafe-eval'`
    : `'self' 'nonce-${nonce}' 'strict-dynamic'`;

  return [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    "connect-src 'self' https:",
    "media-src 'self' blob: https:",
    "worker-src 'self' blob:",
    "frame-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(isDev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

function withCsp(response: NextResponse, csp: string): NextResponse {
  response.headers.set("content-security-policy", csp);
  return response;
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const sessionCookie = getSessionCookie(request);
  const stripped = stripLocale(pathname);
  const currentLocale = getLocaleFromPath(pathname);

  const nonce = btoa(crypto.randomUUID());
  const csp = buildCsp(nonce, process.env.NODE_ENV !== "production");

  // Next reads the nonce from the CSP request header and applies it to its own
  // scripts, so every response path has to carry it on the request too.
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("content-security-policy", csp);

  const isProtected = PROTECTED_PREFIXES.some((path) => stripped.startsWith(path));
  const isAuthPath = AUTH_PATHS.some((path) => stripped.startsWith(path));

  if (isProtected && !sessionCookie) {
    const signInPath = currentLocale ? `/${currentLocale}/sign-in` : "/sign-in";
    const signInUrl = new URL(signInPath, request.url);
    signInUrl.searchParams.set("callbackUrl", pathname);
    return withCsp(NextResponse.redirect(signInUrl), csp);
  }

  if (isAuthPath && sessionCookie) {
    const dashPath = currentLocale ? `/${currentLocale}/dashboard` : "/dashboard";
    return withCsp(NextResponse.redirect(new URL(dashPath, request.url)), csp);
  }

  if (!request.cookies.has(NEXT_LOCALE_COOKIE)) {
    requestHeaders.set("accept-language", "en");
  }

  const intlRequest = new NextRequest(request, { headers: requestHeaders });
  const intlResponse = intlMiddleware(intlRequest);
  if (intlResponse) {
    return withCsp(intlResponse, csp);
  }

  return withCsp(NextResponse.next({ request: { headers: requestHeaders } }), csp);
}

export const config = {
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
