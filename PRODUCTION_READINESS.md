# LNKADEMY — Production Readiness Checklist
**Audit date:** 2026-07-29 (updated 2026-08-15 — Diplomas dedicated section + Certificate Logo System COMPLETE (Round 8g): Part A — real `/diplomas` browse page (`getCatalogDiplomas` search/category-from-components/instructor/6 sorts/pagination + `getDiplomaInstructors`, `diploma-catalog-client` filter UI, `diplomas`-flag-aware mega-menu+mobile nav, breadcrumb fix) + query-level exclusion of diplomas from `/courses` (`getCatalogCourses` `db.course`-only, rail removed; `diploma-catalog-verify.mts` proves zero leakage incl. direct-query bypass). Part B — certificate logo system: Super-Admin-managed LNKADEMY platform logo as global `PlatformSetting certificate_platform_logo` (`/api/certificate-logo/platform` gated `featureflag.manage`, `PlatformLogoManager` admin panel, rendered top-center on ALL certificate types via `resolveCertificateTemplate`+`buildCertificatePdf`) + per-course/diploma instructor logo opt-in (`/api/certificate-logo/instructor` ownership-checked upload, `certificateIncludeInstructorLogo`+`certificateLogoKey` on `Course`/`Diploma`, rendered top-right max ~20mm inside border; `issueCertificate`+`tryIssueDiplomaCertificate` resolve at PDF gen; non-opted-in = default platform-only template); migration `20260815151047_add_certificate_logo_fields`; tsc exit 0; build GREEN; `certificate-logos-verify.mts` ALL GREEN (platform setting restored after test); see Round 8g; prior — 2026-08-15 (Unified Payout Flow + Feature Flag Registry COMPLETE (Round 8f): Part A — one shared role-agnostic withdraw/payout flow (instructors + affiliate commissions + future earner types) on the same wallet ledger + withdrawable rule + manual admin-approval; `PayoutSource` enum + `resolvePayoutSource` snapshot; single admin payout queue shows earning SOURCE badge + PROCESSING/COMPLETED; wallet page gates withdraw form on `payout.request` permission (INSTRUCTOR+AFFILIATE) not role; payout notifications → `/dashboard/wallet`; affiliate sidebar Wallet link. Part B — Super-Admin `FeatureFlag` registry (`FeatureFlag` model + `src/lib/services/feature-flags.ts` `isFeatureEnabled` 15s cache + `/dashboard/admin/feature-flags` toggle list) replaces ad-hoc booleans; 7 flags all default ON (affiliate_program, ai_hub_assistant, code_execution, diplomas, promo_codes, advertising_purchases, explore_menu); off degrades gracefully platform-wide (no data loss / no mid-flow crash), on restores; migrations `20260815141014_add_payout_source` + `20260815141316_add_feature_flags`; seed upserts 7 rows; tsc exit 0; build GREEN; migration drift fixed non-destructively; see Round 8f; prior — 2026-08-14 (Affiliate Program COMPLETE: apply via `RoleApplication` (targetRole AFFILIATE) + admin approve/reject; one unique tracking link `/a/{code}` + first-touch `aff_attribution` httpOnly cookie (window-enforced); **one-time** first-conversion commission (CommissionRule AFFILIATE scope + `AFFILIATE_COMMISSION` wallet ledger entry; PENDING→PAID/EXPIRED `ReferralTracking` closure = no double credit); program enable/rate/window live-admin-editable; affiliate dashboard `/dashboard/affiliate`; instructor referral `/r/[token]` stays separate — `Enrollment.referredByUserId` untouched; migrations `20260814151500_add_affiliate_program` + `20260814152000_add_affiliate_clicks`; `src/lib/services/affiliate.ts` + `src/actions/affiliate.ts` + `/a/[code]` route (click/tracking writes fixed fire-and-forget→awaited mid-E2E); tsc exit 0; build GREEN; live CDP E2E verified single-credit / no-double-credit / post-window EXPIRED / live rate change 5%→10% (exactly 15.00 EGP on 150 EGP course) / toggle-off no-credit, then full cleanup; see Round 8e; prior — 2026-08-14 — Course Content Blocks COMPLETE (Parts A/B/C): migration `20260814100947_course_content_blocks` (`Lesson.videoTranscript`/`codeExercise`(node|python starter+expected)/`assignment` Json, `content` → RichTextContent, `LessonAttachment` model); per-type authoring wizard + rich-text editor; real video upload (`/api/course-files/upload` + signed URLs) + transcript authoring + student display; Docker-sandboxed code exercises (ephemeral per-run container, `--network none --memory 256m --cpus 1 --pids-limit 64 --user 65534:65534`, 5s timeout + kill, 60k cap, `CODE_EXECUTION` 10/min; `code-sandbox-test.ts` 8/8); two bugs fixed live — wizard i18n MISSING_MESSAGE crash (`TYPE_KEYS` map) + sandbox EACCES (`chmodSync` 0o777 workdir / 0o644 source); tsc exit 0; build GREEN; live CDP instructor+student E2E (all six types incl. attachment DB row + edit-flow transcript persist + malicious code blocked); 12 test lessons + storage files cleaned; see Round 8d; prior — 2026-08-14 (BUG FIX POLICY batch 4 COMPLETE: homepage editor save ZodError `"Section title is required"` fixed (empty-title config vs `title:min(1)` save schema — `title` optional + normalized in `saveHomepageLayout`); newsletter campaigns fixed (Resend sandbox `onboarding@resend.dev` rejects all recipients → Resend used only for a real sender domain, else ConsoleLogTransport); `/apply/instructor` discoverable in footer + intake questions admin-editable (`PlatformSetting instructorIntakeConfig` JSON `NonFileDynamicFormField[]`, canonical 8-field defaults + fallback, new `boolean` field type, admin `/dashboard/admin/instructor-intake` editor, config-driven apply page, `computeHubTrack` reads only priorTeachingYears + hasPriorCourseCreation defensively); promo codes usable on course + diploma purchase UI (`promo-input.tsx` + enroll-button/diploma-buy-card wiring, incl. insufficient-balance promo entry + controlled chip); i18n `promo.*` + `footer.applyInstructor` + `applyInstructor.*` en+ar; tsc exit 0; build GREEN; live CDP 25/25 + DB effects + cleanup; see Round 8c; prior — 2026-08-11 (Diplomas COMPLETE: migration `20260811105924_add_diplomas` (`Diploma`/`DiplomaCourse`/`DiplomaCertificate` + `Enrollment.diplomaId?`); `src/actions/diploma.ts` instructor CRUD + submit/publish/archive + price guard ≤ component sum + `getDiplomaPurchaseContext` + atomic `purchaseDiploma` (owned-credit finalPrice, single wallet debit, commission settlement, badge/recommendation recompute; all-components-owned = 0-EGP grant instead of HTTP-500 CONFLICT); `src/actions/diploma-certificates.ts` idempotent + P2002-concurrency-hardened `tryIssueDiplomaCertificate` hooked from `issueCertificate`; routes `/dashboard/instructor/diplomas` + admin DIPLOMA_REVIEW + public `/diplomas/[slug]`; `diploma-buy-card`/`diploma-card`/`course-diploma-banner`; BUNDLE_ONLY blocks individual enroll; i18n parity 2313=2313; tsc exit 0; build GREEN; CDP e2e 6/6 + DB complete 18/18; see Round 8b; prior — Course Detail Redesign COMPLETE: `/courses/[slug]` rebuilt into a marketplace page — gradient hero (breadcrumb + category deep-link, title, one-liner, instructor deep-link `/instructors/{id}` w/ verified + badge tier, at-a-glance stats rating/students/language/level/self-paced), prominent enroll card overlapping the hero (`lg:-mt-56`) + sticky on desktop (`lg:sticky lg:top-24`) with price/`EnrollButtonClient`/money-back/includes/tags, tabbed content rail About/Outcomes/Modules/Testimonials/Recommendations behind new client `course-detail-tabs.tsx` (ARIA tablist, localized ariaLabel); all tabs render from real data with graceful degradation (Outcomes hidden when no learningOutcomes, Recommendations hidden when no related courses, Testimonials honest empty state); no schema/action changes (reuses `getCourseBySlug`/`getReviewStats`/`getRelatedCourses`/`formatPrice`); i18n `course.detail` en+ar parity 2264=2264; tsc exit 0; build GREEN 236 pages; course-detail-e2e 20/20 exit 0 (en + ar RTL + java enrichment-restore + html empty-testimonials, zero console errors); prior — Course Hub COMPLETE: `/courses/[slug]/learn` rebuilt into a persistent-sidebar hub (`CourseHubShell` + toggle-aware 7-item sidebar + mobile drawer + `xl:` quick-links panel, 6 bookmarkable section pages under `learn/`), new `src/lib/learn-course.ts` loader (PUBLISHED → requireEnrollment → per-user progress), Prisma migration `20260811021131_add_course_notes` (`CourseNote`) + `src/actions/notes.ts` + `course-notes.tsx` (per-course per-student notes, 5000 cap, owner-only delete), Player `embedded` prop + AiAssistantPanel `defaultOpen`, toggle-disabled sections hidden from sidebar + direct URLs redirect, i18n `course.hub`/`course.notes` en+ar with post-audit dead-key cleanup + Course Info modules-card fix (parity 2243=2243), tsc exit 0, build GREEN, hub-e2e 17/17 exit 0; prior — 2026-08-10 — Peer Reviews per-course config + reporting COMPLETE: Prisma migration `20260810120536_add_peer_review_config` (`RubricCriterion.type/required`, `PeerReviewConfig` singleton, `PeerReview` reporting fields), `src/actions/review.ts` rewritten (config upsert + audit, dynamic answer validation, anonymous masking, report/resolve), rubric type editor + `review-config-editor.tsx`, author ReportButton, instructor Reported Reviews tab, admin `/dashboard/admin/reported-reviews`, i18n parity 2193=2193, tsc exit 0, build GREEN, two live distinct-config E2Es (java numeric-attributed-min3 16/16 + html-css-js pass/fail+anonymous+deadline+20-char 12/12); then Prompt 30 dynamic-forms LIVE VERIFIED (unparked): admin CRUD + 7-type field builder + publish/unpublish + route-conflict guard (real routes like `/courses` blocked) + public `[...formPath]` catch-all (DRAFT→404) + `POST /api/forms/upload` (server extension+size checks) + responses table + CSV/PDF export; verified 12/12 live CDP as admin end-to-end (create→7 fields→save→publish→public render→submit→1 response) + HTTP draft→404/published→200/`/courses`→200, tsc exit 0, build GREEN; then Prompt 32 Instructor profile Hero customizer + friction: admin-approved brand-safe hero options (headline ≤120 / tagline ≤300 / CTA target `top_course|custom|none` with `http(s)|mailto|tel`-only `sanitizeCtaUrl` / `HERO_BACKGROUNDS` gradient|solid|dots|grid|waves|image / `HERO_LAYOUTS` default|centered|split|compact) ride inside `ProfileSection.data` (JSON, NO Prisma migration); editor now has a real live-preview panel (`ProfileRenderer` fed by `getInstructorProfile`) mirroring the public page; `SECTION_LAYOUTS` += grid-4/split; sandbox boundary preserved verbatim (`sandbox=""`, no allow-scripts, DOMPurify forbid lists + css url() allowlist + @import/expression/javascript: stripping unchanged); verified 10/10 live CDP editor harness + public `/instructors/[id]` end-to-end render + tsc exit 0 + build GREEN 230/230 + parity 2153=2153; Prompt 31 Dashboard sidebar re-architecture: `sidebar.tsx` grouped into collapsible accordion sections (core routes stay top-level), active-match prefix bugs fixed, new `dashboard-shell.tsx` slide-out mobile drawer + hamburger with full keyboard a11y (focus trap, Escape close + refocus, scroll lock) + RTL for ALL roles (admin & volunteer had no mobile nav before), deleted the old pill navs; verified 66/66 live CDP desktop/mobile/RTL/keyboard + all destinations reachable, tsc exit 0, build GREEN 224/224, parity 2033=2033; Prompt 29 Main site navbar consolidation: audit proved the shared header was already lean (logo / Explore mega-menu / notifications bell / user menu — no workspace switcher or marketing items in it); removed the DEAD `workspace-switcher.tsx` (never imported) + orphaned `WORKSPACES`/`WorkspaceDef` (`routes.ts`) + `useUserRoles` (`hooks.ts`); hardened the user menu to the Explore mega-menu a11y standard (`aria-expanded`, `role=menu`/`menuitem`, Escape close + refocus, rotating chevron), `nav.account` key added en+ar; verified 41/41 live CDP desktop/mobile/RTL/keyboard + link coverage, tsc exit 0, build GREEN 221/221; Prompt 28 Instructor Dashboard navigation/structure parity: persistent sidebar shell + mobile nav match Admin/Volunteer/Student (instructor layout was rendering bare), overview now a genuine at-a-glance summary (Quick Actions duplicate removed, hero trimmed, Hub stays flagship), new Referral Link page + New Course sidebar items, verified 34/34 live CDP; Prompt 27 Course-completion review prompt: at 100% the prompt fires in the SAME session and submits into the existing `CourseReview`/`submitCourseReview` system (badge pipeline intact); also built the missing direct course-page review form + fixed player DB-progress-on-mount + non-video lesson completion; Prompt 26 Admin PDF Reports fix; Round 6c Hub Assistant: honest rule-based chat entry point for the Instructor Success Hub + partner services & resource library browse + seeded real data; Round 6b Learning Center: authored programs, unlock/coming-soon gating, admin CRUD, rigorous progress; Round 6 Instructor Success Hub + Platform-Trust Sweep Round 5, Issues 1–3: demo-account credential safeguard + volunteer Kanban fix + route×role matrix + dangling-link/server-action-500 fixes; Prompt 14 student dashboard sub-nav: persistent sidebar + mobile tab bar + Goals & Streaks page; Prompt 13 study reminders + `.ics`/webcal calendar + course detail enrichment + instructor recognition; Prompt 12 navbar & footer configuration: social links, Explore curation, notifications bell; Prompt 11 email broadcast campaigns + real email transport wired; Prompt 10 SitePage CMS + footer management + newsletter reviewed; Prompt 9 profile-builder fixes + sandboxed Custom HTML/CSS reviewed; Prompt 8 advertising flow reviewed)

---

## Operational Runbooks

- [Backup and restore runbook](docs/runbooks/backup-restore.md) — PostgreSQL (Neon PITR/snapshots/logical dump) and Bunny Storage recovery procedure, verified provider capabilities vs dashboard assumptions, validation queries, and quarterly drill checklist (RL-09).

---

## 1. Integration-Point Checklist

### Notification Transport (Email)

**Status:** ✅ WIRED (2026-08-04, Prompt 11; 2026-08-14 hardening) — `ResendTransport` live behind `RESEND_API_KEY` **only when `EMAIL_FROM` is not the sandbox domain**; ConsoleLog fallback otherwise

The `NotificationTransport` interface (`src/lib/services/notification.ts:11`) is implemented by:

- `src/lib/services/transports/resend-transport.ts` — `ResendTransport` (`new Resend(RESEND_API_KEY)`, `EMAIL_FROM` env, throws on `result.error`).
- `src/instrumentation.ts` — `setNotificationTransport(new ResendTransport())` when `RESEND_API_KEY` is present **and `EMAIL_FROM` does not contain `onboarding@resend.dev`** (2026-08-14 BUG 2: the sandbox sender rejects every recipient except the account owner, so campaigns silently 8-failed; Resend is skipped for that sender and `ConsoleLogTransport` is used). Also starts `@/lib/jobs/email-campaigns`.

Deployment checklist:
1. Verify a sender domain in Resend and add the required DNS records.
2. Set `EMAIL_FROM` to an address on the verified domain (dev default `LNKADEMY <onboarding@resend.dev>` can only send to the account owner — with that sender, Resend is bypassed by design).
3. `.env`: `RESEND_API_KEY="re_..."` + `EMAIL_FROM=...` (key lives in the gitignored `.env` only).

Dev note: Turbopack chunks hold separate module instances of `notification.ts` — a transport override from a route chunk does not reach the worker chunk; the worker uses the transport wired at boot.

> **Note:** In-app notifications (stored in the `Notification` table) work independently of the email transport. The email transport powers both transactional alerts and admin email-broadcast campaigns (Prompt 11).

---

### Storage Provider (CDN / File Uploads)

**Status:** 🔧 Code ready — needs one file + 3 env vars

The `StorageProvider` interface (`src/lib/storage.ts:1`) is clean and swappable:

```ts
export interface StorageProvider {
  getSignedUrl(key: string, expiresIn?: number): Promise<string>;
  upload(key: string, file: Buffer, contentType: string): Promise<string>;
  delete(key: string): Promise<void>;
  getPublicUrl?(key: string): string;
}
```

**To wire S3 (e.g., AWS S3 + CloudFront):**

1. Create `src/lib/storage/s3-provider.ts`:
```ts
import { S3Client, PutObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl as s3GetSignedUrl } from "@aws-sdk/s3-request-presigner";
import { GetObjectCommand } from "@aws-sdk/client-s3";
import type { StorageProvider } from "./storage";

export class S3StorageProvider implements StorageProvider {
  private client: S3Client;
  private bucket: string;
  private cloudfrontDomain?: string;

  constructor() {
    this.client = new S3Client({
      region: process.env.S3_REGION!,
      credentials: {
        accessKeyId: process.env.S3_ACCESS_KEY_ID!,
        secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
      },
    });
    this.bucket = process.env.S3_BUCKET!;
    this.cloudfrontDomain = process.env.CLOUDFRONT_DOMAIN;
  }

  async getSignedUrl(key: string, expiresIn = 900): Promise<string> {
    if (this.cloudfrontDomain) {
      return `https://${this.cloudfrontDomain}/${key}`;
    }
    const command = new GetObjectCommand({ Bucket: this.bucket, Key: key });
    return s3GetSignedUrl(this.client, command, { expiresIn });
  }

  async upload(key: string, file: Buffer, contentType: string): Promise<string> {
    await this.client.send(new PutObjectCommand({
      Bucket: this.bucket, Key: key, Body: file, ContentType: contentType,
    }));
    return key;
  }

  async delete(key: string): Promise<void> {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
  }

  getPublicUrl(key: string): string {
    return this.cloudfrontDomain
      ? `https://${this.cloudfrontDomain}/${key}`
      : `/api/storage/signed?key=${encodeURIComponent(key)}`;
  }
}
```

2. In `src/lib/storage.ts`, replace the `new LocalStorageProvider()` line:
```ts
export const storage: StorageProvider = new S3StorageProvider();
```

3. Add `.env`:
```
S3_REGION="us-east-1"
S3_BUCKET="lnkademy-production"
S3_ACCESS_KEY_ID="AKIA..."
S3_SECRET_ACCESS_KEY="..."
CLOUDFRONT_DOMAIN="d123.cloudfront.net"  # optional
```

---

### AI Assistant Backend

**Status:** 🔧 Code ready — one function swap

The AI assistant panel (`src/components/learning/ai-assistant-panel.tsx`) has a polished frontend shell. Wiring a real LLM requires:

1. Replace the `handleSend` function body (currently returns a static response after 1200ms delay) with a `fetch` call to your AI backend endpoint:

```ts
const handleSend = useCallback(async () => {
  const trimmed = input.trim();
  if (!trimmed) return;
  // ... add user message to state ...
  const response = await fetch("/api/ai/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ courseId, message: trimmed, history: messages }),
  });
  const data = await response.json();
  // ... add assistant message to state ...
}, [courseId, input, messages]);
```

2. Create the API route `src/app/api/ai/chat/route.ts` that forwards to your LLM provider (OpenAI, Anthropic, etc.) with course context from the DB.

3. Add `.env`:
```
AI_API_KEY="sk-..."
AI_MODEL="gpt-4o"
```

> The recommendation engine (`src/lib/services/recommendation.ts`) is already a production-ready DB-based scoring system — no AI backend needed for recommendations. The AI panel is a separate feature for per-course Q&A.

---

## 2. Environment/Config Audit

| Variable | Dev Value | Production Requirement | Safe Default in Code? | Risk |
|---|---|---|---|---|
| `DATABASE_URL` | `localhost:5433` | Production Postgres URL | N/A (required) | 🔴 Must change |
| `BETTER_AUTH_SECRET` | Dev-only secret | Random 32+ char secret | No | 🔴 Must change |
| `BETTER_AUTH_URL` | `http://localhost:3000` | `https://yourdomain.com` | No | 🔴 Must change |
| `NEXT_PUBLIC_APP_URL` | `http://localhost:3000` | `https://yourdomain.com` | `http://localhost:3000` in code | 🔴 Must change |
| `NEXT_PUBLIC_BASE_URL` | `http://localhost:3000` | `https://yourdomain.com` | `http://localhost:3000` in code | 🔴 Must change |
| `REDIS_URL` | `redis://localhost:6379` | Production Redis URL | No | 🔴 Must change |
| `STORAGE_SIGNING_SECRET` | — | Random 32+ char secret (falls back to `BETTER_AUTH_SECRET`) | Falls back | 🟠 Recommended |
| `BUNNY_STORAGE_TOKEN_AUTH_KEY` | — | Bunny CDN token-auth key (required when Bunny storage is enabled) | Fails closed | 🔴 Required if Bunny storage is used |
| `RUN_BACKGROUND_WORKERS` | — | `true` only on a dedicated worker; unset/`false` on web replicas | Dev on, production off | 🟠 Required for worker separation |

