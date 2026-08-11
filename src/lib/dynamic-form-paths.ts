import { readdir } from "node:fs/promises";
import path from "node:path";

const APP_LOCALE_DIR = path.join(process.cwd(), "src", "app", "[locale]");

const SYSTEM_TOP_LEVEL = new Set(["dev", "api"]);

export function normalizeFormPath(input: string): string {
  let p = (input ?? "").trim().toLowerCase();
  if (!p.startsWith("/")) p = "/" + p;
  p = p.replace(/\/{2,}/g, "/").replace(/\/+$/, "");
  return p;
}

let cache: { prefixes: string[]; at: number } | null = null;
const CACHE_TTL_MS = 60_000;

async function walk(dir: string, segments: string[], prefixes: string[]): Promise<void> {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return;
  }

  const isLeaf = entries.some((e) => e.name === "page.tsx" || e.name === "route.ts");
  if (isLeaf) {
    const concrete = segments.filter((s) => !s.startsWith("[") && !s.startsWith("(..."));
    if (concrete.length > 0) {
      prefixes.push("/" + concrete.join("/"));
    }
  }

  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    if (entry.name === "[...formPath]") continue;
    if (entry.name.startsWith("(") && entry.name.endsWith(")") && !entry.name.startsWith("[")) {
      await walk(path.join(dir, entry.name), segments, prefixes);
      continue;
    }
    await walk(path.join(dir, entry.name), [...segments, entry.name], prefixes);
  }
}

/**
 * Real app routes expressed as "concrete prefixes": for a static route the
 * prefix is the full path; for a dynamic route it is the path up to (and
 * excluding) the first [param] segment. A form path is rejected whenever it
 * coincides with, sits under, or encloses one of these prefixes.
 */
export async function getRoutePrefixes(): Promise<string[]> {
  if (cache && Date.now() - cache.at < CACHE_TTL_MS) {
    return cache.prefixes;
  }
  const prefixes: string[] = [];
  await walk(APP_LOCALE_DIR, [], prefixes);
  const unique = [...new Set(prefixes)].sort();
  cache = { prefixes: unique, at: Date.now() };
  return unique;
}

export function checkPathConflict(formPath: string, prefixes: string[]): string | null {
  for (const prefix of prefixes) {
    if (formPath === prefix) return prefix;
    if (formPath.startsWith(prefix + "/")) return prefix;
    if (prefix.startsWith(formPath + "/")) return prefix;
  }
  return null;
}

/**
 * Returns the conflicting real route path if the given form path would shadow
 * an existing application route, otherwise null.
 */
export async function findRouteConflict(formPath: string): Promise<string | null> {
  const firstSegment = formPath.split("/")[1] ?? "";
  if (SYSTEM_TOP_LEVEL.has(firstSegment)) return "/" + firstSegment;
  const prefixes = await getRoutePrefixes();
  return checkPathConflict(formPath, prefixes);
}
