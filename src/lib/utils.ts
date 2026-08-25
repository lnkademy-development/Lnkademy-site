import { clsx, type ClassValue } from "clsx";

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

/**
 * Recursively converts Prisma Decimal objects to plain numbers so values
 * can safely cross the server→client boundary (Next.js Flight / RSC).
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function serializeDecimal<T>(obj: T): T {
  if (obj === null || obj === undefined) return obj;
  if (typeof obj === "object" && "toNumber" in obj && typeof obj.toNumber === "function") {
    return Number(obj) as T;
  }
  if (Array.isArray(obj)) return obj.map(serializeDecimal) as T;
  if (typeof obj === "object" && obj.constructor === Object) {
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(obj)) {
      result[key] = serializeDecimal(value);
    }
    return result as T;
  }
  return obj;
}