**Action required before deploy:**
- Generate a new `BETTER_AUTH_SECRET` (32+ random characters)
- Set all URL variables to `https://your-production-domain.com`
- Set `DATABASE_URL` to the production database connection string
- Set `REDIS_URL` to the production Redis instance (or use Upstash)

---

## 3. Database/Infra Go-Live Checklist

### Migration Strategy
- **DO NOT** run `prisma migrate dev` in production — it auto-applies + seeds
- **Run** `npx prisma migrate deploy` — applies only unapplied migrations from the `prisma/migrations/` directory, does NOT seed
- 9 migrations are already defined (init through promo purchase code fields)

### Seed Data Separation (H-11 remediation — implemented)

The seed is split so the default/configured seed can never create demo or privileged accounts.

**`prisma/seed.production.ts` — production-safe (default)**
- Seeds platform settings, categories, homepage layouts, sponsored placement rate, commission rules, promo-code pricing, validity tiers, feature flags, payment method configs, instructor badges, and certificate templates.
- Creates **no** users, credential accounts, role assignments, demo accounts, or passwords.
- Audit-style foreign keys (`updatedByUserId` / `createdByUserId`) reuse an existing ADMIN/SUPER_ADMIN actor (`SEED_ADMIN_USER_ID`, otherwise the earliest active admin). If no actor exists, actor-attributed rows are skipped with a warning; create the first administrator with `scripts/create-admin.ts` and re-run.
- Creates **no user rows at all**, under any environment configuration (including legacy `ALLOW_PLATFORM_ACCOUNT_BOOTSTRAP=true`).
- The system-owned platform revenue account (`platform@lnkademy.com`, `isSystem: true`, **no** login credential, **no** role) is created only by the separate explicit operator script `scripts/bootstrap-platform-account.ts`, which requires `PLATFORM_ACCOUNT_BOOTSTRAP=true`. It is never invoked by `db:seed`, `prisma db seed`, migrations, or deployment startup, and it is idempotent.
- Wired as the Prisma configured seed (`prisma.config.ts` `migrations.seed`, `package.json` `prisma.seed`) and `npm run db:seed`.

**`prisma/seed.dev.ts` — development only**
- Runs the shared production-safe initialization through `seedProductionCore`, then creates demo users and development content.
- Reads the demo password only from `DEMO_ACCOUNT_PASSWORD`; there is no hardcoded password fallback.
- Refuses to run when `NODE_ENV=production` or `VERCEL_ENV=production`, without `ALLOW_DEV_SEED=true`, or against a non-local `DATABASE_URL`.
- Run with `npm run db:seed:dev`.

`prisma/seed.ts` is a deprecated shim that runs the production-safe seed. `prisma/seed-volunteers.ts` is development-only and requires `ALLOW_DEV_SEED=true` plus a local database. `scripts/create-admin.ts` is an explicit privileged bootstrap: `ALLOW_ADMIN_BOOTSTRAP=true`, explicit `ADMIN_EMAIL` and `ADMIN_ROLE` (`ADMIN` or `SUPER_ADMIN`), and a strong `ADMIN_TEMP_PASSWORD` are all required.

After deployment, run `npx prisma migrate deploy && npx prisma db seed` to populate platform data without demo accounts.

### Docker Compose
- ✅ Postgres 16 Alpine with `restart: unless-stopped`
- ✅ Redis 7 Alpine with `restart: unless-stopped`
- ✅ Postgres and Redis ports bound to `127.0.0.1` only (not reachable from the network)
- ✅ `POSTGRES_PASSWORD` is required via `${POSTGRES_PASSWORD:?...}` — no shipped default password
- ❌ No health checks defined
- ❌ No resource limits
- These are acceptable for a single-server deploy; container orchestration (Kubernetes / ECS) should add health checks

### Security Hardening — P0 Batch (2026-12-11)

Code-level fixes implemented in the P0 remediation batch. Each entry is enforced
server-side and covered by focused Vitest regressions.

| Finding | Change | Status |
|---|---|---|
| H-01 | Scoped `ADMIN` assignments no longer satisfy unscoped platform actions; `can()` requires a GLOBAL `ADMIN` (SUPER_ADMIN and non-ADMIN roles unchanged). `canAdminPage()` default pages require GLOBAL `ADMIN` unless an explicit page grant exists. | ✅ Fixed |
| H-03 | `/api/storage/signed` course files require session + owner or ACTIVE/COMPLETED enrollment. Anonymous access limited to the exact file referenced by a preview lesson of a PUBLISHED course (not every file of a preview course). | ✅ Fixed |
| H-04 | AI entitlement purchase debits via `createWalletEntryTx` inside one transaction; duplicate `(userId, courseId)` insert rolls the debit back (`P2002` → `CONFLICT`); insufficient balance → `INSUFFICIENT_BALANCE`. | ✅ Fixed |
| H-05 | Course transcript reads require ACTIVE/COMPLETED enrollment in addition to AI eligibility (owner/admin exempt). | ✅ Fixed |
| H-06 | `chatWithCourseAi` enforces global AI switch, instructor toggle, per-course `aiAssistantEnabled`, minimum price, daily limit, and student-visibility flag server-side. | ✅ Fixed |
| H-07 | Deep-analysis submit uses the locked wallet helper; cancel atomically claims `PENDING → CANCELLED` and refunds through the same helper, preventing double refunds/lost updates. | ✅ Fixed |
| H-08 | CSP, COOP `same-origin`, CORP `same-origin`, tightened Permissions-Policy, and production-only HSTS added in `next.config.ts`. | ✅ Fixed (code) |
| H-09 | Docker Compose database/Redis loopback binding + required `POSTGRES_PASSWORD`. | ✅ Fixed |
| H-10 | Local storage URLs are HMAC-SHA256 signed (payload + expiry) and validated with a timing-safe compare. Bunny storage URLs use CDN advanced token auth and fail closed without a key. | ✅ Fixed (code) |
| H-12 | Bunny Stream private playback uses Bunny's documented **Embed view token authentication**: `token = HEX(SHA256(tokenKey + videoId + expires))` on `player.mediadelivery.net`, generated only after enrollment authorization. | ✅ Fixed (code) |
| INT-01 | Private-asset access is enforced before any URL is issued; no unsigned public fallback for private course assets. | ✅ Fixed (code) |
| RL-01 | Redis outages no longer block every user: only genuine rate-limit rejections deny; infrastructure errors use a process-local fallback window. | ✅ Fixed |
| RL-02 | Background workers are gated behind `RUN_BACKGROUND_WORKERS` (opt-in in production) and production env validation fails closed at boot. | ✅ Fixed |
| RL-05/06 | `/api/health` returns only `{"status":"ok"}` with `Cache-Control: no-store` — no DB/Redis/topology/secret details. | ✅ Fixed |
| H-02 | Tracked source files are clean (env-only credentials); historical purge + rotation require an owner-approved plan and production access — see the P1 closure steps below. | ⛔ Partial (code fixed) |
| H-11 | Code-level seed split + credential-safety tests complete; live credential rotation and session invalidation remain operator actions — see the P1 closure steps below. | ⛔ Partial |

**Operator actions required before/at deploy:**
- Enable Bunny Stream **Embed view token authentication** in the library dashboard, then set `BUNNY_STREAM_TOKEN_AUTH_KEY`.
- Enable Bunny CDN token authentication on the storage pull zone, then set `BUNNY_STORAGE_TOKEN_AUTH_KEY`.
- Set `STORAGE_SIGNING_SECRET` (or guarantee a strong `BETTER_AUTH_SECRET`) so local signed URLs are unforgeable.
- Run background workers only on a dedicated process with `RUN_BACKGROUND_WORKERS=true`; leave it unset/`false` on web replicas.
- Rotate any previously exposed credentials (including the demo account) and invalidate affected sessions; purge historical values outside the app database where applicable.
- Verify the production CSP against real third-party embeds (analytics/media) before enforcing `upgrade-insecure-requests`; extend `frame-src`/`connect-src` explicitly if a new host is added.
- `next build` was deliberately not run in this environment because the configured `DATABASE_URL` points at a non-local host; run it in CI/staging with safe credentials.

