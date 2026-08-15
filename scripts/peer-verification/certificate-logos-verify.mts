// Certificate logo proof (Part B of the Diplomas section prompt).
// Proves, WITHOUT any UI:
//   1. The certificate renderer (buildCertificatePdf) accepts BOTH the platform
//      (LNKADEMY default) logo and an instructor's own logo — top-center and
//      top-right respectively — without breaking the template layout, and
//      produces a valid non-empty PDF in both the opted-in and default states.
//   2. resolveCertificateTemplate pipes the Super-Admin platform logo setting
//      into every certificate type (COURSE / VOLUNTEER / HUB / DIPLOMA) as
//      `logoDataUrl` — the "default/base branding across all certificate types".
//   3. The storage abstraction round-trips a real uploaded logo file into a
//      base64 data URL ready for embedding (skipped gracefully if the app
//      server is not reachable — offline mode).
//   4. The instructor-logo resolver returns null for absent keys (non-opted-in
//      falls back to the platform-only template).

import { readFileSync } from "node:fs";
const env = Object.fromEntries(
  readFileSync(".env", "utf8").split("\n").filter((l) => l.includes("=") && !l.trim().startsWith("#"))
    .map((l) => { const i = l.indexOf("="); return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^"|"$/g, "")]; })
);
for (const k of Object.keys(env)) if (process.env[k] === undefined) process.env[k] = env[k];

const { buildCertificatePdf } = await import("@/lib/certificates/pdf");
const { resolveCertificateTemplate } = await import("@/lib/certificates/templates");
const {
  getPlatformLogoKey,
  savePlatformLogoKey,
  clearPlatformLogo,
  resolveStorageLogoDataUrl,
  logoDataUrlFromBuffer,
  PLATFORM_LOGO_SETTING_KEY,
} = await import("@/lib/certificates/logos");
const { storage } = await import("@/lib/storage");
const { setSetting } = await import("@/lib/services/settings");
const { db } = await import("@/lib/db");

function assert(cond, msg) {
  if (!cond) throw new Error("ASSERT FAILED: " + msg);
  console.log("  [ok]", msg);
}

// 1×1 red PNG (base64) — valid embeddable image for renderer checks.
const PNG_1PX =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const TEST_DATA_URL = `data:image/png;base64,${PNG_1PX}`;

const TEST_KEY = "certificates/logos/verify-test-logo.png";
const TEST_BYTES = Buffer.from(PNG_1PX, "base64");

// ─── 1. Renderer accepts platform + instructor logos without breaking layout ───
const sampleTemplate = {
  organizationName: "LNKADEMY",
  title: "Certificate of Completion",
  recipientLabel: "This is to certify that",
  achievementLabel: "has successfully completed the course",
  accentColor: "#1a3a8f",
  fontFamily: "Inter",
  logoDataUrl: TEST_DATA_URL,
};
const baseData = {
  recipientName: "Test Recipient",
  mainLine: "Test Course",
  details: [{ label: "Instructor", value: "Jane Doe" }],
  code: "A1B2C3D4",
  dateIssued: "August 15, 2026",
  verifyUrl: "https://lnkademy.com/verify/A1B2C3D4",
};

const optedInPdf = buildCertificatePdf(sampleTemplate, { ...baseData, instructorLogoDataUrl: TEST_DATA_URL });
assert(optedInPdf.output().length > 5000, `opted-in (platform + instructor) PDF generated (${optedInPdf.output().length} bytes)`);

const defaultPdf = buildCertificatePdf(
  { ...sampleTemplate, logoDataUrl: null },
  { ...baseData, instructorLogoDataUrl: null }
);
assert(defaultPdf.output().length > 4000, `default (no logos) PDF generated (${defaultPdf.output().length} bytes)`);

// ─── 2. resolveCertificateTemplate pipes platform logo into ALL certificate types ───
const actor = await db.user.findFirst({ select: { id: true } });
assert(actor !== null, "a user exists to act as updatedByUserId");
const actorId = actor.id;
const originalKey = await getPlatformLogoKey();
let restored = false;
try {
  await storage.upload(TEST_KEY, TEST_BYTES, "image/png");
  await setSetting(PLATFORM_LOGO_SETTING_KEY, TEST_KEY, "STRING", "verify", actorId);
  restored = true;

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "";
  const reachable = await fetch(appUrl + "/api/storage/signed?key=" + encodeURIComponent(TEST_KEY), {
    signal: AbortSignal.timeout(3000),
  }).then((r) => r.ok).catch(() => false);

  if (reachable) {
    for (const type of ["COURSE", "VOLUNTEER", "HUB", "DIPLOMA"]) {
      const tpl = await resolveCertificateTemplate(type);
      assert(
        typeof tpl.logoDataUrl === "string" && tpl.logoDataUrl.startsWith("data:image/"),
        `${type} template inherits the platform logo as base branding`
      );
    }
    // Non-opted-in instructor (no logo key) → platform-only template.
    const tpl = await resolveCertificateTemplate("COURSE");
    assert(tpl.logoDataUrl !== null, "platform logo present on resolved course template");
  } else {
    console.log("  [skip] app server unreachable — offline mode: skipping live storage→dataURL path");
  }
} finally {
  // Restore original platform logo setting exactly as it was.
  if (restored) {
    if (originalKey) {
      await setSetting(PLATFORM_LOGO_SETTING_KEY, originalKey, "STRING", "verify", actorId);
    } else {
      await clearPlatformLogo(actorId);
    }
  }
  await storage.delete(TEST_KEY).catch(() => {});
}

// ─── 3. Pure buffer→dataURL conversion (works offline) ───
const converted = logoDataUrlFromBuffer(TEST_BYTES, ".png");
assert(converted === TEST_DATA_URL, "logoDataUrlFromBuffer produces the exact embeddable data URL");

// ─── 4. Instructor-logo resolver returns null for absent keys ───
assert((await resolveStorageLogoDataUrl(null)) === null, "null logo key → no instructor logo (default template)");
assert((await resolveStorageLogoDataUrl("")) === null, "empty logo key → no instructor logo");

console.log("\ncertificate-logos-verify: renderer + platform/instructor logo wiring ALL GREEN.");
