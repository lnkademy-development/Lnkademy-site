import { NextRequest, NextResponse } from "next/server";
import { getSessionCookie } from "better-auth/cookies";
import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";
import { NEXT_LOCALE_COOKIE } from "./lib/locale";

const intlMiddleware = createMiddleware(routing);

const PROTECTED_PREFIXES = ["/dashboard"];
const AUTH_PATHS = ["/sign-in", "/sign-up", "/check-email", "/verify-email", "/forgot-password", "/reset-password"];

function stripLocale(pathname: string): string {
  const match = pathname.match(/^\/(en|ar)(\/.*|$)/);
  if (match) return match[2] || "/";
  return pathname;
}

function getLocaleFromPath(pathname: string): string | null {
  const match = pathname.match(/^\/(en|ar)(\/|$)/);
  return match?.[1] ?? null;
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const sessionCookie = getSessionCookie(request);
  const stripped = stripLocale(pathname);
  const currentLocale = getLocaleFromPath(pathname);

  const isProtected = PROTECTED_PREFIXES.some((path) => stripped.startsWith(path));
  const isAuthPath = AUTH_PATHS.some((path) => stripped.startsWith(path));

  // Development verification tooling must not be reachable in production.
  // Server layouts/actions enforce this too; this boundary avoids streaming a
  // 200 response before the layout's notFound() is rendered.
  if (
    (process.env.NODE_ENV === "production" ||
      process.env.VERCEL_ENV === "production") &&
    (stripped === "/dev" || stripped.startsWith("/dev/"))
  ) {
    return new NextResponse("Not Found", { status: 404 });
  }

  if (isProtected && !sessionCookie) {
    const signInPath = currentLocale ? `/${currentLocale}/sign-in` : "/sign-in";
    const signInUrl = new URL(signInPath, request.url);
    signInUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(signInUrl);
  }

  if (isAuthPath && sessionCookie) {
    const dashPath = currentLocale ? `/${currentLocale}/dashboard` : "/dashboard";
    return NextResponse.redirect(new URL(dashPath, request.url));
  }

  let intlRequest = request;
  if (!request.cookies.has(NEXT_LOCALE_COOKIE)) {
    const headers = new Headers(request.headers);
    headers.set("accept-language", "en");
    intlRequest = new NextRequest(request, { headers });
  }

  const intlResponse = intlMiddleware(intlRequest);
  return intlResponse || NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