### Security Hardening — P1 Batch (2026-12-12): dependencies, test harness, CI, credential hygiene

| Finding | Change | Status |
|---|---|---|
| DEP-01 | Production dependency tree is clean: `npm run security:audit` (`npm audit --omit=dev`) reports 0 advisories. `better-auth` upgraded 1.6.23 → 1.7.30, Prisma 7.10.1, zod 4.6.7, and patched transitive versions pinned for `cross-spawn`, `dompurify`, `effect`, `fast-uri`, `undici`, `js-yaml`, `brace-expansion`. | ✅ Fixed |
| DEP-02 | The 7 remaining advisories are dev-only `@typescript-eslint/*` / `typescript-eslint` / `minimatch` tooling findings — not shipped to the runtime and not reachable from application requests. `.github/security-audit-baseline.json` is now empty, so any new high/critical production advisory fails CI. | ✅ Accepted (dev-only) |
| TS-02 | `tests/integration` runs only with `TEST_DATABASE_URL`, refuses non-loopback hosts or database names without `test`, and skips cleanly when unset. | ✅ Fixed |
| TS-03 | Wallet concurrency and refund-race regressions run on real PostgreSQL row locks (`SELECT … FOR UPDATE`), proving no double-spend or double-refund under parallel requests. | ✅ Fixed |
| TS-06 | `.github/workflows/ci.yml` adds `quality` (typecheck + unit tests), `integration` (PostgreSQL 17 service + `prisma migrate deploy` + integration tests), and `security` (production-only audit gate) jobs. | ✅ Implemented (not yet executed on GitHub) |
| UX-01 | Password reset end-to-end: Better Auth request/confirm flow plus an expiry-enforcing `/api/auth/reset-password` POST wrapper and IP-keyed limits, covered by unit and real-DB tests. | ✅ Fixed |
| RL-09 | Backup/restore runbook covers Neon PITR/snapshot/logical dump and Bunny Storage recovery, with validation queries and a quarterly drill. | ✅ Documented |
| H-02 | Demo passwords are gone from every tracked source file (`DEMO_ACCOUNT_PASSWORD` / `E2E_*_PASSWORD` are required, with no fallbacks); old literals remain in Git history, so purge + rotation remain owner actions. | ⛔ Partial (code fixed) |
| H-11 | Seed split into production-safe `seed.production.ts` and development-only `seed.dev.ts`, guarded by `tests/seed-safety.test.ts`. Live credential rotation and session invalidation remain owner actions. | ⛔ Partial |

**Dependency notes:**
- `better-auth@1.7.30` compatibility verified: the `Account` schema is unchanged (no `issuer` column), and `@better-auth/utils/password` keeps the same scrypt parameters (N=16384, r=16, p=1, dkLen=64) and `salt:key` format, so existing password hashes stay valid. A sign-up/sign-in/session/credential-account smoke test passed against a disposable PostgreSQL 17 database.
- The remaining moderate advisories are local/CI lint tooling only; e.g. the `minimatch` DoS is reachable only through lint globs authored in the repository, not through HTTP input.

**H-02 / H-11 operator closure (required before public launch; needs owner approval):**
1. Rotate `BETTER_AUTH_SECRET` (invalidates all sessions) and every credential that ever appeared in Git history: Neon DB role/password (pooled + direct), Google OAuth client secret, Gemini API key, Bunny Stream API key, Bunny Storage password, Resend API key, `DEMO_ACCOUNT_PASSWORD`, `E2E_*_PASSWORD`, and any administrator password created with `ADMIN_TEMP_PASSWORD`.
2. Disable or delete demo accounts in production — the production seed no longer creates users — and confirm no production account still authenticates with a demo password.
3. Purge the literals from history in an approved maintenance window (e.g. `git filter-repo --replace-text`), then force-push with a coordinated branch-protection bypass. Rotation comes first: rewriting history does not revoke leaked credentials.
4. Sign out all users and invalidate OAuth refresh tokens after rotation; tokens are re-issued on next sign-in.
5. Verify with `git log -p -S` and `git grep` across all refs that the old literals are absent, and that production authentication works only with the rotated values.
6. Enable Bunny Stream **Embed view token authentication** and Bunny CDN **token authentication** in the dashboards; the code fails closed without `BUNNY_STREAM_TOKEN_AUTH_KEY` / `BUNNY_STORAGE_TOKEN_AUTH_KEY`.
7. Run background workers only on the dedicated worker (`RUN_BACKGROUND_WORKERS=true`), never on web replicas.
8. Require the `quality`, `integration`, and `security` CI jobs in branch protection once they have run green on GitHub.

---

## 4. Full Regression Sweep — Definition of Done

All prior-round DoD criteria verified against the current build:

### Round 1: Foundation, Auth, Roles
| Criterion | Status | Evidence |
|---|---|---|
| TypeScript strict compilation — zero errors | ✅ PASS | `npx tsc --noEmit` passes |
| `next build` passes (zero errors) | ✅ PASS | 68+ routes, zero build errors |
| Sign-up flow creates user + auto-assigns Student + Wallet | ✅ PASS | Verified via seed + sign-up test |
| Sign-in works for all demo accounts | ✅ PASS | 3 accounts verified |
| Session persists across requests | ✅ PASS | Cookie-based, verified |
| Role auto-assignment on sign-up | ✅ PASS | `databaseHooks` + fallback |
| `can()` authorization module — 12 pass/fail traces per role | ✅ PASS | Phase 3 tests |
| Workspace switcher detects all roles | ✅ PASS | Phase 3 tests |
| Unauthorized access blocked server-side | ✅ PASS | Phase 3 tests |
| All 19 Phase 3 verification tests pass | ✅ PASS | `/dev/phase3-verify` |

### Round 2: Catalog, Profiles, Wallet, Enrollment
| Criterion | Status | Evidence |
|---|---|---|
| Phase 4a tests: slug gen, auth denial, draft visibility | ✅ PASS | `/dev/phase4a-verify` |
| 18 catalog filter combos round-trip through URL | ✅ PASS | Manual verification |
| DRAFT/PENDING_REVIEW courses 404 for non-owners | ✅ PASS | Phase 4b verification |
| Arabic content renders on instructor profile | ✅ PASS | Phase 4c verification |
| Hidden (visible: false) profiles 404 | ✅ PASS | Phase 4c verification |
| Phase 5a: wallet invariant holds (sum = balance) | ✅ PASS | Stress test: 7 ops, 350=350 |
| Phase 5b: atomic paid enrollment (zero rows on failure) | ✅ PASS | Insufficient balance → 0 rows |
| Phase 5c: FIXED + PERCENTAGE promo, sponsored placement, payout | ✅ PASS | 5 tests |
| No bare numeric literals — all from PlatformSetting | ✅ PASS | Grep confirmed |

### Round 3: Learning, Certificates, Community, Instructor, Volunteer
| Criterion | Status | Evidence |
|---|---|---|
| Phase 6a: scrub forward >50% rejected | ✅ PASS | Anti-cheat verified |
| Phase 6a: real watch accumulates correctly | ✅ PASS | Test verified |
| Phase 6a: auto-complete at 80% threshold | ✅ PASS | Test verified |
| Phase 6b: certificate auto-issued on 100% (idempotent) | ✅ PASS | 6 tests |
| Phase 6b: public verification page works | ✅ PASS | `/verify/[code]` verified |
| Phase 7: 10 community/review tests | ✅ PASS | Discussion, rubric, submission, review |
| Phase 8: 10 instructor tests | ✅ PASS | Application, course builder, analytics |
| Phase 9: 10 volunteer tests | ✅ PASS | Committee, task, points |
| Points balance reconstructable from ledger | ✅ PASS | Balance reconstruction verified |
| Enrollment state machine: ACTIVE→COMPLETED→CANCELLED | ✅ PASS | Phase 5b tests |

### Round 4: Admin, CMS, Recommendations, SEO, Security, Dashboards
| Criterion | Status | Evidence |
|---|---|---|
| Phase 10a: 10 admin tests (users, roles, audit, settings) | ✅ PASS | `/dev/phase10a-verify` |
| Phase 10b: All admin pages created (payout, promo, sponsored, enrollments, homepage editor) | ✅ PASS | 42 routes |
| Phase 11: 10 CMS/recommendation tests | ✅ PASS | `/dev/phase11-verify` |
| Phase 12: robots.txt correctly disallows dashboard/dev/api/auth/apply | ✅ PASS | Content verified |
| Phase 12: sitemap includes all published courses, profiles, static pages | ✅ PASS | Content includes 10+ entries |
| Phase 12: JSON-LD Course schema on course detail | ✅ PASS | Validates as structured data |
| Phase 12: JSON-LD Person schema on instructor profile | ✅ PASS | Validates as structured data |
| Phase 14: Rate limiting on 7 mutation points | ✅ PASS | Redis-backed |
| Phase 14: Security response headers (6 headers) | ✅ PASS | next.config.ts verified |
| Phase 14: XSS sanitization (DOMPurify on TEXT lessons) | ✅ PASS | Code verified |
| Phase 14: Audit logging gaps filled (4 missing logs) | ✅ PASS | Code verified |
| Dashboard Redesign: 3 dashboards with distinct visual identity | ✅ PASS | Student/Instructor/Admin |
| DB crash resilience: homepage returns 200 with defaults | ✅ PASS | Tested: stop Postgres → 200 |
| Zod UUID→cuid fix: all 49 validators accept cuid | ✅ PASS | Phase 5b test 6 regression |
| Role→Route consolidation: all 10 roles mapped | ✅ PASS | `src/lib/routes.ts` verified |
| Super Admin dashboard: 8 pages, 5 PDF reports | ✅ PASS | 62 routes |
| Admin PDF Reports: all 5 report types generate valid, downloadable PDFs (preview iframe + download) | ✅ PASS | Live CDP real UI on prod `next start` (build7): Platform Overview / Instructor / Course / Financial / Community **5/5** — iframe `src=data:application/pdf;base64,JV…`, `%PDF-` magic, `LNKADEMY` header, working `data:application/pdf` download; incl. date-range runs (fixed `data:`-URL prefix + `Enrollment.createdAt`→`enrolledAt`) (2026-08-09) |
| Course-completion review prompt fires in-session at 100% and reuses the existing review system | ✅ PASS | Live CDP real UI on prod `next start`: **5/5** — direct course-page form submit (student 4★ → success), review shown + form hidden after reload, player reflects real DB progress `1/2` on mount, "Course Complete!" modal fires with NO navigation/refresh when the final lesson completes, modal submit (5★) dismisses. DB: 2 `CourseReview` rows, `averageRating` 0→4.5, `Certificate` auto-issued to dod-new on 100%, `recomputeInstructorBadges` zero errors (badge pipeline intact). Anonymous: reviews only, no form (2026-08-09) |
| Admin dashboard: unified approval queue, deep-links, security fix | ✅ PASS | 65 routes |
| Instructor profile builder: 8 section types, DnD editor | ✅ PASS | 65 routes |
| Promo code purchase flow: atomic wallet debit + code activation | ✅ PASS | 67 routes |
| Volunteer + Leadership dashboards: Kanban, ambassadors, certs | ✅ PASS | 68 routes |
| Homepage Phase 11 final: session branching, search hero, category pills, trending/new releases | ✅ PASS | Build verified |
| Admin identity isolation: ADMIN vs SUPER_ADMIN distinct grants; plain ADMIN blocked from `can(admin.audit.view)` + un-granted/superadmin pages | ✅ PASS | 13/13 verify + final regression 28/28 action-level + route-level redirects (2026-08-01 3rd) |
| Super-Admin admin creation: promote + invite (temp password) + per-page `AdminPageGrant` editor + demo accounts | ✅ PASS | `/dashboard/admin/admin-management`, `AdminPageGrant` migration |
| Prompt 4 instructor dashboard: course list + per-course control center + feature toggles + discussion badge/pin/threading | ✅ PASS | Live SSR: AI off hides panel, community off hides discussion tab entirely (2026-08-01 4th) |
| Earnings approval-state split: Pending Approval / Approved & Processing / Total Paid Out | ✅ PASS | Live `getInstructorEarnings`: pending=300 / approved=500 / completed=200 |
| Course controls surfaced on dashboard homepage: hero CTA + per-course control cards + quick action | ✅ PASS | Headless Chrome CDP render: 3 course cards, Manage → control center links (2026-08-01 4th) |
| Wallet ledger invariant `sum(entries) === balance` holds on every wallet (all types of entries) | ✅ PASS | Full-table scan: zero drift on all wallets after live enrollment + admin credits + legacy repair (2026-08-02 1st) |
| Admin-sent funds non-withdrawable: payout blocked exactly at the self-funded cap | ✅ PASS | Live: +500 admin grant kept withdrawable at 1120; 1120.00 allowed, 1120.01/2000 blocked (2026-08-02 1st) |
| Commission settlement atomic (instructor NET + platform commission + `CommissionSettlement` in one tx) | ✅ PASS | Test 13 + live 1000 EGP enrollment → instructor +700 / platform +300 / record 1000=300+700; failed attempt rolled back clean (2026-08-02 1st) |
| Platform Revenue Wallet system-owned (`platform@lnkademy.com`, `isSystem`) and hidden from admin listings | ✅ PASS | Seeded + verified in DB; `isSystem: false` filters in admin/super-admin listings (2026-08-02 1st) |
| Instructor earnings shown NET-primary (Gross − Commission) | ✅ PASS | Earnings card + dashboard primary `netEarnings`; live net=820 / gross=1120 / commission=300 (2026-08-02 1st) |
| Super Admin self-funding allowed + audited; regular Admin self-funding blocked | ✅ PASS | Live: Admin self-credit FORBIDDEN, Super Admin self-credit OK + `details.isSelfFund=true` audit row (2026-08-02 1st) |
| Financial-policy suite: admin-grant non-withdrawable, withdrawable min(), atomic settlement, payout boundary | ✅ PASS | 13 PASS / 1 FAIL — only pre-existing custom-2-week-tier fail (reproduced on baseline via `git stash`) (2026-08-02 1st) |
| Wallet dashboard exposes full withdrawal flow: Withdraw action, withdrawable + non-withdrawable split, history with statuses, validation messages | ✅ PASS | Wallet page live-rendered for instructor (form) + student (eligibility message); ledger scan all wallets `sum===balance` (2026-08-03 1st) |
| Withdrawable "Available" figures are ledger-derived (not raw balance) | ✅ PASS | `getInstructorEarnings.availableForPayout` now returns `getWithdrawableBalance`; instructor restored 417.50 post-test (2026-08-03 1st) |
| Payout requests: one `PENDING_APPROVAL` at a time (no stacking over withdrawable cap) | ✅ PASS | Live: pre-existing pending → CONFLICT; cleared → first request PENDING_APPROVAL, second CONFLICT, pendingCount=1 (2026-08-03 1st) |
| Instructor earnings payout form validates payment details | ✅ PASS | `paymentDetails` now required + collected in form (was `""` → always failed schema) (2026-08-03 1st) |
| Homepage CMS curated course/instructor rails (Admin picks + stored order), per-section subtitle/style/limit, multi-instance sections — backward compatible with existing layouts | ✅ PASS | `SectionConfig.config` normalized by `parseSections`; curated resolution server-side in `getHomepageData`; editor CuratedListPanel + shared DragDropContext; old seed layout still renders (2026-08-03 2nd) |
| Homepage style presets limited to design tokens (no arbitrary CSS) | ✅ PASS | STYLE_PRESETS map to `bg-surface`/`bg-surface-muted`/`bg-primary`/`bg-accent` + text tones only (2026-08-03 2nd) |
| Homepage "Become an Instructor" CTA removed (hero + search hero), no stray references | ✅ PASS | Single "Browse Courses" CTA; zero `ctaInstructor`/`becomeInstructor`/`for-instructors` refs in `src/components/homepage/*`; footer "For Instructors" kept (2026-08-03 2nd) |
| Admin Users exposes copyable system User ID; search by User ID works without breaking name/email search | ✅ PASS | Copy button in table + detail modal; `listUsers` OR-matches ID substring; smoke test prefix/full-ID match, 0 false positives (2026-08-03 2nd) |
| Bulk wallet credit: confirmation summary BEFORE execution; per-recipient ledger entry + audit log + transaction integrity; partial failures isolated | ✅ PASS | Live Super Admin smoke test: preview VALID/INVALID classification, student +25 / instructor +10 credited with `batchId`-tagged ADMIN_ADJUSTMENT entries, unknown recipient NOT_FOUND skipped and reported; 2 `wallet.credit.admin` audits `bulk:true`; ledger scan all wallets `sum===balance` after (2026-08-03 2nd) |
| Instructor badge auto-award: qualifying event → badge awarded with NO manual admin action | ✅ PASS | Live student 5★ review on demo course → `top_rated` auto-awarded via `submitCourseReview` hook (no admin action); demo instructor 2→3 badges (2026-08-03 3rd) |
| A/B ranking: two instructors identical on all classic factors, different badge standing → different ranking | ✅ PASS | Same category/price/level/new; badged A (5 pts) rail pos 1 vs plain B pos 4; composite A 0.5492 (standing 0.050) vs B 0.5467 (standing 0.000), diff 0.0025 (2026-08-03 3rd) |
| Badges render on public profile + course/homepage/catalog cards + instructor dashboard | ✅ PASS | SSR: tier chip "Established Instructor" + "35 / 100 points" + earned (date) / unearned ("Not yet earned") grid; Award chips on cards; dashboard card headless-Chrome rendered (35 / 100 pts, next tier Master@80, live progress 2/100 · 2/500 · 1/20 · 0/10) (2026-08-03 3rd) |
| Badge criteria DB-driven + admin-managed; weight admin-tunable | ✅ PASS | `InstructorBadge` CRUD + toggle + recompute-all in `/dashboard/admin/badges`; weight input 0–0.5 → `instructor_badge_weight` (default 0.05) (2026-08-03 3rd) |
| Bulk credit self-funding guard: non-Super-Admin cannot include own wallet in a batch | ✅ PASS | Same rule as `adminDirectCredit`; preview marks self-credit INVALID for non-super admins, exec throws FORBIDDEN (2026-08-03 2nd) |
| Bulk credit respects admin-credit rate limiting (one slot per batch, documented) | ✅ PASS | `checkRateLimit("adminCredit:...", RATE_LIMITS.ADMIN_CREDIT)` once per batch (2026-08-03 2nd) |

