import { db } from "@/lib/db";

const ARABIC_RANGE = /\p{Script=Arabic}/gu;
const DIACRITICS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E4\u06E7\u06E8\u06EA-\u06ED]/gu;

export function generateSlug(title: string): string {
  let slug = title
    .normalize("NFKD")
    .replace(/&/g, "and")
    .replace(/@/g, "at")
    .replace(/%/g, "percent")
    .replace(/\+/g, "plus")
    .replace(/[^\p{L}\p{N}\s-]/gu, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();

  if (slug === "") {
    slug = "untitled";
  }

  return slug;
}

export async function ensureUniqueSlug(baseSlug: string): Promise<string> {
  let candidate = baseSlug;
  let counter = 2;

  while (true) {
    const existing = await db.course.findUnique({
      where: { slug: candidate },
      select: { id: true },
    });

    if (!existing) return candidate;
    candidate = `${baseSlug}-${counter}`;
    counter++;
  }
}

export async function ensureUniqueCategorySlug(baseSlug: string): Promise<string> {
  let candidate = baseSlug;
  let counter = 2;

  while (true) {
    const existing = await db.category.findUnique({
      where: { slug: candidate },
      select: { id: true },
    });

    if (!existing) return candidate;
    candidate = `${baseSlug}-${counter}`;
    counter++;
  }
}
