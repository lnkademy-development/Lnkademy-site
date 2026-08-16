export const NEXT_LOCALE_COOKIE = "NEXT_LOCALE";
export const NEXT_LOCALE_MAX_AGE = 60 * 60 * 24 * 365;

export function applyLocale(pathname: string, target: string): string {
  const hasArPrefix = pathname === "/ar" || pathname.startsWith("/ar/");
  if (target === "en") {
    return hasArPrefix ? pathname.replace(/^\/ar(?=\/|$)/, "") || "/" : pathname;
  }
  if (hasArPrefix) return pathname;
  return pathname === "/" ? "/ar" : `/ar${pathname}`;
}

export function writeLocaleCookie(locale: string): void {
  document.cookie = `${NEXT_LOCALE_COOKIE}=${locale}; path=/; max-age=${NEXT_LOCALE_MAX_AGE}; samesite=lax`;
}