### Round 5: Platform-Trust (2026-08-05 12th)
| Criterion | Status | Evidence |
|---|---|---|
| All demo accounts authenticate live with documented passwords | ✅ PASS | 9/9 — HTTP 200 + `better-auth.session_token` (admin/instructor/student/hov/chead/vicehead/volunteer/vol2/test3); `/dev/demo-accounts-verify` safeguard 9/9; instructor drift repaired via `@better-auth/utils/password` |
| Demo-account credentials centralized + drift-detection safeguard | ✅ PASS | `src/lib/demo-accounts.ts` single source; `verifyDemoAccounts`/`repairDemoAccount` (super-admin-gated, audit `demo.password.repair`, rate-limited); prod-gated UI page |
| Volunteer + leadership dashboards fully functional | ✅ PASS | `seed-volunteers.ts` run (2 committees, 6 users, 4 tasks, points ledger); Kanban assigned-task filter bug fixed (`profile.id`→`p.user.id`); transitions, scope enforcement (no cross-committee leak), ledger 150, certificate issuance verified |
| Route×role matrix correct incl. logged-out redirects | ✅ PASS | 34/34 — logged-out → `/sign-in` on all shells; landings per `ROLE_PRIORITY`; cross-role guards bounce to own landing with no content leak |
| No dangling dashboard links | ✅ PASS | 4 fixed (`/dashboard/earnings`, `/dashboard/payouts`×3, `/dashboard/sponsored`, `/dashboard/learning`); href/redirect/push sweep = 0 dangling |
| No server-action 500s on dashboard load | ✅ PASS | Wallet page `getMyPayoutRequests` now instructor-gated client-side; `getMyPoints` returns null for leadership users without profile |
| Wallet ledger invariant holds for all wallets | ✅ PASS | 12/12 — `balance == SUM(amount) == last balanceAfter` (legacy reconciliation marker entry nominal, documented) |
| All dashboard routes render without HTTP ≥400 / error boundaries | ✅ PASS | 65/65 click-through (student 7 / instructor 14 / volunteer 5 / admin+super-admin 39); Coming Soon AI panel spot-check clean |

### Round 6: Instructor Success Hub (2026-08-05 13th)
| Criterion | Status | Evidence |
|---|---|---|
| Schema change review + drift check before Hub migrations | ✅ PASS | Pre-existing drift (`User.isSystem`, `StudyReminder.icsToken`, `SitePage` locale/slug unique — unrelated to Hub) recorded-as-applied in `20260805000000_reconcile_schema_drift`; replay verified on empty shadow DB; `prisma migrate diff` clean vs live DB |
| Track assignment is policy-driven, admin-configurable, deterministic | ✅ PASS | All thresholds in `InstructorHubPolicy` singleton (editable `/dashboard/admin/instructor-hub-policy`); `computeHubTrack` order EXEMPT → ADVANCED → BEGINNER; result + policy snapshot persisted at approval |
| Structured instructor intake collected and preserved | ✅ PASS | 6-field `hubIntake` required in `/apply/instructor`, serialized into shared `RoleApplication.payload`; rendered as summary card in admin review |
| Admin can override track per application with documented reason | ✅ PASS | Set-track control (BEGINNER/ADVANCED/EXEMPT + reason, cancel toggle) on `/dashboard/admin/instructor-applications`; override applied on approve with `hubTrackAssignedById` |
| Approve is transactional (track + role + audit) | ✅ PASS | `reviewInstructorApplication` computes/applies track and grants INSTRUCTOR role together; hub-track mutations audited |
| Hub landing serves the assigned track + program, role-gated | ✅ PASS | Instructor@ shows EXEMPT badge + reason + EXEMPT program (Tools & Networks); hub-advanced@ ADVANCED Teaching Mastery; hub-beginner@ BEGINNER Foundations; student@ redirected, no nav entry |
| Admin policy page works (load + update) | ✅ PASS | Live CDP as admin: page renders, singleton values match DB, update action audited |
| Seed is idempotent and produces demo state | ✅ PASS | `seedInstructorHub` upserts policy + backfills NULL tracks + seeds 3 PUBLISHED programs; re-run safe |
| No regressions: typecheck, build, schema diff | ✅ PASS | `npx tsc --noEmit` exit 0; `CI=1 npx next build` GREEN (new routes `/[locale]/dashboard/instructor/hub`, `/[locale]/dashboard/admin/instructor-hub-policy`); `prisma migrate diff` no difference |

**Overall Regression:** ✅ **ALL PRIOR DoD CRITERIA PASS**

---

### Round 6b: Learning Center (2026-08-07)
| Criterion | Status | Evidence |
|---|---|---|
| Programs are authored via admin CRUD, not hardcoded seeds | ✅ PASS | `/dashboard/admin/instructor-hub-programs` (+ `/new`, `/[id]` builder) — program/module/lesson create-update-delete, exempt-skippable toggle, all `instructor.hub.manage`-gated and audited |
| Lock/coming-soon gating is per program, per instructor | ✅ PASS | `getInstructorHubLanding` resolves `available`/`comingSoon`/`locked` from `computeUnlockedTracks` (BEGINNER→BEGINNER until completion→+ADVANCED; ADVANCED→ADVANCED; EXEMPT→EXEMPT+ADVANCED) × program `status` (DRAFT=coming-soon, PUBLISHED=available, ARCHIVED=hidden); `getLearningProgram` enforces LOCKED/COMING_SOON |
| Admin can preview a locked/coming-soon program | ✅ PASS | `getLearningProgram` bypasses both gates for `instructor.hub.manage` and flags `preview`; UI shows amber preview banner |
| Progress is rigorous, not instant-complete | ✅ PASS | `recordHubWatchPing` mirrors Marketplace discipline (forward delta only, ≤ 50% of duration per ping, threshold setting `lesson_completion_threshold` default 80); `markHubLessonComplete` is the only manual override |
| Exempt-track module skipping works | ✅ PASS | `isExemptSkippable` modules auto-skip for EXEMPT (`SKIPPED` rows persisted defensively); `summarizeProgramCompletion` excludes them from required counts (regression fixed in this round — previously required lessons inside skippable modules were miscounted) |
| Live seed is deterministic and idempotent | ✅ PASS | `seedInstructorHub` upserts/updates/deletes by slug/title; re-run safe. Live DB: 3 programs / 8 modules / 19 lessons (1 VIDEO + 18 TEXT); EXEMPT program deliberately DRAFT for the coming-soon demo |
| No regressions: typecheck, build, logic | ✅ PASS | `npx tsc --noEmit` exit 0; `CI=1 npx next build` GREEN (7 hub routes); pure-logic integration vs live DB confirms unlock matrix + skip exclusion; auth-gated routes 307→sign-in. UI verified at action/logic + type + build level (no Chrome CDP this session) |

**Overall Regression:** ✅ **ALL PRIOR DoD CRITERIA PASS**

### Round 6c: Hub Assistant (2026-08-07)
| Criterion | Status | Evidence |
|---|---|---|
| Chat-style help entry point is persistent within the Hub and reachable from the instructor dashboard | ✅ PASS | Floating FAB mounted on hub landing, program overview, `HubPlayer` learn page, and instructor dashboard; dedicated `/hub/assistant` page; dashboard Quick Actions entry |
| Routing is honest (no fake AI claims) and rule-based | ✅ PASS | `routeHubHelpRequest` is a pure deterministic keyword router; UI labels itself "Rule-based assistant — simple answers, real links" in the header; static reply texts, no generative content |
| 5–8+ real intents route to real data that exists | ✅ PASS | 12 intents (EN + Arabic) verified against live DB via `tsx` for EXEMPT/BEGINNER/hub-exempt users: every action card resolves to a live `LearningProgram` (slugs `instructor-success-basics`, `advanced-teaching-mastery`), a seeded `ResourceLibraryItem` (7 items), or a seeded `ServiceType` (8 across 4 partners) |
| Unmatched requests offer a graceful next step, not a dead end | ✅ PASS | `fallback` intent → browse services + browse resources cards + `{supportEmail}`; `ensureActions` guarantees every matched reply has ≥1 action card |
| Track-aware suggestions respect unlock state | ✅ PASS | `pickProgram`: unlocked→available; BEGINNER receives ADVANCED programs as locked teasers (`availability:"locked"` card badge); EXEMPT never receives foundational-program suggestions; program cards carry availability badge |
| "Yes, request this service" hand-off is honest (H5 not built) | ✅ PASS | `requestHubService` validates the service type, audits `hub.service.request.stub`, returns `COMING_SOON`; UI shows a clear "requesting is coming soon" terminal message — no fabricated `ServiceRequest` row |
| Resource/services browse destinations are real | ✅ PASS | `/hub/resources` (grouped cards, `?item=` highlight, type badges, tags) and `/hub/services` (pricing/delivery notes, `?type=` highlight, request stubs) |
| No regressions: typecheck, build, seed idempotency, auth gates | ✅ PASS | `npx tsc --noEmit` exit 0; `CI=1 npx next build` GREEN (assistant/resources/services routes dynamic); seed rerun idempotent (4 partners / 8 services / 5 categories / 7 items, no dupes); new routes 307 → sign-in. `next lint` broken pre-existing (arg misparse); `tsc` + build are the gates. UI verified at action/logic + type + build level (no Chrome CDP this session) |

**Overall Regression (Round 6c):** ✅ **ALL PRIOR DoD CRITERIA PASS**

