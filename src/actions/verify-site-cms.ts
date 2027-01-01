"use server";

import { db } from "@/lib/db";
import {
  subscribeNewsletter,
  unsubscribeNewsletter,
  createSitePage,
  updateSitePage,
  deleteSitePage,
  getPublishedSitePage,
  getSiteFooter,
  saveSiteFooter,
} from "@/actions/site-pages";
import { assertDevAdminAction } from "@/lib/dev-only";

type Result = { name: string; status: "PASS" | "FAIL"; detail: string };

function pass(name: string, detail: string): Result {
  return { name, status: "PASS", detail };
}
function fail(name: string, detail: string): Result {
  return { name, status: "FAIL", detail };
}

export async function runSiteCmsTests(): Promise<Result[]> {
  await assertDevAdminAction();
  const results: Result[] = [];
  const email = `verify-${Date.now()}@lnkademy.test`;
  const tokenSuffix = Date.now().toString(36);

  // ─── Test 1: Newsletter subscribe (new) ───
  try {
    const res = await subscribeNewsletter({ email, locale: "en" });
    if (res.status === "subscribed") {
      results.push(pass("Newsletter subscribe", `new subscriber ${email}`));
    } else {
      results.push(fail("Newsletter subscribe", `unexpected status ${res.status}`));
    }
  } catch (e) {
    results.push(fail("Newsletter subscribe", String(e)));
  }

  // ─── Test 2: Duplicate subscribe is idempotent ───
  try {
    const res = await subscribeNewsletter({ email, locale: "en" });
    if (res.status === "already_subscribed") {
      results.push(pass("Duplicate subscribe idempotent", "already_subscribed returned"));
    } else {
      results.push(fail("Duplicate subscribe idempotent", `unexpected status ${res.status}`));
    }
  } catch (e) {
    results.push(fail("Duplicate subscribe idempotent", String(e)));
  }

  // ─── Test 3: Unsubscribe then re-subscribe (reactivate) ───
  try {
    const sub = await db.newsletterSubscriber.findUnique({ where: { email } });
    if (!sub) {
      results.push(fail("Unsubscribe / reactivate", "subscriber row missing"));
    } else {
      const unsub = await unsubscribeNewsletter(sub.unsubscribeToken);
      if (!unsub.unsubscribed) {
        results.push(fail("Unsubscribe / reactivate", "unsubscribe returned false"));
      } else {
        const res = await subscribeNewsletter({ email, locale: "en" });
        const reactivated = res.status === "reactivated";
        results.push(
          reactivated
            ? pass("Unsubscribe / reactivate", "unsubscribed then reactivated")
            : fail("Unsubscribe / reactivate", `reactivate status ${res.status}`)
        );
      }
    }
  } catch (e) {
    results.push(fail("Unsubscribe / reactivate", String(e)));
  }

  // ─── Test 4: Create page (DRAFT) ───
  let pageId = "";
  let pageSlug = `verify-page-${tokenSuffix}`;
  try {
    const res = await createSitePage({
      slug: pageSlug,
      title: "Verify Page",
      description: "verify",
      locale: "en",
      status: "DRAFT",
      blocks: [{ id: "b1", type: "heading", text: "Hello" }],
    });
    pageId = res.id;
    results.push(pass("Create page", `id=${res.id} slug=${res.slug}`));
  } catch (e) {
    results.push(fail("Create page", String(e)));
  }

  // ─── Test 5: Draft page not public ───
  if (pageId) {
    try {
      const pub = await getPublishedSitePage(pageSlug, "en");
      results.push(
        pub === null
          ? pass("Draft not public", "getPublishedSitePage returned null for draft")
          : fail("Draft not public", "draft page leaked to public")
      );
    } catch (e) {
      results.push(fail("Draft not public", String(e)));
    }
  }

  // ─── Test 6: Slug dedup on create ───
  try {
    const res = await createSitePage({
      slug: pageSlug,
      title: "Dup",
      description: "",
      locale: "en",
      status: "DRAFT",
      blocks: [],
    });
    const deduped = res.slug === `${pageSlug}-2`;
    results.push(
      deduped
        ? pass("Slug dedup", `second create got ${res.slug}`)
        : fail("Slug dedup", `expected ${pageSlug}-2 got ${res.slug}`)
    );
    await deleteSitePage(res.id);
  } catch (e) {
    results.push(fail("Slug dedup", String(e)));
  }

  // ─── Test 7: Publish → public, then edit slug conflict guarded ───
  if (pageId) {
    try {
      await updateSitePage(pageId, {
        slug: pageSlug,
        title: "Verify Page",
        description: "verify",
        locale: "en",
        status: "PUBLISHED",
        seoTitle: "Verify SEO",
        seoDescription: "seo desc",
        blocks: [
          { id: "b1", type: "heading", text: "Hello" },
          { id: "b2", type: "paragraph", text: "Body" },
        ],
      });
      const pub = await getPublishedSitePage(pageSlug, "en");
      results.push(
        pub && !("status" in pub) && pub.title === "Verify Page"
          ? pass("Publish + public read", `blocks=${pub.blocks.length} seoTitle=${pub.seoTitle}`)
          : fail("Publish + public read", `pub=${JSON.stringify(pub).slice(0, 120)}`)
      );
    } catch (e) {
      results.push(fail("Publish + public read", String(e)));
    }
  }

  // ─── Test 8: Slug collision on update throws SLUG_TAKEN ───
  try {
    const a = await createSitePage({
      slug: `verify-b-${tokenSuffix}`,
      title: "B",
      description: "",
      locale: "en",
      status: "DRAFT",
      blocks: [],
    });
    let blocked = false;
    try {
      await updateSitePage(a.id, {
        slug: pageSlug,
        title: "B",
        description: "",
        locale: "en",
        status: "DRAFT",
        blocks: [],
      });
    } catch (e) {
      blocked = String(e).includes("SLUG_TAKEN");
    }
    results.push(
      blocked
        ? pass("Slug collision guarded", "update rejected with SLUG_TAKEN")
        : fail("Slug collision guarded", "update with taken slug succeeded")
    );
    await deleteSitePage(a.id);
  } catch (e) {
    results.push(fail("Slug collision guarded", String(e)));
  }

  // ─── Test 9: Footer save + roundtrip ───
  // The footer it writes is "Verify Col / Example", so the previous one is
  // captured here and put back in cleanup: a verification run must not leave
  // placeholder copy on every page of the site.
  let previousFooterGroups: unknown = null;
  let hadFooter = false;
  try {
    const existing = await getSiteFooter("en");
    hadFooter = existing !== null;
    previousFooterGroups = existing?.groups ?? null;
  } catch {
    // No footer configured yet; cleanup will delete the row instead.
  }
  try {
    await saveSiteFooter({
      locale: "en",
      groups: [
        {
          id: "g1",
          title: "Verify Col",
          links: [{ id: "l1", label: "Example", href: "/verify-example", external: false }],
        },
      ],
    });
    const footer = await getSiteFooter("en");
    const ok = footer?.groups?.[0]?.links?.[0]?.label === "Example";
    results.push(
      ok
        ? pass("Footer save + roundtrip", `group=${footer?.groups?.[0]?.title}`)
        : fail("Footer save + roundtrip", `footer=${JSON.stringify(footer).slice(0, 120)}`)
    );
  } catch (e) {
    results.push(fail("Footer save + roundtrip", String(e)));
  }

  // ─── Test 10: Footer fallback (no config) ───
  try {
    const footer = await getSiteFooter("xx");
    results.push(
      footer === null
        ? pass("Footer fallback", "no config for unknown locale → null")
        : fail("Footer fallback", "unexpected config returned")
    );
  } catch (e) {
    results.push(fail("Footer fallback", String(e)));
  }

  // ─── Cleanup ───
  try {
    await db.newsletterSubscriber.deleteMany({ where: { email } });
    if (pageId) await deleteSitePage(pageId);
    // Put the footer back exactly as it was before Test 9 overwrote it.
    if (hadFooter && previousFooterGroups) {
      await saveSiteFooter({ locale: "en", groups: previousFooterGroups as never });
    } else {
      await db.siteFooterConfig.deleteMany({ where: { locale: "en" } });
    }
    results.push(pass("Cleanup", "test rows removed, footer restored"));
  } catch (e) {
    results.push(fail("Cleanup", String(e)));
  }

  return results;
}
