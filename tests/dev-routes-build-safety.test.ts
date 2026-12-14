import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

function read(relativePath: string): string {
  return fs.readFileSync(path.join(process.cwd(), relativePath), "utf8");
}

describe("dev verification routes build safety", () => {
  it("forces dynamic rendering for the whole /dev subtree", () => {
    const layout = read("src/app/[locale]/dev/layout.tsx");

    expect(layout).toContain('export const dynamic = "force-dynamic";');
    // Runtime guard remains in place (defense in depth, not replaced by dynamic).
    expect(layout).toContain("requireDevSessionWithAnyPermission");
    expect(layout).toContain("notFound()");
  });

  it("keeps phase3-verify as a server-rendered page with DB reads inside the component", () => {
    const page = read("src/app/[locale]/dev/phase3-verify/page.tsx");

    // The page queries seeded users for verification output, but only inside render.
    expect(page).toContain('from "@/lib/db"');
    expect(page).toContain("db.user.findUnique");
    expect(page).toContain("export default async function Phase3VerifyPage()");

    // No module-scope DB query: every db call appears after the component starts.
    const componentStart = page.indexOf("export default async function Phase3VerifyPage()");
    const firstDbCall = page.indexOf("await db.");
    expect(componentStart).toBeGreaterThan(-1);
    expect(firstDbCall).toBeGreaterThan(componentStart);
  });
});