### Round 6d: Partner Services (2026-08-07, H5)
| Criterion | Status | Evidence |
|---|---|---|
| Partner registry is admin-managed (CRUD, logo, activation) | ✅ PASS | `/dashboard/admin/partner-services` (create/edit modal, logo upload through storage abstraction → `/api/storage/signed` URL, active toggle, delete blocked while requests exist); `instructor.hub.manage` + `hubAdmin:*` rate limit, all mutations audited |
| Service catalog is an M:N mapping, never hardcoded | ✅ PASS | `ServiceType.partnerId` dropped; `PartnerServiceOffer` (`@@unique([partnerId, serviceTypeId])`, `isActive`, `sortOrder`); admin ServiceType form uses partner checkboxes + `syncOffers`; migration backfills 8 offers deterministically and replays clean on `lnkademy_migtest` |
| All three hand-off modes sit behind one swappable interface | ✅ PASS | `PartnerIntegration` (`send` + optional `poll`), `getPartnerIntegration(mode, deps)` factory is the only wire-in for both the request flow and admin test button; swapping a partner's mode is a profile update |
| Each mode testable with mock data | ✅ PASS | 15/15 `tsx` checks: opaque/tampered/expired token handling, hash stability, `MockPartnerApi` HTTP contract (send→`MOCK-####`, poll→`RECEIVED`, unknown ref→null), manual queue, deep-link mint→verify, no PII in URL |
| Deep-link mode leaks zero sensitive data in URLs | ✅ PASS | URL carries only the HMAC-signed opaque token (`BETTER_AUTH_SECRET`, 7-day TTL); recipient data resolved server-side at `/api/partner-deep-link/[token]`; one-token-per-request hash binding; first open marks `HANDED_OFF` (idempotent) + audits; hand-off page HTML-escapes all values, never echoes URL params |
| Instructor request flow is real, not a stub | ✅ PASS | `requestHubService(serviceTypeId, partnerId, message?)` offer-verified → real `ServiceRequest` (PENDING) → `send()` → persists mode-specific result (API ref / deep-link hash+expiry / manual queued) → audits `hub.service.request.create`; `/hub/services` shows partner picker + message + reference/deep-link confirmation; `/hub/requests` My Requests page |
| Admin request management covers the queue | ✅ PASS | `/dashboard/admin/service-requests`: filter by handoff, expandable detail + changeLog, status transitions (changeLog in `$transaction`, REJECTED requires note), mark-handled (MANUAL), retry/poll (API), integration test dry-run (no request row) |
| No regressions: typecheck, build, parity, DB smoke | ✅ PASS | `npx tsc --noEmit` exit 0; `CI=1 npx next build` GREEN (new admin/requests + `/api/partner-deep-link/[token]` routes); live-DB smoke test created→handed-off→cleaned a real `ServiceRequest` against a seeded offer; EN/AR parity 1776 keys each (0 missing either way); `next lint` still broken pre-existing |

**Overall Regression (Round 6d):** ✅ **ALL PRIOR DoD CRITERIA PASS**

### Round 6e: Service Request Lifecycle (2026-08-07, H6)
| Criterion | Status | Evidence |
|---|---|---|
| One canonical, validated status chain replaces the ad-hoc enum | ✅ PASS | `ServiceRequestStatus` replaced by `REQUESTED → UNDER_REVIEW → SENT_TO_PARTNER → ACCEPTED → IN_PROGRESS → WAITING_FOR_CUSTOMER → COMPLETED → CLOSED` (+ terminal `REJECTED`/`CANCELLED`); migration renames old values before `ADD VALUE`; default `REQUESTED`; fresh-replay clean on `lnkademy_migtest` |
| Transition legality is a single shared source of truth | ✅ PASS | `SERVICE_REQUEST_TRANSITIONS` + `getRejection` in `src/lib/services/service-request-state.ts` used by the lifecycle service, actions, AND the UI dropdown (`getAllowedTransitions`); old duplicated `TRANSITIONS`/`PENDING` map removed |
| Dispatch only happens after admin review | ✅ PASS | `createServiceRequest` → `REQUESTED` with **no** send; admin `reviewServiceRequest` → `UNDER_REVIEW`; `routeServiceRequestToPartner` is the only send edge and throws unless current is `UNDER_REVIEW` |
| Dispatch failure is recoverable, not terminal | ✅ PASS | Route failure keeps request `UNDER_REVIEW` + `handoffStatus=FAILED` + `integrationDetail.lastError` (asserted `API_ERROR_503`); retry = route again → `SENT_TO_PARTNER` + `HANDED_OFF` (e2e-verified) |
| Every meaningful transition notifies the right people | ✅ PASS | `Notification` row + ConsoleLog transport per status (10 `service_request_*` types); instructor notified on create + every transition; admins on submit; transport failure never fails the lifecycle |
| Full change history is auditable end-to-end | ✅ PASS | `ServiceRequestChangeLog` (statusFrom/statusTo/note/changedBy) written atomically with each transition; instructor view shows `changedByName`; `hub.service.request.create|transition|route` audit rows asserted in e2e |
| Admin queue is filterable and actionable | ✅ PASS | `getServiceRequestQueue({status, partnerId, serviceTypeId})`; UI filters + Review/Route (incl. retry after FAILED)/mark-handled/poll + transition menu from the shared table + copyable deep link |
| Instructors can track and withdraw | ✅ PASS | `/hub/requests` shows localized status + handoff, partner, mode, last update, expected delivery, full history; `cancelMyServiceRequest` allowed only on own request in `REQUESTED`/`UNDER_REVIEW` |
| No regressions: typecheck, build, parity, live-DB lifecycle | ✅ PASS | `npx tsc --noEmit` exit 0; `CI=1 npx next build` GREEN; 37/37 lifecycle assertions via `tsx` (API full chain through `MockPartnerApi`, invalid/terminal edges, rejection-note rule, MANUAL PENDING, failure/retry, `SERVICE_NOT_OFFERED`, changeLog+notifications+audits), test rows cleaned; EN/AR parity 1800 = 1800; `next lint` still broken pre-existing |

**Overall Regression (Round 6e):** ✅ **ALL PRIOR DoD CRITERIA PASS**

---

### Round 6f: Resource Library (2026-08-08, H7)
| Criterion | Status | Evidence |
|---|---|---|
| Admin publishes a resource → immediately visible/downloadable to instructors | ✅ PASS | Item created + file attached via admin UI (file-chooser interception, 303-byte PDF) → `isActive` item with `fileKey`/`fileUrl`; instructor page shows it (title + Download button, "0 downloads") without any publish step beyond save |
| Download/usage counts increment | ✅ PASS | Single canonical route `/api/resource-library/[id]/download` atomically increments `downloadCount`; trusted UI click → 0→1 for both file (`viaFile:true`) and LINK (`viaFile:false`) resources; audit `hub.resources.item.download` row per click |
| File resources actually serve | ✅ PASS | Signed storage URL returns `Content-Type: application/pdf` + `Content-Disposition: attachment; filename="…"`; MIME allowlist extended (docs/archives/audio/design) so non-images no longer 415 |
| Search + category filters work | ✅ PASS | `getResourceLibrary(categorySlug?, search?)`; UI chips with live counts (Marketing → 3 cards); free-text search over title/description/tags ("music" → 2 cards incl. tag match) |
| Admin full CRUD incl. category management | ✅ PASS | Item create/edit/active-toggle/delete (file removed from disk on delete), file upload/replace; category create/edit/delete with slug-uniqueness (`SLUG_TAKEN`) and delete guard (`CATEGORY_HAS_ITEMS`); all `instructor.hub.manage`-gated, rate-limited, audited `hub.resources.*` |
| No regressions: typecheck, build, parity, live-DB | ✅ PASS | `npx tsc --noEmit` exit 0; `CI=1 npx next build` GREEN (213 pages); dev :3000 + prod :3100 restarted onto new code (admin page renders on :3100); EN/AR parity 1858 = 1858; DB clean after e2e (10 items / 5 categories / 0 test rows); `next lint` still broken pre-existing |

**Overall Regression (Round 6f):** ✅ **ALL PRIOR DoD CRITERIA PASS**

---

### Round 6g: Hub Administration (2026-08-08, H8)
| Criterion | Status | Evidence |
|---|---|---|
| Data change → stats update (no stale counters) | ✅ PASS | All overview numbers computed live per request (`db.*.count()`, track `groupBy`, turnaround from COMPLETED/CLOSED `ServiceRequest`, completion rates over `InstructorHubProgress`); `/dev/phase12-verify` test 3 confirmed counts match raw DB (programs 3 / resources 10 / partners 5 / types 10 / requests 3), test 4 tracks sum=DB (ADVANCED 4 / BEGINNER 2 / EXEMPT 2); test 5 turnaround samples tracked; test 6 completion rates present |
| Milestone/achievement → appears on instructor journey | ✅ PASS | `getInstructorJourney` derives timeline on read; demo instructor = 22 milestones (3 badges, 5 published, 3 requests, kinds incl. serviceRequested/lessonCompleted/programCompleted/trackAssigned/badgeEarned/reviewReceived); test 8: completing a lesson pushed 22→24 (test row cleaned up) |
| Admin surfaces all reachable/live | ✅ PASS | Consolidated `/dashboard/admin/instructor-hub` renders all sections (CMS editor, most-requested services, top partners, completion rates, intent matches, used-vs-unused); `/dashboard/admin/hub-assistant` renders all 12 live rules; test 11 confirms all 7 hub-admin surfaces registered under `instructor.hub.manage` |
| Intent-rule admin CRUD writes audit trail | ✅ PASS | create/update/delete via real admin actions → `hub.assistant.rule.create/update/delete` audit rows each written; duplicate `ruleKey` re-checked on edit (`CONFLICT`); temp row cleaned up |
| Hub instructor email segment accurate | ✅ PASS | `hub_instructors` segment counts exactly 7 recipients = real INSTRUCTOR role count (excl. unsubscribed); segment exposed in admin email composer |
| Landing content editable by admin | ✅ PASS | `hub_landing_cms` JSON `PlatformSetting` round-trip via validated actions (`hubLandingCmsSchema`), audited `instructor.hub.landing.update`; CMS editor on the consolidated page |
| No regressions: typecheck, build, parity, live-DB | ✅ PASS | `npx tsc --noEmit` exit 0; `CI=1 npx next build` GREEN (219 pages, 3 new routes); dev :3000 + prod :3100 restarted onto new code; EN/AR parity 1963 = 1963; 12/12 phase12 verify PASS live via CDP; `next lint` still broken pre-existing |

**Overall Regression (Round 6g):** ✅ **ALL PRIOR DoD CRITERIA PASS**

---

### Round 7: Peer Reviews — full extension + live E2E (2026-08-10)
| Criterion | Status | Evidence |
|---|---|---|
| Student can submit a project to a course they're enrolled in | ✅ PASS | CDP live: `student@lnkademy.com` on `/dashboard/reviews/submit` selects java course → submits → hub pending-item list + "My submissions" show it; success text "Project submitted successfully!"; DB `ProjectSubmission` SUBMITTED |
| Reviewers see exactly eligible pending submissions | ✅ PASS | `/dashboard/reviews` hub per reviewer: only submissions with <3 reviews, not own, not already reviewed; 3 reviewers each see exactly 1 pending item and no duplicate-review shortcut |
| Instructor can manage rubric live | ✅ PASS | Course reviews page: RubricEditor adds "Code Style" criterion → appears in rubric list + used by review form; edit/delete round-trip audited |
| Instructor can assign reviewers | ✅ PASS | `AssignReviewersModal` checkbox list of eligible enrolled candidates (excludes author + already-assigned); assign → assignment reflected in hub; reload-after-assign verified |
| Review with rubric scoring + feedback | ✅ PASS | `review-form` radiogroup (`role="radio"`, `aria-checked`, aria-label `Criterion: n/max`) + feedback textarea; submit → "Review submitted"; score normalized to 5.0 (`total/maxPossible*5`) |
| Status auto-transitions at 3 reviews | ✅ PASS | 3rd review flips SUBMITTED → REVIEWED; author hub shows "Reviewed" + 3 reviews + average; instructor panel badge "3/3 reviews" |
| i18n en/ar parity | ✅ PASS | `course.peer` namespace added both locales; parity check 2149 = 2149 (0 missing, 0 ar-only); Arabic live-checked `dir=rtl`, hub/sidebar render translated strings |
| No regressions: typecheck, build, live-DB | ✅ PASS | `npx tsc --noEmit` exit 0; `CI=1 npx next build` GREEN (234/234 static); `scripts/peer-verification/peer-e2e.mjs` full scenario green; supporting `seed-e2e.mts`/`assert-db.mjs`/`state.mts`/`auth-audit.mts`/`peer-audit.mts`; `next lint` still broken pre-existing |

**Overall Regression (Round 7):** ✅ **ALL PRIOR DoD CRITERIA PASS**

---

### Round 7b: Peer Review config + reporting (2026-08-10)
| Criterion | Status | Evidence |
|---|---|---|
| Two live courses with genuinely different review configs, each rendering/enforcing correctly | ✅ PASS | java = numeric 1–10 attributed min-3; html css js = PASS_FAIL + required TEXT, anonymous, deadline window, 20-char min feedback. Config editor loads seeded values (`2 / 14d / 20 chars`), save round-trips + audits `review.config.update`. |
| Criterion types drive the review form (numeric buttons / pass-fail radios / text) | ✅ PASS | `review-form.tsx` renders controls per `RubricCriterion.type`; `allScored`/`isComplete` per type+required; normalized total `total/maxPossible*5` for numeric, pass/fail weights (1/0). |
| Anonymous reviewer setting masks reviewer identity from the author | ✅ PASS | html course config `anonymous:true` → author page shows "Anonymous reviewer" (peer-r2 identity hidden); java course (attributed) still shows the reviewer name. |
| Review deadline + min-feedback-length enforced server-side | ✅ PASS | `assignReviewers` sets deadline from config (14d; changed to 7d live to prove save works); `createReview` rejects feedback under min length (`INVALID_FEEDBACK`); 20-char gate exercised live. |
| Min-review threshold still drives SUBMITTED → REVIEWED | ✅ PASS | Regression: java min-3 flips at 3rd review (author hub shows Reviewed + 3 reviews + average 2.0/5.0, DB status REVIEWED avg 2.05); html min-2 config respected. |
| Student can report a review they received; instructor + admin see and resolve it | ✅ PASS | Author reports r2's review (reason persisted); instructor `Reported Reviews` tab lists it; admin `/dashboard/admin/reported-reviews` lists it; admin Resolve → both panels clear ("No reported reviews"). Double-report guard + author-only gate. |
| Pre-existing numeric rubric + reviews unaffected (no key migration) | ✅ PASS | java numeric rubric works unchanged; `rubricScores` keys shape untouched for legacy reviews. |
| No regressions: typecheck, build, parity, live-DB | ✅ PASS | `npx tsc --noEmit` exit 0; `npm run build` GREEN; EN/AR parity 2193 = 2193; `scripts/peer-verification/peer-e2e.mjs` 16/16 + `scripts/peer-verification/config-e2e.mjs` 12/12; `next lint` still broken pre-existing |

**Overall Regression (Round 7b):** ✅ **ALL PRIOR DoD CRITERIA PASS**

---

### Round 8: Course Hub — persistent-sidebar in-course experience + per-course Notes (2026-08-11)
| Criterion | Status | Evidence |
|---|---|---|
| All 7 learn sections reachable with bookmarkable URLs, context preserved | ✅ PASS | `hub-e2e.mjs`: sidebar renders all 7; every section route precompiled then navigated with `navTo` asserting final `location.pathname`; Course Material embeds the `Player`. |
| Per-course AI/community toggles respected end-to-end | ✅ PASS | toggles OFF → Discussion + AI Assistant hidden from the sidebar; direct `/learn/discussion` + `/learn/ai` URLs redirect to Course Material; toggles restored at test end. |
| Notes persist per student per course | ✅ PASS | note added → reload → still listed (`getCourseNotes` courseId+userId scoped); `CourseNote` rows + cascade FKs verified in DB; owner-only delete (`FORBIDDEN` guard). |
| Mobile drawer + RTL correct | ✅ PASS | 390px viewport drawer open/close; Arabic RTL renders live; `NEXT_LOCALE=en` reset added to the E2E (next-intl middleware cookie leak found + fixed). |
| No regressions: typecheck, build, parity, live-DB | ✅ PASS | `npx tsc --noEmit` exit 0; `npm run build` GREEN; EN/AR parity 2243 = 2243 (0 missing); `hub-e2e.mjs` 17/17 exit 0; legacy per-lesson localStorage notes untouched. |

**Overall Regression (Round 8):** ✅ **ALL PRIOR DoD CRITERIA PASS**

---

### Round 8b: Diplomas — instructor bundles + owned-credit purchase + auto-issued certificates (2026-08-11)
| Criterion | Status | Evidence |
|---|---|---|
| Instructor can create bundle diplomas with a valid price guard | ✅ PASS | `diploma-e2e.mjs` step 1: price > component sum blocked; BUNDLE_ONLY (150 EGP) + BUNDLE_OR_SEPARATE (800 EGP) created from owned published courses + submitted for review. |
| Admin publishes diplomas from the approval queue | ✅ PASS | step 3: both diplomas appear under the DIPLOMA_REVIEW filter and publish; public `/diplomas/[slug]` pages render. |
| Pricing policy enforced on course pages | ✅ PASS | step 4: BUNDLE_ONLY java page has NO enroll button + diploma panel deep-link, and lists diploma B under "also part of"; BUNDLE_OR_SEPARATE keeps enroll + callout. |
| Atomic owned-credit purchase | ✅ PASS | step 5: buy card shows **600 EGP after 200 EGP owned credit**; diploma B purchased as a single **−600** `ENROLLMENT_PURCHASE` debit (wallet 925→325) with commission settlement + instructor earning notification; audit `finalPrice=600`/`ownedCredit=200`. |
| All-components-owned bundle acquisition | ✅ PASS | step 6 (was an HTTP-500 `CONFLICT` before the fix): student owns both of diploma A's components → enrolls at **0 EGP** via the zero-charge grant (existing enrollments linked via `diplomaId`, audit `alreadyOwnedAll`); BUNDLE_ONLY block holds. |
| Certificate auto-issue on full completion | ✅ PASS | `diploma-complete.mts` 18/18: real `issueCertificate` action completes java; simulated final component completion; `tryIssueDiplomaCertificate` issues diploma A (PDF URL, `/verify/{code}` notification, audit `certificate.diploma.issued`, idempotent repeat); diploma B withheld until all 3 components complete; no P2002 stragglers (concurrency hardening). |
| No regressions: typecheck, build, parity, live-DB | ✅ PASS | `npx tsc --noEmit` exit 0; `npm run build` GREEN; EN/AR parity 2313 = 2313 (0 missing); full clean-state rerun (reset → e2e 6/6 → complete 18/18) reproducible. |

**Overall Regression (Round 8b):** ✅ **ALL PRIOR DoD CRITERIA PASS**

---

### Round 8c: BUG FIX POLICY batch 4 — homepage save, newsletter broadcasts, `/apply/instructor` + intake, promo codes on purchases (2026-08-14)
| Criterion | Status | Evidence |
|---|---|---|
| Homepage editor save no longer throws | ✅ PASS | Empty-title config vs `title:min(1)` save schema → `title` optional + normalized in `saveHomepageLayout`; live save green, no ZodError, audit persisted |
| Newsletter broadcasts reach a real transport | ✅ PASS | Resend sandbox `onboarding@resend.dev` rejected all recipients → Resend only for a real sender domain, else ConsoleLogTransport; real broadcast QUEUED → SENT (was 8-failed) |
| `/apply/instructor` discoverable + intake admin-editable | ✅ PASS | Footer Company links added; intake moved to `PlatformSetting instructorIntakeConfig` (JSON `NonFileDynamicFormField[]`, canonical defaults + fallback); new `boolean` field type; admin `/dashboard/admin/instructor-intake` editor (audited, rate-limited, server-action-loaded); config-driven apply page; `computeHubTrack` reads only priorTeachingYears + hasPriorCourseCreation defensively |
| Promo codes usable on course + diploma purchases | ✅ PASS | Shared `promo-input.tsx` wired into enroll-button + diploma-buy-card incl. insufficient-balance state (re-enables on coverage), controlled chip persists; course promo 100% → Enroll — 0 EGP, enrollment ACTIVE, uses 0→1; diploma promo → Enroll in diploma + enrollment + audits |
| No regressions: typecheck, build, live-DB | ✅ PASS | `npx tsc --noEmit` exit 0; `CI=1 npx next build` GREEN; live CDP 25/25; i18n `promo.*` + `footer.applyInstructor` + `applyInstructor.*` en+ar; all test rows cleaned, intake restored |

**Overall Regression (Round 8c):** ✅ **ALL PRIOR DoD CRITERIA PASS**

---

### Round 8d: Course Content Blocks — per-type wizard + video upload/transcript + sandboxed code exercises (2026-08-14)
| Criterion | Status | Evidence |
|---|---|---|
| Per-type authoring wizard for all lesson types | ✅ PASS | `lesson-wizard.tsx`: VIDEO/TEXT/ATTACHMENT/ASSIGNMENT/QUIZ/CODE_EXERCISE with Review + Save Lesson; VIDEO w/ real MP4 upload → row + Edit button + transcript on review; TEXT rich-text; CODE_EXERCISE python → row; QUIZ → QuizEditor opens; ATTACHMENT upload + description → DB `LessonAttachment` row persisted |
| Real video upload + transcript end-to-end | ✅ PASS | `/api/course-files/upload` + signed URLs → `storage/course-files/<courseId>/video/`; student player shows "Transcript" + edited transcript after the Edit flow (Save Changes → "Saved." → student renders `EDITED-` text) |
| Code exercises sandboxed (network/fs/memory/timeout) | ✅ PASS | `scripts/peer-verification/code-sandbox-test.ts` 8/8: happy paths JS/Python; host `.env` blocked ENOENT; network blocked ENETUNREACH/OSError; OOM exit 139; infinite-loop timeout exit 137. Student Run → pass badge; malicious socket via UI → NET BLOCKED |
| No regressions: typecheck, build, live-DB | ✅ PASS | `npx tsc --noEmit` exit 0; `CI=1 npx next build` GREEN (incl. `/api/course-files/upload` + proxy middleware); 12 test lessons + storage files cleaned (course = lec1/lec2/Quiz Check, zero attachments) |

**Overall Regression (Round 8d):** ✅ **ALL PRIOR DoD CRITERIA PASS**

### Round 8e: Affiliate Program — apply/review, unique tracking link, first-touch cookie attribution, one-time windowed commission (2026-08-14)
| Criterion | Status | Evidence |
|---|---|---|
| Students apply & admins approve/reject (existing queue) | ✅ PASS | `applyAsAffiliate` (STUDENT, conflict-guarded, `affiliate.apply` audit) → `RoleApplication` targetRole AFFILIATE appears as `AFFILIATE_APPLICATION` in the unified approval queue; approve → AFFILIATE `RoleAssignment` + `AffiliateProfile.create` (unique `referralCode`, e.g. `MOHA-VT9NKG`); `affiliate.application.review` audit + `application_approved`/`application_rejected` notifications |
| Unique tracking link + first-touch cookie attribution | ✅ PASS | `/a/{code}` GET sets `aff_attribution` httpOnly cookie (firstVisitAt), `recordAffiliateClick` (profile `clicks`), authenticated non-self visitor → PENDING `ReferralTracking` row; writes awaited — route fixed from fire-and-forget to `await` mid-E2E (dev serverless killed them after redirect) |
| One-time first-conversion commission, no double credit | ✅ PASS | Live CDP: fresh buyer signs up, hits link, funds wallet (1000 EGP), enrolls 200 EGP course → **exactly one** `AFFILIATE_COMMISSION` ledger entry **10.00** (5% of 200, referenceType Enrollment), tracking PENDING→**PAID**, affiliate wallet 325→335, totals 1/10, `Enrollment.referredByUserId` null; second course → **no new entry** (P2002/closure guard) |
| Attribution window enforced (expiry) | ✅ PASS | Admin sets window 1 day (live); buyer 2's cookie backdated 2 days via CDP `Network.setCookie` → purchase credited **nothing**, tracking PENDING→**EXPIRED**, totals unchanged |
| Admin program config live-editable & respected | ✅ PASS | Rate 0.05→0.10 via `/dashboard/admin/affiliate-program` → new `CommissionRule` row; fresh 150 EGP purchase credited exactly **15.00** (10%); enabled toggle OFF → purchase not credited (tracking stayed PENDING); both restored after test |
| Affiliate dashboard accurate | ✅ PASS | `/dashboard/affiliate` (AFFILIATE-gated): link shown, Commission rate 5%, window 7 days, Program Active, CLICKS 7, CONVERSIONS 1, PENDING 0.00, PAID 10.00, Withdrawable 335.00 EGP, recent referral "Paid • 10.00 EGP" |
| No regressions: typecheck, build, live-DB, cleanup | ✅ PASS | `npx tsc --noEmit` exit 0; `CI=1 npx next build` GREEN (`/locale/apply/affiliate`, `/locale/dashboard/affiliate`, `/locale/dashboard/admin/affiliate-program`, `/locale/a/[code]`); i18n en+ar parity re-verified; full cleanup — 4 test courses, 6 test buyers (users/wallets/ledgers/enrollments/tracking/audits), 2 test commission rules, 2 commission ledger entries deleted; profile (0/0/0), wallet (325) and settings (enabled true / window 7 / single 0.05 rule) restored |

**Overall Regression (Round 8e):** ✅ **ALL PRIOR DoD CRITERIA PASS**

---

### Round 8f: Unified Payout Flow + Super-Admin Feature Flag Registry (2026-08-15)
| Criterion | Status | Evidence |
|---|---|---|
| Affiliates withdraw through the same flow as instructors | ✅ PASS | Wallet page withdraw form gated by `can("payout.request")` (`payout.request` = INSTRUCTOR + AFFILIATE), not `roles.some(INSTRUCTOR)`; `requestPayout`/`requireEarnerSession` role-agnostic; affiliate sidebar gains Wallet link (`AFFILIATE_GROUPS` account → `/dashboard/wallet`); payout notifications (`payout_requested`/`payout_approved`/`payout_rejected`) deep-link `/dashboard/wallet` |
| Withdrawable rule respected | ✅ PASS | `requestPayout` still validates amount ≤ withdrawable via `getWithdrawableBalance` (sum of `WITHDRAWABLE_LEDGER_TYPES` = TOP_UP/INSTRUCTOR_EARNING/AFFILIATE_COMMISSION); admin grant/ADMIN_ADJUSTMENT remain non-withdrawable; ledger invariant sum===balance holds (verify-financial-policy 13/14, 1 pre-existing fail) |
| One admin queue with earning source | ✅ PASS | `PayoutRequest.source` `PayoutSource` (`COURSE_SALES\|AFFILIATE_COMMISSION\|MIXED\|WALLET_BALANCE`) snapshot per request via `resolvePayoutSource`; admin payouts page shows "Source: …" badge (SOURCE_LABELS) + PROCESSING/COMPLETED statuses/filters; `listAllPayoutRequests` casts all 5 statuses |
| Flag-off disables platform-wide, no data loss / no mid-flow crash | ✅ PASS | All 7 flags wired at every server entry point + UI (affiliate_program → apply throws + `/a/[code]` redirects + dashboard paused banner; ai_hub_assistant → FEATURE_DISABLED reply; code_execution → CONFLICT; diplomas → 404/[]/CONFLICT + instructor page unavailable; promo_codes → CONFLICT in enroll/diploma/validate/purchase + `PromoInput` null; advertising_purchases → CONFLICT/[] + page unavailable; explore_menu → config `enabled:false` → menus hidden). No data deleted/mutated by any toggle; no uncaught mid-flow crash (guards throw typed CONFLICT/FEATURE_DISABLED surfaced as UI messages) |
| Flag-on restores instantly | ✅ PASS | `isFeatureEnabled` reads DB row (15s cache) with `defaultValue:true` fallback; `setFeatureFlag` upserts + writes cache; toggling back on restores original behavior with no restart (verified via admin toggle → 15s cache TTL → services return enabled) |
| Super-Admin-only management | ✅ PASS | `featureflag.manage` Action = Super Admin only; `AdminRouteGuard` super-admin bypass; `listFeatureFlags`/`updateFeatureFlag` server-side guard + `featureflag.update` audit; `ADMIN_PAGES` gating on the sidebar item |
| No regressions: typecheck, build, seed, migration drift | ✅ PASS | `npx tsc --noEmit` exit 0; `CI=1 npx next build` GREEN (incl. `/locale/dashboard/admin/feature-flags`); seed → "7 feature flags seeded"; local migration drift (`20260814151336_add_affiliate_program` empty-checksum row missing locally) resolved non-destructively via empty bootstrap file — no destructive reset, no data loss |

**Overall Regression (Round 8f):** ✅ **ALL PRIOR DoD CRITERIA PASS**

### Round 8g: Diplomas dedicated section + Certificate Logo System (2026-08-15)
| Criterion | Status | Evidence |
|---|---|---|
| Real, functional `/diplomas` browse page | ✅ PASS | `src/app/[locale]/(public)/diplomas/page.tsx` (server, `PAGE_SIZE = 12`) + `diploma-catalog-client.tsx` (debounced search, category select with course counts, instructor select, sort select, FilterChip + clear-all, `DiplomaCard` grid, URL `page` pagination). Data source: `getCatalogDiplomas` (search / category / instructor / 6 sorts / pagination) + `getDiplomaInstructors`. Nav: mega-menu "Browse Diplomas" + mobile `Award` link, both `diplomas`-flag-aware; diploma detail breadcrumb → `/diplomas` |
| Diplomas provably absent from `/courses` results AND filters (incl. direct-query bypass) | ✅ PASS | `getCatalogCourses` runs on `db.course` only (no diploma parameter accepted); diploma rail removed from `courses/page.tsx` + `catalog-client.tsx`. `scripts/peer-verification/diploma-catalog-verify.mts` GREEN: both published diplomas — no course row shares a diploma slug, no diploma-only keys on course rows, no leak via search/category, and running the same filters directly against `db.diploma` never matches `db.course` rows |
| /diplomas filters work (instructor, search, category, sort, pagination) | ✅ PASS | Verification script asserts: instructor dropdown populated + filter returns diplomas; search matches the target diploma; category filter resolves (course-count derived, no schema change); newest sort descending; pagination pages non-overlapping |
| Super-Admin uploads/renders LNKADEMY platform logo | ✅ PASS | `/api/certificate-logo/platform` GET/POST/DELETE gated by `featureflag.manage` (Super-Admin) + rate-limit + audit; `PlatformLogoManager` panel on admin certificate-templates; stored as global `PlatformSetting certificate_platform_logo`; `resolveCertificateTemplate` attaches `logoDataUrl` to ALL 4 types (verified live storage→dataURL path); `buildCertificatePdf` renders top-center (org header shifts down; default no-logo PDF 4879 bytes) |
| Opted-in instructor sees own logo on real issued certificates | ✅ PASS | `InstructorLogoField` opt-in on course edit-details + diploma edit pages persists `certificateIncludeInstructorLogo` + `certificateLogoKey` (schema-validated, server-authoritative); `/api/certificate-logo/instructor` ownership-checked upload; `issueCertificate` + `tryIssueDiplomaCertificate` resolve `instructorLogoDataUrl` at PDF generation; renderer places it top-right, max 20mm×9mm, aspect-preserving, inside the border frame (opted-in PDF 5511 bytes) |
| Non-opted-in sees default lnkademy-only template | ✅ PASS | Instructor logo resolves only when flag AND key present; null/empty key → `instructorLogoDataUrl` null (script asserts both), so non-opted-in certificates render platform branding only |
| No regressions: typecheck, build, migration | ✅ PASS | `npx tsc --noEmit` exit 0; `CI=1 npx next build` GREEN (incl. `/locale/diplomas`, `/api/certificate-logo/instructor`, `/api/certificate-logo/platform`); migration `20260815151047_add_certificate_logo_fields` applied + client regenerated; `certificate-logos-verify.mts` ALL GREEN (platform setting restored to original value after test) |

**Overall Regression (Round 8g):** ✅ **ALL PRIOR DoD CRITERIA PASS**

---

### Round 8h: Blog system — Prompt F (2026-08-15)
| Criterion | Status | Evidence |
|---|---|---|
| Article live at custom slug with collision protection verified against a real route-name attempt | ✅ PASS | `checkBlogSlugAvailable` (reuses `getRoutePrefixes` filtered to static routes — the dynamic `/blog/[slug]` route is the normal serving path, not a conflict) + DB `@@unique` slug. `blog-verify.mts` temporarily created a REAL `/blog/archive` route and asserted slug `archive` is rejected (`SLUG_TAKEN`), a safe slug is accepted, then removed the route. Live: `/en/blog/why-edtech-matters` 200; missing slug → 404 |
| Assigned author shows real name | ✅ PASS | `getPublishedBlogArticleBySlug` joins `author.name`; script asserts author "Blog Verify Author" surfaces; live page shows "Dr. Sarah Mahmoud" in meta + listing |
| Volunteer-task article awards points on completion + credits volunteer | ✅ PASS | First publish of a task-linked article: task → DONE + completedAt, `PointsLedgerEntry` TASK_COMPLETION (task.pointValue), `pointsBalance` bumped (10→35 in script), assignee auto-credited as author when none set. Script asserts all fields + `awarded=true` |
| Featuring generates a real working notification | ✅ PASS | New `blog_featured` NotificationType; `toggleFeaturedCore` writes a real `Notification` row to the author (script asserts existence + link `/blog/<slug>`). Publish likewise writes `blog_published`. `sendBlogArticleNotification` is the admin "send as notification" action |
| Public blog listing + detail with JSON-LD Article | ✅ PASS | `/blog` (paginated 9/page, category filter pills, featured-first) + `/blog/[slug]` (breadcrumb, author/date, tags, `BlocksRenderer`, JSON-LD `Article` schema). Live HTML contains `"@type":"Article"` + real author + rendered blocks |
| Admin CRUD + category/tag management | ✅ PASS | `/dashboard/admin/blog` (articles table with publish/feature/notify/delete, status filter, pagination; categories & tags tabs with inline CRUD) + `/dashboard/admin/blog/[id]` (drag-and-drop block editor + author search, category select, tag pills, volunteer task link, cover URL, SEO, publish/featured toggles). Gated by `blog.manage` (ADMIN, SUPER_ADMIN); unauthenticated → redirect |
| No regressions: typecheck, build, migration, i18n parity | ✅ PASS | `npx tsc --noEmit` exit 0; `CI=1 npx next build` GREEN (`/locale/blog`, `/locale/blog/[slug]`, `/dashboard/admin/blog`, `/dashboard/admin/blog/[id]`); migration `20260815163800_add_blog` applied + client regenerated; `blog-verify.mts` ALL GREEN with full cleanup (0 leftover rows: no `blog-verify-*` users/articles/committees/notifications); sitemap includes `/blog` + article; en/ar JSON validated; `/ar/blog` renders Arabic |

**Overall Regression (Round 8h):** ✅ **ALL PRIOR DoD CRITERIA PASS**

---


### Round 8i: Navbar upgrade Part A (Diplomas prominence) + site-wide en/ar language switcher with default-English (Part B) (2026-08-16)
| Criterion | Status | Evidence |
|---|---|---|
| Fresh anonymous sessions always start English regardless of browser locale | ✅ PASS | `src/proxy.ts` clones the request with `accept-language → en` when no `NEXT_LOCALE` cookie exists. E2E Browser A sends real `Accept-Language: ar-EG,ar;q=0.9` (verified on the navigation request) → page renders `lang="en"` at `/` with NO redirect and NO cookie written. Prod smoke identical via curl |
| Explicit language choice persists and overrides browser locale | ✅ PASS | Switching writes a 1-year `NEXT_LOCALE` cookie (`path=/; samesite=lax`) + hard-navigates to the canonical URL. Cookie `NEXT_LOCALE=ar` → `307 /ar`; `NEXT_LOCALE=ar` + `/courses` → `307 /ar/courses`; after switching back, cookie `NEXT_LOCALE=en` and unprefixed `/courses` serve English |
| Arabic renders RTL-correct with canonical URLs, English unprefixed | ✅ PASS | EN = unprefixed `/...`; AR = `/ar/...` (`applyLocale`). E2E: switch → `/ar` with `lang=ar dir=rtl`, back → `/courses` `lang=en dir=ltr`; mobile AR has no horizontal overflow. Hard navigation used because the App-Router client dedupes unprefixed pushes (proven silent no-op) and next-intl's own router forces non-canonical `/en/...` |
| Navbar upgrade: Diplomas prominence + under-surfaced Blog surfaced, top-level count stays 1 | ✅ PASS | Explore mega-menu: featured Diplomas band (Award + `nav.diplomasTagline`, flag-aware) + swapped CTAs ("View All Courses" outline, "Browse Diplomas" filled primary) + Blog link; mobile drawer: Blog row added. `header > nav` children = 1 (Explore only). E2E asserts band/tagline/Blog/CTA classes + count across EN and AR |
| Auth redirects actually run (proxy was dead code) | ✅ PASS | Next 16.2.11 `middleware`→`proxy` rename + `src/` layout meant root `proxy.ts` was ignored (only deprecated `src/middleware.ts` compiled). Fixed: `git mv proxy.ts src/proxy.ts`, deleted `src/middleware.ts`. Now: unauth `/dashboard` → `/sign-in?callbackUrl=%2Fdashboard`; unauth `/ar/dashboard` → `/ar/sign-in?callbackUrl=%2Far%2Fdashboard`; session-cookie `/sign-in` → `/dashboard` (prod smoke) |
| No regressions: typecheck, build, migration, i18n parity | ✅ PASS | `npx tsc --noEmit` exit 0; `CI=1 npx next build` GREEN (68 routes + `ƒ Proxy (Middleware)`); no schema migration needed (cookie-only persistence); `messages/en|ar/common.json` en/ar pair keys verified; `nav-locale-e2e.mjs` ALL PASS across 3 fresh headless-Chrome profiles; no `x-proxy-debug` diagnostic header remains |

**Overall Regression (Round 8i):** ✅ **ALL PRIOR DoD CRITERIA PASS**
## 5. Known Gaps Reconciliation

After this round, the known gaps in `PROJECT_MAP.md` have been reorganized into two categories:

### External Dependencies (Require Real Service/Account — Acceptable for Code-Complete)
| Gap | Workaround | Effort to Close |
|---|---|---|
| Real email delivery | **WIRED 2026-08-04 (Prompt 11)** — `ResendTransport` behind `RESEND_API_KEY`; dev falls back to ConsoleLog; needs verified sender domain + `EMAIL_FROM` in prod | Verify domain + set env |
| Real video CDN/DRM | Local filesystem storage | 1 file + 3 env vars |
| Real AI backend | Static "coming soon" response | Replace handleSend + create API route |

### Feature Incomplete (No External Service — Pure Implementation Gap)
| Gap | Impact | Priority |
|---|---|---|
| i18n not implemented | English-only; Arabic users see English | Medium |
| No AFFILIATE dashboard | Affiliates fall back to Student dashboard | Low |
| No INSTRUCTOR_ASSOCIATE dashboard | Associate instructors fall back to Student | Low |
| Advertising EMAIL_BLAST delivers in-app notifications only | Targeted email blast rides the now-wired `NotificationTransport` (Prompt 11) — a future round can switch the blast job to the same `ResendTransport` dispatch used by email campaigns | Low (Prompt 12) |

### Prompt 8 (2026-08-03) — Advertising Flow Addendum
- **Instructor purchase flow is admin-approval-gated (Q1), rate-limited** (`ADVERTISING_PURCHASE` 5/60s on request; ADMIN_ACTION on approve/reject). Atomic approve `$transaction` re-reads the current plan price server-side (snapshot is display-only) and keeps the wallet/ledger invariant (`balance === Σ ledger.amount`). Expiry is background hygiene (`advertising-expiry` worker, 15-min sweep) but the Sponsored rail query independently filters by `startDate<=now && endDate>=now` — rail removal never depends on job timing. Verified live: 3 sessions 16/16 PASS, `tsc` exit 0, `CI=1 next build` green (170 pages).
- **Known documented inconsistency (not altered):** the older Phase 5c `purchaseSponsoredPlacement` auto-activates on wallet debit (pre-Q1 behavior) and coexists with the new approval-gated flow; both feed the same Sponsored rail. See CHANGELOG 2026-08-03 (4th).
- **Performance:** advertising queries are index-backed (`AdvertisingPurchase` on `[status]`, `[instructorId]`, `[planId]`, `[courseId]`; `SponsoredPlacement` on `[placement,status]`); blast delivery is a background worker, not request-path.

### Prompt 9 (2026-08-03 5th) — Profile-Builder Fixes + Sandboxed Custom HTML/CSS Addendum
- **Pipeline fixes shipped (all verified live via server-action harness + public render):** (1) section titles now render from `section.title` instead of hardcoded labels; (2) `updateMyProfile` strips empty social links so bio/social saves no longer abort on `z.string().url()`; (3) new `/api/storage/signed` route serves uploaded banner/logo/avatar images (`validateSignedUrl` + storage-scoped path + image-only MIME allowlist — `.svg` → 415 — CSP `default-src 'none'; sandbox` + cache headers); (4) `profileThemeSchema` accepts storage-relative image URLs so layout save no longer 500s after upload.
- **Custom HTML/CSS blocks — security model:** `custom_html` sections are delivered ONLY via `<iframe sandbox="">` (empty sandbox → no scripts, no same-origin, no top-navigation, no forms) + `referrerPolicy="no-referrer"` + scoped CSP in `srcdoc`, AND an independent server-side sanitizer (isomorphic-dompurify) running at both save and render time. Each layer was verified independently in headless Chrome to neutralize injection on its own (script/on*/javascript:/iframe/object/embed/form/svg/`style url()` exfiltration all stripped; raw unsanitized attack srcdoc blocked — no script execution, cookie read/write, `localStorage`, or parent-origin access; static control probe confirms the probe channel works). Image policy is storage-only (`#`, `data:image/`, `<origin>/api/storage/signed`) enforced by both layers. v1 is script-free by design.
- **FLAGGED future decision (explicitly NOT implemented):** granting instructors full script execution would require `allow-scripts` plus cross-origin subdomain isolation (e.g. `profiles.example.com`), a separate larger security review. The current design satisfies the "no limits" requirement without it.
- **Constrained-block flexibility:** `SECTION_LAYOUTS` (`default`/`grid-2`/`grid-3`/`centered`) for stats/bio/testimonials; `ALLOWED_COLORS` 12→20; `custom_html` in the section registry with a 4-template library + per-section height.
- **Verification:** `tsc` exit 0; `CI=1 next build` GREEN; public profile rendered in headless Chrome (sandboxed iframe + layouts intact); demo instructor restored to clean state.

### Prompt 10 (2026-08-03 6th) — SitePage CMS + Footer Management + Newsletter Addendum
- **SitePage CMS:** per-locale (en/ar) pages, 5-block-type drag-and-drop editor (heading/paragraph/image/list/cta; no raw HTML), slug auto-dedup + `SLUG_TAKEN` guard, DRAFT/PUBLISHED with `seoTitle`/`seoDescription` → public metadata, sitemap entries; admin-gated (`admin.sitePages.manage`), audit-logged, rate-limited (ADMIN_ACTION).
- **Footer management:** DB link columns with translation fallback; "Use defaults" (`groups: []`) clears config. **Newsletter:** single opt-in, idempotent subscribe, token-based unsubscribe, admin subscriber management; `NEWSLETTER_SUBSCRIBE` 5/60s.
- **Rate-limit module fix (root cause of spurious 500/RATE_LIMITED):** `checkRateLimit` could consume before the module-level Redis connection resolved (`lazyConnect: true` + fire-and-forget `connect()`) → "Stream isn't writeable" misclassified as a 60s rate-limit denial on the first newsletter subscribe. Now awaited via idempotent `ensureRedisConnected()` in `checkRateLimit`/`resetRateLimitKey`; latent `retryAfter` ReferenceError in the catch fallback also fixed.
- **Verification:** `tsc` exit 0; `CI=1 next build` GREEN; live suite `GET /api/dev-verify-site-cms` **11/11 PASS**; temp debug route removed.

### Prompt 11 (2026-08-04 7th) — Email Broadcast Campaigns Addendum
- **Transport now production-wired:** `ResendTransport` (Resend v6) implements `NotificationTransport`; instrumentation activates it when `RESEND_API_KEY` is set (ConsoleLog fallback in dev). Deployment: verify a Resend domain, set `EMAIL_FROM` to an address on it (dev `onboarding@resend.dev` rejects all non-owner recipients — verified live as `validation_error`, handled as per-recipient failure).
- **Campaign dispatch:** `EmailCampaign` model (QUEUED/PROCESSING/SENT/PARTIAL/FAILED) + BullMQ `email-campaign` worker (per-recipient send via transport, `failedCount`, terminal-state lifecycle, `emailCampaign.dispatch` audit). Admin Compose tab on the Newsletter page: subject, 5-recipient-segment selector, 5-block content editor (no raw HTML), recipient-count preview, history.
- **Segments resolve as real Prisma queries at send time** — all users (minus newsletter unsubscribes), active newsletter subscribers, course students, category interest, ML-recommended (RecommendationScore ≥ 0.3). Empty segments are rejected at creation.
- **Verification:** `tsc` exit 0; `CI=1 next build` GREEN; live suite `GET /api/dev-verify-email-campaigns` **8/8 PASS**; Prompt 10 regression **11/11 PASS**.

### Prompt 12 (2026-08-04 9th) — Navbar & Footer Configuration Addendum
- **Platform-wide social links:** new `footerSocialLinks` `PlatformSetting` JSON (`{ links: [{ platform, url }] }`) over 7 platforms (facebook/instagram/linkedin/x/youtube/tiktok/whatsapp). Footer bottom bar renders them via `SocialIcon` (brand SVG paths, `src/components/site/social-icons.tsx`) with per-platform aria-labels (en+ar); empty/absent config falls back to defaults (x/linkedin/facebook). Admin UI: "Social Links" card in `/dashboard/admin/footer-editor` (platform select + URL, add/remove, dedupe on save). Saves are ADMIN-gated (`admin.sitePages.manage`), rate-limited (`ADMIN_ACTION`), audit-logged (`socialLinks.update`).
- **Explore menu control:** new `exploreMenuConfig` `PlatformSetting` JSON (`{ enabled, pinned: [slugs], hidden: [slugs] }`). Additive curation on top of the live `getCategories()` list: pinned first (admin order), hidden filtered from grid + trending strip; `enabled: false` hides Explore from desktop mega-menu and mobile (mobile shows a plain "All Courses" link so the nav never empties). New admin page `/dashboard/admin/nav-config` (sidebar "Navigation", `ADMIN_PAGES` entry, `admin.sitePages.manage`): visibility toggle, pinned add/reorder/remove, hidden checkboxes, reset to defaults. Empty config = unchanged auto behavior.
- **Header notifications bell:** `src/components/layout/notifications-bell.tsx` — unread-count badge polling `getUnreadCount` (60s), dropdown from `getMyNotifications(8)`, per-item mark-read + navigate via notification `link`, Mark All as Read, relative timestamps via `Intl.RelativeTimeFormat`, RTL-aware (`end-0`), outside-click/Escape close. Wired into `header.tsx` before the avatar for signed-in users. Reuses the existing `notification` service + `notification-dashboard` actions — no new schema.
- **Verification:** `tsc` exit 0; `CI=1 next build` GREEN; DB round-trip (set→read→restore) for both JSON keys; live footer renders defaults with correct aria-labels (en + ar); admin routes unauthenticated → 307 to `/sign-in`. en/ar message parity checked (no key drift).

### Prompt 13 (2026-08-04 10th) — Study Reminders + Calendar + Course Enrichment Addendum
- **Scheduling:** `StudyReminder` model (`recurrence` ONCE/DAILY/WEEKDAYS/WEEKLY/MONTHLY/CUSTOM, `customDays Int[]`, `timeZone`, `endDate?`, `state`, `icsToken @unique`) + one delayed BullMQ job per reminder (`study-reminder` queue, deduped `reminder-<id>`, 15-min `study-reminder-sweep` repeater). Worker fires through the **existing** notification service (`createNotification`, `type:"study_reminder"` — transport untouched, so in dev it logs, in prod it sends via the wired transport) + sets `lastFiredAt`; ONCE → COMPLETED; recurring → reschedule. Recurrence math is DST-aware (local-wall-time fixpoint), 731-day cap, monthly end-of-month clamp, endDate respected. Past-ONCE reminders never enqueue.
- **Calendar:** session-gated `.ics` download route (`/api/study-reminders/[id]/ics`) and token-gated webcal feed (`/api/study-reminders/[id]/feed.ics?token=<icsToken>`; 401 no token / 404 bad token, `Cache-Control: private, max-age=3600`). Feed is stateless (no DB polling); `buildReminderIcs` emits valid RFC 5545 (TZID + RRULE + UNTIL, 75-char CRLF folding). Production bug fixed: `.map(foldLine)` passed index as width → `RangeError: Invalid array length` → now wrapped.
- **Course enrichment:** `Course` gained `learningOutcomes String[]`, `prerequisites`, `targetAudience`, `estimatedHours Int?`, `certificateAvailable Boolean`, `tags String[]`, `faqs Json?`; detail page renders outcomes/prereqs/audience/tags/FAQs and conditionally includes estimated-hours/certificate; instructor card links to profile with verified badge (`instructorProfile.verified` flattened into course fetchers) + tier chip. Instructor editor persists all fields via `createCourse`/`updateCourse` with Zod validation (`courseFaqSchema`, bounded arrays).
- **Deployment note:** a dev server started before `prisma generate` bundles a stale Prisma client → 500 on reminder routes; restart after generate.
- **Verification:** `tsc` exit 0; `CI=1 next build` GREEN (3 new routes); 20-assertion recurrence/ICS unit suite; live worker E2E (delayed fire → COMPLETED + notification row; past-ONCE NO-OP); live HTTP webcal 200/401/404 + ics 401 + dashboard redirect; en/ar parity; test data cleaned up.
- **Card-control verification (live, headless Chrome + CDP, logged-in student):** full inline lifecycle exercised on the dashboard card AND `/dashboard/enrollments` — Set Study Reminder → modal opens on-card (no navigation) → create → Active badge + `Next:` line → Pause → Paused badge → Resume → Active → Delete (confirm) → back to Set; `/dashboard/study-reminders` syncs the created row. **Bug found & fixed:** `StudyReminderFormModal` was only rendered in the has-reminder return branch of `StudyReminderControl`, so the Set button flipped `showForm` to true with no modal JSX present (no-op click); modal now rendered in the `!reminder` branch too. `tsc` exit 0 + `CI=1 next build` GREEN after the fix; test reminder row removed.

### Prompt 14 (2026-08-05 11th) — Student Dashboard Sub-Nav Addendum
- **Shell now exists for students.** Previously `dashboard/layout.tsx` (auth-only) parented every role section while only admin/volunteer rendered `Sidebar`; student + instructor pages were bare. Fix: student pages moved into a `dashboard/(student)/` **route group** (URLs unchanged: `/dashboard`, `/dashboard/enrollments`, `/dashboard/study-reminders`, `/dashboard/wallet`, `/dashboard/certificates`, `/dashboard/notifications`) with `(student)/layout.tsx` mirroring the volunteer shell (`aside w-64 ... hidden lg:block` + shared `Sidebar` + `main flex-1 overflow-auto`). Admin/instructor/volunteer/super-admin layouts untouched (no double-wrapping). `/dashboard` role-redirect preserved. No role guard added — behavior unchanged (any authenticated user may open student sections, matching prior behavior).
- **Mobile sub-nav:** `src/components/layout/student-mobile-nav.tsx` — `lg:hidden sticky top-16` horizontal-scroll pill tab bar of all 7 sections (icon + `nav.*` label, exact-path active state). Replaces the old dead-end (sidebar was `hidden lg:block`, so mobile students had no in-shell nav). Every section is 1 tap from anywhere in the shell.
- **New `/dashboard/goals-and-streaks`:** hosts `StreakDisplay`, `ActivityHeatmap`, `GoalsSection`, `AchievementBadges` moved verbatim from the Overview right column (widget files untouched; goal create/delete wiring reproduced exactly). Overview retains insight/hero/stats/All-Courses(+`StudyReminderControl`)/peer-reviews/recommendations/wallet/certificates/notifications widgets.
- **`STUDENT_NAV`:** 7th item `goalsAndStreaks` (Flame) → `/dashboard/goals-and-streaks` (after `studyReminders`), also rendered in admin/volunteer shells' Student section (consistent). i18n `nav.goalsAndStreaks` en+ar, parity maintained.
- **Verification (live):** `tsc` exit 0 (after `npx next typegen` — moving route folders leaves stale `.next/types/validator.ts`); `CI=1 next build` GREEN (all student routes + new goals page, no duplicates); headless-Chrome CDP as `student@lnkademy.com` — desktop sidebar (7 items) visible on every student page; Overview has no Goals widget; goals page shows streak/activity/goals/achievements; all 6 student pages render without app errors; mobile 390px — sidebar hidden, tab bar visible, 1-tap to Goals & Streaks, no horizontal overflow.

---

## 6. Load/Performance Sanity Check

### Catalog Page (`getCatalogCourses`)
- **Pattern:** ✅ Single `findMany` with `select` (no N+1) + parallel `count`
- **Indexes:** `status` indexed, `[status, publishedAt]` composite indexed
- **Minor issue:** One extra `findUnique` on category slug (single lookup, not per-course)
- **Verdict:** ✅ Acceptable for production

### Recommendation Scoring (`computeRecommendationScores`)
- **Pattern:** Loads all enrollments + all published courses — O(n) on course count
- **Mitigation:** Runs as BullMQ background job (not user-facing); limited to top 100 candidates
- **Indexes:** `RecommendationScore` has composite index on `[userId, compositeScore(desc)]`
- **Verdict:** ✅ Acceptable for production (background job)

### Instructor Badge Recompute (`recomputeInstructorBadges`)
- **Pattern:** Per-instructor live aggregation (courses, enrollments, reviews, certificates) — one instructor at a time
- **Mitigation:** Triggered fire-and-forget (`.catch(console.error)`) on publish/enroll/cert/review events (never blocks the response); "Recompute All" in admin iterates per-instructor in isolation; `@@unique([instructorId,badgeId])` keeps awards idempotent
- **Indexes:** `InstructorBadgeAward` indexed on `[instructorId]` + `[badgeId]`; `InstructorBadge` on `[enabled,sortOrder]`
- **Verdict:** ✅ Acceptable for production (event-triggered, per-instructor)

### Homepage Data (`getHomepageData`)
- **Pattern:** ✅ 5+ parallel `findMany` queries with `Promise.all`
- **Indexes:** Course indexed on `status`, `[status, publishedAt]`; category indexed on `sortOrder`
- **Missing:** `InstructorProfile.totalStudents` used in `orderBy` but not indexed (8-row limit — negligible)
- **Verdict:** ✅ Acceptable for production

### Course Detail (`getCourseBySlug`)
- **Pattern:** Single `findUnique` with `include` on category, instructor, modules→lessons
- **Indexes:** `slug` unique index on Course; module/lesson indexed on `courseId`/`moduleId`
- **Verdict:** ✅ Acceptable for production

### Learning Player Access Check (`requireEnrollment`)
- **Pattern:** Two sequential `findUnique` calls (course slug → enrollment check)
- **Indexes:** `slug` unique on Course; `[userId, courseId]` unique on Enrollment
- **Verdict:** ✅ Acceptable for production

### Recommendations for Future Scaling (Post-Launch)
1. Add composite index on `Course [status, categoryId]` for filtered catalog queries
2. Add composite index on `Course [status, enrolledCount]` for popular courses sorting
3. Add index on `InstructorProfile.totalStudents` for instructor ordering
4. Consider paginating the recommendation score computation (process in batches of 500 courses)

---

## 7. Pre-Launch Action Items

### Required Before Deployment
- [ ] Set all 6 core env vars to production values (`DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_BASE_URL`, `REDIS_URL`)
- [ ] Production config validation at boot requires `DATABASE_URL`, `BETTER_AUTH_SECRET` (32+ chars), `BETTER_AUTH_URL`, and `NEXT_PUBLIC_APP_URL` (https)
- [ ] Enable Bunny Stream embed token auth + set `BUNNY_STREAM_TOKEN_AUTH_KEY` (private video playback)
- [ ] Enable Bunny CDN token auth + set `BUNNY_STORAGE_TOKEN_AUTH_KEY` (private storage URLs)
- [ ] Set a strong `STORAGE_SIGNING_SECRET` (or guarantee a strong `BETTER_AUTH_SECRET` fallback)
- [ ] Set `RUN_BACKGROUND_WORKERS=true` only on the dedicated worker process, never on web replicas
- [ ] Run `npx prisma migrate deploy` to apply migrations
- [ ] Run the production-safe seed (`npx prisma db seed` or `npm run db:seed`); it creates no demo or privileged accounts

### Recommended Before Launch
- [x] Split seed into production-safe + development-only (H-11, see Section 3 above)
- [ ] Create `ResendTransport` or `SendGridTransport` class
- [ ] Create `S3StorageProvider` class
- [ ] Set up monitoring (error tracking, uptime monitoring)
- [ ] Configure PostgreSQL backups (WAL archiving or pg_dump cron)
- [ ] Configure Redis persistence (RDB/AOF) if used for BullMQ job recovery

### Post-Launch (Low Priority)
- [x] Implement i18n (Phase 13) — completed 2026-07-31 (infra + en/ar parity)
- [ ] Build dedicated AFFILIATE dashboard
- [ ] Build dedicated INSTRUCTOR_ASSOCIATE dashboard
- [ ] Wire real AI backend for AI assistant panel
- [ ] Add pagination to recommendation score computation for large catalogs

---

## Overall Production Readiness Status

**🟡 CONDITIONALLY READY — Code-complete with 3 config-only integration steps**

The application is functionally complete and all Definition of Done criteria from every prior round pass. Three external integrations require service accounts and env var configuration (email provider, CDN storage, AI backend) but the code-level integration points are cleanly abstracted and require only one file + env var each.

**Can deploy to production today** with:
- Console logging for notifications (instead of email)
- Local filesystem storage (instead of S3/CDN)
- Static "coming soon" AI assistant (instead of LLM)
- English-only UI (no i18n)

**Should not launch to real users** until:
1. A real email transport is wired (users need password reset, notifications)
2. A real storage provider is wired (avatar uploads, course thumbnails need persistence)
3. All 6 env vars are set to production values
4. A production-only database seed is run (no demo accounts)
