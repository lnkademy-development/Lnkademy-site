# LNKADEMY — TODO.md
**Last updated:** 2026-09-01 (Instructor Hub architectural rework — always-open programs, core/additional roadmap, ML standing bonus)

---

## Instructor Hub architectural rework (always-open programs + core/additional roadmap) (2026-09-01) — COMPLETE

- [x] **`LearningProgram.isCore` schema** — added `Boolean @default(true)` (core = roadmap; additional = optional); applied via direct SQL on :5433 + `prisma format` + `prisma generate`.
- [x] **Always-open unlock engine** — replaced track lock/unlock with `programAvailability(status)` (`available`=PUBLISHED, `comingSoon`=DRAFT/ARCHIVED); **no `locked` state** anywhere. `getInstructorHubLanding`/`getLearningProgram`/`requireLessonAccess` updated (only PUBLISHED gating + admin preview + exempt-skip kept); removed `LOCKED` result.
- [x] **Roadmap + tags on Hub landing** — available programs numbered by `sortOrder` with `Core`/`Additional` badges; **Locked section removed**; Coming Soon = admin-disabled, still tagged.
- [x] **Additional-program bonus / weighting** — `getAdditionalProgramBonusMap` (counts completed `!isCore` programs); `getInstructorStandingScoreMap` adds 0.05/program (cap 0.2) → more `standingWeight` visibility in `recommendation.ts`; journey `hubAdditionalBonus` milestone + `summary.hubAdditionalCompleted`.
- [x] **Admin panels** — Core/Additional tag selector on new/edit; tag badge in list; `sortOrder` relabeled "Roadmap step" + hint; status labels updated.
- [x] **Dashboard quick cards** — `getInstructorHubSnapshot` `nextProgram` only for available+started programs; disabled (coming-soon) programs get no dashboard card.
- [x] **i18n (en/ar)** — `instructorHub.tagCore/tagAdditional`; `instructorHubAdmin.fieldTag/fieldTagHint/tagCore/tagAdditional/fieldSortOrderHint` + updated `publishHint/lock/lockHint/status_*`.
- [x] **Verified** — tsc exit 0; `CI=1 next build` GREEN (Compiled successfully, exit 0); en/ar JSON valid.

### Remaining rework scope (tracked, not yet implemented)
- (12) Full-scope integration tests + any remaining memory-file/arch note touch-ups (ongoing).

---

## Instructor Hub rework Group 2 (message thread) + Group 4 (provider applications) (2026-09-01) — COMPLETE

- [x] **Message-thread schema** — `ServiceRequestMessage` + `ServiceRequestMessageSender` enum; relations on `ServiceRequest`/`User`; applied via direct SQL + `prisma generate`.
- [x] **Message actions** — `requireRequestThreadAccess`, `listServiceRequestMessages`, `sendServiceRequestMessage` (audit `hub.service.request.message.send`).
- [x] **Instructor requests page thread UI** — collapsible thread, mine/team bubbles, composer + reload.
- [x] **Admin service-requests rewrite** — removed route/poll/deep-link/handoff/admin-note UI (and the nesting bug); simplified Review→Send to provider→Mark done + generic status transition + admin message thread + change-log timeline.
- [x] **Provider application schema** — `ProviderApplication` + `ProviderApplicationStatus` enum (PENDING/APPROVED/REJECTED), applicant fields + reviewer/partner relationship; applied via direct SQL + generate.
- [x] **Provider application actions** (`src/actions/provider-application.ts`) — `applyAsProvider` (logged-in via new `provider.apply` permission; blocks duplicate), `getMyProviderApplication`, `listProviderApplications`, `reviewProviderApplication` (approve → auto-create MANUAL PartnerProfile + matched offers; audit `hub.provider.apply/approve/reject`; applicant notifications).
- [x] **Pages** — `(public)/apply/provider` (logged-in apply form + pending/approved/success/error states), `admin/provider-applications` (review + approve with partner-name override / reject with reason).
- [x] **Entry points** — footer `applyProvider` link; admin nav `provider-applications`.
- [x] **Permissions** — `provider.apply` permission added.
- [x] **i18n (en/ar)** — `partnerAdmin.requests` thread keys (`threadTitle/threadLoading/threadEmpty/threadPlaceholder/threadSend/threadYou/threadInstructor`, `sendToProvider`, `markDone`); `applyProvider.*`; `dashboard.admin.providerApps.*`; footer `applyProvider`.
- [x] **Verified** — tsc 0, `CI=1 next build` GREEN, JSON valid, dev :3000 `/apply/provider` 200 translated, `/admin/provider-applications` renders (auth banner without admin cookie), dev log clean.

### Remaining rework scope (tracked, not yet implemented)
- (12) Scope + testing + memory-file updates (ongoing).

---

## Instructor Hub rework Group 1 + admin cleanups (2026-09-01) — COMPLETE

- [x] **Marketplace EGP-only pricing** — removed `$`/`pricingInfo` free-text pill; "from {price} EGP" (min of partner offer + catalog cost) or "Pricing on request" when unset.
- [x] **Removed optional message box** — deleted message textarea from services page; free-form `message` no longer collected (drop the action param in a follow-up cleanup if unused).
- [x] **Mandatory request forms** — request blocked client+server until admin configures ≥1 form field (`NO_FORM_CONFIGURED`); required fields enforced client+server.
- [x] **Filters bar** — provider / min rating / max price / sort (rating, newest, price asc/desc) work client-side over loaded list.
- [x] **Hub assistant → preselected navigation** — one-click request card links to `/dashboard/instructor/hub/services?type=…` instead of creating a request directly.
- [x] **Deleted integration test** (admin partner-services) + **forced MANUAL** — removed test button/result/imports; mode selector + API endpoint/secret fields removed; always saves `integrationMode: "MANUAL"`.
- [x] **Service questions always required** (admin service-types) — `saveServiceTypeFormFields` persists `required: true`; editor shows disabled "Required (always)" toggle.
- [x] **Provider logo on marketplace + more-details popup** — `ServiceWithFormFields.partners[]` += `logoUrl/bio/websiteUrl/averageTurnaroundDays/slaText/portfolio`; partner cards show logo; every service card gets a "More details" modal (description, delivery, rating, partner tabs, bio/portfolio/website/SLA).
- [x] **i18n (en/ar)** — `instructorHub.services.pricingOnRequest/noFormConfigured/requiredFieldsHint/filters.*/moreDetails/partnerRating/Price/Delivery/Sla/Website/portfolio`.
- [x] **Verified** — tsc 0, `CI=1 next build` GREEN, JSON valid, dev server on :3000, services page 200 no dev-log errors.

### Remaining rework scope (tracked, not yet implemented)
- (G2) `ServiceRequestMessage` + `ProviderApplication` schema + admin service-requests simplify (Review→Send→Done) with admin↔instructor message/reply thread.
- (G2) Instructor requests page: message/reply thread UI.
- (G4) Public provider "apply as provider" page (logged-in) + admin review/approve → auto-create MANUAL PartnerProfile/offers.
- (12) Scope + testing + memory-file updates (ongoing).

---

## Instructor Hub rework Item 7 — Admin Partner Services MANUAL management (2026-08-31) — COMPLETE

- [x] **Schema (additive, direct SQL + prisma generate/format)** — `PartnerServiceOffer` += `cost/description/deliveryNote`; `PartnerProfile` += `bio/keywords/portfolio`. Verified live.
- [x] **Validations** — `partnerProfileSchema` += `bio/keywords/portfolio`; new `partnerOfferSchema`.
- [x] **Admin actions** — `AdminPartnerView`/`listPartners` += bio/keywords/portfolio, offer cost/desc/delivery/requestCount, real overall rating; new `getPartnerOffersForEdit` (all catalog services + per-partner mapping + request counts) and `savePartnerOffers` (upsert/update per-offer cost/desc/delivery/sortOrder/active, audit). create/update persist new profile fields.
- [x] **Marketplace reads + charging** — `getHubServicesWithFormFields` exposes per-partner `price` (offer.cost ?? service.cost) + deliveryNote; `requestHubServiceWithFields` validates partner+offer active and charges the offer-specific cost (never trusts client price). Services page shows per-partner price, "from {price}" badge, per-partner pay/insufficient messages.
- [x] **Admin UI** — profile form += bio/keywords/portfolio; per-partner **Services editor** modal (assign catalog services + per-offer EGP price/desc/delivery); partner cards show rating + offer price chips + keywords.
- [x] **i18n (en/ar)** — `partnerAdmin.fieldBio/fieldKeywords/fieldPortfolio/manageServices/offersEditorTitle/offer*`; `instructorHub.services.fromPrice/requestAndPay/insufficientBalance`.
- [x] **Verified** — tsc 0, `CI=1 next build` GREEN, live DB smoke (offer cost read/write; marketplace resolves ProCut→Video Editing=250; getPartnerOffersForEdit rows correct), admin + marketplace pages 200 no dev-log errors, JSON valid en/ar.

### Remaining rework scope (tracked, not yet implemented)
- (2) Hub layout polish beyond the new card.
- (5) Full request workflow Requested→Under Review→Lnkademy Response→Instructor Reply→Task/Service Sent→Completed (instructor reply + admin service/task send).
- (6) Admin `hub-assistant` support intents on real system data.
- (9) `admin/service-requests` payment workflow (never charge on message; reuse wallet/payment).
- (10) Strict server-side authz hardening (never trust client instructor IDs/prices/payment/ownership/ratings; prefer disable/archive).
- (11) Full en/ar localization audit.
- (12) Scope + testing + memory-file updates (ongoing).

---

## Instructor Hub rework Phase 0 — bugs + quick wins (2026-08-31) — COMPLETE

First tranche of the Instructor Hub rework (12-part scope): fixed the `INSUFFICIENT_PATH` translation bug, removed the "Exempt Path — Tools & Networks" learning program from Instructor+Admin dashboards (data preserved), and added a "Nearby Recording Places" card to the instructor hub landing. Read-only query filters + UI/i18n changes; NO database/schema/seed writes.

- [x] **`INSUFFICIENT_PATH` fix** — `partnerAdmin.requests` is an OBJECT in `messages/{en,ar}/common.json`; `dashboard/admin/partner-services/page.tsx:254` and `dashboard/admin/service-types/page.tsx:304` called `t("requests")` on the base `partnerAdmin` namespace → threw `INSUFFICIENT_PATH: Message at partnerAdmin.requests resolved to object`. Added scalar `partnerAdmin.requestsLabel` (requests/طلبات) in both languages; both call sites now use `t("requestsLabel")`. Audited base-`partnerAdmin` object-key calls — the only remaining `t("requests")` (`admin/instructor-hub/page.tsx:255`) is on `hubOverviewAdmin.requests` which is a scalar string (safe).
- [x] **Exempt Path removal (data preserved)** — added read-only `where: { track: { not: "EXEMPT" } }` to `getInstructorHubLanding`, `getAdminHubPrograms` (learning-center.ts), `getHubStats` program count + `getProgramCompletionStats` (hub-stats.ts), `rawCounts.programs` (actions/hub-stats.ts), and instructor-journey `programCatalog`. Dashboards now show ONLY Foundations (BEGINNER) + Advanced (ADVANCED) side-by-side, both DRAFT/disabled. Unlock semantics unchanged (Advanced→Foundations available; Foundations→Advanced locked until complete). Verified live DB: exactly 2 non-EXEMPT programs.
- [x] **Nearby Recording Places card** — `dashboard/instructor/hub/page.tsx` shows a third card linking to `/dashboard/instructor/hub/nearby-places`, gated by existing `isRecordingPlacesEnabled()`; added `instructorHub.nearbyPlacesTitle`/`nearbyPlacesDesc` (en+ar); grid `md:grid-cols-2 xl:grid-cols-3`. Nearby-places route/nav/admin already exist.
- [x] **Verified** — `tsc --noEmit` 0; `CI=1 next build` GREEN; i18n en/ar balanced; live dev hub 200 with new card, no Exempt Path.

---

## Instructor Dashboard — Decimal serialization fix + collapsible/ranked UI (2026-09-02) — COMPLETE

- [x] **Root cause of RSC warning** — `getInstructorEarnings()` (src/actions/instructor.ts) leaked the whole `WalletLedgerEntry` via `{ ...e, amount: Number(e.amount) }`, so `balanceAfter: Decimal` (+ reference fields) crossed the server→client Flight boundary, producing repeated "Only plain objects can be passed to Client Components… Decimal objects are not supported."
- [x] **Fix at the correct boundary** — `getInstructorEarnings` now shapes `ledgerEntries` to `{ id, amount:Number, type, description, createdAt }` and `payoutRequests` to `{ id, amount:Number, status, paymentMethod, createdAt }`, passing them through the existing `serializeDecimal` util (`src/lib/utils.ts`). Also hardened `getInstructorAnalytics()` + `getInstructorDashboardSummary()` returns with `serializeDecimal` (idempotent; Dates pass through). Result: 0 Decimal leakage, only UI-needed fields exposed (satisfies security requirement).
- [x] **Client cleanup** — removed the redundant `price`/`totalEarnings` re-conversion in `/dashboard/instructor` page (server already returns plain numbers).
- [x] **Financial safety** — no changes to wallet/earnings/ledger calculations, DB schema, or migrations; all monetary values still `Number`-converted identically to before.
- [x] **Manage Courses collapsible** — collapsed by default; header toggle (icon + count badge + chevron, `aria-expanded`); `View All Courses` stays visible; all actions (Manage, Advertise, Create New, status/students/rating/revenue) preserved in expanded state.
- [x] **Course Performance ranked BEST→WORST** — deterministic comparator over real data: `liveEnrollmentCount` desc → `averageRating` desc → `reviewCount` desc → `title` asc tiebreak; renders rank badges (1..5).
- [x] **General UX** — consistent collapsible card structure, `rounded-2xl` header rows, chevron affordances, preserved responsive grid.
- [x] **Verified** — `tsc --noEmit` 0; fresh dev-log loads of `/dashboard/instructor` + `/dashboard/instructor/earnings` both 200 with **0** "Decimal objects are not supported" and 0 errors; both `getInstructorEarnings` consumers work.

---

## Instructor Feature Flags — full enforcement (2026-08-30) — COMPLETE

- [x] **Registry** — `instructor_referral` + `instructor_assistants` added to `FEATURE_FLAGS` in `src/lib/services/feature-flags.ts` (default ON, seeded); both toggleable at `/dashboard/admin/feature-flags`.
- [x] **Admin page** — per-flag enabled/off pill badge (emerald/red) on the feature-flags page; existing Super-Admin `featureflag.manage` toggle unchanged.
- [x] **Server route gates** — route-group layouts return `notFound()` when the feature is off: `dashboard/instructor/(referral|assistants|advertising|promo-codes|diplomas)` + `hub/(assistant|nearby-places)`.
- [x] **Public route gate** — `/r/[token]` redirects to `/` when `instructor_referral` is off (no new attribution mid-disable).
- [x] **Server-action guards** — instructor assistants (appoint/revoke/list), referral (link→null, stats), hub-assistant `chatHubAssistant`, recording places (nearby/reveal/submit + newly-gated `getRecordingPlaceFeedback` read), advertising plans/purchase, promo-code purchase request — all throw CONFLICT / return empty when off.
- [x] **Client gating** — `sidebar.tsx` `NavItem.featureFlag` filter; `useFeatureFlags()` hook (`src/lib/hooks.ts`); instructor overview + courses page + hub entry card/player hide gated entries.
- [x] **Data preservation** — disabling never deletes data; only the `enabled` boolean flips; re-enable restores full access.
- [x] **Verified** — dev :3000 toggle matrix (all ON → 200; each of 7 flags OFF → 404; re-enable → 200); `tsc --noEmit` clean; DB flag states restored.
- [x] **Bundled fixes** — `prisma/seed.ts` legacy key `require_email_verification` → `signup_verification_enabled`; stale Turbopack dev-route cache (nested-route 404s) fixed via `rm -rf .next/dev` + restart.

---

## Profile Customize — error fixes + builder upgrade (2026-09-02) — COMPLETE

- [x] **Fix 1 — i18n interpolation** — `Edit: {title}` correctly interpolated via `tc("editLabel", { title })` at all 4 call sites in `profile-customize/page.tsx` (was manual `"Edit: " + title`).
- [x] **Fix 2 — missing i18n keys** — `dashboard.instructor.sectionLabels`/`sectionDescriptions` extended 9 → 18 (added `badges`, `workshops`, `experience`, `education`, `skills`, `featured`, `cta`, `custom_text`, `custom_media`); added `coursesDragHint` + ~44 editor keys; both `messages/en/common.json` + `messages/ar/common.json` valid (no duplicate keys); audit confirms all 107 keys used by the page resolve in both locales.
- [x] **Fix 3 — signed-URL 403** — `GET /api/storage/signed` `authorizeKey` now allows `profiles/` + `avatars/` namespaces (intentionally public). Everyone else unchanged. Verified live: profiles/avatars → 404-not-403, support-attachments (admin-only) w/o session → 403.
- [x] **3-column builder** — `profile-customize/page.tsx` rewritten: Blocks & Sections (drag-order + visibility + add-select optgroups, 12-cap) / Editor + live preview mirror + Profile Content (bio/experience/domains/social) / Properties (5 color pickers, font, banner style/image, logo upload, navbar manager). Per-type editors: hero, list sections, skills (0-100), CTA (heading/text/label/url), plain text, media, custom HTML (templates + height), courses drag-reorder (`saveCourseOrder`).
- [x] **Validations (`profile-layout.ts`)** — 18 `ALLOWED_SECTION_TYPES`; `profileThemeSchema` = 5 colors (`primary/secondary/accent/background/text`) + `fontFamily` + `bannerStyle` + nullable `bannerImageUrl`/`logoUrl`; `profileNavbarSchema` (enabled + ≤8 `{id,label,sectionId}`) with `superRefine` checking nav sectionIds exist; `listItem/experienceItem/educationItem/skillItem/featuredItem` schemas; `DEFAULT_NAVBAR`, `DEFAULT_PROFILE_THEME`.
- [x] **Server actions** — `saveProfileLayout(sections, theme, navbar)`; navbar stored in `themeConfig`; `sanitizeSection` covers all new types (stripHtml titles/descriptions, `sanitizeCtaUrl` links, skill level clamped 0-100 int, custom_media URL ⚠allowed storage/http(s) only).
- [x] **Renderer** — theme-driven CSS custom properties replace fixed tokens; new Workshop/Experience/Education/Skills/Featured/CTA/CustomText/CustomMedia sections; sticky internal navbar with `#section-{id}` anchors + fallback to first 6 visible sections; 18-type `sectionMap`; public `/instructors/[id]` passes `navbar`.
- [x] **Backward compatible** — legacy `themeConfig` rows merge with defaults on read (new colors + empty navbar).
- [x] **Verified** — `npx tsc --noEmit -p tsconfig.json --skipLibCheck` exit 0; i18n audit 107/107 keys present en+ar; signed-URL matrix (profiles/avatars 404-not-403, admin key 403); JSON dup-key check clean.

- [x] **Feature flags** — Added `advertising_website_enabled` and `advertising_email_enabled` to `FEATURE_FLAGS` registry in `src/lib/services/feature-flags.ts`. Both default `true`. Auto-appear on the admin feature flags page (`/dashboard/admin/feature-flags`).
- [x] **Platform setting** — `signup_verification_enabled` (BOOLEAN, default `true`) controllable from admin settings page. Uses existing `PlatformSetting` model + `updatePlatformSetting` server action.
- [x] **Signup verification toggle** — `src/lib/auth.ts`: added `user.create.after` database hook that reads `signup_verification_enabled` PlatformSetting. When OFF, auto-sets `emailVerified: true` on new users so they can sign in immediately. Also skips sending verification email in `sendVerificationEmail` callback when setting is OFF.
- [x] **Admin settings UI** — New "Authentication" section (Shield icon) on `/dashboard/admin/settings` with "Require Email Verification" toggle. Writes to `signup_verification_enabled` PlatformSetting via `updatePlatformSetting`.
- [x] **Homepage advertising guard** — `src/actions/homepage.ts` `getHomepageData()`: checks `advertising_website_enabled` feature flag before fetching `SponsoredPlacement` rows. When OFF, `sponsoredCourses` is empty.
- [x] **Email blast advertising guard** — `src/lib/services/advertising-blast.ts` `dispatchAdvertisingBlast()`: checks `advertising_email_enabled` flag. When OFF, skips email dispatch but still delivers in-app notifications.
- [x] **Purchase approval guard** — `src/actions/advertising.ts` `approveAdvertisingPurchase()`: checks `advertising_email_enabled` before enqueuing email blast. When OFF, skips `enqueueAdvertisingBlast()`.
- [x] **Recommendation engine expanded** — `src/lib/services/recommendation.ts` fully rewritten:
  - New signals: `ratingScore` (normalized avg rating), `sponsoredBoost` (active SponsoredPlacement boost, capped at 0.15), `categoryPopularity` (total category enrollments).
  - Updated weights: categoryAffinity 0.25, recency 0.18, completion 0.12, popularity 0.15, rating 0.10, categoryPopularity 0.05, sponsored 0.05, instructorStanding admin-tunable.
  - Cold-start detection: users with ≤0 enrollments use cold-start weights (popularity 0.30, rating 0.25, categoryPopularity 0.15, sponsored 0.15, recency 0.10, instructorStanding 0.05).
  - Sponsored awareness: queries active `SponsoredPlacement` rows (gated on `advertising_website_enabled`), boosts sponsored courses in ranking.
  - Type-safe with explicit interfaces (`CandidateCourse`, `EnrollmentWithCourse`, `ScoreResult`).
- [x] **Schema** — `RecommendationScore` model: added `ratingScore Float @default(0)`, `sponsoredBoost Float @default(0)`, `categoryPopularity Float @default(0)`. `prisma db push` applied + `prisma generate`.
- [x] **Verified** — `npx tsc --noEmit` exit 0; `npx next build` GREEN (306 routes).

---

## Course AI Assistant Foundation (2026-08-24) — COMPLETE

- [x] **Schema** — New enums: `TranscriptProcessingStatus` (NOT_STARTED/QUEUED/PROCESSING/COMPLETED/FAILED), `AiDuration` (ONE_MONTH/THREE_MONTHS/SIX_MONTHS/TWELVE_MONTHS), `TranscriptSource` (MANUAL/AUTO_EXTRACTED). `WalletLedgerType.AI_ENTITLEMENT` added. New models: `CourseTranscript` (courseId, language, transcript, segments Json, processingStatus, source, uploadedById, unique on [courseId,language]), `CourseAiEntitlement` (userId, courseId, duration, purchasedAt, expiresAt, pricePaid Decimal, ledgerEntryId, unique on [userId,courseId]), `AiPricingRule` (minHours, maxHours nullable, duration, price Decimal, label, isActive, sortOrder). Relations added to Course and User. `npx prisma db push` applied.
- [x] **AI service module** — `src/lib/services/ai.ts`: centralized gates and helpers — `isGloballyEnabled()` (feature flag + platform setting AND gate), `isInstructorAiAllowed()`, `isAiShownOnCourses()`, `aiAvailableInCheckout()`, `isAiPricingEnabled()`, `getAiProvider()`, `isCourseAiEnabled(courseId)`, `getActiveAiEntitlement()`, `hasAiEntitlement()`, `isUserAiEligible()` (owner always eligible, student needs entitlement), `getAiPricingForCourse()` (tier lookup by estimatedHours), `getTranscriptForCourse()`, `chatWithCourseAi()` (stub returning disabled message). `durationToDays()` / `computeExpiresAt()` helpers.
- [x] **Platform settings** — 6 keys seeded: `ai_enabled` (OFF), `ai_instructor_toggle` (ON), `ai_student_visible` (ON), `ai_checkout_enabled` (OFF), `ai_pricing_enabled` (OFF), `ai_provider` (empty). All configurable from admin settings page.
- [x] **Admin AI controls** — `src/actions/ai-admin.ts`: `getAiSettings()`, `updateAiSetting()` (key validation, rate limited), `setAiGloballyEnabled()`, CRUD for `AiPricingRule` (list/create/update/delete/toggle, all rate-limited + audited). Admin settings page now shows dedicated AI controls section at top (Bot icon, toggle switches for booleans, text input for provider, OFF badge when disabled) + existing platform settings list below.
- [x] **Transcript management** — `src/actions/ai-transcript.ts`: instructor `uploadCourseTranscript` (upsert on [courseId,language], segment storage, COMPLETED status), `deleteCourseTranscript`, `getCourseTranscript` (owner/admin/entitled student), admin `forceTranscriptStatus`. All gated on `isCourseAiEnabled()`.
- [x] **AI entitlement purchase** — `src/actions/ai-entitlement.ts`: `getAiAddOnOptions(courseId)` (returns pricing tiers for checkout), `purchaseAiEntitlement(courseId, ruleId)` (validates rule matches course hours, free or wallet-debit, creates entitlement + ledger entry AI_ENTITLEMENT, notifications), `getMyAiEntitlements()`. Entitlement is independent from enrollment (separate purchase).
- [x] **Wallet ledger** — `AI_ENTITLEMENT` type added to Prisma enum + `WalletLedgerTypeName` union + `WALLET_LEDGER_TYPES` array.
- [x] **Notification types** — `ai_entitlement_activated`, `ai_entitlement_purchased` added to NotificationType union.
- [x] **Blog article** — DRAFT seed at slug `course-ai-assistant` titled "Introducing the Course AI Assistant" covering: how it works (transcript-based), student/instructor value props, AI add-on at checkout, data control, coming-soon status. `scripts/seed-ai-blog.ts` + `scripts/seed-ai-settings.ts` for re-seeding.
- [x] **Verified** — `tsc --noEmit` exit 0 (after `prisma generate`); `next build` GREEN. All AI features disabled by default (ai_enabled=false) until admin turns on + connects provider.

---

## Course Lifecycle & Learning Experience (2026-08-24) — COMPLETE

- [x] **Schema** — `User.deletedAt/bannedAt/banReason` + `UserWarning` model (userId Cascade, message, issuedById SetNull) + `Course.deletedAt`. `npx prisma db push` + client regen.
- [x] **Auth guards** — Better Auth `databaseHooks.session.create.before` blocks banned/deleted sign-in (403 ACCOUNT_BANNED/ACCOUNT_DELETED); `getUserWithRoles` throws for banned/deleted (defense vs 5-min session cookieCache).
- [x] **(1) Course update notifications** — `notifyStudentsOfCourseUpdate` (PUBLISHED gate, ACTIVE+COMPLETED enrolled recipients, 6h dedupe cooldown per course); wired into module/lesson/attachment/quiz mutations; `updateCourse` now allows published-course edits and notifies students of what changed. NotificationType += `course_updated`.
- [x] **(2) Completed courses accessible** — `requireEnrollment` accepts COMPLETED (root-cause fix: learn page 404'd completed students); `runCodeExercise` accepts COMPLETED too; `enrollmentStatus` exposed to learn page with a "Course completed — review any lesson" banner.
- [x] **(3) Instructor unpublish** — `unpublishCourse` owner-or-admin (was admin-only); `submitForReview` accepts ARCHIVED → republish via existing review flow; ARCHIVED courses remain open to enrolled students (`loadLearnCourse` PUBLISHED|ARCHIVED gate). Instructor courses page: Unpublish dialog + Submit-for-Review button + status notices.
- [x] **(4) Instructor course delete** — new soft-delete `deleteCourse` (deletedAt + auto-ARCHIVED if was public); excluded from catalog/detail/related/homepage/search/sitemap/instructor-list/learn; admin list keeps visibility. Financial rows untouched by design.
- [x] **(5) Free preview** — wizard bug fixed (isPreview was only persisted for QUIZ/ATTACHMENT updates; now all types); server-enforced `loadPreviewLesson` (PUBLISHED + isPreview + logged-in only); new `/courses/[slug]/preview` route + PreviewPlayer (video/text/materials/enroll CTA, no progress mutations); landing ModulesPanel preview lessons link through; anonymous redirected to sign-in w/ callbackUrl.
- [x] **(6) Account deletion** — shared `performSafeUserDeletion` core: anonymize user (email/name/username freed), delete sessions+accounts+notifications+goals/reminders/reco-scores/public-profile, revoke roles, auto-unpublish owned courses; wallet/ledger/enrollments/certificates preserved; audited. Self-service `/dashboard/settings` page (Danger Zone, type-DELETE confirm) + sidebar entry all roles. NotificationType += account_banned/unbanned/warning.
- [x] **(7) Admin moderation** — `banUser`/`unbanUser`/`warnUser`/`listUserWarnings`/`adminDeleteUser` in admin.ts (`admin.users.manage`, ADMIN_ACTION rate limits, self-mod blocked, SUPER_ADMIN targets need SUPER_ADMIN actor, email-type confirm for delete). Users page: BANNED badges, Ban/Warn/Delete dialogs, warnings history.
- [x] **i18n** — nav.accountSettings, dashboard.instructor.courseLifecycle.*, accountSettings.*, course.preview.*, course.completedBanner (EN+AR parity 0 missing either way).
- [x] **Verified** — tsc exit 0; next build GREEN (+preview & settings routes); ESLint not configured (pre-existing). 24 live E2E assertions PASS: completed-course access + banner; anon preview redirect; non-enrolled preview access; protected lesson not served; enrolled-only notification delivery + dedupe; ban blocks sign-in / unban restores; deletion anonymizes + auto-unpublishes + audits; unpublished course open to enrolled but absent from catalog; settings/users pages load per role.

---

## Support Request System (2026-08-23) — COMPLETE

- [x] **Schema** — Added `SupportRequestStatus` enum (OPEN/IN_PROGRESS/RESOLVED) + `SupportRequest` model (userId nullable, category string, description, attachmentUrl, attachmentName, pageContext, status default OPEN, adminNotes, resolvedById, timestamps) with indexes on [status]/[category]/[userId]/[createdAt]. Added `supportRequests` relation on User. `npx prisma db push` applied.
- [x] **Server actions** — `submitSupportRequest` (rate-limited, 5 categories, file passthrough, audit `support.submit`, admin notifications), `listSupportRequests(status?)` (admin, filterable), `updateSupportRequestStatus` (admin, status change + audit + submitter notification), `getSupportRequest` (admin single), `getOpenSupportRequestCount` (admin badge).
- [x] **Public page** — `/report-problem` client component: gradient hero, category dropdown, description textarea (5000 char), optional file upload (10 MB, images/PDF/TXT/ZIP with preview), upload-then-submit flow, success/error banners, back-to-home link. Accessible from footer Support section.
- [x] **Admin page** — `/dashboard/admin/support-requests`: 4 stat cards with filter, search bar, list with status badge/category tag/date/submitter/description/attachment link, inline status dropdown with loader, empty state.
- [x] **File upload API** — `/api/support-attachments/upload`: POST, validates type + size, stores to `support-attachments/{date}/{uuid}{ext}`, returns `{ fileUrl, fileName }`.
- [x] **Sidebar** — `supportRequests` entry in System group (MessageSquare icon, `admin.sitePages.manage` action).
- [x] **Permissions** — `ADMIN_PAGES` entry for `/dashboard/admin/support-requests`.
- [x] **Footer** — "Report a Problem" link added to Support section (`/report-problem`).
- [x] **Notifications** — `support_request_submitted` + `support_request_status_changed` added to `NotificationType` union. Admin batch notify on submission; submitter notify on status change.
- [x] **i18n** — `nav.supportRequests`, `footer.reportProblem`, `reportProblem.*` (15 keys), `admin.supportRequests.*` (12 keys). Both EN + AR.
- [x] **Verified** — `npx tsc --noEmit` exit 0; `npx next build` passes.

---

## Advanced Analytics + i18n Cleanup — Both Pages (2026-08-23) — COMPLETE

- [x] **Admin AnalyticsDashboard** — Rewritten to match instructor: Key Metrics (5 bordered cards), Critical Drop-off Alert, Student Progression (dual-bar funnel), Module Performance (card grid), Video Engagement (color-coded bars), Enrollment Trend (30-day bar chart), Quiz Results (table with badges), Where Students Stop (drop-off bars with labels). Added missing imports.
- [x] **Admin Table Headers** — `RequestQueueTab` + `GrantAccessTab`: `t("tableInstructor")` → `t("instructor")`, `t("tableItems")` → `t("items")`, etc. All `table` prefixes removed.
- [x] **Admin i18n** — Complete rewrite: 80+ keys. Removed `table` prefixes. Added tab labels, grant tab keys, analytics view keys matching instructor. Both EN + AR.
- [x] **Instructor i18n** — Same advanced view keys as before. Both EN + AR.
- [x] **Verified** — `npx tsc --noEmit` exit 0; `npx next build` passes.

---

## Analytics Access Model + Full View (2026-08-23) — COMPLETE

- [x] **Schema** — Added `AnalyticsAccess` model (instructorId, courseId, source, grantedByUserId, analyticsRequestId) + @@unique. Relations on User, Course, AnalyticsRequest. `npx prisma db push` applied.
- [x] **Server actions** — `approveAnalyticsRequest`, `grantAnalyticsAccess`, `revokeAnalyticsAccess`, `listAllAnalyticsAccess`, `listMyAnalyticsAccess`, `hasAnalyticsAccess`, `getCourseBehaviorAnalyticsForInstructor`, `getAdminPendingRequestCount`, `listInstructorsForGrant`, `listCoursesForGrant`, `listInstructorItemsForAnalytics`.
- [x] **Admin UI** — 4-tab page: Course Analytics (full `AnalyticsDashboard`), Request Queue, Grant Access (instructor + course pickers, revoke), Price Settings.
- [x] **Instructor UI** — 2-tab page: My Analytics (full read-only analytics view for granted courses) + Request New (item picker, message, pricing, submit).
- [x] **Admin Homepage** — Pending analytics request count in stat card + HealthIndicator + approval queue link.
- [x] **i18n** — Added full analytics view keys (en + ar): `myAnalytics`, `behaviorAnalytics`, `completionFunnel`, `videoWatchCompletion`, `quizPerformance`, `dropOffByLesson`, stat labels, table headers, etc.
- [x] **Verified** — `npx tsc --noEmit` exit 0; `npx next build` passes.

---

## Student Behavior Analytics — Request-Based (2026-08-21) — COMPLETE

- [x] **Schema** — Added `AnalyticsRequest` model + `AnalyticsRequestStatus` enum (PENDING/IN_PROGRESS/DELIVERED/CANCELLED) + `ANALYTICS_DEEP_ANALYSIS` to `WalletLedgerType`. Relations on User and WalletLedgerEntry. `npx prisma db push` applied.
- [x] **Removed** — `instructor_analytics_reports` feature flag, `instructor_analytics_report_price` setting, old purchase actions.
- [x] **Pricing** — `deep_analysis_course_price` (50 EGP) and `deep_analysis_diploma_price` (100 EGP) PlatformSettings seeded.
- [x] **Server actions** — Request-based: `getDeepAnalysisPrices`, `getRequestPricing`, `submitAnalyticsRequest`, `listMyAnalyticsRequests`, `getDeliveredAnalysis`, `cancelAnalyticsRequest`, `listAnalyticsRequests`, `updateRequestStatus`, `completeRequestDelivery`, `updateDeepAnalysisPrices`. `getCourseBehaviorAnalytics` admin-only.
- [x] **API** — `POST /api/admin/analytics-report/upload` for PDF delivery.
- [x] **Admin UI** — Request queue tab (status filter, table, Start Review, Upload Report) + Price Settings tab.
- [x] **Instructor UI** — New Request tab (item picker, message, pricing, submit) + My Requests tab (history, cancel, download).
- [x] **Wallet + Notifications** — `ANALYTICS_DEEP_ANALYSIS` ledger type, `analytics_request_submitted` + `analytics_report_delivered` notification types.
- [x] **Sidebar** — `instructor/analytics` renamed to `coursesGeneralAnalytics` ("Courses Analytics").
- [x] **i18n** — Full rewrite of `dashboard.instructor.studentAnalytics.*` and `dashboard.admin.studentAnalytics.*` (en + ar).
- [x] **Verified** — `npx tsc --noEmit` exit 0; build passes.

---

## Inline PDF Viewer + Richer Certificate PDFs (2026-08-21) — COMPLETE

### Part A — Inline PDF Viewer
- [x] **Storage route** — Added `.pdf` to `INLINE_EXTS` in `src/app/api/storage/signed/route.ts`. PDFs now serve `Content-Disposition: inline` instead of `attachment`, enabling native browser PDF rendering.
- [x] **AttachmentViewer component** — New component in `src/components/learning/player.tsx`. Renders in main pane for `ATTACHMENT` type lessons (was previously a generic "not previewed" fallback). Detects PDFs by `.pdf` extension in `fileUrl`. PDFs render in a full-height `<iframe>` with native browser viewer (page nav, zoom, search). Non-PDFs show a centered download prompt. Multi-file selector bar for lessons with multiple attachments. Bottom info bar with filename + "Open in new tab" link.
- [x] **No new dependencies** — Uses browser-native PDF viewer via iframe, not pdfjs-dist.

### Part B — Richer Certificate PDFs
- [x] **CertificatePdfData extended** — Added `syllabus?: string[]` and `gradeText?: string | null` to `src/lib/certificates/pdf.ts` interface.
- [x] **drawSyllabusSection** — New function renders two-column numbered list: section label + divider + items (two columns when >6, single when ≤6) + overflow "...and N more" at 20-item cap. Items truncated with ellipsis.
- [x] **Grade display** — Green text below course/diploma title, above "Certified by" badge. Format: "Quiz Average: 87% | Peer Review: 4.2/5" or "Completed" fallback.
- [x] **Course cert syllabus** — `issueCertificate` queries `Module → Lesson` ordered by `sortOrder`, builds flat list of lesson titles.
- [x] **Course cert grade** — Averages quiz `gradePercent` (best per lesson via `distinct: ["lessonId"]`) + peer review `PeerReview.score` averages (via submission→review join).
- [x] **Diploma cert syllabus** — Component course titles passed as `string[]` (was comma-joined in details). Rendered via `drawSyllabusSection`.
- [x] **Diploma cert grade** — Aggregate across ALL component courses' quizzes + peer reviews. Same computation as course cert but across all component lesson IDs.
- [x] **Verified** — `npx tsc --noEmit` exit 0.
- [x] DOCS: CHANGELOG.md.

---

## Admin Wallet Debit (2026-08-21) — COMPLETE

- [x] **Schema** — Added `ADMIN_DEBIT` to `WalletLedgerType` enum in `prisma/schema.prisma` (after `ADMIN_ADJUSTMENT`). Migration `20260821000000_add_admin_debit_ledger_type` applied via `prisma migrate deploy`.
- [x] **TS mirror** — Added `ADMIN_DEBIT` to `WalletLedgerTypeName` union and `WALLET_LEDGER_TYPES` array in `src/lib/services/wallet.ts`.
- [x] **Validation** — New `adminDebitSchema` (userId non-empty, amount positive, reason non-empty/max 500) + exported `AdminDebitInput` type in `src/lib/validations/wallet.ts`.
- [x] **Server action** — `adminDirectDebit()` in `src/actions/wallet.ts`: requireAdminSession, zod parse, rate limit (same bucket as credit: 10/min), wallet lookup, draw-down computation (non-withdrawable first via `getWithdrawablePoolSums`, then withdrawable), balance cap (never negative), `createWalletEntry` with `ADMIN_DEBIT` type + negative amount, audit log `wallet.debit.admin`, user notification `wallet_debited`.
- [x] **Permission** — New `wallet.debit.admin` action in `src/lib/permissions.ts` (`ADMIN` + `SUPER_ADMIN`). `ADMIN_PAGES` entry for `/dashboard/admin/direct-credit` updated to `["wallet.credit.admin", "wallet.debit.admin"]`.
- [x] **Notification type** — Added `wallet_debited` to `NotificationType` union in `src/lib/services/notification.ts`.
- [x] **Admin UI** — Full rewrite of `src/app/[locale]/(dashboard)/dashboard/admin/direct-credit/page.tsx`: Increase/Decrease toggle (green/red), conditional debit warning, amount min=0.01, dual permission gate.
- [x] **Sidebar** — `labelKey` changed from `directCredit` to `walletAdjustment`, actions `["wallet.credit.admin", "wallet.debit.admin"]`.
- [x] **i18n** — `walletAdjustment` key added to `messages/en/common.json` and `messages/ar/common.json`.
- [x] **Verified** — `npx tsc --noEmit` exit 0; `prisma migrate deploy` applied cleanly.
- [x] DOCS: CHANGELOG.md.

---

## Resend email transport (2026-08-17) — COMPLETE

- [x] **ResendTransport** — Rewrote `src/lib/services/transports/resend-transport.ts`. Constructor validates `RESEND_API_KEY`. `send()` wraps `resend.emails.send()` in try/catch — errors logged, never crash calling action. `from` defaults to `Lnkademy <onboarding@resend.dev>`.
- [x] **Boot wiring** — `src/instrumentation.ts` now uses `NOTIFICATION_TRANSPORT` env var: `"console"` → ConsoleLogTransport, `"resend"` → ResendTransport, unset → auto-detect (Resend when `RESEND_API_KEY` set, else console). No longer rejects `onboarding@resend.dev`.
- [x] **.env.example** — Documented `RESEND_API_KEY`, `NOTIFICATION_TRANSPORT`, `EMAIL_FROM` with usage notes.
- [x] **Test endpoint** — `GET /api/dev-test-email?to=email` sends a real email through the active transport (dev-only, blocked in production). `sendTestNotification` server action added to `notification-dashboard.ts`.
- [x] **.env** — Updated `RESEND_API_KEY` to working key, `EMAIL_FROM` to `Lnkademy <onboarding@resend.dev>`.
- [x] **No calling-code changes** — All callers already provide HTML and wrap `transport.send()` in try/catch.
- [x] **Verified** — `npx tsc --noEmit` exit 0; `CI=1 npx next build` GREEN; end-to-end email sent via Resend API (id: `b13aac50-1c5c-4181-9d73-aa7b2e67e795`).
- [x] DOCS: CHANGELOG.md.

---

## Peer review as content-block type (2026-08-17) — COMPLETE

- [x] **Schema** — Added `PEER_REVIEW` to `LessonType` enum, `peerReview Json?` to `Lesson`, `lessonId String?` FK + `@@index([lessonId])` to `RubricCriterion` and `ProjectSubmission`. Back-relations added. `npx prisma db push` applied.
- [x] **Validations** — `peerReviewConfigValidationSchema` (minReviews, anonymous, deadlineDays, minFeedbackLength, eligibility, isRequiredForCompletion). `peerReview` added to `createLessonSchema` and `updateLessonSchema`.
- [x] **Backend** — `createLesson`/`updateLesson` persist peerReview JSON. `savePeerReviewConfig` action. `getModulesForCourse` selects peerReview.
- [x] **Certificate gate** — `issueCertificate` separates required vs optional lessons. PEER_REVIEW required only when `isRequiredForCompletion: true`. Completion = `ProjectSubmission` with status `REVIEWED`.
- [x] **markLessonComplete guard** — PEER_REVIEW rejected (like QUIZ). Auto-completes when submission reviewed.
- [x] **Review auto-complete** — On `REVIEWED` status, `LessonProgress.upsert` + best-effort `issueCertificate`.
- [x] **Lesson-scoped criteria** — `getCriteria` supports `lessonId`. `createReview`/`getReviewPageData` pass lessonId.
- [x] **Data layer** — `LearnCourseLesson` type + `loadLearnCourse` select peerReview.
- [x] **UI — lesson wizard** — Full config form (min reviews, feedback length, deadline, eligibility, anonymous, required-for-certificate). Review step shows summary. Save persists JSON + `savePeerReviewConfig`.
- [x] **UI — course edit** — PEER_REVIEW gets `Users` icon.
- [x] **UI — player** — `PeerReviewPlayer` component renders config + link. Sidebar shows `Users` icon.
- [x] **UI — learn page** — Type cast + peerReview passthrough.
- [x] **i18n** — en + ar keys for courseBuilder + learning sections.
- [x] **End-to-end submission flow** — `submitProject` accepts optional `lessonId`. Duplicate check scoped per user+lesson. `getSubmissions` accepts `lessonId`. `SubmissionForm` accepts `lessonId`. Peer review page accepts `?lesson=lessonId`. `getMyReviewHub` accepts `lessonId` — uses lesson config from JSON, filters by lessonId, scopes rubric counts.
- [x] **Rubric CRUD** — `getRubric`/`createCriterion` accept optional `lessonId`. Criterion verified against PEER_REVIEW lesson type.
- [x] **Verified** — `npx tsc --noEmit` exit 0; `CI=1 npx next build` GREEN.
- [x] DOCS: CHANGELOG.md.

---

## Three-part feature: unified catalog + enrollment exclusion + display order (2026-08-16) — COMPLETE

- [x] **Part 1 — Unified catalog with type filter** — `/courses` page now shows both courses AND diplomas. New `type` URL param (`all`/`courses`/`diplomas`) filters content. Server action `getCatalogItems()` fetches both types in parallel, normalizes to a unified `CatalogItem` type (discriminated union of `CatalogCourseItem` | `CatalogDiplomaItem`), and merges/sorts them. `FilterBar` component gains type filter pills with counts. Level and language filters are hidden when viewing diplomas only. `/diplomas` page remains unchanged for direct navigation.
- [x] **Part 2 — Homepage enrollment exclusion** — Logged-in users no longer see courses they're already enrolled in on homepage rails (popular, trending, new releases, curated). `getHomepageData(excludeCourseIds)` accepts an array of course IDs to exclude. Homepage server component fetches active enrollment IDs and passes them. "Continue learning" strip (if activated) still shows enrolled courses. Logged-out users see all courses.
- [x] **Part 3 — Drag-and-drop display order** — Added `displayOrder: Float?` field to `Course` and `Diploma` models. New admin page `/dashboard/admin/catalog-order` with drag-and-drop reordering using `@hello-pangea/dnd`. API route `/api/admin/catalog-order` persists display order. `getCatalogCourses` and `getCatalogDiplomas` support `display` sort option. Added `courseOrder: Json?` field to `InstructorProfile`. Instructor profile customize page now has a `CoursesEditor` component with drag-and-drop reordering — instructors can reorder their published courses on their public profile. `getInstructorProfile` respects custom course order.
- [x] **Verified** — `npx tsc --noEmit` exit 0; `CI=1 npx next build` GREEN (routes include `/api/admin/catalog-order`). Schema: `displayOrder` nullable Float on Course and Diploma; `courseOrder` nullable JSON on InstructorProfile.
- [x] DOCS: CHANGELOG.md.

---

## Live enrollment progress + certificate logo reliability (2026-08-16) — COMPLETE

- [x] **Bug 4 — Dashboard progress stuck at 0%** — Root cause: `Enrollment.progressPercent` field was never updated after lesson completion. `getMyEnrollments()` returned the stale DB column (always 0). Fix: new `computeEnrollmentProgress(userId, courseIds)` helper in `src/actions/enrollment.ts` groups lessons by course via `Lesson.groupBy` + `module.courseId`, counts completed via `LessonProgress` + `lesson.module.courseId`, and returns `Map<courseId, percent>`. Applied to: `getMyEnrollments` (enrollment.ts), `getContinueLearning`/`getContinueLearningFull`/`getPersonalizedInsight` (student-dashboard.ts), `getStudentRecommendations` (homepage.ts), `listEnrollments` (admin.ts with multi-user variant `computeEnrollmentProgressForAdmin`).
- [x] **Bug 5 — Platform logo missing from certificates** — Root cause: `readStorageBuffer()` fetched logo via signed URL API route which had `Content-Security-Policy: default-src 'none'; sandbox` header causing silent server-side fetch failures. Fix: `readStorageBuffer` now reads directly from local disk first (`fs.readFile` from `storage/`), falling back to signed URL for remote providers.
- [x] **Verified** — `npx tsc --noEmit` exit 0; `CI=1 npx next build` GREEN (68 routes). DB check: logo file exists at `storage/certificates/logos/lnkademy-platform.png` (232KB), DB setting `certificate_platform_logo` correct, 14 LessonProgress rows exist, all enrollments show stale `progressPercent: 0`.
- [x] DOCS: CHANGELOG.md.

---

## Navbar upgrade (Part A: Diplomas prominence) + site-wide en/ar language switcher (Part B: default-English) (2026-08-16) — COMPLETE

- [x] **Part A — nav upgrade (user decisions locked: Diplomas featured band + swapped primary CTA in Explore mega-menu; Blog added to mega-menu + mobile; Instructors directory NOT added; footer static EN/AR indicator left as-is)** — `src/components/layout/explore-mega-menu.tsx`: featured Diplomas band at the top of the panel (`Award` icon in `bg-primary/10` rounded box, `t("nav.diplomas")` + `t("nav.diplomasTagline")`, `border-primary/20 bg-primary/5 hover:bg-primary/10`, ArrowRight with `rtl:rotate-180`, closes menu on click) rendered when `getFeatureFlagStatus("diplomas")`; bottom-right CTA swap — "View All Courses" becomes an outline button (`border border-primary/30 text-primary hover:bg-primary/5`) and "Browse Diplomas" becomes the filled primary CTA (`bg-primary text-white hover:bg-primary-dark` + ArrowRight) when the flag is on; Blog link (`Newspaper`, `t("nav.blog")`) added to the bottom-left text cluster. `src/components/layout/mobile-menu.tsx`: Blog row (`/blog`, `Newspaper`) added after the Diplomas row; Diplomas row already existed flag-aware (`Award`). Top-level desktop nav count stays **1** (Explore only). i18n keys added en+ar: `nav.diplomasTagline` ("Structured multi-course programs with certificates" / "برامج متعددة المسارات مع شهادات"), `nav.blog`, `nav.language*` — parity verified.
- [x] **Part B — language switcher + default-English** — new `src/lib/locale.ts` (`NEXT_LOCALE_COOKIE="NEXT_LOCALE"`, `NEXT_LOCALE_MAX_AGE` 1yr in seconds, `applyLocale(pathname,target)`, `writeLocaleCookie(locale)`); `src/i18n/routing.ts` gains `localeCookie: { maxAge: NEXT_LOCALE_MAX_AGE }`; new `src/components/layout/language-switcher.tsx` (Globe + uppercased-locale trigger, `role="menu"/"menuitem"`, `aria-expanded`/`aria-haspopup`, Escape-close-and-refocus, outside-click close, `Check` on the active option) wired into `header.tsx` before `NotificationsBell`; mobile segmented EN/AR control (`Languages` icon + label, active pill `bg-primary text-white`) added to the drawer above the auth divider. Switching writes the cookie then hard-navigates to the canonical URL via `window.location.assign(applyLocale(pathname,target) + window.location.search)` — unprefixed English, `/ar/…` Arabic, query string preserved. A full reload is required because the App-Router client dedupes an unprefixed push against the internally-rewritten locale path (proven: `router.push("/courses")` from `/ar/courses` was a silent no-op — no pushState, no network, cookie already updated; next-intl's own `useRouter(pathname, {locale})` forces a non-canonical `/en/…` prefix per `forcePrefix: locale != null` in its installed 4.13.3 `createNavigation.js`).
- [x] **Proxy discovery (critical fix)** — Next 16.2.11 renamed `middleware` → `proxy`. Turbopack had been compiling the deprecated `src/middleware.ts` (a pure `createMiddleware(routing)` passthrough) and silently ignoring root `proxy.ts` — meaning the auth-redirect logic (PROTECTED `/dashboard`, AUTH_PATHS `/sign-in`/`/sign-up`, locale-preserving) was DEAD CODE. Root cause: this repo's `src/` layout requires the proxy file in `src/`. `git mv proxy.ts src/proxy.ts` (imports corrected to `./i18n/routing` + `./lib/locale`) + `git rm src/middleware.ts`; a clean `rm -rf .next` restart registered the middleware from `src/proxy.ts`. Auth behavior now live: unauth `/dashboard` → `/sign-in?callbackUrl=%2Fdashboard`, unauth `/ar/dashboard` → `/ar/sign-in?callbackUrl=%2Far%2Fdashboard`, session-cookie `/sign-in` → `/dashboard`.
- [x] **Default-English override (middleware)** — in `src/proxy.ts`: when no `NEXT_LOCALE` cookie exists, clone the request with `accept-language → "en"` before delegating to `createMiddleware(routing)`; the explicit choice persists via the 1yr cookie (which overrides browser locale) while an explicit path (`/ar`) always wins. No cookie is written for anonymous default-English visits (privacy). `x-proxy-debug` diagnostic header used during diagnosis was removed.
- [x] **Verified** — `npx tsc --noEmit` exit 0; `CI=1 npx next build` GREEN (68 routes + `ƒ Proxy (Middleware)`; clean `rm -rf .next` before final build); prod `next start` smoke: Arabic `Accept-Language` → `lang="en"` at `/`, `NEXT_LOCALE=ar` → 307 `/ar`, `/ar` → `lang="ar"`, `NEXT_LOCALE=ar` + `/courses` → 307 `/ar/courses`, unauth `/dashboard` → `/sign-in?callbackUrl=%2Fdashboard`, unauth `/ar/dashboard` → `/ar/sign-in?callbackUrl=%2Far%2Fdashboard`, session-cookie `/sign-in` → `/dashboard`, no `x-proxy-debug` header; `scripts/peer-verification/nav-locale-e2e.mjs` ALL PASS — Browser A (Arabic Accept-Language verified on the actual navigation request, fresh profile): fresh visit → English at `/` with NO cookie + no redirect, switcher menu `English|Arabic`, switch → `/ar` RTL + `NEXT_LOCALE=ar`, Arabic mega-menu (band tagline, `المدونة`, CTA swap), unprefixed link navigation keeps `/ar/courses`, switch back → unprefixed `/courses` LTR + cookie `en`; Browser B (English, fresh): anonymous English writes NO locale cookie, desktop top-level nav count = 1, mega-menu featured band + Blog link + Browse-Diplomas-primary / Courses-outline + Trending+Categories retained; Browser C (390px): drawer shows Diplomas + Blog + EN/AR segmented control, switch → `/ar` RTL with no horizontal overflow, switch back → `/` LTR.
- [x] DOCS: ARCHITECTURE_PLAN Addendum §34; PROJECT_MAP Phase 6j; PRODUCTION_READINESS Round 8i; this TODO section.

---

## Blog system — Prompt F (2026-08-15, migration `20260815163800_add_blog`) — COMPLETE

- [x] **Schema** — migration `add_blog`: `enum BlogStatus`; `BlogCategory` (name, slug @@unique, sortOrder); `BlogTag` (name, slug @@unique); `BlogArticle` (slug @@unique, title, summary, coverImageUrl?, content Json, categoryId?, authorId? "BlogAuthor", status, featured, publishedAt?, taskId String? @@unique → Task, seoTitle?, seoDescription?, updatedByUserId → User "BlogUpdater", timestamps; indexes `[status,publishedAt]`/`[categoryId]`/`[featured,status]`); `BlogArticleTag` join @@unique([articleId,tagId]); `User.blogArticles`/`User.blogArticlesUpdated`/`Task.blogArticle` back-relations. Client regenerated.
- [x] **Validations** — `src/lib/validations/blog.ts` (`blogArticleSchema` reuses `sitePageBlockSchema`, `blogCategorySchema`, `blogTagSchema`, slug regex `^[a-z0-9]+(?:-[a-z0-9]+)*$`, content max 60 blocks, tags max 20) + index exports.
- [x] **Permissions/nav** — `blog.manage` action (ADMIN, SUPER_ADMIN) in `Permission` union + `ACTION_ROLE_MAP` + `ADMIN_PAGES`; sidebar content-group entry (Newspaper icon, `sidebar.blog` label).
- [x] **Server actions** — `src/actions/blog.ts`: public `getBlogCategories`/`getBlogTags`/`getPublishedBlogArticles({page,pageSize,categorySlug})`/`getPublishedBlogArticleBySlug`; admin category/tag CRUD, `listBlogArticles`, `getBlogArticle`, `create/update/deleteBlogArticle`, `searchBlogAuthors`; auth-free cores `publishArticleCore`/`applyTaskCompletionAward`/`toggleFeaturedCore` (testable without a session). Slug collision `checkBlogSlugAvailable` reuses `getRoutePrefixes` but filters to **static** routes (dynamic `[slug]` is the normal case — differs from form-path `findRouteConflict`).
- [x] **Volunteer-task publish** — first publish of a task-linked article: task → DONE + completedAt, `PointsLedgerEntry` TASK_COMPLETION (task.pointValue), `pointsBalance` updated, assignee credited as author when none set, `blog_published` notification.
- [x] **Notifications** — `blog_published` + `blog_featured` types; publish notifies author; featuring notifies author; `sendBlogArticleNotification` admin "send as notification" action.
- [x] **Public UI** — `/blog` listing (pagination, category filter pills, featured-first ordering) + `/blog/[slug]` (breadcrumb, author/date, tags, `BlocksRenderer`, JSON-LD `Article` schema) + `src/components/blog/blog-card.tsx`.
- [x] **Admin UI** — `/dashboard/admin/blog` (articles table: edit/view/feature/notify/publish/delete + status filter + pagination; categories & tags tabs with inline CRUD) + `/dashboard/admin/blog/[id]` (same drag-and-drop block editor as site-pages + author search, category select, tag pills, task link, cover URL, SEO fields, publish/featured toggles).
- [x] **Sitemap/i18n** — `/sitemap.ts` adds `/blog` + every published article; `messages/en|ar/common.json` `sidebar.blog` + `blog.*` namespace (7 keys each), parity kept.
- [x] **Verified** — `npx tsc --noEmit` exit 0; `CI=1 npx next build` GREEN (`/locale/blog`, `/locale/blog/[slug]`, `/dashboard/admin/blog`, `/dashboard/admin/blog/[id]`); `scripts/peer-verification/blog-verify.mts` ALL GREEN (slug `archive` rejected against real temporary `/blog/archive` route, safe slug accepted, draft hidden, publish completes task + awards 25 pts + credits volunteer author, article live at custom slug with real author name, category/tag attached, category-filter listing, `blog_published` + `blog_featured` notifications real, full cleanup); live `/en/blog` + `/en/blog/why-edtech-matters` (JSON-LD) + `/ar/blog` + sitemap verified; demo article kept. Note: existing dev server had a stale Prisma client (missing new models) → restarted.
- [x] DOCS: ARCHITECTURE_PLAN Addendum §33; PROJECT_MAP Phase 6i; PRODUCTION_READINESS Round 8h; this TODO section.

---

## Diplomas dedicated section + Certificate Logo System (2026-08-15, migration `20260815151047_add_certificate_logo_fields`) — COMPLETE

- [x] **Part A data source** — `src/actions/diploma.ts`: `getCatalogDiplomas` extended to `{ diplomas, total, limit, offset }` with `DiplomaCatalogFilters { search, category, instructorId, instructor, sort: newest|popular|rating|price-low|price-high|title, limit, offset }` + `sortDiplomas` helper + `getDiplomaInstructors()` (distinct instructors of PUBLISHED diplomas). Category filter resolves the `Category` by slug then filters via the `DiplomaCourse` join (`where.courses.some.course.categoryId`) — no schema change.
- [x] **Part A `/diplomas` page** — `src/app/[locale]/(public)/diplomas/page.tsx` (server, `PAGE_SIZE = 12`, serializes `publishedAt` → ISO string, passes `page`/`pageSize`) + `src/components/diplomas/diploma-catalog-client.tsx` ("use client": debounced search, category select with course counts, instructor select, sort select, `FilterChip` + clear-all, results grid reusing `DiplomaCard`, URL `page` pagination).
- [x] **Part A `/courses` query-level de-coupling** — diploma rail removed from `courses/page.tsx` + `catalog-client.tsx` (props now `{ courses, total, categories, currentFilters }`); `getCatalogCourses` documented as `db.course`-only. Direct-query proof `scripts/peer-verification/diploma-catalog-verify.mts` GREEN: all 2 published diplomas checked — no course row shares a diploma slug, no diploma-only keys on course rows, no leak via search/category, all new `/diplomas` filters work.
- [x] **Part A nav + breadcrumb** — `explore-mega-menu.tsx` imports `getFeatureFlagStatus`, adds `Award` icon + "Browse Diplomas" (`t("nav.viewAllDiplomas")`) when `diplomas` flag on; `mobile-menu.tsx` adds `diplomasEnabled` + `Award` link `t("nav.diplomas")`. Diploma detail breadcrumb → `/diplomas` + `t("nav.diplomas")`. i18n `nav.diplomas`/`nav.viewAllDiplomas` + full `diploma.catalog.*` block added en+ar.
- [x] **Part B schema** — migration `20260815151047_add_certificate_logo_fields`: `Course.certificateIncludeInstructorLogo BOOLEAN NOT NULL DEFAULT false`, `Course.certificateLogoKey TEXT?`, `Diploma.certificateIncludeInstructorLogo BOOLEAN NOT NULL DEFAULT false`, `Diploma.certificateLogoKey TEXT?`. Client regenerated.
- [x] **Part B platform logo (Super-Admin)** — `src/lib/certificates/logos.ts` (`PLATFORM_LOGO_SETTING_KEY = "certificate_platform_logo"`, `get/save/clearPlatformLogo(Key)`, `resolveStorageLogoDataUrl`, `logoDataUrlFromBuffer`, `CERTIFICATE_LOGO_STORAGE_PREFIX`, `LOGO_IMAGE_EXTS` png/jpg/jpeg/webp, `LOGO_MAX_BYTES` 2MB). API `/api/certificate-logo/platform` GET/POST/DELETE (gated `featureflag.manage` = Super-Admin, `checkRateLimit`, `storage.upload`, audit). Admin UI `PlatformLogoManager` on `/dashboard/admin/certificate-templates`. `resolveCertificateTemplate` attaches `logoDataUrl` to every resolved type; `buildCertificatePdf` renders it top-center (org header shifts down when present).
- [x] **Part B instructor logo** — `src/lib/certificates/logos.ts` `instructorLogoStorageKey` + API `/api/certificate-logo/instructor` POST (instructor-role gated + per-course/diploma ownership check with admin bypass, `storage.upload`, audit). `InstructorLogoField` client component (opt-in checkbox + upload/preview/remove) on course edit-details page + diploma edit page. `updateCourseSchema`/`updateDiplomaSchema` + `updateCourse`/`updateDiploma` accept `certificateIncludeInstructorLogo` + `certificateLogoKey`. `buildCertificatePdf` renders instructor logo top-right (max 20mm wide × 9mm tall, aspect-preserving, anchored to inner border, brand-safe).
- [x] **Part B issuance wiring** — `issueCertificate` (COURSE) + `tryIssueDiplomaCertificate` (DIPLOMA) select the two new fields and resolve `instructorLogoDataUrl` (only when `certificateIncludeInstructorLogo` AND key present, else default platform-only template) into `certificatePdfBuffer`. VOLUNTEER/HUB flows inherit the platform logo via `resolveCertificateTemplate` automatically.
- [x] **Verified** — `npx tsc --noEmit` exit 0; `CI=1 npx next build` GREEN (routes incl. `/locale/diplomas`, `/api/certificate-logo/instructor`, `/api/certificate-logo/platform`); `diploma-catalog-verify.mts` re-run GREEN; `certificate-logos-verify.mts` ALL GREEN (opted-in platform+instructor PDF 5511 bytes, default 4879 bytes, all 4 types inherit platform logo via live storage→dataURL path, null-key → no instructor logo, setting restored to original); platform setting state confirmed restored.
- [x] DOCS: CHANGELOG 2026-08-15 entry; PROJECT_MAP Phase 6h; ARCHITECTURE_PLAN Addendum §32; PRODUCTION_READINESS Round 8g; this TODO section.

---

## Homepage diplomas rail (2026-08-15) — COMPLETE

- [x] **Data source** — `src/actions/homepage.ts`: `HomepageData` gains `diplomas: DiplomaCardData[]`; `getHomepageData` fetches up to 12 PUBLISHED diplomas (`publishedAt` desc) when the `diplomas` feature flag is on, computing `componentCount`/`totalEnrolled`/`rollupRating`/`componentSum` from component courses and attaching instructor badges via `getInstructorBadgePointsMap` + `titleKeyForPoints`. Empty fallback in the catch branch.
- [x] **Rail component** — new `src/components/homepage/diplomas-rail.tsx` ("use client"): mirrors `CourseRail` (brand-token header, subtitle, tone-aware, "View All" → `/diplomas`, accent-left support), renders `DiplomaCard`s in a 1/2/3/4-col grid, default limit 4.
- [x] **Section registration** — `diplomas` case in `section-renderer.tsx` (title falls back to `homepage.diplomas`); added to `DEFAULT_SECTIONS` in `homepage.ts`; admin homepage-editor `SECTION_REGISTRY` gains `{ type: "diplomas", label: "Diplomas" }` (algorithmic rail, no curation panel).
- [x] **i18n** — `homepage.diplomas`: en "Diplomas", ar "الدبلومات".
- [x] **Persisted config** — `HomepageLayoutConfig` (en) updated: `diplomas` section inserted between `popular_courses` and `new_releases` (DB UPDATE, verified).
- [x] **Verified** — `npx tsc --noEmit` exit 0; `CI=1 npx next build` GREEN; live `/en` 200 renders both PUBLISHED diplomas (Java Backend Diploma + Web Career Diploma) with `/diplomas/<slug>` links, `/ar` 200 renders الدبلومات rail.

---

## Unified Payout Flow + Feature Flag Registry (2026-08-15, migrations `20260815141014_add_payout_source` + `20260815141316_add_feature_flags`) — COMPLETE

- [x] **Part A schema** (both migrations applied via `migrate deploy`, client regenerated): `enum PayoutSource { COURSE_SALES AFFILIATE_COMMISSION MIXED WALLET_BALANCE }`; `PayoutRequest.source PayoutSource @default(COURSE_SALES)`.
- [x] **Part A server** — `src/lib/services/wallet.ts` `resolvePayoutSource(walletId)`: distinct `INSTRUCTOR_EARNING`/`AFFILIATE_COMMISSION` present in `WITHDRAWABLE_LEDGER_TYPES` → MIXED/AFFILIATE_COMMISSION/COURSE_SALES/WALLET_BALANCE (a snapshot, since payout debits the pooled balance). `src/actions/payout.ts` renamed `requireInstructorSession`→`requireEarnerSession`; `requestPayout` persists `source: await resolvePayoutSource(wallet.id)` + audit detail; payout notifications (`payout_requested`/`payout_approved`/`payout_rejected`) link → `/dashboard/wallet`. `src/actions/admin.ts` `listAllPayoutRequests` widened the status cast to include PROCESSING/COMPLETED.
- [x] **Part A client** — wallet page (`(student)/wallet/page.tsx`): withdraw form now gated by `can("payout.request")` (permissions `payout.request` = INSTRUCTOR+AFFILIATE) instead of `roles.some(INSTRUCTOR)`; payout history + admin queue labels both sides. Admin payouts page: `STATUS_FILTERS`/`STATUS_COLORS` include PROCESSING/COMPLETED; `SOURCE_LABELS` + "Source: …" badge per request. Affiliate sidebar gains Wallet link (`AFFILIATE_GROUPS` account → `/dashboard/wallet`).
- [x] **Part B schema** — `model FeatureFlag { key @id; label; description; enabled @default(true); defaultValue @default(true); updatedByUserId?; updatedAt; @@index([enabled]) }` + `User.featureFlagsUpdated FeatureFlag[]`.
- [x] **Part B service/actions** — `src/lib/services/feature-flags.ts`: `FEATURE_FLAGS` registry (7 flags, all default ON), `isFeatureEnabled` (15s Map cache, falls back to `defaultValue`), `getAllFeatureFlags`, `setFeatureFlag` (upsert + cache), `refreshFeatureFlags`. `src/actions/feature-flags.ts`: `listFeatureFlags` + `updateFeatureFlag` (Super-Admin-only `featureflag.manage`, audit `featureflag.update`), public `getFeatureFlagStatus(key)` for client UI gating.
- [x] **Part B permission/admin UI** — `permissions.ts` `Action` += `featureflag.manage` (Super Admin); `ADMIN_PAGES` += `/dashboard/admin/feature-flags`; sidebar `groups.system` Feature Flags item (`ToggleLeft`); admin page = toggle cards + default badge + saved state; i18n `nav.featureFlags` + `dashboard.admin.featureFlags*` (en+ar).
- [x] **Part B wiring (all 7 flags)** — `affiliate_program`: `getAffiliateProgramEnabled()` → `isFeatureEnabled`; `updateAffiliateProgramConfig` writes the flag; `applyAsAffiliate` throws when off; `/a/[code]` redirects `/`; apply page renders "program unavailable" screen via `getFeatureFlagStatus`. `ai_hub_assistant`: `chatHubAssistant` returns `{ok:false, error:"FEATURE_DISABLED: …"}` (UI shows generic error, no crash). `code_execution`: `runCodeExercise` throws `CONFLICT`. `diplomas`: `getDiplomaBySlug`→null (404), `getCatalogDiplomas`/`getCourseDiplomas`→[], `purchaseDiploma` throws, `getDiplomaPurchaseContext`→zeroed; instructor diplomas page shows unavailable screen. `promo_codes`: `enrollCourse` promo branch, `purchaseDiploma` promo branch, `validatePromoCode`, `createPromoPurchaseRequest` all throw when off; `PromoInput` renders null via `getFeatureFlagStatus`; instructor promo-codes page shows unavailable screen. `advertising_purchases`: `createAdvertisingPurchaseRequest` throws, `getAdvertisingPlans`→[]; instructor advertising page shows unavailable screen. `explore_menu`: `getExploreConfig()` → `{...defaults, enabled:false}` (mega-menu/mobile-menu already render null on `enabled:false`).
- [x] **Seed** — `prisma/seed.ts` `FEATURE_FLAGS_SEED`: upserts all 7 `FeatureFlag` rows (enabled true) under `superAdmin`.
- [x] **Verified**: `npx tsc --noEmit` exit 0; `CI=1 npx next build` GREEN (incl. `/locale/dashboard/admin/feature-flags`); seed re-run → "7 feature flags seeded". No data loss (empty `20260814151336_add_affiliate_program` migration file bootstrapped locally to avoid a destructive reset); ledger invariant sum===balance holds (verify-financial-policy 13/14, 1 pre-existing fail).
- [x] DOCS: CHANGELOG 2026-08-15 entry; PROJECT_MAP Phase 6g; ARCHITECTURE_PLAN Addendum §31; PRODUCTION_READINESS Round 8f; this TODO section.

---

## Affiliate Program — apply/review, unique tracking link, first-touch cookie attribution, one-time windowed commission (2026-08-14, migrations `20260814151500_add_affiliate_program` + `20260814152000_add_affiliate_clicks`) — COMPLETE

- [x] **Schema** (both migrations applied via `migrate deploy`, client regenerated): `CommissionScope` += `AFFILIATE`; new `AffiliateProfile` (`userId` unique FK, `referralCode` unique, `clicks Int @default(0)` (migration 2), `totalReferrals`, `totalCommission Decimal(10,2)`); new `ReferralTracking` (`affiliateId`/`referredUserId` FKs, `@@unique([affiliateId, referredUserId])`, `status` PENDING|PAID|EXPIRED, `courseId?`, `enrollmentId?`, `commissionAmount`); `RoleApplication.targetRole` accepts AFFILIATE.
- [x] **Service** `src/lib/services/affiliate.ts`: cookie helpers (`setAffiliateCookie`/`clearAffiliateCookie`/`getAffiliateAttributionCookie` — `aff_attribution` = `{affiliateProfileId, firstVisitAt}`, httpOnly, sameSite=lax, maxAge = window); `resolveAffiliateAttribution(referredUserId, manualReferralCode?)` — enabled-gate, cookie window-enforced (`firstVisitAt` vs `affiliate_attribution_window_days`, min 1) OR manual `referralCode` fallback, self-referral blocked, active-role check, expired → PENDING→EXPIRED + cookie cleared; `recordAffiliateClick`; `upsertAffiliateTrackingPending` (first-touch PENDING); `resolveAffiliateCommissionRate` (CommissionRule AFFILIATE, fallback 0); `creditAffiliateCommission` — atomic transaction, PAID/EXPIRED closure guard (no double credit), affiliate-wallet credit + `AFFILIATE_COMMISSION` ledger entry (referenceType Enrollment|Diploma), tracking → PAID, profile totals++, P2002 race → no-op, `courseId` nullable for diploma.
- [x] **Actions** `src/actions/affiliate.ts`: `applyAsAffiliate` (STUDENT, conflict check, `affiliate.apply` audit), `getMyAffiliateApplication`, `getAffiliateApplications`/`reviewAffiliateApplication` (admin, APPLIED-only; approve → AFFILIATE roleAssignment + `AffiliateProfile.create` w/ `generateAffiliateCode` name-tag+6hex; `affiliate.application.review` audit; `application_approved`/`application_rejected` notifications), `getMyAffiliateDashboard` (link `${origin}/a/{code}`, clicks, pending/paid counts+amounts via `getWithdrawableBalance`, recent 20, program enabled/window/rate), `getAffiliateProgramConfig`/`updateAffiliateProgramConfig` (admin, `affiliate.program.manage` audit, settings + `createCommissionRule` AFFILIATE).
- [x] **Enrollment/diploma settlement** `src/actions/enrollment.ts` + `src/actions/diploma.ts`: `resolveAffiliateAttribution` + `creditAffiliateCommission` + `clearAffiliateCookie` integrated; commission resolved independently of instructor-referral split; settlement block runs in its own transaction AFTER the purchase `$transaction` resolves (finalPrice > 0), credits commission + `affiliate_commission` notification → `/dashboard/affiliate` + clears cookie. Diploma settles with `courseId: null`, referenceType "Diploma". Old `referral_affiliate_percent` hardcoded fallback + manual wallet/tracking writes removed.
- [x] **Admin** `src/actions/admin.ts`: unified approval queue carries `affiliateApps` as `AFFILIATE_APPLICATION` items; `getQueueItemDetail` has an AFFILIATE_APPLICATION case; `listAffiliates` includes `affiliateProfile`.
- [x] **Route + UI** — `/a/[code]` GET redirect sets first-touch cookie, `recordAffiliateClick`, authenticated non-self visitor → `upsertAffiliateTrackingPending` (all writes **awaited** — fire-and-forget died after redirect in dev, fixed mid-E2E); public `/apply/affiliate` (motivation form + approved/pending/rejected/success states); `/dashboard/affiliate` (AFFILIATE-gated layout, link copy/open, program info, 4 stats, withdrawable CTA, recent referrals); admin `/dashboard/admin/affiliate-program` (enabled checkbox, windowDays 1–365, rate 0–1, saved/saving); approval-queue list + `[type]/[id]` detail handle AFFILIATE_APPLICATION; sidebar AFFILIATE workspace + admin Affiliate Program; `src/lib/routes.ts` `AFFILIATE: "/dashboard/affiliate"`.
- [x] **i18n** en+ar parity re-verified (affiliate keys in `dashboard.affiliate.*`, `dashboard.admin.*`, `applyAffiliate.*`, `nav.*`).
- [x] **Seed** `prisma/seed.ts`: settings `affiliate_program_enabled` true + `affiliate_attribution_window_days` 7, AFFILIATE CommissionRule 0.05 (admin@lnkademy.com), demo affiliate role+profile for student@lnkademy.com (code `MOHA-VT9NKG`).
- [x] **Verified**: `npx tsc --noEmit` exit 0; `CI=1 npx next build` GREEN (routes `/locale/apply/affiliate`, `/locale/dashboard/affiliate`, `/locale/dashboard/admin/affiliate-program`, `/locale/a/[code]`). Live CDP E2E on real dev server + DB (buyers cleaned after): fresh signup hits `/a/MOHA-VT9NKG` → cookie + PENDING row + click; 200 EGP course → **exactly 1** AFFILIATE_COMMISSION entry **10.00** (5%), tracking PAID, wallet 325→335, `Enrollment.referredByUserId` null; affiliate dashboard UI shows link/5%/7d/Active/CLICKS 7/CONVERSIONS 1/PAID 10.00/withdrawable 335.00; second course → **no** new entry (still 1); window→1d + backdated cookie → PENDING→**EXPIRED**, no credit; admin live-edit rate 0.05→0.10 → fresh 150 EGP purchase credited exactly **15.00**; program toggle OFF → purchase not credited (tracking stayed PENDING); restored. Cleanup: 4 test courses, 6 test buyers, 2 test commission rules, 2 test ledger entries deleted; profile/wallet/settings restored (clicks 0 / 0 / 0, wallet 325, enabled true, window 7, single 0.05 rule).
- [x] DOCS: CHANGELOG 2026-08-14 entry; PROJECT_MAP Phase 6f; ARCHITECTURE_PLAN Addendum §30; PRODUCTION_READINESS Round 8e; this TODO section.

---

## Course Content Blocks — per-type authoring wizard + real video upload/transcript + sandboxed code exercises (2026-08-14, migration `20260814100947_course_content_blocks`) — COMPLETE

- [x] **Schema** (migration `20260814100947_course_content_blocks`, applied via `migrate deploy`, client regenerated): `Lesson.videoTranscript String?`; `Lesson.codeExercise Json?` (validated by `codeExerciseValidationSchema` — `language` `node|python`, `starterCode`, `expectedOutput`); `Lesson.assignment Json?`; `Lesson.content` → `RichTextContent` Json (rich-text block authored in the new editor); new `LessonAttachment` model (`id`, `lessonId` cascade FK, `fileName`, `fileSize`, `contentType`, `fileKey`, `description String?`, `sortOrder`, `createdAt`, `@@index([lessonId])`).
- [x] **Validations** — `src/lib/validations/instructor.ts` (`createModuleSchema`, `updateLessonSchema`, `lessonSavingSchema` with per-type `codeExercise`/`assignment` validation, `createRichTextContentSchema`); `src/lib/validations/course.ts` (`courseValidationSchema`, `saveCourseDraftSchema`); `src/lib/validations/code-execution.ts` (`codeExecutionRequestSchema` — language allowlist, source maxLength, expectedOutput, 5s timeout, 60k output cap).
- [x] **Actions** — `src/actions/module.ts` (`createModule`, `updateLessonSaving`, `deleteLesson`, `saveLessonAttachment`, `removeLessonAttachment`, `updateModule`, `deleteModule`, `getModulesForCourse` with client-safe serialization); `src/actions/code-exercise.ts` `runCodeExercise` (session + ACTIVE enrollment + rate-limit `CODE_EXECUTION` 10/min + zod source validation → Docker sandbox).
- [x] **Upload/storage** — `src/app/api/course-files/upload/route.ts` (courseId + lessonId + purpose-scoped, persists `LessonAttachment` rows) + `src/app/api/storage/signed/route.ts` (signed video upload); files land in `storage/course-files/<courseId>/<purpose>/`.
- [x] **Authoring wizard** — `src/components/instructor/lesson-wizard.tsx` per-type (VIDEO/TEXT/ATTACHMENT/ASSIGNMENT/QUIZ/CODE_EXERCISE): real video file upload + transcript field, code editor (starter code + expected output), Review step + Save Lesson; `rich-text-editor.tsx` powers TEXT. **Bug fixed live:** type labels looked up as `t(\`type${item.type}\`)` → `courseBuilder.typeCODE_EXERCISE`/`typePEER_REVIEW` (message files use camelCase `typeCode`/`typePeerReview`…) → next-intl MISSING_MESSAGE crash-rendered the wizard; added `TYPE_KEYS` map (VIDEO→typeVideo, TEXT→typeText, ATTACHMENT→typeAttachment, ASSIGNMENT→typeAssignment, QUIZ→typeQuiz, CODE_EXERCISE→typeCode, PEER_REVIEW→typePeerReview, each + `Desc`) and replaced all 3 `t(\`type${type}\`)` usages (type cards + review screen).
- [x] **Learning UI** — `src/components/learning/player.tsx` (video + Transcript section), `src/components/learning/code-exercise-player.tsx` (prefilled starter code, Run → `runCodeExercise` → sandbox stdout/stderr, "Output matches the expected output." pass badge, network attempts surface NET BLOCKED), wired via `src/lib/learn-course.ts` + learn page.
- [x] **Sandbox** `src/lib/services/code-execution.ts` — one ephemeral Docker container per run (`node:22-alpine`/`python:3.13-alpine`), `--network none --memory 256m --cpus 1 --pids-limit 64 --user 65534:65534 -v <mkdtemp workdir>:/workspace`, 5s exec timeout + explicit `docker kill` by name, 60k output cap. **Bug fixed live:** `mkdtempSync` workdir + source were host-owned 0700 → container uid 65534 EACCES; fixed via `chmodSync(workdir, 0o777)` + source written `{ mode: 0o644 }` (per-run throwaway dir deleted on exit — no security surface).
- [x] **Verified**: `npx tsc --noEmit` exit 0; `CI=1 npx next build` GREEN. `scripts/peer-verification/code-sandbox-test.ts` **8/8** (JS + Python happy path; host `.env` read blocked ENOENT — no host fs exposure, container-local `/etc/passwd` readable as expected; network blocked JS `ENETUNREACH` / python `OSError`; memory blow-up exit 139; infinite loop `timedOut=true` exit 137). Live CDP real-UI E2E (instructor on java-course ch1 + enrolled student): VIDEO wizard w/ real uploaded MP4 → row + Edit button + transcript on review; TEXT rich-text; CODE_EXERCISE python starter/expected → review Save Lesson → row; QUIZ → row + QuizEditor "Quiz: {title}"; ATTACHMENT upload + description → DB `LessonAttachment.fileName === "test-attach.txt"` + description persisted; edit flow (Edit lesson → change transcript → Save Changes → "Saved." → student renders `EDITED-` transcript); student Run → stdout + pass badge; malicious python socket via UI → NET BLOCKED no CONNECTED. 12 test lessons + storage files cleaned (course = lec1/lec2/Quiz Check, zero attachments).
- [x] DOCS: CHANGELOG 2026-08-14 entry; PROJECT_MAP Phase 6e; ARCHITECTURE_PLAN Addendum §29; PRODUCTION_READINESS Round 8d; this TODO section.

---

## Quiz lessons — authoring → auto/manual grading → pass-grade gate (2026-08-11) — COMPLETE

- [x] **Schema** (migration `20260811190246_add_lesson_quizzes`, applied via `migrate deploy`, client regenerated): `LessonType` += `QUIZ`; new enum `QuizAttemptStatus` (`PASSED`/`FAILED`/`PENDING_REVIEW`); `Lesson.quiz Json?` (definition snapshot, server-parsed w/ zod); new `QuizAttempt` (`answers Json`, `autoScore`/`manualScore`/`totalScore`/`totalPoints`/`gradePercent`/`passed`/`status`/`attemptNumber`, `reviewedByUserId`/`reviewedAt`, `@@unique([userId, lessonId, attemptNumber])`, indexes `[lessonId, status]` + `[userId]`); `User.quizAttempts` (QuizAttemptUser) + `User.quizReviewed` (QuizReviewer).
- [x] **Validation** `src/lib/validations/quiz.ts`: `quizQuestionSchema` (MULTIPLE_CHOICE/TRUE_FALSE/SHORT_ANSWER; options 2–10; `correctIndices` bounds-refined; SHORT_ANSWER needs `maxLength`), `quizDefinitionSchema` (`passPercent` default 60, `maxAttempts` nullable default null, 1–100 questions), `submitQuizSchema`/`quizReviewSchema`. (Schema evolved from discriminated-union to single object + refine to avoid TS narrowing pain in the editor.)
- [x] **Grading service** `src/lib/services/quiz-grading.ts`: `parseQuizDefinition` (zod), `isAutoGraded`, `gradeAutoQuestion` (exact sorted `selectedIndices` match → points), `gradeQuizSubmission` (per-question), `computeGradePercent`, `decideFinalStatus(grade, pass, manualRequired, manualPending)` — `manualRequired && manualPending` → PENDING_REVIEW, else PASSED/FAILED by pass% threshold.
- [x] **Actions** `src/actions/quiz.ts`: `submitQuizAttempt` (session, lesson must be QUIZ, enrollment ACTIVE guard, rate-limit `quizSubmit` 10/60s, `maxAttempts` enforcement via count, snapshot `{id,type}` per question, `quiz.attempt` audit; with open-ended present → always PENDING_REVIEW on submit; else immediate PASSED/FAILED; PASSED → `markQuizLessonComplete` → `tryIssueCertificate` + recommendation/instructor-badge recompute); `getMyLatestQuizAttempt` (student, per lesson); `getQuizReviewQueue` (instructor/admin owner check, PENDING_REVIEW attempts w/ lesson/module/course + definition); `reviewQuizAttempt` (owner check, rate-limit `quizReview` 20/60s, per-question manual score capped at `q.points`, recompute status PASSED/FAILED, `quiz.review` audit, `quiz_graded` notification, PASSED → complete + cert).
- [x] **Authoring** — course builder (`edit/page.tsx`): QUIZ in the new-lesson type dropdown (`lessonTypeIcon` HelpCircle), per-lesson "Add quiz"/"Edit quiz" button; `QuizEditor` modal (`src/components/instructor/quiz-editor.tsx`): pass mark, max attempts (blank = unlimited), add MCQ/TF/short-answer, per-question points, option add/remove, correct-answer toggles (checkbox MCQ / radio TF), client validation, `saveQuizDefinition` (`src/actions/module.ts`, auth + `assertLessonOwner`, `quiz.definition.save` audit) → `Lesson.quiz`.
- [x] **Student player** — `QuizPlayer` (`src/components/learning/quiz-player.tsx`) + wiring in `player.tsx`/learn page/`src/lib/learn-course.ts` (`quiz` + latest `quizAttempt` loaded): states — passed card (grade%), awaiting-instructor-review (Hourglass), failed card + Retake (clears answers; unlimited by default, respects `maxAttempts`), previous-failed banner + form; validation "answer every question" (`learning.quizAnswerRequired`); submit → `submitQuizAttempt`; **`isPassed`/`isPending` now also read the fresh `result`** (bug found in E2E: after submit the card rendered blank until reload). Manual "Mark Complete & Next" hidden for QUIZ; `markLessonComplete` rejects QUIZ (`CONFLICT: Quiz lessons can only be completed by passing the quiz`).
- [x] **Instructor grading** — `/dashboard/instructor/courses/[id]/quiz-reviews` (client page): queue grouped per quiz lesson (student, attempt #, auto score, per-question answer display incl. correct-answer reveal + open-ended text), per-question Score inputs (≤ points), Submit grades → `reviewQuizAttempt` → PASSED/FAILED feedback + queue refresh; control-center quick-action link added.
- [x] **i18n** en+ar: `learning.quizAnswerRequired` ("Please answer every question before submitting." / "يرجى الإجابة على جميع الأسئلة قبل الإرسال.") + `learning.quizResult` ("Score: {score}%" / "النتيجة: {score}%"). Parity re-verified **2315 = 2315**, 0 missing either way.
- [x] **Verified**: `npx tsc --noEmit` exit 0; `CI=1 npx next build` GREEN (240/240 static). Live CDP real-UI E2E (instructor + student): author quiz "Quiz Check" (MCQ "What is 2+2?" correct `4` + short-answer) on java-course ch1 → definition persisted (passPercent 60, maxAttempts null); student attempt 1 (wrong MCQ + text) → **PENDING_REVIEW** immediately visible; instructor `/quiz-reviews` queue shows 1 pending w/ answer + correct reveal; grade short answer 1/1 → auto 0 + manual 1 = **50% < 60% → FAILED** (DB status FAILED, gradePercent 50), queue clears; student sees "Previous attempt: 50% — not passed" + retake form (unlimited attempts); attempt 2 (correct MCQ `4` + text) → PENDING_REVIEW; instructor grade 1/1 → 100% → **PASSED** (DB status PASSED, passed true, `LessonProgress.completed=true`, `quiz.passed` + 2×`quiz.attempt` audit rows); student reload shows "Quiz passed" + "Score: 100%" + no form. Certificate path exercised (already-issued cert from earlier diploma flow → `issueCertificate` idempotent, no duplicate). Fixed mid-E2E: `getModulesForCourse` Prisma `include`+`select` conflict on the same relation (attachments) — nested `select`; `decideFinalStatus` 4th arg boolean (post-grade `manualPending=false`, not `true`); quiz-player fresh-result state. Test data (Quiz Check lesson + 2 attempts + progress) left in java-course as demo.

---

## BUG FIX POLICY batch 4 — homepage editor save, newsletter campaigns, `/apply/instructor` + intake, promo codes on purchase flows (2026-08-14) — COMPLETE

- [x] **BUG 1 — homepage editor ZodError `"Section title is required"`.** Root cause: DB `HomepageLayoutConfig` en row stores intentionally empty titles (`""`; `SectionRenderer` falls back via `section.title || th(...)`), but the save schema demanded `title: min(1)` → every save threw. Fix: `src/lib/validations/homepage.ts` title optional; `src/actions/homepage.ts` `saveHomepageLayout` normalizes to `title: string`. Live-verified: empty-title save + edit save both green, no ZodError, audit persisted.
- [x] **BUG 2 — newsletter compose/broadcast broken (every campaign FAILED).** Root cause: `src/instrumentation.ts` wired `ResendTransport` whenever `RESEND_API_KEY` existed, and `.env` `EMAIL_FROM = "LNKADEMY <onboarding@resend.dev>"` rejects all recipients except the account owner → 8 failed campaigns. Fix: Resend only when `EMAIL_FROM` does not contain `onboarding@resend.dev`, else `ConsoleLogTransport`. Live-verified: real broadcast QUEUED → SENT; test campaigns deleted, pre-existing FAILED rows left.
- [x] **BUG 3 — `/apply/instructor` discoverability + admin-editable intake.**
  - [x] Footer Company column now has For Instructors (`/for-instructors`) + Apply as Instructor (`/apply/instructor`); `SiteFooterConfig` en DB row rewritten; i18n `footer.applyInstructor` (en+ar).
  - [x] Intake questions config-driven: `PlatformSetting` key `instructorIntakeConfig` = JSON `NonFileDynamicFormField[]` (`nonFileDynamicFormFieldSchema`); `getInstructorIntakeFields()` falls back to canonical 8-field defaults on missing/corrupt.
  - [x] New `boolean` form field type across `src/lib/validations/dynamic-forms.ts` (`buildFormAnswerSchema` required-boolean must equal true), admin dynamic-forms editor (Yes/No entry, checkbox icon), and `dynamic-form-renderer.tsx`.
  - [x] New admin page `/dashboard/admin/instructor-intake` (sidebar "Instructor Intake Questions", ClipboardCheck, admin-only, rate-limited `instructor-intake:{userId}`, audit `instructor.intake.update`): add-type dropdown, reorder up/down, delete, required toggle, per-type options, Save + Reset-to-defaults. Loaded via server action returning `{ fields, defaultFields, allowedTypes }` (no client import of the Prisma-backed service → no `pg` in browser bundle).
  - [x] Apply page rewritten config-driven (`getPublicInstructorIntakeConfig` + `getMyApplication`), renders short_text/email/long_text/number/single_select/multi_select/boolean, client + server validation; `computeHubTrack` reads only `priorTeachingYears` + `hasPriorCourseCreation` defensively.
- [x] **BUG 4 — promo codes unusable on course + diploma purchase (UI only; backend already validated/deducted).**
  - [x] Shared `src/components/checkout/promo-input.tsx` (`validatePromoCode(code, scopeKey)` — course scopeKey=courseId, diploma scopeKey=`""`), wired into `enroll-button.tsx` + `diploma-buy-card.tsx`; discounted price + strikethrough original; controlled `appliedPromo` prop so the chip persists across state transitions.
  - [x] **Extra fix found during E2E:** `insufficient_balance` state rendered no promo input (early return) — users without balance could never apply a promo. Both components now render PromoInput there and re-enable to `idle` when the promo covers the shortfall.
  - [x] i18n `promo.*` namespace (en + ar).
- [x] **Verified live (CDP real UI + real DB), 25/25 steps PASS:** admin intake editor loads 8 fields → edit `priorTeachingYears` label → Save banner → throwaway student (cloned admin hash, deleted after) sees edited label + teaching-channel select + boolean checkbox on `/en/apply/instructor`; student (wallet 325) course: Insufficient balance → promo `VERIFYCOURSE...` 100% → chip `— 100% off` → `Enroll — 0 EGP` + line-through `Enroll — 1,000 EGP` → enrollment ACTIVE + promo uses 0→1; diploma (fresh 1-component test diploma, global promo): same path → "Enroll in diploma" + line-through `Buy diploma — 1,000 EGP` → component enrollment + `diploma.purchase`/`enrollment.create` audits. All test rows + intake setting + throwaway user deleted (intake back to canonical defaults).
- [x] `npx tsc --noEmit` exit 0; `CI=1 npx next build` GREEN.
- [x] DOCS: CHANGELOG 2026-08-14 entry (root causes + verification); PROJECT_MAP + ARCHITECTURE_PLAN notes below; this TODO section.

---

## Homepage + `/apply/instructor` — BUG FIX POLICY incident (2026-08-11) — COMPLETE

- [x] DIAGNOSIS per protocol: git history (19 commits, `git log --all`) proves no delete/rename commit for `src/components/homepage/*` (tracked since `329a9fd`/`0804526`/`31194a7`/`819c8c5`) or `/apply/instructor` (`8cb1f81`/`0804526`); both features present in tree + live (curl 200); deletion hypothesis rejected
- [x] ROOT CAUSE: `HomepageLayoutConfig.locale="en"` row held only 4 sections (`hero`/`sponsored`/`popular_courses`/`category_browser`) vs documented 9; zero `homepage.layout.update` audit rows (no admin save) → reduced out-of-band; homepage renders purely from this config so it shrank
- [x] FIX: restored `en` row to canonical 9-section set (search_hero, category_pills, trending_courses, popular_courses, new_releases, category_browser, sponsored, why_lnkademy, best_instructors) in editor new-format (`id`/`type`/`title`/`visible`) with empty titles → localized i18n headings (old seed-shape configs render raw type names like "trending_courses")
- [x] FIX: `sponsored-rail.tsx` `sectionTitle ?? t(...)` → `||` (nullish treated `""` as real → blank "Sponsored" h2); matches `course-rail`/`instructors-rail` pattern
- [x] Stale-`.next` cleanup (`rm -rf .next` + fresh `next dev`) per protocol Step 3
- [x] VERIFY logged-out `/en` + `/ar`: full section set with localized headings (Trending Now/Popular Courses/New Releases/Browse Categories/Why LNKADEMY?/Trusted Instructors; Arabic equivalents); sponsored rail self-hides on zero active placements (temp placement inserted → "Sponsored" + AD label rendered, then removed)
- [x] VERIFY logged-in (fresh CDP signup user): same full layout
- [x] VERIFY admin `/dashboard/admin/homepage-editor`: 9 sections in canonical order (`data-rfd-draggable-id` = 9), 11-type SECTION_REGISTRY, Save Layout present
- [x] VERIFY `/apply/instructor`: fresh user filled real form (bio 162 chars, domains, hubIntake priorTeachingYears 5, URLs) + submitted → RoleApplication APPLIED (domains `["Web Development","JavaScript","React"]`) + audit `instructor.apply` + notification `application_submitted`; student@ shows correct APPROVED-instructor state
- [x] Route sweep: `/en /ar /en/courses /en/instructors /en/for-instructors /en/apply/instructor /en/sign-in /en/sign-up` all 200; `/en/diplomas` 404 expected (only `[slug]` route exists)
- [x] `npx tsc --noEmit` exit 0; `npx next build` GREEN
- [x] DOCS: CHANGELOG incident entry (root cause + verification + observations); PROJECT_MAP note; this TODO section
- [x] Pre-existing OUT-OF-SCOPE 500s surfaced by sweep, flagged not fixed: `/en/faq` + `/en/contact` (`t.rich()` in Server Components → `Functions are not valid as a child of Client Components`; already noted 2026-08-01); `/en/diplomas/[slug]` (better-auth `useSession` during SSR → `TypeError: Cannot read properties of null (reading 'useRef')`) — **FIXED 2026-08-15** by rendering `DiplomaBuyCard` via `next/dynamic({ ssr: false })` wrapper `diploma-buy-card-client.tsx` (same pattern as `enroll-button-client.tsx`)

---

## Diplomas — instructor bundles + atomic owned-credit purchase + auto-issued certificates (2026-08-11) — COMPLETE

- [x] Prisma migration `20260811105924_add_diplomas` — `Diploma` (slug/title/description/cover/instructorId/price Decimal(10,2)/`pricingPolicy` BUNDLE_ONLY|BUNDLE_OR_SEPARATE/`status` DRAFT|PENDING_REVIEW|PUBLISHED|ARCHIVED/`publishedAt`/`certificateAvailable`), `DiplomaCourse` (`@@unique([diplomaId, courseId])`, sortOrder), `DiplomaCertificate` (`@@unique([userId, diplomaId])`, unique verificationCode, pdfUrl, certificateTemplateId), `Enrollment.diplomaId?` FK (SetNull) + `@@index([diplomaId])` — applied, client regenerated
- [x] `src/actions/diploma.ts` — instructor CRUD + `submitDiplomaForReview`/`publishDiploma` (admin)/`archiveDiploma`/`deleteDiploma`; `assertDiplomaPriceValid` (price ≤ component sum); `getMyPublishedCoursesForDiploma` (owned published courses, `price`→`Number` so no Decimal leaks to client components); `getDiplomaPurchaseContext` (ownedComponentCount/ownedCredit/alreadyEnrolled/finalPrice); `purchaseDiploma` — rate-limited, owned-credit finalPrice, single atomic wallet debit, commission settlement + instructor-earning notification, badge + recommendation recompute; **all-components-owned = 0-EGP grant** (links existing enrollments' `diplomaId`, audit `alreadyOwnedAll`, no HTTP-500 CONFLICT)
- [x] `src/actions/diploma-certificates.ts` — `tryIssueDiplomaCertificate(userId, diplomaId)`: idempotent, PUBLISHED + owns-diploma + all components COMPLETED → PDF upload + pdfUrl + audit `certificate.diploma.issued` + notification `diploma_certificate_issued` → `/verify/{code}`; **P2002-concurrency-hardened** (reuses the row the winning concurrent hook created)
- [x] Hook in `src/actions/certificate.ts` `issueCertificate` — best-effort `tryIssueDiplomaCertificate` for every PUBLISHED diploma containing the completed course
- [x] Routes — `/dashboard/instructor/diplomas` (list + `new` component picker + `[id]` editor w/ "Save & Submit for Review"), admin `/dashboard/admin/approval-queue` DIPLOMA_REVIEW publishing, public `/diplomas/[slug]` detail
- [x] Components — `diploma-buy-card.tsx` (client state machine loading/idle/purchasing/enrolled/insufficient/error + owned-credit credit applied + `currency: "EGP"` i18n fix), `diploma-card.tsx`, `course-diploma-banner.tsx`; `enroll-button.tsx`/banner block BUNDLE_ONLY individual enrollment and deep-link to the diploma; BUNDLE_OR_SEPARATE keeps enroll + "also part of" callout
- [x] i18n `diploma.*` en+ar — parity **2313 = 2313** (0 missing either way)
- [x] `npx tsc --noEmit` exit 0; `npm run build` GREEN
- [x] Live CDP `diploma-e2e.mjs` — **6/6 PASS** on clean state (price>sum guard; both diplomas created + submitted; admin publishes both from DIPLOMA_REVIEW; public pages render; BUNDLE_ONLY java page no enroll + diploma panel + "also part of" diploma B; BUNDLE_OR_SEPARATE keeps enroll + callout; student buy card 600 EGP after 200 owned credit; diploma B single atomic −600 (925→325); diploma A enrolled at 0 EGP; BUNDLE_ONLY block holds)
- [x] `diploma-complete.mts` — **18/18 PASS** (wallet 325, single −600 ledger entry naming the diploma, audit finalPrice=600/ownedCredit=200, instructor earning notification; real `issueCertificate` action completes java; simulated final component completion; diploma A certificate issued w/ PDF + `/verify/{code}` notification + audit, idempotent repeat; diploma B withheld until all 3 components complete; no P2002 stragglers)

---

## Course Detail Redesign — marketplace hero + tabbed content (2026-08-11) — COMPLETE

- [x] Rewrite `src/app/[locale]/(public)/courses/[slug]/page.tsx` — gradient hero (breadcrumb + category deep-link, title, `line-clamp-3` one-liner, instructor deep-link w/ verified + badge tier, stats row, last-updated) + sticky enroll card overlapping the hero (`lg:-mt-56`, `lg:sticky lg:top-24`) with price/Free + `EnrollButtonClient` + money-back + includes list + tags; `order-*` keeps the card above tabs on mobile
- [x] New client `src/components/courses/course-detail-tabs.tsx` — ARIA `role=tablist/tabpanel`, `aria-selected`/`aria-controls`, localized `ariaLabel`, scrollable underline tab bar, inactive panels `hidden`; panels passed as keyed `Fragment` children (fixes React list-key warning)
- [x] Five server-rendered panels from real data — About (description, Requirements + audience, instructor card, FAQ accordion), Outcomes (`learningOutcomes` grid + estimated-hours/certificate callouts), Modules (module accordions + preview badges + durations), Testimonials (rating summary + distribution + review cards + enrolled-only form + empty state), Recommendations (`CourseCard` grid); Outcomes hidden when no `learningOutcomes`, Recommendations hidden when no related courses, Testimonials honest empty state when no reviews
- [x] i18n `course.detail` en+ar (21 keys: sectionsAria/selfPaced/deviceAccess/verifiedInstructor/tabs.*/titles/subtitles/noTestimonials/reviewCta/reviewCtaHint) — parity 2264 = 2264 (0 missing either way)
- [x] `npx tsc --noEmit` exit 0; `npm run build` GREEN (236 pages)
- [x] Live CDP E2E `scripts/peer-verification/course-detail-e2e.mjs` — **20/20 PASS, exit 0** (en degraded tab set + every tab from real data + temporary java-course enrichment exercising all sections then restored to baseline + html empty-testimonials + ar RTL localized tabs; zero console/page errors); re-run clean on a fresh dev server after the build

---

- [x] Prisma migration `20260811021131_add_course_notes` — `CourseNote` (courseId/userId cascade FKs, `@@index([courseId, userId])`) — applied, client regenerated
- [x] `src/lib/learn-course.ts` — `loadLearnCourse(slug)` loader (PUBLISHED gate → requireEnrollment → modules/lessons + per-user progress flattened; `progressSummary`)
- [x] `learn/layout.tsx` shell — `CourseHubShell` (sidebar 7 sections, mobile drawer, header back + `{completed}/{total}` progress bar, right `xl:` quick-links panel); toggle-disabled direct URLs `redirect()` to Course Material
- [x] `learn/page.tsx` rewrite + 6 section pages (`discussion`/`ai`/`grades`/`notes`/`info`/`peer-review`) — bookmarkable URLs, each loads independently
- [x] New client components — `course-hub-shell.tsx`, `course-hub-sidebar.tsx`, `grades-progress.tsx`, `course-peer-review.tsx`, `course-notes.tsx`
- [x] `Player` `embedded` prop (no full-page top bar) + `AiAssistantPanel` `defaultOpen`
- [x] `src/actions/notes.ts` — get/add (`requireEnrollment`, 5000 cap, `EMPTY_NOTE`/`NOTE_TOO_LONG`) / delete (owner-only `UNAUTHORIZED`/`NOT_FOUND`/`FORBIDDEN`)
- [x] i18n `course.hub` + `course.notes` en/ar; post-audit cleanup — Course Info modules card fixed (`modulesLabel` + `moduleCount`), `noPeerScores` empty state, dead keys removed — parity 2243 = 2243 (0 missing)
- [x] `npx tsc --noEmit` exit 0; `npm run build` GREEN
- [x] Live CDP E2E `hub-e2e.mjs` — **17/17 PASS, exit 0** (SECTIONS precompile loop, `navTo` URL assert, `NEXT_LOCALE=en` reset, `process.exit(0)`); legacy per-lesson localStorage notes untouched

---

## Peer Review: Per-Course Config + Reporting (2026-08-10) — COMPLETE

- [x] Prisma migration `20260810120536_add_peer_review_config` — `RubricCriterion.type` (NUMERIC/PASS_FAIL/TEXT) + `required`, `PeerReviewConfig` singleton per course (minReviews, anonymous, deadlineDays, minFeedbackLength, reviewerEligibility), `PeerReview` += reported/reportReason/reportResolved — applied, client regenerated
- [x] `src/actions/review.ts` rewritten — `getPeerReviewConfig` (fallback defaults), `getCourseReviewConfig`/`updateCourseReviewConfig` (upsert + audit `review.config.update`), `assignReviewers` (deadline + eligibility gates), `createReview` (assignment deadline, `INVALID_FEEDBACK` min-length, dynamic `validateAnswers`, auto-REVIEWED at minReviews), `getReviews` anonymous masking, `reportReview` (author-only, double-report guard), `getReportedReviews(courseId?)`, `resolveReviewReport`, `getReviewPageData` (config/deadlinePassed/isAuthor/reported state)
- [x] `src/actions/rubric.ts` — criterion `type` + `required` passthrough (create/update, audit details)
- [x] Validations — `updateReviewConfigSchema`, `reportReviewSchema`, `criterionTypeSchema`, `peerReviewEligibilitySchema`
- [x] Permissions — `review.report` / `review.config.manage` / `review.report.resolve`; admin Reported Reviews page registration
- [x] Notifications — `peer_review_reported` union member
- [x] Student UI — dynamic review form (NUMERIC/PASS_FAIL/TEXT), author `ReportButton` + anonymous label + deadline banner, hub minReviews/deadline/criteria display
- [x] Instructor UI — `rubric-editor.tsx` type selector + required toggle; new `review-config-editor.tsx`; `course-reviews-panel.tsx` Reported Reviews tab + resolve
- [x] Admin — `/dashboard/admin/reported-reviews` page (list + resolve); sidebar `nav.reportedReviews`
- [x] i18n en/ar parity 2193 = 2193 (0 missing)
- [x] `npx tsc --noEmit` exit 0; `npm run build` GREEN
- [x] Live CDP E2E — java numeric-attributed-min3 16/16 (`peer-e2e.mjs`); html-css-js pass/fail+anonymous+deadline+20-char 12/12 (`config-e2e.mjs`) incl. report → instructor panel → admin resolve → panels clear

---

---

## Phase 1: Foundation (COMPLETE)

- [x] Initialize Next.js 16 project
- [x] Install all dependencies
- [x] Configure TypeScript strict mode + path aliases
- [x] Design tokens in globals.css
- [x] Create Prisma schema (all models + enums)
- [x] Fix Prisma 7 breaking changes (config.ts, driver adapter)
- [x] `npx prisma generate` — passes
- [x] `npx next build` — passes (zero type errors)
- [x] Create `lib/db.ts` (Prisma singleton + PrismaPg adapter)
- [x] Create `lib/auth.ts` (better-auth server config)
- [x] Create `lib/auth-client.ts` (better-auth client)
- [x] Create `app/api/auth/[...all]/route.ts`
- [x] Create `lib/authorization.ts` (can() module, 35+ actions, 10 roles)
- [x] Create `lib/storage.ts` (abstracted file storage)
- [x] Create `lib/validations/` (auth, course, wallet, admin, volunteer, index)
- [x] Create `lib/services/settings.ts`
- [x] Create `lib/services/notification.ts`
- [x] Create `lib/services/audit.ts`
- [x] Create `lib/services/wallet.ts`
- [x] Create `prisma/seed.ts`
- [x] Create base layout + header + sidebar + workspace switcher
- [x] Create auth pages (sign-in, sign-up)
- [x] Create `proxy.ts` (route protection)
- [x] Create `dev/style-guide` page

## Phase 2: Database & Auth Verification (COMPLETE)

- [x] **PostgreSQL via Docker** — container `my-postgres`, port 5433, password `your_password`
- [x] `.env` updated — `postgresql://postgres:your_password@localhost:5433/lnkademy`
- [x] Database `lnkademy` created
- [x] Run `npx prisma migrate dev --name init` — migration `20260722162541_init` applied
- [x] Run `npx prisma migrate reset --force` + re-seed (fixed bad password hashes)
- [x] Seed verified — 3 users, 4 role assignments, 3 wallets, 10 settings, 10 categories, 2 homepage layouts, 1 sponsored rate
- [x] Sign-up flow — creates user with token; auto-assigns Student role + Wallet via `databaseHooks` plugin
- [x] Sign-in flow — all 3 demo accounts work
- [x] Session persistence — verified via `GET /api/auth/get-session` with cookie
- [x] Role auto-assignment — `test3@test.com` sign-up confirmed Student role + Wallet auto-created
- [x] Sign-out — works (requires `Origin` + `Content-Type` headers, standard browser behavior)
- [x] `npx next build` — passes (zero type errors)
- [x] **Decision: Removed `autoAssignStudentRole` plugin** — was crashing server process; sign-up page calls `completeSignUp` server action as fallback (client-side)
- [x] Fix: `useUserRoles()` hook replaces broken `(session.user as Record<string, unknown>).roleAssignments` pattern in sidebar + workspace-switcher

## Phase 3: Roles & Permissions Verification (COMPLETE)

- [x] Test `can()` function with seeded users — 12 pass/fail traces per role (admin: 4, instructor: 4, student: 4, null user: 1)
- [x] Test workspace switcher role detection — 4 traces (admin sees 2, instructor sees 2, student sees 1, revoked instructor → 1)
- [x] Test unauthorized access blocking — 2 server action calls (student denied, instructor denied — both server-side)
- [x] Verification page at `/dev/phase3-verify` — all 19 tests pass
- [x] `npx next build` — passes (zero type errors)

## Phase 4a: Category & Course CRUD Server Actions (COMPLETE)

- [x] Fix authorization: `course.publish` → ADMIN/SUPER_ADMIN only (was incorrectly INSTRUCTOR)
- [x] Create `src/lib/slug.ts` — `generateSlug()` (& → and, Arabic preserved, dedup via DB)
- [x] Add category validation schemas to `src/lib/validations/course.ts`
- [x] Create `src/actions/category.ts` — Admin CRUD + public read
- [x] Create `src/actions/course.ts` — create/update/submitForReview/publish/unpublish
- [x] Authorization: owner-only update + admin-only publish/unpublish
- [x] Create `src/actions/verify-phase4a.ts` — server action test functions
- [x] Create `/dev/phase4a-verify` page — slug, auth denial, draft visibility tests
- [x] `npx next build` — passes (zero type errors)

## Phase 4b: Course Catalog UI (Module 3) (COMPLETE)

- [x] Seed 12 test courses (10 PUBLISHED, 1 DRAFT, 1 PENDING_REVIEW) + 10 reviews
- [x] Expand `getCatalogCourses` query — category, level, language, price range, rating, search, sort
- [x] Expand `getCourseBySlug` — include reviews with user info + `getReviewStats`
- [x] Create `CourseCard` component (price via formatPrice, level badge, rating, enrollment count)
- [x] Create `FilterBar` client component — URL-state-driven via useSearchParams, no full page reload
- [x] Create `/courses` catalog page (server component reading searchParams)
- [x] Create `/courses/[slug]` course detail page (syllabus tree, reviews, price, enroll CTA placeholder)
- [x] Prisma Decimal serialization fix (Decimal → plain number before passing to client components)
- [x] Header added to root layout (via HeaderClient dynamic import for SSR safety)
- [x] EnrollButton rendered via client wrapper (dynamic import, ssr:false for better-auth compatibility)
- [x] DRAFT/PENDING_REVIEW course 404s verified (both return 404 for non-owner)
- [x] URL round-trip verified (18 filter combinations + 5 course detail pages)
- [x] `npx next build` — passes (zero type errors)

## Phase 4c: Instructor & Student Public Profiles (Module 3) (COMPLETE)

- [x] Create `src/actions/profile.ts` — `getInstructorProfile(id)` + `getStudentProfile(username)` server actions
- [x] Instructor stats computed live from DB (enrollment aggregate + course aggregate, not denormalized only)
- [x] Create `/instructors/[id]/page.tsx` — verified badge, bio, experience, domains, social links, 4-stat grid, PUBLISHED courses only
- [x] Create `/u/[username]/page.tsx` — bio, verified certificates list, empty state with "Browse Courses" CTA
- [x] Seed `InstructorProfile` + `PublicProfile` records via `prisma/seed-profiles.ts`
- [x] DRAFT + PENDING_REVIEW courses excluded from instructor public course grid (verified: 0 matches for "Upcoming Rust" and "GraphQL")
- [x] 404 for nonexistent ID, nonexistent username, hidden profile (visible: false)
- [x] Arabic content renders correctly on instructor page
- [x] Prisma Decimal serialization fix in `getInstructorProfile` (price Decimal → number)
- [x] `npx next build` — passes (zero type errors, 12 routes — 6 static, 6 dynamic)

## Phase 5a: Wallet Top-Up & Admin Credit (Module 4) (COMPLETE)

- [x] Create `src/actions/wallet.ts` — submitTopUpRequest, approveTopUpRequest, rejectTopUpRequest, adminDirectCredit, getPendingTopUpRequests, getTopUpRequestsByUser, getMyWalletBalance, getAnyWalletBalance
- [x] Top-up submission: amount, paymentMethod, transactionRef, receiptUrl → creates TopUpRequest in PENDING_APPROVAL
- [x] Admin approve: creates exactly one WalletLedgerEntry of type TOP_UP, credits wallet atomically via `$transaction`, fires notification
- [x] Admin reject: zero ledger entries created, requires reason string, fires notification
- [x] Admin direct credit: WalletLedgerEntry tagged ADMIN_ADJUSTMENT with admin's userId and required reason
- [x] Every admin action produces AuditLog row (wallet.topup.approve, wallet.topup.reject, wallet.credit.admin)
- [x] Create `src/actions/verify-phase5a.ts` — 5 verification tests against live DB
- [x] Create `/dev/phase5a-verify` page — client-side test runner
- [x] **Wallet invariant verified**: sum(WalletLedgerEntry.amount) === Wallet.balance holds after approve (500=500), reject (0 ledger entries), admin credit (1300=1300), and stress test (7 ops, 350=350)
- [x] **Reject produces zero ledger entries** — verified: 1 entry total (from approve only), reject adds none
- [x] **Audit log completeness** — 4 entries verified: approve, reject, 2x admin credit
- [x] **Stress test** — 7 sequential mixed operations (4 credits + 3 debits), invariant holds throughout
- [x] `npx next build` — passes (zero type errors, 13 routes)

## Phase 5b: Enrollment Flow (Module 4) (COMPLETE)

- [x] Create `src/actions/enrollment.ts` — `enrollCourse`, `refundEnrollment`, `getMyEnrollments`, `isEnrolledInCourse`
- [x] Free course enroll — instant ACTIVE, no wallet interaction, zero ledger entries
- [x] Paid course enroll — single atomic `$transaction`: debit WalletLedgerEntry (ENROLLMENT_PURCHASE) + Enrollment row (ACTIVE) + walletDebitEntryId linked
- [x] Insufficient balance — zero ledger entries, zero enrollment rows, clear INSUFFICIENT_BALANCE error
- [x] Refund — credits wallet via `createWalletEntry` (ENROLLMENT_REFUND), flips Enrollment to CANCELLED, audit log + notification
- [x] Enrollment actions follow Authorization → Validation → Service → DB → Audit → Notification mutation pattern
- [x] `enrollment.create` action requires STUDENT role, `enrollment.approve/reject` requires ADMIN/SUPER_ADMIN
- [x] Wire real enroll button on `/courses/[slug]` — free, paid (shows price), insufficient balance (shows error + top-up link), already enrolled (shows checkmark), loading state
- [x] Create `src/actions/verify-phase5b.ts` — 5 verification tests: free enroll, paid enroll (atomic + invariant), insufficient balance (zero rows), refund (CANCELLED + credit), stress test (multiple enrollments)
- [x] Create `/dev/phase5b-verify` page — client-side test runner
- [x] `enrollment_completed` and `enrollment_refunded` notification types added to `NotificationType`
- [x] `npx next build` — passes (zero type errors)

## Phase 5c: Promo Codes, Sponsored Placement, Payouts (Module 4) (COMPLETE)

- [x] Create `src/actions/promo.ts` — admin CRUD for promo codes (create, update, delete, list, validate)
- [x] Create `src/actions/sponsored.ts` — instructor purchases sponsored placement from rate card (SponsoredPlacementRate), admin manages rates
- [x] Create `src/actions/payout.ts` — instructor payout request (min threshold from PlatformSetting), admin approve/reject with SLA dueBy
- [x] Update `src/actions/enrollment.ts` — promo code validation + discount calculation (FIXED/PERCENTAGE) + instructor earnings accrual (INSTRUCTOR_EARNING wallet entry)
- [x] Promo code validation: expiry, maxUses, course scope, isActive — all checked atomically
- [x] Discount calculation: FIXED = min(discountValue, price), PERCENTAGE = round(price * value / 100) — never below zero
- [x] Sponsored placement priced from `SponsoredPlacementRate` table (not hardcoded) — instructor wallet debited, placement record created atomically
- [x] Payout minimum threshold from `PlatformSetting("min_payout_amount_egp")` — SLA dueBy from `PlatformSetting("payout_sla_days")`
- [x] Instructor earnings: `PlatformSetting("instructor_earning_percent")` of net price credited as INSTRUCTOR_EARNING on each paid enrollment
- [x] All numeric values (prices, thresholds, durations, percentages) sourced from PlatformSetting — zero bare literals in production code
- [x] Self-check: grep confirms no suspicious numeric literals — only `/100` math constants and `getNumberSetting()` default fallbacks
- [x] Wallet invariant holds through all Phase 5c operations (promo enrollment, sponsored placement, payout)
- [x] Create `src/actions/verify-phase5c.ts` — 5 verification tests: FIXED promo, PERCENTAGE promo, sponsored placement, payout+approve, stress (mixed ops)
- [x] Create `/dev/phase5c-verify` page — client-side test runner
- [x] Notification types: `instructor_earning`, `sponsored_placement_purchased`, `payout_requested` added
- [x] Seed: `instructor_earning_percent` (70) and `payout_sla_days` (7) settings added
- [x] Validation schemas expanded: `updatePromoCodeSchema`, `purchaseSponsoredPlacementSchema`, `updateSponsoredRateSchema`, `payoutReviewSchema`
- [x] `npx next build` — passes (zero type errors, 15 routes)

## Phase 6a: Learning Player Layout + Anti-Cheat (COMPLETE)

- [x] Player layout at `/courses/[slug]/learn` — main pane (video player, attachments, discussion stub) + sidebar (module/lesson tree with completion checkmarks)
- [x] Server-side access control — only ACTIVE enrollment student (or owning instructor/admin) can reach `/learn` route; non-enrolled users get 404
- [x] Server-side cumulative real watch-time tracking via periodic progress pings (`LessonProgress.watchedDurationSec`)
- [x] Anti-cheat: seeking/scrubbing ahead does NOT count toward watched duration (delta > 50% of duration rejected)
- [x] Auto-complete lesson at configurable threshold from `PlatformSetting("lesson_completion_threshold")`
- [x] Manual "Mark complete & go to next" button as explicit alternate path
- [x] `recordWatchPing` — server action with anti-cheat validation (rejects negative delta, excessive delta, already-completed lessons)
- [x] `markLessonComplete` — server action for manual completion
- [x] `requireEnrollment` helper added to `enrollment.ts` — reusable access gate for learning routes
- [x] Authorization actions: `lesson.read` (STUDENT, INSTRUCTOR, INSTRUCTOR_ASSOCIATE, ADMIN, SUPER_ADMIN), `lesson.complete` (STUDENT only)
- [x] Create `src/actions/verify-phase6a.ts` — 5 verification tests: scrub forward rejected, real watch accumulates, auto-complete at threshold, manual mark complete, seek backward ignored
- [x] Create `/dev/phase6a-verify` page — client-side test runner
- [x] Self-check: grep confirms threshold read from `PlatformSetting`, not bare literal
- [x] `npx next build` — passes (zero type errors, 17 routes)

## Phase 6b: Certificates (COMPLETE)

- [x] Certificate issuance on 100% course completion (idempotent via `@@unique([userId, courseId])`)
- [x] `certificate.issue` authorization action added (STUDENT only)
- [x] Auto-issue on `recordWatchPing` (auto-complete) and `markLessonComplete` (manual)
- [x] Enrollment status flips to COMPLETED + completedAt on certificate issuance
- [x] Public certificate verification page at `/verify/[code]` (no auth required)
- [x] PDF export via jsPDF — client component generates A4 landscape certificate with title, recipient, course, instructor, date, verification code
- [x] `getMyCertificates` for authenticated user's certificate list
- [x] Notification + audit log on certificate issuance
- [x] Create `src/actions/verify-phase6b.ts` — 6 verification tests: partial completion (no cert), full completion (issues cert), idempotency (same cert returned), valid code (public verify), invalid code (null), getMyCertificates (includes cert)
- [x] Create `/dev/phase6b-verify` page — client-side test runner
- [x] `npx next build` — passes (zero type errors, 19 routes)

## Phase 7: Community & Peer Review (Modules 6-7) (COMPLETE)

- [x] Authorization actions added: `discussion.message.delete`, `submission.create`, `submission.view`, `review.create`, `review.view`, `rubric.manage`
- [x] Notification types added: `peer_review_assigned`, `peer_review_submitted`, `project_submission_received`
- [x] Zod validation schemas: `createMessageSchema`, `pinMessageSchema`, `deleteMessageSchema`, `submitProjectSchema`, `createReviewSchema`, `assignReviewersSchema`, `createRubricCriterionSchema`, `updateRubricCriterionSchema`, `deleteRubricCriterionSchema`
- [x] `src/actions/discussion.ts` — `getChannels`, `getMessages` (threaded), `createMessage` (with parentMessageId for replies), `pinMessage`, `deleteMessage`
- [x] Discussion access control — only enrolled students (+ instructor) can access channel messages; server-side verified via enrollment check
- [x] `src/actions/rubric.ts` — `getRubric`, `createCriterion`, `updateCriterion`, `deleteCriterion` (instructor-managed with ownership check)
- [x] `src/actions/submission.ts` — `submitProject` (enrolled students only, one per course), `getSubmissions` (instructor sees all, student sees own), `getSubmission`
- [x] `src/actions/review.ts` — `assignReviewers` (instructor assigns enrolled peers, blocks self-assignment), `createReview` (rubric-scored, validates against actual RubricCriterion set, normalized to 5.0), `getReviews`
- [x] Community UI: `DiscussionThread` (channel tabs, threaded messages, inline reply), `MessageItem` (author avatar, timestamp, pin badge, reply thread expand), `MessageInput`
- [x] Review UI: `SubmissionForm` (title, description, URL), `ReviewForm` (per-criterion scoring buttons, feedback textarea, normalized score display), `RubricEditor` (CRUD for instructor)
- [x] Discussion stub in `player.tsx` replaced with real `DiscussionThread` component
- [x] Seed data: DiscussionChannel, 4 threaded messages, 4 rubric criteria, 1 project submission, 1 peer review
- [x] Create `src/actions/verify-phase7.ts` — 10 verification tests: get channels, get threaded messages, create message, pin message, get rubric, create/delete criterion, get submissions, get reviews, cleanup
- [x] Create `/dev/phase7-verify` page — client-side test runner
- [x] `npx next build` — passes (zero type errors, 20 routes)

## Phase 8: Instructor Dashboard (Module 8) (COMPLETE)

- [x] Validation schemas: `applyAsInstructorSchema`, `reviewInstructorApplicationSchema`, `appointAssistantSchema`, `revokeAssistantSchema`, `createModuleSchema`, `updateModuleSchema`, `deleteModuleSchema`, `createLessonSchema`, `updateLessonSchema`, `deleteLessonSchema`, `addAttachmentSchema`, `removeAttachmentSchema`, `reorderModulesSchema`, `reorderLessonsSchema`
- [x] Notification types added: `application_submitted`, `application_approved`, `application_rejected`, `assistant_appointed`
- [x] `src/actions/instructor.ts` — `applyAsInstructor` (student → INSTRUCTOR application via RoleApplication), `getMyApplication`, `getInstructorApplications` (admin), `reviewInstructorApplication` (admin — approve creates role assignment + InstructorProfile, reject notifies applicant), `getInstructorAnalytics` (live aggregates), `getInstructorEarnings` (wallet + ledger), `appointAssistant` (INSTRUCTOR_ASSOCIATE scoped to COURSE), `revokeAssistant`, `listAssistants`, `getInstructorDashboardSummary`, `getMyCourses`
- [x] `src/actions/module.ts` — `createModule`, `updateModule`, `deleteModule`, `reorderModules`, `createLesson`, `updateLesson`, `deleteLesson`, `reorderLessons`, `addAttachment`, `removeAttachment`, `getModulesForCourse`, `getLessonForEdit` — all with course ownership check
- [x] Instructor dashboard home `/dashboard/instructor` — stats cards (courses, students, wallet, pending reviews), quick actions, recent enrollments
- [x] My Courses `/dashboard/instructor/courses` — course list with status icons, edit links
- [x] New Course `/dashboard/instructor/courses/new` — create form with category, level, language, price
- [x] Course Builder `/dashboard/instructor/courses/[id]/edit` — expandable modules, lesson CRUD (type, title, content, preview), submit for review
- [x] Analytics `/dashboard/instructor/analytics` — course performance table (students, ratings, reviews, price), recent enrollments
- [x] Earnings `/dashboard/instructor/earnings` — wallet balance, payout request (bank/Vodafone Cash/InstaPay), transaction ledger, payout history
- [x] Assistants `/dashboard/instructor/assistants` — appoint user to course with INSTRUCTOR_ASSOCIATE role, revoke access, notes
- [x] Admin Instructor Applications `/dashboard/admin/instructor-applications` — list applications, view bio/experience/domains, approve (creates INSTRUCTOR role + InstructorProfile) or reject with reason
- [x] Apply as Instructor `/apply/instructor` — application form with bio, domains, CV, social links; shows existing status
- [x] For Instructors landing page `/for-instructors` — feature cards, CTA to apply
- [x] Fixed Phase 7 validation drift: `createReviewSchema` score max 5 → 10
- [x] Removed dead code: no-op `enrolledCount: { increment: 0 }` in submission.ts
- [x] Create `src/actions/verify-phase8.ts` — 10 verification tests
- [x] Create `/dev/phase8-verify` page — client-side test runner
- [x] `npx next build` — passes (zero type errors, 30 routes)

## Phase 9: Volunteer/HR (Module 9) (COMPLETE)

- [x] Schema: Added `headUserId`/`viceHeadUserId` FK relations to Committee → User (migration `20260726231855`)
- [x] Notification types added: `task_completed`, `points_awarded`, `points_deducted`, `committee_joined`, `committee_member_added`, `committee_member_removed`
- [x] Authorization actions added: `volunteer.task.edit`, `volunteer.task.delete`, `volunteer.points.view`, `committee.create`, `committee.edit`, `committee.delete`, `committee.member.approve`, `committee.member.remove`, `committee.view.all`
- [x] Validation schemas added: `updateCommitteeSchema`, `deleteCommitteeSchema`, `approveJoinRequestSchema`, `removeVolunteerSchema`, `updateTaskSchema`, `deleteTaskSchema`
- [x] `src/actions/volunteer.ts` — `createCommittee`, `updateCommittee`, `deleteCommittee`, `getCommittees`, `getCommitteeById`, `joinCommittee`, `approveJoinRequest`, `removeVolunteer`, `getMyVolunteerProfile`, `createTask`, `updateTask`, `deleteTask`, `updateTaskStatus`, `getTasksForCommittee`, `getMyTasks`, `awardPoints`, `getMyPoints`, `getCrossCommitteeActivity`, `getVolunteerDashboardSummary`
- [x] Volunteer home `/dashboard/volunteer` — stats, quick actions, recent tasks
- [x] Volunteer tasks `/dashboard/volunteer/tasks` — task list with status filter, status transitions
- [x] Volunteer points `/dashboard/volunteer/points` — balance, points ledger
- [x] Admin committees `/dashboard/admin/committees` — committee CRUD, member/task counts, head/vice-head
- [x] Seed data: 2 committees, 1 volunteer profile, 3 tasks, 3 points entries
- [x] Points ledger balance reconstruction verified — `balanceAfter` tracks running total
- [x] Create `src/actions/verify-phase9.ts` — 10 verification tests
- [x] Create `/dev/phase9-verify` page — client-side test runner
- [x] `npx next build` — passes (zero type errors, 35 routes)

## Phase 10a: Admin Panel — Core (Module 10, Part 1) (COMPLETE)

- [x] Fixed Phase 9: `deleteCommittee` member/task guard, `updateTask`/`deleteTask`/`awardPoints` can() call fix
- [x] `src/actions/admin.ts` — `getAdminDashboardStats`, `listUsers` (paginated, searchable), `getUserDetail`, `grantUserRole` (creates RoleAssignment), `revokeUserRole` (sets revokedAt), `listAllCourses` (all statuses), `listEnrollments` (filterable), `getPlatformSettings`, `updatePlatformSetting`
- [x] `src/actions/audit-viewer.ts` — `queryAuditLogs` (action, actor, date range filters), `getAuditActions` (distinct action list)
- [x] `src/lib/services/audit.ts` — extended `getAuditLogs` with `actionPrefix`, `startDate`, `endDate`; added `getDistinctActions`
- [x] Admin home `/dashboard/admin` — 6 stat cards (users, courses, enrollments, pending top-ups, pending payouts, pending reviews) + total wallet balance
- [x] User management `/dashboard/admin/users` — search by name/email, paginated list with role badges, detail modal with wallet/enrollment/role info, grant/revoke roles via proper RoleAssignment (audit-logged + notification-sent)
- [x] Top-up queue `/dashboard/admin/topup-requests` — wired to Phase 5a `getPendingTopUpRequests`, `approveTopUpRequest`, `rejectTopUpRequest`
- [x] Course review `/dashboard/admin/courses` — all-status listing (DRAFT/PENDING_REVIEW/PUBLISHED/ARCHIVED), status filter tabs, publish/unpublish wired to Phase 4a actions
- [x] Settings editor `/dashboard/admin/settings` — all PlatformSettings with typed inputs (BOOLEAN toggle, NUMBER input, STRING text, JSON textarea), inline edit+save, takes effect without restart
- [x] Audit log viewer `/dashboard/admin/audit-log` — filterable by action type, actor ID, start/end date; shows actor name/email, target type/ID, details JSON
- [x] 10 verification tests at `/dev/phase10a-verify`
- [x] `npx next build` — passes (zero type errors, 37 routes)

## Phase 10b: Admin Panel — Remaining (Module 10, Part 2) (COMPLETE)

- [x] `listAllPayoutRequests` added to `src/actions/admin.ts` — paginated, status-filterable
- [x] Payout queue `/dashboard/admin/payouts` — all-status listing, approve wired to `approvePayoutRequest`, reject with reason
- [x] Promo code CRUD `/dashboard/admin/promo-codes` — create (code, type, value, max uses, expiry), toggle active/inactive, delete
- [x] Sponsored pricing `/dashboard/admin/sponsored-pricing` — add/edit rate cards per section, toggle active, price per day
- [x] Enrollments management `/dashboard/admin/enrollments` — table view with status filter, progress bar, client-side search
- [x] Homepage editor `/dashboard/admin/homepage-editor` — add/remove/reorder/toggle sections, saves to `HomepageLayoutConfig` JSON
- [x] `src/actions/homepage.ts` — `getHomepageLayout`, `saveHomepageLayout` (avoids `pg` in client bundle)
- [x] `npx next build` — passes (zero type errors, 42 routes)

## Phase 11: CMS & Recommendations (Module 11) (COMPLETE)

- [x] Schema: Added `RecommendationScore` model with `@@unique([userId, courseId])`, indexed on `[userId, compositeScore(desc)]`
- [x] Migration `20260727000242_add_recommendation_scores` applied
- [x] `src/lib/queue.ts` — BullMQ queue setup, `enqueueRecommendationRecompute`, `enqueueBulkRecommendationRecompute` (deduplication enabled, 2s delay to batch rapid events)
- [x] `src/lib/services/recommendation.ts` — Weighted scoring: categoryAffinity 0.35, recencyScore 0.25 (14-day half-life), completionSignal 0.20, popularityScore 0.20; `computeRecommendationScores`, `recomputeAndPersistScores` (top 100 candidates), `getRecommendedCourses`
- [x] `src/lib/jobs/recommendations.ts` — BullMQ Worker, concurrency 5, rate limited 20/min, self-starting on import
- [x] `src/instrumentation.ts` — Next.js instrumentation hook starts recommendation worker on server boot
- [x] `src/actions/enrollment.ts` updated — `enqueueRecommendationRecompute(userId)` wired after free and paid enrollment
- [x] `src/actions/learning.ts` updated — `enqueueRecommendationRecompute(userId)` wired after certificate issuance (course completion)
- [x] `src/actions/homepage.ts` rewritten — `getHomepageData()` server action fetches layout config, sponsored placements, recommendations, popular courses, categories; `parseSections` normalizes old seed format; admin editor functions preserved
- [x] `src/app/page.tsx` rewritten — server component fetching `getHomepageData()` and passing to `HomepageClient`
- [x] Section components: `hero-section.tsx`, `course-rail.tsx`, `sponsored-rail.tsx` (with "AD" badge + accent border), `category-browser.tsx`, `course-card.tsx`, `section-renderer.tsx` (dynamic switch on section.type), `homepage-client.tsx`
- [x] Sponsored rail structurally separate from organic rails — reads from `SponsoredPlacement` table, never mixed into `CourseRail`
- [x] Homepage for non-logged-in users: popular courses (sorted by enrolledCount + averageRating); authenticated: personalized recommendations
- [x] Five section types registered: `hero`, `popular_courses`, `recommended_courses`, `sponsored`, `category_browser`
- [x] Seed: Two users with different enrollment histories (student: web dev, test user: data science) for personalized rail testing
- [x] Create `src/actions/verify-phase11.ts` — 10 verification tests
- [x] Create `/dev/phase11-verify` page — client-side test runner
- [x] `next.config.ts` updated — `bullmq` and `ioredis` added to `serverExternalPackages`
- [x] `npm install bullmq ioredis` — added to dependencies
- [x] `npx next build` — passes (zero type errors, 43 routes)
- [x] Recommendation scoring verified: 7 scores persisted per user, different 2nd/3rd picks confirming personalization

## Phase 12: SEO (Module 13) (COMPLETE)

- [x] `src/app/robots.ts` — dynamic robots.txt (`MetadataRoute.Robots`), disallows `/dashboard/`, `/dev/`, `/api/`, `/sign-in`, `/sign-up`, `/apply/`, includes sitemap URL
- [x] `src/app/sitemap.ts` — dynamic sitemap.xml (`MetadataRoute.Sitemap`), queries DB for published courses, instructor profiles, public student profiles, certificate verification pages, static pages
- [x] Course detail `/courses/[slug]` — `generateMetadata()` with title/description/OG/Twitter/canonical + JSON-LD Course schema (name, provider, instructor, category, level, language, lessons, duration, aggregateRating, offers)
- [x] Instructor profile `/instructors/[id]` — `generateMetadata()` with title/description/OG/Twitter/canonical + JSON-LD Person schema (name, jobTitle, description, knowsAbout, sameAs, memberOf, aggregateRating)
- [x] Student profile `/u/[username]` — `generateMetadata()` with title/description/OG/Twitter/canonical
- [x] Catalog `/courses` — enriched static metadata with OG/Twitter tags
- [x] `.env` updated — `NEXT_PUBLIC_BASE_URL` added (required for sitemap/canonical URLs)
- [x] Runtime verification: robots.txt output correct, sitemap includes all 10 PUBLISHED courses + 1 instructor + 2 students + 3 static pages, JSON-LD valid on course and instructor pages
- [x] `npx next build` — passes (zero type errors, 45 routes)

## Phase 13: i18n (Module 16) — COMPLETE (2026-07-31; was marked NOT IMPLEMENTED)

- [x] next-intl config (en/ar) — `src/i18n/routing.ts` (locales `["en","ar"]`, default `en`, `localePrefix: "as-needed"`), `next-intl/plugin` wired in `next.config.ts`
- [x] Locale prefix routing — `src/app/[locale]/` tree, `generateStaticParams` in layouts, i18n-aware `navigation.ts`/`request.ts`
- [x] RTL layout mirroring — `src/app/[locale]/layout.tsx` sets `dir={locale === "ar" ? "rtl" : "ltr"}`; RTL-compatible menus/sidebars
- [x] All strings through i18n layer — `messages/{en,ar}/common.json` (1243 en / 1173 ar keys) consumed via `useTranslations`/`getTranslations` across UI
- [x] Key-parity gap closed 2026-07-31 — missing `dashboard.instructor.*` translations added to `ar`; ar-only keys back-ported to `en`; en↔ar key parity now 1:1 (verified by script)
- [x] Note: i18n was marked "NOT IMPLEMENTED" since the i18n skeleton phase; entries in PROJECT_MAP/PRODUCTION_READINESS reflected that stale state until the 2026-07-31 completion pass.

## Phase 14: Security Hardening (FINAL PHASE) — COMPLETE

- [x] Rate limiting — Redis-backed `rate-limiter-flexible` on 7 sensitive mutation points (watch ping, enrollment, top-up, admin credit, payout, homepage layout, sign-up)
- [x] Security headers — X-Frame-Options DENY, X-Content-Type-Options nosniff, Referrer-Policy strict-origin-when-cross-origin, Permissions-Policy, X-XSS-Protection
- [x] XSS sanitization — DOMPurify on TEXT lesson `dangerouslySetInnerHTML` content (stored XSS vector closed)
- [x] Audit logging gaps filled — 4 missing audit logs added (watch ping auto-completion, manual lesson completion, homepage layout save, sign-up)
- [x] Zod validation gaps filled — 7 missing schemas added (watchPing, markComplete, refundEnrollment, requestPayout, deletePromoCode, issueCertificate, saveLayout)
- [x] Full regression pass — all 49 routes build cleanly; all admin pages (13), instructor pages (5), volunteer pages (3), learning player, SEO (robots.txt, sitemap.xml, JSON-LD, OG tags), auth flows, course catalog, course detail, instructor profile, student profile verified at HTTP 200
- [x] TypeScript strict compilation — zero errors
- [x] `npx next build` — passes (zero type errors, 49 routes)
- [x] CHANGELOG.md updated
- [x] PROJECT_MAP.md updated

## Bug Fix: DB Crash Resilience + Missing Student Dashboard Routes — COMPLETE

- [x] `getHomepageData()` wrapped in try/catch — returns safe empty defaults on DB failure
- [x] `docker-compose.yml` created — Postgres + Redis with `restart: unless-stopped`
- [x] `src/app/error.tsx` global error boundary created
- [x] `getMyWalletLedger()` added to `src/actions/wallet.ts` (Decimal → number serialization)
- [x] `getTopUpRequestsByUser()` updated in `src/actions/wallet.ts` (Decimal → number serialization)
- [x] `src/actions/notification-dashboard.ts` created (thin wrappers for notification service)
- [x] `/dashboard` — student dashboard home page
- [x] `/dashboard/wallet` — wallet balance, top-up form, ledger history
- [x] `/dashboard/enrollments` — enrolled courses list with status filter
- [x] `/dashboard/certificates` — certificates list
- [x] `/dashboard/notifications` — notifications list with mark read
- [x] TypeScript strict compilation — zero errors
- [x] `npx next build` — passes (54 routes, zero errors)
- [x] DB resilience verified: stop Postgres → homepage HTTP 200 with graceful degradation → restart Postgres → full recovery
- [x] All 5 new routes HTTP 200 for admin, instructor, and student accounts
- [x] Full regression: all 49 existing routes HTTP 200, security headers present
- [x] CHANGELOG.md updated
- [x] TODO.md updated
- [x] PROJECT_MAP.md updated

## Bug Fix: Zod Validation UUID/Cuid Mismatch — COMPLETE

- [x] Root cause diagnosed: all 40 Prisma models use `@default(cuid())` but all 49 Zod validators used `.uuid()` — every valid ID rejected
- [x] Fixed `.uuid()` → `.min(1)` in all 5 validation files (49 instances):
  - `src/lib/validations/learning.ts` — 2 validators
  - `src/lib/validations/wallet.ts` — 14 validators
  - `src/lib/validations/volunteer.ts` — 18 validators
  - `src/lib/validations/course.ts` — 10 validators
  - `src/lib/validations/admin.ts` — 5 validators
- [x] `discussion.ts` and `submission.ts` already used `.min(1)` — no change needed
- [x] `src/components/courses/enroll-button.tsx` — improved error extraction in catch block
- [x] Added Test 6 to `src/actions/verify-phase5b.ts` — Zod validation regression test (cuid accepted, empty rejected)
- [x] Inline Zod test confirmed: cuid accepted, empty rejected, UUID also accepted, old `.uuid()` correctly rejected cuid
- [x] TypeScript strict compilation — zero errors
- [x] `npx next build` — passes (54 routes, zero errors)
- [x] All 49 routes HTTP 200, security headers present
- [x] CHANGELOG.md updated
- [x] TODO.md updated
- [x] PROJECT_MAP.md updated

## Learning Player Redesign + AI Assistant Panel — COMPLETE

- [x] Created `src/components/learning/ai-assistant-panel.tsx` — floating AI chat panel with polished UI (bubbles, input, send, typing indicator, static "still in development" response)
- [x] Rewrote `src/components/learning/player.tsx` — tabs (Attachments/Discussion/Notes) replace flat stack, lesson info card, AI panel integration
- [x] Notes tab uses `localStorage` per lesson ID — no backend needed
- [x] AI panel: ONE instance per course page load, floating FAB → expand pattern, RTL-compatible
- [x] TypeScript strict compilation — zero errors
- [x] `npx next build` — passes (55 routes, zero errors)
- [x] CHANGELOG.md updated
- [x] TODO.md updated
- [x] PROJECT_MAP.md updated

## Dashboard Redesign — Student, Instructor, Admin — COMPLETE

- [x] Confirmed issue: all three dashboards used same `StatCard` → flat list → quick actions template
- [x] Created `src/actions/recommendation.ts` — recommendation engine wrapper + pending peer reviews + notifications for student dashboard
- [x] Created `src/components/dashboard/stat-ring.tsx` — animated SVG circular progress ring with count-up
- [x] Created `src/components/dashboard/tilt-card.tsx` — 3D perspective tilt on hover
- [x] Created `src/components/dashboard/earnings-chart.tsx` — CSS-only bar chart with staggered entrance animation
- [x] Created `src/components/dashboard/activity-feed.tsx` — audit log feed with action icons/colors
- [x] Created `src/components/dashboard/recommendation-rail.tsx` — horizontal scrollable course cards
- [x] Created `src/components/dashboard/health-indicator.tsx` — color-coded queue badge with deep-links
- [x] Rewrote student dashboard — accent color, hero banner, progress rings, recommendations, certificates, wallet, notifications
- [x] Rewrote instructor dashboard — primary color, hero banner, earnings chart, course performance, pending items, recent enrollments
- [x] Rewrote admin dashboard — hot color, hero banner, platform health queue, audit log feed, revenue overview, management links
- [x] TypeScript strict compilation — zero errors
- [x] `npx next build` — passes (55 routes, zero errors)
- [x] CHANGELOG.md updated
- [x] TODO.md updated

## Navbar Mega-Menu + Mobile Menu — COMPLETE

- [x] Created `src/components/layout/explore-mega-menu.tsx` — desktop mega-menu with category grid
- [x] Created `src/components/layout/mobile-menu.tsx` — mobile slide-out drawer with Explore accordion
- [x] Updated `src/components/layout/header.tsx` — added mobile hamburger, Explore mega-menu, MobileMenu integration
- [x] Categories fetched live from DB via `getCategories()` server action (lazy-loaded on first open)
- [x] Keyboard accessible: `aria-expanded`, `role="menu"`, `role="menuitem"`, Escape to close, focus return
- [x] Mobile drawer: body scroll locked, Escape/backdrop close, focus-trap
- [x] Category schema supports nesting (`parentId` FK) — flat display now, auto-supports subcategories
- [x] RTL-compatible: mega-menu centered, mobile drawer uses `start-0`
- [x] TypeScript strict compilation — zero errors
- [x] `npx next build` — passes (55 routes, zero errors)
- [x] CHANGELOG.md updated
- [x] PROJECT_MAP.md updated

## Profile Edit Flow — COMPLETE

- [x] Created `src/lib/validations/profile.ts` — `updateProfileSchema` (name, bio, visible, experience, domains, socialLinks) + `uploadAvatarSchema` (base64 data + contentType)
- [x] Added `profile.edit` authorization action to `src/lib/authorization.ts` — all authenticated roles (STUDENT, INSTRUCTOR, INSTRUCTOR_ASSOCIATE, VOLUNTEER, AFFILIATE, ADMIN, SUPER_ADMIN)
- [x] Added `getMyProfile()` to `src/actions/profile.ts` — returns user + PublicProfile + InstructorProfile for current session user
- [x] Added `updateMyProfile()` server action — Zod-validated, owner-only or admin, updates User.name + profile-specific fields (PublicProfile: bio/visible; InstructorProfile: bio/experience/domains/socialLinks), creates PublicProfile if missing
- [x] Added `updateMyAvatar()` server action — Zod-validated, base64 upload → storage → User.avatarUrl update, 5MB limit, JPEG/PNG/WebP/GIF
- [x] Created `src/components/profile/profile-actions.tsx` — client component with ownership detection (useSession), "Edit profile" button (owner-only), "Share" button (copies correct URL to clipboard), full edit modal (avatar upload, name, bio, visibility toggle for students, experience/domains/social links for instructors)
- [x] Updated `src/components/layout/header.tsx` — added "Profile" link (CircleUser icon) to user-menu dropdown, routes to `/instructors/[id]` for instructors or `/u/[username]` for students
- [x] Updated `src/components/layout/mobile-menu.tsx` — added "Profile" link to mobile drawer auth section
- [x] Modified `/u/[username]` page — imports ProfileActions, server-side session check passes `isOwner` to component, profile URL = `/u/{username}`
- [x] Modified `/instructors/[id]` page — imports ProfileActions, server-side session check, profile URL = `/instructors/{id}`
- [x] Exported new schemas from `src/lib/validations/index.ts`
- [x] TypeScript strict compilation — zero errors
- [x] `npx next build` — passes (55 routes, zero errors)
- [x] CHANGELOG.md updated
- [x] PROJECT_MAP.md updated

## Bug Fix: Dashboard Routing — Server-Side Role-Based Redirect (COMPLETE)

- [x] Root cause identified: `/dashboard/page.tsx` was `"use client"`, unconditionally rendered Student dashboard; header, mobile menu, sidebar all hardcoded `href="/dashboard"`
- [x] Extracted student dashboard UI into `src/components/dashboard/student-dashboard.tsx` client component
- [x] Converted `src/app/dashboard/page.tsx` to Server Component with role-based redirect (ADMIN → `/dashboard/admin`, INSTRUCTOR → `/dashboard/instructor`, VOLUNTEER → `/dashboard/volunteer`, else Student)
- [x] TypeScript strict compilation — zero errors
- [x] `npx next build` — passes (55 routes, zero errors)
- [x] CHANGELOG.md updated
- [x] PROJECT_MAP.md updated

## Phase 12: Financial Policy Engine (COMPLETE)

- [x] **Q1 rule contradiction identified and resolved** — enrollment auto-activation on wallet debit PRESERVED. Rule 1 applies only to new flows (promo code purchases need admin approval). User confirmed: "Transferring funds to the platform's wallet requires admin approval, but as long as you have the money, the course purchase is automatically confirmed."
- [x] New enums: `CommissionScope { GLOBAL, INSTRUCTOR, REFERRAL }`, `PromoPurchaseStatus { PENDING_APPROVAL, APPROVED, REJECTED }`
- [x] `CommissionRule` model — scope, instructorId?, rate (Decimal 5,4), effectiveFrom, effectiveTo?, createdByUserId; supports temporal versioning
- [x] `PromoCodePricingSetting` model — baseFee (Decimal 10,2, default 2), perHourFee (Decimal 10,2, default 0.5), updatedByUserId
- [x] `PromoCodeValidityTier` model — label, months (Decimal), multiplier (Decimal 5,2), sortOrder, isActive; has-many PromoCodePurchase
- [x] `PromoCodePurchase` model — instructorId→User, courseId→Course, validityTierId→PromoCodeValidityTier, studentCount, packagePrice (server-computed), status (PENDING_APPROVAL/APPROVED/REJECTED), reviewedByUserId?, rejectionReason?, reviewedAt?
- [x] Added relations to User (promoPurchases, reviewedPromoPurchases) and Course (promoPurchases)
- [x] Migration `20260727200254_add_financial_policy_engine` applied
- [x] `src/lib/services/commission.ts` — `resolveCommissionRate(scope, instructorId?, asOf)`, `resolveTransactionCommission(instructorId, isReferral, asOf)`, `createCommissionRule(params)` — precedence: INSTRUCTOR override > REFERRAL > GLOBAL
- [x] `src/lib/services/promo-pricing.ts` — `calculatePromoPackagePrice(input)`, `getActiveValidityTiers()`, `getPricingSettings()` — formula: [base_fee + (per_hour_fee × course_hours)] × student_count × validity_multiplier
- [x] `src/lib/validations/financial-policy.ts` — Zod schemas for commission rules, pricing settings, validity tiers, promo purchases
- [x] `src/lib/authorization.ts` — added `commission.manage`, `promo.pricing.manage`, `promo.purchase.create`, `promo.purchase.approve`, `promo.purchase.reject`
- [x] Seed data: GLOBAL 30% commission, REFERRAL 15%, baseFee=2, perHourFee=0.5, 5 validity tiers (1mo/3mo/6mo/12mo + custom 2-week)
- [x] `src/actions/verify-financial-policy.ts` — 10 unit tests for promo pricing formula + commission resolution
- [x] `src/app/dev/verify-financial-policy/page.tsx` — verification page
- [x] TypeScript strict compilation — zero errors
- [x] `npx next build` — passes (56 routes, zero errors)

## Phase 15: Super Admin Dashboard (COMPLETE)

- [x] **Super Admin route separation** — `/dashboard/super-admin` is completely separate from `/dashboard/admin`, with its own layout, sidebar, and purple accent color scheme
- [x] `src/lib/authorization.ts` — 6 new SUPER_ADMIN-only actions: `superadmin.admin.manage`, `superadmin.audit.export`, `superadmin.reports.generate`, `superadmin.analytics.view`, `superadmin.certificates.registry`, `superadmin.volunteer.oversight`
- [x] `prisma/schema.prisma` — added FK relations to CommissionRule (instructor→User via `CommissionRuleInstructor`, createdBy→User via `CommissionRuleCreator`)
- [x] `src/actions/super-admin.ts` — listAdmins, getAdminActivity, promoteToAdmin, demoteFromAdmin, listAllCertificates, getCertificateStats, listCommitteesWithHeads, appointHeadOfVolunteers, removeHeadOfVolunteers, createCommitteeForSuperAdmin, deleteCommitteeForSuperAdmin, listCommissionRules, createCommissionRuleForSuperAdmin, updatePricingSettingsForSuperAdmin, getPricingSettingsForSuperAdmin, listValidityTiersForSuperAdmin, createValidityTierForSuperAdmin, updateValidityTierForSuperAdmin, deleteValidityTierForSuperAdmin
- [x] `src/actions/reports.ts` — generatePlatformOverviewReport, generateInstructorReport, generateCourseReport, generateFinancialReport, generateCommunityReport — all return base64 PDF
- [x] `src/actions/analytics.ts` — getGrowthTrends, getRevenueTrends, getEngagementTrends, getPlatformHealthMetrics
- [x] `src/lib/pdf/reports.ts` — createPdfDocument, addHeader, addTable, addBarChart, addFooter, formatCurrency, formatDate utilities
- [x] `src/components/layout/super-admin-sidebar.tsx` — 8-item nav (Overview, Admin Management, Audit Log, Financial Policy, Certificates, Volunteer Oversight, Reports, Analytics) with purple accent
- [x] `src/app/dashboard/super-admin/layout.tsx` — server-side SUPER_ADMIN check + redirect to `/dashboard/admin` for non-SUPER_ADMIN
- [x] `src/app/dashboard/super-admin/page.tsx` — overview dashboard with health metrics, stat cards, recent admin activity feed, quick links
- [x] `src/app/dashboard/super-admin/admin-management/page.tsx` — admin account management table, view activity modal, promote/demote controls
- [x] `src/app/dashboard/super-admin/audit-log/page.tsx` — full audit log with all filters, expandable JSON details, CSV export, pagination
- [x] `src/app/dashboard/super-admin/financial-policy/page.tsx` — tabbed (Commission Rules / Pricing Settings / Validity Tiers) with CRUD forms
- [x] `src/app/dashboard/super-admin/certificates/page.tsx` — certificate registry with search/filter, stats cards, paginated table
- [x] `src/app/dashboard/super-admin/volunteer-oversight/page.tsx` — Head of Volunteers appoint/remove, committee CRUD cards
- [x] `src/app/dashboard/super-admin/reports/page.tsx` — 5 report cards (Platform Overview, Instructor, Course, Financial, Community), date range picker, PDF preview iframe, download button
- [x] `src/app/dashboard/super-admin/analytics/page.tsx` — growth/revenue/engagement mini-charts, platform health metrics, 7/30/90 day selector
- [x] **Authorization enforced** — `requireSuperAdminSession()` checks `can(user, "admin.audit.view")` which maps to SUPER_ADMIN-only; layout also checks server-side and redirects non-SUPER_ADMIN
- [x] **No direct service imports from client** — all DB access routed through `"use server"` actions (fixed promo-pricing dynamic import in financial-policy page)
- [x] TypeScript strict compilation — zero errors
- [x] `npx next build` — passes (62 routes, zero errors)

## Phase 16: Admin Dashboard (COMPLETE)

- [x] **Admin layout auth guard** — `src/app/dashboard/admin/layout.tsx` server-side check for `admin.users.manage`; redirects non-admins to `/dashboard`
- [x] **Security fix** — `grantUserRole`/`revokeUserRole` now check ROLE_HIERARCHY: Admin cannot grant/revoke SUPER_ADMIN or roles at/above their own level
- [x] **Unified approval queue** — `getUnifiedApprovalQueue` aggregates TopUpRequest, PayoutRequest, Course PENDING_REVIEW, RoleApplication INSTRUCTOR, PromoCodePurchase into single feed
- [x] **Promo purchase approve/reject** — `approvePromoPurchase`/`rejectPromoPurchase` with notification + audit log
- [x] **Course featuring** — `featureCourse`/`unfeatureCourse` actions; `Course.isFeatured` field added via migration
- [x] **Admin commission bound** — `PlatformSetting("admin_max_commission_rate")` (default 0.5); `createInstructorCommissionOverride` validates rate ≤ max
- [x] **Certificate viewer** — `listCertificatesForAdmin` with stats, search, pagination
- [x] **Instructor list** — `listInstructorsForAdmin` with course counts
- [x] **Affiliate list** — `listAffiliates` with wallet balance, enrollment count, referral count
- [x] `src/actions/admin.ts` — dashboard stats updated (pendingPromoPurchases, pendingInstructorApps)
- [x] `src/components/layout/sidebar.tsx` — ADMIN_NAV updated: Approval Queue, Commission, Certificates, Volunteer Oversight, Affiliates
- [x] `src/app/dashboard/admin/approval-queue/page.tsx` — unified queue with type badges, filter tabs, inline approve/reject
- [x] `src/app/dashboard/admin/commission/page.tsx` — current max rate display, rules table, instructor override modal (bounded)
- [x] `src/app/dashboard/admin/certificates/page.tsx` — read-only certificate viewer with stats
- [x] `src/app/dashboard/admin/volunteer-oversight/page.tsx` — operational committee view with expandable members
- [x] `src/app/dashboard/admin/affiliates/page.tsx` — paginated affiliate table with search
- [x] `src/app/dashboard/admin/courses/page.tsx` — updated with feature/unfeature toggle on PUBLISHED courses
- [x] `src/app/dashboard/admin/page.tsx` — updated health indicators: all link to approval queue, include promo purchase + instructor app counts
- [x] `prisma/schema.prisma` — added `isFeatured Boolean @default(false)` to Course model
- [x] `prisma/seed.ts` — seeded `admin_max_commission_rate` PlatformSetting (default 0.5)
- [x] Migration `20260727211009_add_course_featured_and_admin_commission_bound` applied
- [x] `src/lib/services/notification.ts` — added `promo_purchase_approved`, `promo_purchase_rejected` notification types
- [x] TypeScript strict compilation — zero errors
- [x] `npx next build` — passes (64 routes including all new admin pages)

## Approval Queue Deep-Links (COMPLETE)

- [x] `getQueueItemDetail` server action in `src/actions/admin.ts` — fetches full context per type: TopUpRequest (user wallet, recent history), PayoutRequest (earnings ledger, payout history), Course (syllabus, reviews, instructor profile), InstructorApplication (payload, existing profile), PromoPurchase (pricing breakdown, course details)
- [x] `QueueItemDetail` type exported for client consumption
- [x] `/dashboard/admin/approval-queue/[type]/[id]/page.tsx` — type-specific detail pages: TopUp shows wallet balance + receipt + history; Payout shows earnings ledger + previous payouts; Course shows syllabus + reviews + instructor profile; Instructor Application shows full payload + CV link; Promo Purchase shows pricing formula breakdown
- [x] Queue page Eye icon updated to link to detail pages (`/dashboard/admin/approval-queue/{type}/{id}`)
- [x] "View" button for COURSE_REVIEW also updated to detail page
- [x] Detail pages include inline approve/reject with redirect back to queue
- [x] TypeScript strict compilation — zero errors
- [x] `npx next build` — passes (65 routes)

## Prompt 4: Instructor Dashboard Rebuild (COMPLETE)

- [x] Schema: add `aiAssistantEnabled` (Boolean, default true) + `communityEnabled` (Boolean, default true) to Course model
- [x] Migration `20260728002236_add_course_feature_toggles` applied
- [x] `toggleCourseAiAssistant` / `toggleCourseCommunity` server actions in `src/actions/course.ts`
- [x] `updateCourse` updated to accept and persist `aiAssistantEnabled`, `communityEnabled`
- [x] `getCoursesByInstructor` returns `price`, `isFeatured`, `aiAssistantEnabled`, `communityEnabled`
- [x] Player: AI panel hidden when `aiAssistantEnabled === false`; discussion tab hidden when `communityEnabled === false`
- [x] `src/app/courses/[slug]/learn/page.tsx` passes toggles to Player
- [x] Per-course control center `/dashboard/instructor/courses/[id]` — overview, feature toggles with live ToggleSwitch, quick actions
- [x] My Courses list links to control center instead of directly to module editor
- [x] My Courses list shows revenue (price × enrolledCount) alongside students + rating
- [x] Course metadata edit form `/dashboard/instructor/courses/[id]/edit/details` — title, description, category, price, level, language, thumbnail URL, preview video URL
- [x] Discussion UI: instructor badge/highlight, prominent pin indicator, reply threading with instructor distinction via `isInstructor` prop and `instructorId` comparison
- [x] `getInstructorEarnings` returns approval-state-aware breakdown — `pendingPayoutAmount` (PENDING_APPROVAL only), `approvedPayoutAmount` (APPROVED + PROCESSING), `completedPayoutAmount` (COMPLETED)
- [x] Earnings page: 4-card layout — Available Balance (with Total Earned caption), Pending Approval, Approved & Processing, Total Paid Out
- [x] TypeScript strict compilation — zero errors
- [x] `npx next build` — passes (65 routes)
- [x] **2026-08-01 (4th) audit + live-verify**: all DoD items re-confirmed (course list, control center, toggles, publish flow, discussion badge/pin/threading); learner gating live-verified via SSR (AI off hides panel, community off hides tab entirely); earnings split live-verified on seed instructor (pending=300 / approved=500 / completed=200). See CHANGELOG 2026-08-01 (4th).
- [x] **2026-08-01 (4th, follow-up)** course controls surfaced on dashboard homepage: hero Manage Courses CTA, per-course control cards (status badge, live students, rating, revenue, Manage → control center), Manage Courses quick action; live-verified via headless Chrome CDP render (java course 2 students / 400 EGP). Keys `manageCourses`, `viewAllCourses` added en+ar.

## Prompt 5/6: Instructor Profile Page Builder (COMPLETE)

- [x] Zod schemas for profile layout: `ProfileSection` (8 types), `ProfileTheme` (12 colors, 4 fonts), `saveProfileLayoutSchema`
- [x] Server actions: `getMyProfileLayout`, `getProfileLayout`, `saveProfileLayout`, `uploadProfileImage`
- [x] `ProfileRenderer` dynamic section renderer — hero, stats, bio, courses, social, testimonials, faq, why_learn
- [x] Custom section editors: testimonials (quote/author/role), FAQ (question/answer), why_learn (heading + points)
- [x] Profile editor page with `@hello-pangea/dnd` drag-and-drop reordering, visibility toggles, section library
- [x] Theme picker: 12 brand-safe colors, 4 fonts, 3 banner styles (gradient/solid/image)
- [x] Image upload: banner + logo via storage abstraction, 5MB limit, JPEG/PNG/WebP
- [x] `getInstructorProfile` returns `themeConfig`; public profile uses `ProfileRenderer` with parsed config
- [x] Sidebar: "Customize Profile" link with Palette icon added to INSTRUCTOR_NAV
- [x] Homepage editor upgraded from arrow-button reordering to `@hello-pangea/dnd` drag-and-drop
- [x] TypeScript strict compilation — zero errors
- [x] `npx next build` — passes (65 routes)
- [x] Instructor dashboard: "Customize Profile" button in hero banner + Quick Actions section
- [x] Profile customize page: inline editing for bio, experience, domains, social links via `updateMyProfile()`
- [x] "Add Section" dropdown shows ALL 8 types grouped (Content + Custom), disables already-added types
- [x] Section type descriptions shown when selecting a type in the dropdown
- [x] "Reset to defaults" button for sections
- [x] HTML/JS sanitization (`stripHtml`) on profile layout content + profile fields in server actions

## Promo Code Purchase Flow (COMPLETE)

- [x] Schema: `proposedCode`, `activatedCode`, `courseHours` fields added to `PromoCodePurchase` model + migration applied
- [x] Validation: `purchasePromoCodeSchema` updated with `proposedCode` (auto-uppercase, sanitized), `courseHours`; `reviewPromoPurchaseSchema` updated with `editedCode`
- [x] Server actions (`src/actions/promo-purchase.ts`): `calculatePromoPrice` (server-authoritative), `createPromoPurchaseRequest` (creates PENDING_APPROVAL with proposed code, checks uniqueness), `getMyPromoPurchases`, `getMyCoursesForPromo` (with computed hours from lessons), `getActiveTiers`
- [x] `approvePromoPurchase` rewritten atomically: wallet debit + PromoCode creation + status update in single `$transaction`; uses admin's `editedCode` or falls back to `proposedCode`; expiry from `validityTier.months`
- [x] Instructor promo codes list page (`/dashboard/instructor/promo-codes`) — status badges (APPROVED/REJECTED/PENDING_APPROVAL), course links, code display
- [x] Instructor promo codes new page (`/dashboard/instructor/promo-codes/new`) — course dropdown with hours, student count, validity tier selector, proposed code input, live server-side price calculator, wallet balance display, submit flow
- [x] Sidebar: "Promo Codes" link with Tag icon added to INSTRUCTOR_NAV
- [x] Admin queue detail: proposed code display + editable admin override field (`editedCode`) passed to atomic approve
- [x] Instructor dashboard: "Promo Codes" button in hero banner + "Create Promo Code" in Quick Actions
- [x] TypeScript strict compilation — zero errors
- [x] `npx next build` — passes (67 routes, zero errors)

## Base Volunteer Dashboard (COMPLETE)

- [x] Audit: Prompt 1's routing fix — `ROLE_PRIORITY["VOLUNTEER"]` = `/dashboard/volunteer`; plain VOLUNTEER redirect works correctly
- [x] Bug note: `HEAD_OF_VOLUNTEERS` was missing from `ROLE_PRIORITY` — fixed in Role→Route Consolidation pass (now → `/dashboard/volunteer/leadership`)
- [x] Server actions: `getMyCommitteeInfo` (committee with head/vice-head, member/task counts), `getVolunteerCommitteeActivity` (recent tasks + points in committee)
- [x] Kanban board: 3-column (TO_DO / IN_PROGRESS / DONE) with color-coded top borders, per-task cards with point badge, status-specific action buttons
- [x] Inline submission URL + notes form on task expand, submitted atomically with status → DONE via `updateTaskStatus`
- [x] Unassigned committee tasks shown separately as "Available Tasks" (not actionable — head must assign first)
- [x] Points summary card with running total + recent 4 ledger entries
- [x] Committee info card (head, vice-head, member/task counts)
- [x] Committee activity feed (recent task creations + point awards)
- [x] Volunteer certificates placeholder (empty state — ties to Prompt 11)
- [x] Ambassador program placeholder (empty state — ties to Prompt 11)
- [x] TypeScript strict compilation — zero errors
- [x] `npx next build` — passes (67 routes, zero errors)
- [x] CHANGELOG.md updated
- [x] TODO.md updated

## Leadership Dashboard — Server Actions (COMPLETE)

- [x] Prisma schema: `AmbassadorMetricType` enum, `AmbassadorProfile` model, `AmbassadorTarget` model, `VolunteerCertificate` model
- [x] `npx prisma generate` — passes
- [x] `npx prisma db push` — applied schema changes
- [x] `src/lib/validations/leadership.ts` — Zod schemas for register, ambassador, certificate, membership actions
- [x] `src/lib/authorization.ts` — added `committee.member.add`, `volunteer.register`, `ambassador.manage`, `volunteer.certificate.issue` with role mappings
- [x] `src/actions/leadership.ts` — 14 server actions:
  - `registerVolunteer`: invite flow with temp password via `@better-auth/utils/password` hashPassword
  - `getCommitteeMembers`: list members with ambassador profile + targets + points
  - `addCommitteeMember` / `removeCommitteeMemberAction`: manage committee membership
  - `createLeadershipTask`: Kanban task creation with notification
  - `updateTaskKanban`: drag-and-drop status update (TO_DO / IN_PROGRESS / DONE)
  - `getLeadershipDashboardSummary`: stats, tasks, committees, ambassadors (role-scoped)
  - `awardPointsForTask`: atomic PointsLedgerEntry + balance update
  - `getAmbassadors` / `createAmbassador` / `setAmbassadorTarget` / `updateAmbassadorProgress`: ambassador CRUD
  - `issueVolunteerCertificate` / `getVolunteerCertificates` / `getAllLeadershipCertificates`: certificate lifecycle
- [x] Scope enforcement: `isCommitteeLeader()` — COMMITTEE_HEAD/VICE_HEAD scoped to own committee, HEAD_OF_VOLUNTEERS global
- [x] `npx tsc --noEmit` — zero errors
- [x] `npx next build` — passes (zero errors)
- [x] CHANGELOG.md updated
- [x] PROJECT_MAP.md updated

## Next Steps: Leadership Dashboard UI

- [x] Create `src/app/dashboard/volunteer/leadership/page.tsx` — 5-tab dashboard (Overview, Members, Tasks, Ambassadors, Certificates)
- [x] Update sidebar: add "Leadership" nav link for COMMITTEE_HEAD/COMMITTEE_VICE_HEAD/HEAD_OF_VOLUNTEERS
- [x] `npx next build` — passes (68 routes, zero errors)
- [x] CHANGELOG.md, PROJECT_MAP.md, TODO.md updated

## Navbar Explore Mega-Menu Overhaul (COMPLETE)

- [x] Expanded Explore mega-menu: trending categories strip, 3-column category grid with icons, featured CTA footer
- [x] Removed standalone "Courses" link from desktop navbar in `header.tsx`
- [x] Removed standalone "All Courses" link from mobile menu (Explore section already has "All Courses →")
- [x] Keyboard accessible: `aria-expanded`, `role="menu"`, `role="menuitem"`, Escape to close, focus return
- [x] RTL-compatible: panel centered, existing `start-0` mobile drawer
- [x] TypeScript strict compilation — zero errors
- [x] `npx next build` — passes (68 routes, zero errors)
- [x] CHANGELOG.md updated

## Bug Fix: Role→Route Mapping Consolidation (COMPLETE)

- [x] Audited all 4 independent role→route mapping points: `dashboard/page.tsx`, `workspace-switcher.tsx`, `sidebar.tsx`, `header.tsx`
- [x] Created `src/lib/routes.ts` as single source of truth: `ROLE_PRIORITY`, `ROLE_PRIORITY_ORDERED`, `getDashboardRoute()`, role group constants, `WORKSPACES` definitions
- [x] Fixed SUPER_ADMIN redirect → `/dashboard/super-admin` (was `/dashboard/admin`)
- [x] Fixed HEAD_OF_VOLUNTEERS redirect → `/dashboard/volunteer/leadership` (was `/dashboard/volunteer`)
- [x] Fixed COMMITTEE_HEAD redirect → `/dashboard/volunteer/leadership` (was `/dashboard/volunteer`)
- [x] Fixed COMMITTEE_VICE_HEAD redirect → `/dashboard/volunteer/leadership` (was `/dashboard/volunteer`)
- [x] Added explicit entries for AFFILIATE and INSTRUCTOR_ASSOCIATE (→ `/dashboard`, student fallback)
- [x] Updated workspace switcher: added separate "Leadership" and "Super Admin" workspaces; AFFILIATE/INSTRUCTOR_ASSOCIATE now appear in "Student"
- [x] Updated sidebar: section gates use shared role group constants; INSTRUCTOR_ASSOCIATE now gates into Instructor section
- [x] Updated header: volunteer check uses shared VOLUNTEER_ROLES constant
- [x] Documented known gaps: AFFILIATE and INSTRUCTOR_ASSOCIATE have no dedicated dashboard
- [x] TypeScript strict compilation — zero errors
- [x] `npx next build` — passes (68 routes, zero errors)
- [x] CHANGELOG.md updated
- [x] PROJECT_MAP.md updated
- [x] TODO.md updated

# Phase 16 — Instructor Referral Commission

## Completed 2026-07-29

- [x] Added `referralToken` to `InstructorProfile` (unique, optional)
- [x] Added `referredByUserId` to `Enrollment` (FK → User)
- [x] Created `GET /r/[token]` route handler — validates token, sets 24h HTTP-only cookie, redirects to instructor profile
- [x] Created `src/lib/services/referral.ts` — cookie helpers, token generation, stats, anomaly detection
- [x] Updated `enrollCourse` action — reads referral cookie, validates instructor match, stores `referredByUserId`, clears cookie
- [x] Added `getMyReferralLink` and `getInstructorReferralStats` to instructor actions
- [x] Added `getReferralAnomalyCountAction` to admin actions
- [x] Updated instructor dashboard — copyable referral link in hero, referral stats card (enrollments, revenue)
- [x] Updated admin dashboard — Referral Anomaly health indicator in Platform Health (6-column grid)
- [x] Seeded referral token for demo instructor
- [x] TypeScript strict — zero errors
- [x] `npx next build` — passes (77 routes, zero errors)
- [x] CHANGELOG.md updated
- [x] PROJECT_MAP.md updated
- [x] TODO.md updated

# Phase 4 — Dashboard Access Audit + Profile Page Fixes (COMPLETE 2026-07-31)

## Diagnosis (all 6 steps, live-tested dev + production build)

- [x] Role resolution traced: `getUserRoles`/`getUserWithRoles` read live `RoleAssignment`; no stale caching; `proxy.ts` is session-presence-only (role enforcement in layout guards by design)
- [x] Single canonical dashboard tree under `src/app/[locale]/(dashboard)/dashboard/`; CHANGELOG's old `src/app/dashboard/*` paths are stale pre-i18n doc refs, not a legacy code tree; admin home renders current role-aware version
- [x] "Student sees Student+Instructor+Admin scopes" root cause = test data (`student@lnkademy.com` held STUDENT+ADMIN+INSTRUCTOR); multi-role is a designed feature (workspace switcher / ROLE_PRIORITY)
- [x] **BUG-A confirmed**: `/u/[username]` → 404 for all 7 accounts lacking `PublicProfile` (only created lazily in `updateMyProfile`; `getStudentProfile` calls `notFound()` when absent)
- [x] **BUG-B confirmed**: `/instructors/[id]` → 500 only for profile owner — `ProfileActions` calls better-auth `useSession()` → `TypeError: Cannot read properties of null (reading 'useRef')` in Turbopack SSR bundle; reproduced in production build
- [x] Findings reported; user approved fixes + data decisions

## Fixes applied

- [x] `completeSignUp` auto-creates `PublicProfile` (bio `""`, visible `true`); audit details include `publicProfileCreated`
- [x] `ProfileActions` prop changed `ownerId` → `isOwner` (server-computed); `useSession()` import/call removed
- [x] `instructors/[id]` and `u/[username]` server pages pass `isOwner`
- [x] Data: `PublicProfile` backfilled for all 7 users; INSTRUCTOR revoked from `student@lnkademy.com` (audited `role.revoke`); `dod-new@` password reset to `DEMO_ACCOUNT_PASSWORD`

## Verification

- [x] Role×dashboard access matrix verified live (dev + prod): every account lands only in its own scope; cross-scope URLs denied server-side
- [x] `/u/superadmin`, `/u/dodnew1785515245`, `/u/demo-student` → 200; owner `/instructors/[id]` → 200 with Edit/Share buttons (was 500)
- [x] `tsc --noEmit` exit 0; `next build` passes (144 pages)
- [x] Docs synced (CHANGELOG.md, PROJECT_MAP.md, TODO.md)

## Phase 4 follow-up — Three Admin Symptoms Live Verification + Profile-Edit Bug (COMPLETE 2026-08-01)

- [x] **STEP 0 route inventory (complete)**: single canonical dashboard tree `src/app/[locale]/(dashboard)/dashboard/**`; no `src/app/dashboard/**` or `src/app/admin/**` duplicate; all three Admin features correctly scoped under `dashboard/admin/**`; layouts/guards, routes.ts, sidebar/header links correct; **no dead routes, no orphaned files → STEP 1 (move/rebuild) is a no-op**
- [x] **Live verification with real seeded data (headless Chrome as ADMIN)**: seeded 1 pending top-up (500 EGP), 1 PENDING_REVIEW course, 1 pending instructor application; dashboard "3 items need attention"; queue lists all 3 with enabled Approve/Publish buttons
- [x] Top-up approved → `APPROVED`, wallet 150→650 (+500), ledger `TOP_UP +500 balanceAfter 650`, `topup_approved` notification
- [x] Course published → `PUBLISHED` + `publishedAt`, audit `course.publish`
- [x] Application approved → INSTRUCTOR role granted (GLOBAL), `InstructorProfile` auto-created, notification + audit
- [x] **BUG-C (real) fixed**: `updateMyProfile` instructor-first if/else wrote student-profile edits to an *orphaned* `InstructorProfile` (student@lnkademy.com's INSTRUCTOR role was revoked 2026-07-31 but row persists). Fix: `profileType` enum in `updateProfileSchema`; `updateMyProfile` routes by `profileType` (legacy heuristic retained when omitted); `getMyProfile(profileType?)` filters; `profile-actions.tsx` passes `profileType`
- [x] Live re-verified both paths: student edit → `PublicProfile.bio` (renders under "About"); instructor legacy save → `InstructorProfile.bio`
- [x] Per-role landing re-verified on consolidated routes (super/admin/instructor/student) + cross-scope guard bounces
- [x] `tsc --noEmit` exit 0; `next build` exit 0
- [x] Test data cleaned (seeded course deleted, bios restored; approved rows + audit/notifications kept as fixtures); docs synced

## Admin Identity Isolation + Super-Admin Admin Creation Flow (COMPLETE 2026-08-01 3rd)

- [x] **Part A diagnosis (conclusive)**: `src/lib/permissions.ts` fully read — ADMIN vs SUPER_ADMIN action sets separate; `SUPER_ADMIN_ONLY_ACTIONS` (`admin.audit.view`, `superadmin.reports.generate`, `superadmin.analytics.view`) confirmed SUPER_ADMIN-only in `ACTION_ROLE_MAP`; psql audit showed zero plain-ADMIN accounts (only `admin@` = SUPER_ADMIN)
- [x] **Schema**: `AdminPageGrant` model (`@@unique([userId, page])`, cascade on userId, set-null on grantedByUserId) + User relations; migration `20260801000100_add_admin_page_grants` applied via `db push` (non-destructive; recorded in `_prisma_migrations`); `prisma generate`
- [x] **Permissions**: `ADMIN_PAGES` (16 sections), `SUPER_ADMIN_ONLY_ACTIONS`, `isSuperAdmin`, `canAdminPage` in `permissions.ts`; `getMyAdminPageGrants` in `actions/auth.ts`; `usePermission` extended (adminPageGrants/isSuperAdmin/canAdminPage)
- [x] **Server actions (`super-admin.ts`)**: `searchUsers`, `inviteAdmin` (temp-password via `@better-auth/utils/password`, audit `superadmin.admin.invite`), `updateAdminPageGrants` (transactional replace + audit), `getAdminPageGrants`, `listDemoAccounts` (metadata only; passwords come from `DEMO_ACCOUNT_PASSWORD` in dev tooling), `promoteToAdmin(userId, pages)` extended, `listAdmins` includes `pages`
- [x] **Validation**: `inviteAdminSchema` appended to `src/lib/validations/admin.ts` (original schemas restored first)
- [x] **Route guard**: `AdminRouteGuard` client component wired into `dashboard/admin/layout.tsx` (superadmin passthrough, longest-prefix `ADMIN_PAGES` match, else `<Forbidden />`)
- [x] **Sidebar**: admin nav grant-aware (items with all actions in `SUPER_ADMIN_ONLY_ACTIONS` hidden from non-superadmins; others gated by `canAdminPage`)
- [x] **UI**: `admin-management` rewritten 3-tab (Admins / Add Admin / Demo Accounts) — promote-search, invite form with temp-password reveal, per-admin page-grants edit modal, activity modal, demote, demo table with role chips + passwords
- [x] **Sign-in**: demo-accounts text box removed
- [x] **Bug fix**: `student@lnkademy.com` password had been rotated (sign-in failed) — reset via psql with a fresh hash of the configured `DEMO_ACCOUNT_PASSWORD`, verified MATCH
- [x] **Live verification**: 13/13 verify suite PASS (plain ADMIN blocked from `can(admin.audit.view)` and un-granted/superadmin pages); new ADMIN signs in with temp password, reaches granted `/dashboard/admin/users`; student blocked from admin routes; sign-in demo box markup gone; `ACTION_ROLE_MAP` read directly — `admin.audit.view` SUPER_ADMIN-only
- [x] **Final regression (real plain-ADMIN `reg-admin@`)**: action-level 28/28 PASS — all 7 SUPER_ADMIN-only actions `can()=false` for plain ADMIN / `true` for SUPER_ADMIN; `canAdminPage` granted/ungranted honored; ADMIN capabilities preserved; AuditLog rows for `superadmin.admin.invite`/`.promote`/`.pages.update` confirmed. Route-level: plain ADMIN redirected off all 8 `/dashboard/super-admin/*` routes → `/dashboard/admin/*`; own admin pages 200. Temp page + account removed
- [x] `tsc --noEmit` exit 0; `CI=1 npx next build` green (154 pages); verify artifacts removed; dev server cleanly restarted
- [x] Docs synced (CHANGELOG.md, PROJECT_MAP.md, TODO.md, ARCHITECTURE_PLAN.md, PRODUCTION_READINESS.md)

## Scope-correction: Restore Admin operational approvals (COMPLETE 2026-08-04 8th)

- [x] **Root cause**: `AdminRouteGuard` + `canAdminPage()` + `AdminPageGrant` locked plain ADMINs out of every admin page because the default grant set was empty (`promoteToAdmin(userId, pages=[])`, `inviteAdmin({pages})`, admin-management `selectedPages=[]`); `can()`/server-action layer was never over-tightened
- [x] **`permissions.ts`**: `ADMIN_DEFAULT_PAGES` (admin home, approval-queue, topup-requests, users, courses, instructor-applications, payouts, promo-codes, advertising-purchases) implicitly granted to any ADMIN in `canAdminPage`; added explicit `ADMIN_PAGES` entries for `/dashboard/admin/settings` (`admin.audit.view`) and `/dashboard/admin/enrollments` (`admin.users.manage`) to stop the home-prefix fall-through leak
- [x] **`super-admin.ts`**: `promoteToAdmin` / `inviteAdmin` default grant set to `ADMIN_DEFAULT_PAGES` when no pages passed
- [x] **`admin-management/page.tsx`**: `selectedPages` initializes + resets to `ADMIN_DEFAULT_PAGES` (operational pages pre-checked)
- [x] **Verified**: tsc exit 0; build GREEN; zero-grant plain ADMIN live session — all operational pages render (no Access Denied), gated pages (settings/audit-log/reports/analytics/financial-policy/admin-management) show Access Denied, `/dashboard/super-admin` redirects to `/dashboard/admin`; end-to-end top-up approve (PENDING_APPROVAL → APPROVED by that admin) with ledger/notification/audit intact; fixtures cleaned

## Prompt 4: Wallet & Ledger — Parts A/B/C (COMPLETE 2026-08-02)

- [x] **Part A — non-withdrawable admin funds**: `WITHDRAWABLE_LEDGER_TYPES = [TOP_UP, INSTRUCTOR_EARNING, AFFILIATE_COMMISSION]`; `getWithdrawableBalance(walletId) = max(0, min(balance, sum(eligible)))` (DERIVED, never stored); `assertSufficientWithdrawableBalance` guard used by `requestPayout` (was raw balance check); payout over cap blocked exactly at cap with clear message
- [x] **Wallet service refactor**: `createWalletEntryTx(tx, params)` extracted for in-transaction use (used by enrollment settlement); `createWalletEntry` delegates via `$transaction`; `verifyWalletBalance` compares stored balance to ledger sum
- [x] **Part B — atomic commission settlement**: `settleCourseCommissionInTx` writes instructor NET entry + platform commission entry + `CommissionSettlement` record in ONE transaction (no code path creates one without the other)
- [x] **Platform Revenue Wallet**: system-owned `platform@lnkademy.com` user (`User.isSystem`, seeded) + wallet; `PLATFORM_REVENUE_EMAIL` + `ensurePlatformWalletInTx`; hidden from admin/super-admin listings
- [x] **Schema**: `User.isSystem`; `WalletLedgerType.PLATFORM_COMMISSION`; `CommissionSettlement` model (gross/commission/net + dual ledger FKs, enrollment @unique, indexed); `Enrollment.commissionSettlement`; applied via `db push` + `prisma generate` (non-destructive)
- [x] **Round-3 commission bug fixed (as part of Part B)**: `instructorShare = 1 − rate` — instructor gets NET (marketplace 70% / referral 85%), platform gets the cut (30% / 15%); audit log records both shares + amounts
- [x] **NET-first instructor display**: earnings page card = NET − Commission with "Gross: … − Commission: …" sub-line; dashboard card primary = `netEarnings`; `getInstructorEarnings` returns `netEarnings`/`grossEarnings`/`commissionTotal` (+ legacy aliases)
- [x] **Student wallet view**: `withdrawableBalance` returned + displayed with explanation ("self-deposited/earned funds; admin-credited amounts are spendable but not withdrawable")
- [x] **Financial report**: admin direct credits = cost row; settled platform commission row; residual enrollment−earning gap removed
- [x] **Part C — Super Admin self-funding**: `adminDirectCredit` blocks regular Admin self-credit (FORBIDDEN); Super Admin self-credit allowed + audit `details.isSelfFund`; regular Admins may still credit others
- [x] **Tests (verify-financial-policy.ts, 14 total)**: 11 admin grant non-withdrawable + invariant; 12 withdrawable min() across spend/top-up + invariant; 13 atomic settlement (gross 1000 → net 700 + commission 300, invariant) ; 14 payout guard boundary (200 ok / 200.01 blocked) → **13 PASS / 1 FAIL** (only pre-existing custom-2-week-tier fail)
- [x] **Test hygiene**: atomic-settlement cleanup now reverts shared platform-wallet commission entries (no residue; re-run verified 0 drift, 0 fixtures)
- [x] **Legacy ledger repair**: demo instructor wallet drift (balance 417.50 vs ledger −582.50, seeded balance without opening entry) reconciled with non-withdrawable `ADMIN_ADJUSTMENT +1000`; full-table scan shows zero drift on every wallet
- [x] **Live verification (dev server, real sessions)**: 1000 EGP enrollment → instructor +700 NET / platform +300 / `CommissionSettlement` 1000=300+700; failed attempt rolled back cleanly (atomicity); +500 admin grant kept instructor withdrawable at 1120 (payout at 1120 OK, 1120.01 blocked); regular Admin self-credit FORBIDDEN / Super Admin self-credit OK + `isSelfFund:true` audit; student wallet view `balance 950 / withdrawable 950`; instructor earnings `net=820 / gross=1120 / commission=300`
- [x] `tsc --noEmit` exit 0; `CI=1 npx next build` green (154/154); temp proxy route + scratch scripts removed
- [x] Docs synced (CHANGELOG.md, PROJECT_MAP.md, TODO.md, ARCHITECTURE_PLAN.md, PRODUCTION_READINESS.md)

## Prompt 4 follow-up: Withdrawal exposed in Wallet dashboard + audit fixes (COMPLETE 2026-08-03)

- [x] **Pre-scope UI fix — Wallet dashboard withdrawal flow**: balance card now shows Total / Withdrawable / derived Non-withdrawable (`balance − withdrawable`); "Withdraw Funds" form (amount, payment method, payment details) reusing `requestPayout`; "Withdrawal History" via existing `getMyPayoutRequests` with status badges (Pending Approval / Approved / Processing / Completed / Rejected); validation + eligibility messages; non-eligible roles (students) see the "instructors and affiliates only" message. Withdrawal is discoverable directly from the Wallet area (no disconnected page)
- [x] **Audit fix — `getInstructorEarnings.availableForPayout`** now returns derived `getWithdrawableBalance` instead of raw `wallet.balance` (instructor dashboard + earnings "Available Balance" previously overstated after admin grants)
- [x] **Audit fix — instructor earnings payout form** was sending `paymentDetails: ""` → always failed `requestPayoutSchema.paymentDetails.min(1)` (every payout submit errored); added required payment-details field + i18n keys
- [x] **Audit fix — `requestPayout` pending guard**: reject new request while one `PENDING_APPROVAL` exists (prevents stacking pending payouts over the withdrawable cap → stuck un-approvable payouts)
- [x] **i18n**: wallet-namespace withdrawal keys + instructor-namespace payment-details keys added to en + ar
- [x] **Verified**: verify suite 13 PASS / 1 FAIL (unchanged, only pre-existing custom-2-week-tier); full-table ledger scan all wallets `sum===balance`; pending-guard proven live (pre-existing pending → CONFLICT; cleared + boosted → first OK / second CONFLICT / pendingCount 1); `tsc` exit 0; `CI=1 next build` green; temp `/api/dev-verify` route + fixtures removed, instructor restored 417.50

## Prompt 4 follow-up (2nd): Homepage CMS expansion + Admin Users User ID + Bulk Wallet Funding (COMPLETE 2026-08-03)

- [x] **Homepage CMS expansion (in-place, backward compatible)**: `SectionConfig` gains `subtitle?` + `config?` (`SectionConfigData`: `courses?`/`instructors?`/`style?`/`limit?`); `SECTION_STYLES`/`SectionStyleKey` moved to new `src/lib/homepage-layout.ts` (a `"use server"` file may only export async functions — Turbopack build constraint); `parseSections` normalizes old + new shapes; `getHomepageData` resolves curated rails server-side in stored order (`curatedCourses`/`curatedInstructors` maps keyed by section.id) — public + logged-in homepages pick them up with zero consumer changes; new admin actions `searchCoursesForEditor`/`searchInstructorsForEditor`/`getCoursesByIds`/`getInstructorsByIds`
- [x] **Validation**: `src/lib/validations/homepage.ts` rewritten (sectionConfigSchema: courses ≤40 / instructors ≤20 / style enum / limit 1–40; subtitle ≤200; sections ≤30)
- [x] **Rendering**: `section-renderer.tsx` STYLE_PRESETS (default/surface-muted/primary/accent → wrapper + tone); curated override of algorithmic rails; `course-rail.tsx` + `instructors-rail.tsx` subtitle/limit(8)/tone props
- [x] **Admin editor**: SECTION_REGISTRY (11 types), CuratedListPanel (async search + hydration + draggable rows), expandable per-section panel (subtitle/style/limit), single shared DragDropContext routed by droppableId (`homepage-sections` vs `courses-${id}`/`instructors-${id}`); i18n en+ar `dashboard.admin` keys
- [x] **Homepage CTA cleanup**: removed "Become an Instructor" second CTA from `search-hero.tsx` + `hero-section.tsx` (single Browse Courses CTA); removed `homepage.hero.ctaInstructor`/`becomeInstructorCta`/`becomeInstructorButton` keys (en+ar); zero references in `src/components/homepage/*` (footer "For Instructors" stays)
- [x] **Admin Users — copyable User ID**: table + detail modal show system User ID with copy button (`UserIdCopy`); `listUsers` search also matches User ID substring (name/email behavior preserved); placeholder updated
- [x] **Bulk Wallet Funding**: `previewBulkAdminCredit` (read-only VALID/INVALID classification + balances/withdrawable + self-credit/not-found checks) and `bulkAdminCredit` (single `$transaction`, per-recipient `createWalletEntryTx` ADMIN_ADJUSTMENT with `referenceType:"BulkWalletCredit"` + `referenceId:batchId`, per-recipient `wallet.credit.admin` audit with `bulk:true`, one ADMIN_CREDIT rate-limit slot per batch, non-Super-Admin self-credit blocked) in `src/actions/wallet.ts`; `searchUsersForFunding`; `bulkAdminCreditSchema` (1–100 recipients, amount ≠ 0) in `src/lib/validations/wallet.ts`
- [x] **Bulk credit UI** `/dashboard/admin/bulk-credit`: Search & Select + Paste User IDs (`userId` or `userId,amount`) modes, per-recipient amounts, confirmation summary BEFORE execution (counts, total, invalid skip list, balances), per-recipient success/failure report AFTER (batchId, ledger ids, errors); sidebar `bulkCredit` nav entry; cross-links between direct-credit and bulk-credit
- [x] **Verified**: `tsc` exit 0; `CI=1 next build` green; verify suite 13 PASS / 1 FAIL (unchanged pre-existing custom-2-week-tier); ledger scan all wallets `sum===balance` before + after smoke test; bulk-credit smoke test (Super Admin session): student +25 / instructor +10 credited, unknown recipient NOT_FOUND skipped, 2 ledger entries + 2 audits with `batchId`, invariant held; search-by-ID smoke test for `listUsers` + `searchUsersForFunding` (prefix/full-ID match, 0 false positives); temp dev pages removed

## Prompt 7: Automatic Instructor Badge System (COMPLETE 2026-08-03 3rd)

- [x] **Schema**: `enum BadgeMetric`; `RecommendationScore.instructorStanding Float @default(0)`; `User.badgeAwards` relation; `InstructorBadge` (`key @unique`, `title`, `description`, `metric`, `threshold`, `points`, `icon`, `enabled`, `sortOrder`, index `[enabled,sortOrder]`) + `InstructorBadgeAward` (`instructorId`→User cascade, `badgeId`→InstructorBadge cascade, `metricValue`, `awardedAt`, `@@unique([instructorId,badgeId])`, indexes) — `prisma db push` + `generate` (no migrate)
- [x] **Seed**: `DEFAULT_BADGES` (7: first_published 5 / published_author 15 / students_100 15 / students_500 25 / top_rated 15≥4.5 / community_trusted 15≥20 reviews / certified_completions 10≥10); `instructor_badge_weight = 0.05` PlatformSetting; seed recomputes badges for demo instructor; idempotent over prior data
- [x] **Engine** `src/lib/services/badges.ts`: `BADGE_TITLE_TIERS` (80 master / 50 expert / 25 established / 10 rising), `titleKeyForPoints`, `DEFAULT_BADGE_WEIGHT=0.05` + `getInstructorBadgeWeight` (clamped 0–0.5), `computeBadgeMetricValue` (live aggregates), idempotent `recomputeInstructorBadges` → `{newlyAwarded, points}` + `badge_earned` notification, `getInstructorBadgeStanding`, `getInstructorBadgePointsMap`, `getInstructorStandingScoreMap`
- [x] **Phase 11 integration**: 5th composite component `instructorStanding` persisted in `RecommendationScore` + `scoreBreakdown`; composite = `(1-w)*classic + w*standing`, `w = getInstructorBadgeWeight()`
- [x] **Event hooks** (fire-and-forget): `publishCourse`, `enrollCourse` (free / instant-after-promo / paid), `tryIssueCertificate`, new `submitCourseReview` (also recomputes course averageRating) → each recomputes instructor badges
- [x] **Homepage + cards**: `InstructorRef`/`InstructorRailData` gain `badgePoints`/`badgeTitleKey`; rail tiebreak `totalStudents` then `badgePoints`; `instructors-rail.tsx` Award chip; homepage + catalog + courses `course-card.tsx` badge chip; `getCatalogCourses` batched enrichment
- [x] **Admin**: `admin.badges.manage` (ADMIN/SUPER_ADMIN) + sidebar `instructorBadges`; `src/actions/admin-badges.ts` (list/create/update/delete/recomputeAll/getBadgeWeight/updateBadgeWeight, audit-logged); `src/lib/validations/badges.ts` `badgeSchema`; `dashboard/admin/badges/page.tsx` CRUD + toggle + recompute-all + weight input + metric-select create form
- [x] **Public rendering**: `profile.ts` `badgeStanding`; `profile-layout.ts` `badges` section type + DEFAULT_SECTIONS; `profile-renderer.tsx` hero tier chip + BadgesSection grid (earned/unearned/points/date); public `instructors/[id]/page.tsx` wiring
- [x] **Instructor dashboard display**: `getMyBadgeStanding` action (points/max, tier, `nextTier`, per-badge live progress); homepage "Instructor Badges" card (tier chip, progress bar, next-tier hint, earned dates + live value/threshold bars for unearned); i18n `dashboard.instructor.badges*` en+ar; verified in headless Chrome with real instructor session
- [x] **i18n**: `badge.*` + `nav.instructorBadges` en+ar; AR trailing-brace bug fixed; both JSON validated
- [x] **Verified (live, temp DoD page + real sessions)**: `tsc` exit 0; `CI=1 next build` green; `verify-phase11` Tests 11+12 PASS; **auto-award PASS** (demo student 5★ review → `top_rated` awarded without manual action); **A/B PASS** (badged Instructor A rail pos 1 vs plain B pos 4; composite 0.5492 vs 0.5467, standing 0.050 vs 0.000, diff 0.0025); **SSR PASS** (profile renders "Established Instructor" tier + "35 / 100 points" + earned/unearned badge grid); temp page, A/B users/courses, helper scripts removed; demo profile layout change reverted

## Prompt 8: Real Instructor Advertising Purchase Flow (COMPLETE 2026-08-03 4th)

- [x] **Schema**: `WalletLedgerType.ADVERTISING`; `AdvertisingAdType {TOP_PLACEMENT, EMAIL_BLAST, BOTH}` + `AdvertisingPurchaseStatus {PENDING_APPROVAL, APPROVED, REJECTED, EXPIRED}`; `AdvertisingPlan` (name, description?, adType, durationDays, price, isActive, sortOrder, purchases) + `AdvertisingPurchase` (instructorId→User cascade, planId→Plan Restrict, courseId→Course Restrict, price snapshot, status, startDate?, endDate?, targetingSegment?, blastDispatchedAt?, reviewedByUserId?, rejectionReason?, reviewedAt?; indexes); User +reviewedAdvertisingPurchases +advertisingPurchases; Course +advertisingPurchases — `prisma db push` + `generate`
- [x] **Permissions/nav**: Actions `advertising.plan.manage`/`advertising.plan.view`/`advertising.purchase.create`/`advertising.purchase.approve`/`.reject`; `ADMIN_PAGES` +2; sidebar instructor + admin nav items
- [x] **Notifications/validations**: 4 new `NotificationType`s (approved/rejected/expired/blast_sent); `src/lib/validations/advertising.ts` (plan CRUD + purchase request + review schemas) re-exported
- [x] **Segments (Prompt 12 hook)**: `src/lib/services/advertising-segments.ts` — `{categoryId}` serialize/parse + `resolveSegmentUserIds` (ACTIVE students in PUBLISHED courses of category)
- [x] **Expiry service**: `advertising-expiry.ts` — APPROVED with `endDate<now` → EXPIRED + audit + notification; rail query filters by dates independently (clean removal regardless of job state)
- [x] **Workers**: `advertising-blast.ts` (segment → in-app `advertising_blast_sent` per recipient via existing transport, `blastDispatchedAt`, audit) + `advertising-expiry.ts` (calls sweep; repeat every 15 min); both boot via `src/instrumentation.ts`; queues in `src/lib/queue.ts`
- [x] **Actions** `src/actions/advertising.ts`: instructor (plans/calculator data, my published courses, target categories, `createAdvertisingPurchaseRequest` → PENDING_APPROVAL no-debit, `getMyAdvertisingPurchases` ISO-serialized) + admin (plan CRUD w/ delete-usage guard, `approveAdvertisingPurchase` atomic `$transaction`: CURRENT plan price re-read, ADVERTISING ledger, wallet update, SponsoredPlacement `sponsored` window, APPROVED; notification+audit+blast enqueue; `rejectAdvertisingPurchase` never touches wallet)
- [x] **Rate limiting**: `RATE_LIMITS.ADVERTISING_PURCHASE` (5/60s) + ADMIN_ACTION reuse on approve/reject; `resetRateLimitKey` helper
- [x] **Approval queue**: 6-type `getUnifiedApprovalQueue` + ADVERTISING_PURCHASE mapping (title/amount/type/badge/action-context); `getQueueItemDetail` case; detail page `AdvertisingPurchaseDetail` + approve/reject switches (both queue page + `[type]/[id]` page)
- [x] **UI**: admin `advertising-plans` (cards, create/edit inline, toggle, delete-confirm) + `advertising-purchases` (filter tabs w/ counts, pending banner, inline approve/reject + reason, status badges, runs-until); instructor `advertising` (status list + empty state + New-Ad link) + `advertising/new` (course select, ad-type segmented cards, adType-filtered plan dropdown, target category only for EMAIL_BLAST/BOTH, wallet-debited-after-approval note)
- [x] **i18n**: nav + `dashboard.instructor.advertising*` (21) + `dashboard.admin` advertising keys (21) + `typeAdvertising`; parity 1375/1375 each direction, JSON validated
- [x] **Verified (live, real sessions via dev server; kept verify suite + pages)**: `tsc` exit 0; `CI=1 next build` green. Phase 1 (instructor) 6/6 — calculator prices, PENDING_APPROVAL no-debit, segment serialization, validation guards. Phase 2 (admin) 7/7 — plan edit 100→120 reflected immediately; approve debits CURRENT price 120 (not snapshot), ADVERTISING ledger + SponsoredPlacement 7-day window + invariant holds; EMAIL_BLAST blast dispatched (1 recipient); reject leaves wallet untouched + no ledger/placement; double-approve CONFLICT; expiry EXPIRED + notification + audit + rail filters by dates; insufficient-balance guard. Phase 3 (instructor) 3/3 — calculator reflects 120, statuses APPROVED(2)/REJECTED(1) ISO-serialized, courses surfaced. **Homepage**: persisted `en` layout `["hero","sponsored","popular_courses","category_browser"]` renders Sponsored rail (Megaphone + Ad label) with the purchased "java course" live placement; expired placement excluded. Temp API routes + helper scripts removed; demo data kept (3 plans + live placement expiring 2026-08-10)
- [x] **Known inconsistency (documented, not altered)**: Phase 5c `purchaseSponsoredPlacement` auto-activates on debit (pre-Q1); new advertising flow requires admin approval (Q1). Both coexist and feed the same Sponsored rail

## Prompt 9: Instructor Profile-Builder Pipeline Fixes + Sandboxed Custom HTML/CSS Blocks (COMPLETE 2026-08-03 5th)

- [x] **Audit**: full save→persist→DB→public-render pipeline exercised live via server-action invocations (curl + session cookies), incl. reorder + color + testimonial save → correctly rendered on public page
- [x] **FIX 1 — section titles ignored**: `profile-renderer.tsx` hardcoded headings; all section components now accept + render `section.title`; verified renamed headings ("About Me"/"My Numbers"/"Student Love") on `/instructors/cms8zqyyr0004lsdcq9xsq2xd`
- [x] **FIX 2 — profile-info save silently fails**: `updateMyProfile` filters empty social entries pre-validation (empty strings failed `z.string().url()`, aborting whole bio/social save); verified bio + social save succeeds
- [x] **FIX 3 — missing storage route**: added `src/app/api/storage/signed/route.ts` (safe path resolution under `storage/`, token validation via `validateSignedUrl`, extension-allowlisted MIME types, CSP `default-src 'none'; sandbox` + cache headers); verified `200 image/png`, traversal `..%2F` → `400`, `.svg` → `415`
- [x] **FIX 4 — layout save 500 after image upload**: added `storageImageUrlSchema` (accepts `/api/storage/signed`-prefixed or absolute http(s)); verified layout save with image URLs → 200 + banner/font render
- [x] **Sanitizer** `src/lib/sanitize/custom-html.ts`: `sanitizeCustomHtml` (isomorphic-dompurify, FORBID_TAGS script/iframe/object/embed/form/style/svg/video, FORBID_ATTR srcdoc/sandbox/formaction, src allowlist, CSS `url()` strip), `sanitizeCss` (@import/-moz-binding/behavior/expression/javascript: + disallowed `url()`→`none`), `buildCustomHtmlSrcDoc` (scoped CSP), size constants (30k/30k, height 100–2000)
- [x] **Schema**: `custom_html` added to `ALLOWED_SECTION_TYPES`; `profileSectionSchema` + optional `layout`; `SECTION_LAYOUTS = ["default","grid-2","grid-3","centered"]`; `customHtmlSchema` (html/css/height); `ALLOWED_COLORS` 12→20
- [x] **Save hardening**: `saveProfileLayout` sanitizes every `custom_html` section pre-persistence; verified live attack payload → DB stores sanitized content only
- [x] **Sandboxed renderer**: `src/components/instructor/custom-html-sandbox.tsx` (client, `<iframe sandbox="" srcDoc referrerPolicy="no-referrer">`) + `CustomHtmlSection` in `profile-renderer.tsx` (re-sanitizes server-side, `SITE_ORIGIN` derived); render loop wires `custom_html` + passes `section.title`/`section.layout`
- [x] **Editor**: `custom_html` in section registry/icons/add-section; `CustomHtmlEditor` (4 templates, height input, HTML+CSS textareas left / live sandboxed preview right with refresh); layout pickers for stats/bio/testimonials
- [x] **i18n**: `messages/{en,ar}/common.json` — custom_html + sectionLayouts + editor labels; parity re-verified both directions, JSON validated
- [x] **Security DoD (headless Chrome)**: sanitizer alone strips scripts/on*/javascript:/iframe/etc; sandbox alone blocks script exec, cookie read/write, localStorage, parent-origin access/nav (zero probe hits vs. working static control probe); site isolation confirmed; v1 script-free (`sandbox=""` without `allow-scripts`); full script-execution support explicitly FLAGGED as separate future security review (NOT implemented)
- [x] **Verified**: `tsc` exit 0; `CI=1 next build` GREEN; public profile rendered in headless Chrome (sandboxed iframe + layouts intact); demo instructor restored to clean default config

## Prompt 10: SitePage CMS + Footer Management + Newsletter Signup (COMPLETE 2026-08-03 5th)

- [x] **Schema**: `SitePageStatus {DRAFT, PUBLISHED}`; models `SitePage` (locale+slug unique, Json `blocks`, seoTitle/seoDescription, publishedAt, status) + `SiteFooterConfig` (locale unique, Json groups) + `NewsletterSubscriber` (unique email, unsubscribeToken, unsubscribedAt); User relations `sitePagesUpdated`/`footerConfigsUpdated`; `prisma db push` + `generate`
- [x] **Permissions/nav**: Action `admin.sitePages.manage` (ADMIN/SUPER_ADMIN); `ADMIN_PAGES` +3 (`/site-pages`, `/footer-editor`, `/newsletter`); sidebar nav items `sitePages`/`footerEditor`/`newsletter` (Mail icon)
- [x] **Validations** `src/lib/validations/site-pages.ts`: `sitePageBlockSchema` (5-block discriminatedUnion — heading/paragraph/image/list/cta; no raw HTML per Q&A), `sitePageSchema` (slug `^[a-z0-9]+(?:-[a-z0-9]+)*$`, blocks ≤50), `siteFooterSchema` (groups ≤8, links ≤30), `newsletterSubscribeSchema`; re-exported from `validations/index.ts`
- [x] **Actions** `src/actions/site-pages.ts`: public `getPublishedSitePage` (status-filtered, strips status) + `getSiteFooter`; admin CRUD `createSitePage` (auto slug-dedup `-2`), `updateSitePage` (`SLUG_TAKEN` guard), `deleteSitePage`, `listSitePages`, `getSitePage`, `saveSiteFooter` (empty groups = use defaults), `getSiteFooterForAdmin`; newsletter `subscribeNewsletter` (subscribed/already_subscribed/reactivated), `unsubscribeNewsletter` (token), `listNewsletterSubscribers` (page/filter/active-only), `deleteNewsletterSubscriber`; all admin ops audit-logged + `RATE_LIMITS.ADMIN_ACTION`
- [x] **Rate limits**: `RATE_LIMITS.NEWSLETTER_SUBSCRIBE` (5/60s) added
- [x] **Public rendering**: `src/app/[locale]/(public)/page/[slug]/page.tsx` (metadata from seoTitle/seoDescription, notFound for drafts) + `src/components/site/blocks-renderer.tsx`; footer `src/components/layout/footer.tsx` rewritten — DB groups when config exists (external links `target=_blank`), else translation fallback; `NewsletterForm` (`src/components/site/newsletter-form.tsx`, locale-aware)
- [x] **Admin UI**: `dashboard/admin/site-pages` (en/ar locale tabs, search, create, publish toggle, delete) + `site-pages/[id]` (drag-drop block editor via `@hello-pangea/dnd`, 5 block types, add/reorder/edit/remove) + `footer-editor` (group+link CRUD, move up/down, "Use defaults") + `newsletter` (stats cards, search, active-only filter, pagination, delete)
- [x] **i18n**: `nav.sitePages`/`nav.footerEditor`/`nav.newsletter` + full `newsletter` namespace in en+ar; parity 1399/1399 both directions, JSON validated
- [x] **Sitemap**: `src/app/sitemap.ts` appends published SitePages (`/{locale}/page/{slug}`, 0.5, weekly)
- [x] **Verified (live, admin session)**: verification suite `src/actions/verify-site-cms.ts` + `src/app/api/dev-verify-site-cms` — **11/11 PASS**: newsletter subscribe → duplicate idempotent (`already_subscribed`) → unsubscribe/reactivate; create page → draft not public → slug dedup `-2` → publish + public read (blocks=2, seoTitle honored, status stripped) → SLUG_TAKEN collision guard → footer save + roundtrip → unknown-locale fallback `null`; cleanup removes all test rows
- [x] **Bug fixed (rate-limit 500)**: `checkRateLimit` consumed before module-level Redis finished connecting (`lazyConnect` fire-and-forget) → "Stream isn't writeable" → false 60s RATE_LIMITED on first newsletter subscribe. Fixed with `ensureRedisConnected()` (idempotent connect promise awaited inside `checkRateLimit`/`resetRateLimitKey`); also fixed latent `retryAfter` ReferenceError in the catch fallback. `tsc` exit 0; `CI=1 next build` GREEN; temp debug route removed

## Prompt 11: Email Broadcast Campaigns (COMPLETE 2026-08-04 7th)

- [x] **Audit**: `NotificationTransport` interface (Q6 abstraction) confirmed clean — only `ConsoleLogTransport` wired; `resend` NOT in package.json; `.env` had no RESEND_API_KEY; **no interests model exists** in codebase → segments built strictly from real queryable signals (User, NewsletterSubscriber, Enrollment, RecommendationScore, category via `resolveSegmentUserIds`)
- [x] **Deps/env**: `npm install resend` (^6.18.1); `.env` += `RESEND_API_KEY` + `EMAIL_FROM` (dev sender `LNKADEMY <onboarding@resend.dev>`) — key lives in gitignored `.env` only, never hardcoded
- [x] **Schema**: `EmailCampaignStatus {QUEUED, PROCESSING, SENT, PARTIAL, FAILED}`; `EmailCampaign` (subject, Json `bodyBlocks`, Json `segment`, status, recipientCount, failedCount, queuedAt/startedAt/sentAt, createdBy User relation); `prisma db push` + `generate`; `tsc` exit 0
- [x] **Transport**: `src/lib/services/transports/resend-transport.ts` implements `NotificationTransport` (Resend v6 `emails.send`, error via `result.error.name/message`); `src/instrumentation.ts` wires `setNotificationTransport(new ResendTransport())` when `RESEND_API_KEY` present (ConsoleLog fallback otherwise) + imports `@/lib/jobs/email-campaigns`
- [x] **Segments** `src/lib/services/email-segments.ts`: 5 types (all_users, newsletter_subscribers, course_students, category_interest, ml_recommended); user-based segments exclude newsletter-unsubscribed emails; `resolveEmailSegmentRecipients` + `countEmailSegmentRecipients`; validations `src/lib/validations/email-campaigns.ts` (`emailSegmentSchema` discriminatedUnion + `emailCampaignSchema` reusing the 5-block safe content schema)
- [x] **HTML builder** `src/lib/services/email-html.ts`: escapes all text, renders the 5 safe block types into self-contained table-based email HTML
- [x] **Queue/worker**: `src/lib/queue.ts` += `email-campaign` queue + `enqueueEmailCampaign` (deduped jobId); `src/lib/jobs/email-campaigns.ts` resolves recipients at send time, renders HTML once, dispatches per-recipient via `getNotificationTransport()`, transitions QUEUED→PROCESSING→SENT/PARTIAL/FAILED, per-recipient error capture (failedCount), audit `emailCampaign.dispatch`
- [x] **Actions** `src/actions/email-campaigns.ts` (all gated `admin.sitePages.manage` + `RATE_LIMITS.ADMIN_ACTION`): `getEmailCampaignOptions`, `previewEmailCampaign` (count only, no persistence), `createEmailCampaign` (rejects empty segment, audit create+queue, enqueues), `listEmailCampaigns`, `getEmailCampaign`, `getSegmentRecipientEmails`
- [x] **Admin UI**: `dashboard/admin/newsletter` gains Subscribers/Compose tabs; `src/components/admin/email-composer.tsx` (subject, segment selector w/ course/category pickers, live block editor add/remove/reorder, preview count, send w/ confirm, campaign history panel with status badges); matches repo convention of hardcoded English admin pages (14/17 admin pages) — no i18n changes, en/ar parity untouched
- [x] **Verified (live)**: suite `src/actions/verify-email-campaigns.ts` + `/api/dev-verify-email-campaigns` — **8/8 PASS**: schema accepts valid / rejects invalid; newsletter segment count reflects active subs; resolution returns deduped real emails; HTML render escapes + includes blocks/cta; unsubscribe suppression excludes unsubscribed from all_users; queue→worker dispatch reaches terminal status (QUEUED→PROCESSING→FAILED in dev because Resend rejects sends from the unverified `onboarding@resend.dev` sender — worker correctly records failedCount + terminal state); audit trail entries present; cleanup removes test rows. Prompt 10 regression re-run **11/11 PASS** (admin session); `CI=1 next build` GREEN
- [x] **Note**: in dev, Turbopack chunks keep separate module instances of `notification.ts` — a `setNotificationTransport` override from a route chunk does not reach the worker chunk; worker uses the transport wired at boot (Resend). Deployment: verify a sender domain in Resend and set `EMAIL_FROM` to an address on that domain before real sends

## Prompt 12: Navbar & Footer Configuration — Social Links, Explore Curation, Notifications Bell (COMPLETE 2026-08-04 9th)

- [x] **Audit**: header (`header-client.tsx` → `header.tsx` client, `ssr:false`) holds only the Explore mega-menu on desktop; mega-menu lazy-loads all live categories via `getCategories()`; footer bottom bar had 3 hardcoded SVGs (Twitter/LinkedIn/Facebook); `PlatformSetting` JSON storage + `setSetting`/`getSettingValue` ready; notification service + `notification-dashboard` actions (getMyNotifications/getUnreadCount/markRead/markAll) ready; no relative-time util existed
- [x] **Validations** `src/lib/validations/nav-config.ts` (+ re-export from `index.ts`): `SOCIAL_PLATFORMS` enum (facebook/instagram/linkedin/x/youtube/tiktok/whatsapp), `socialLinkSchema` (URL required), `socialLinksSchema` (≤20), `exploreConfigSchema` (`enabled` default true, `pinned`/`hidden` ≤50 slug arrays); defaults + setting keys in `src/lib/nav-config.ts`
- [x] **Actions** `src/actions/nav-config.ts`: public `getSocialLinks()`/`getExploreConfig()` (schema-safe fallback to defaults); admin `saveSocialLinks()`/`saveExploreConfig()` — gated `admin.sitePages.manage`, `RATE_LIMITS.ADMIN_ACTION`, `setSetting(JSON)` upsert, audit `socialLinks.update`/`navConfig.update`. NOTE: `"use server"` modules cannot export non-function consts → constants live in `src/lib/nav-config.ts` (build error caught + fixed)
- [x] **Social icons** `src/components/site/social-icons.tsx`: `SocialIcon` brand SVG path map for all 7 platforms (simple-icons paths, MIT)
- [x] **Footer** `src/components/layout/footer.tsx`: bottom bar renders `getSocialLinks()` via `SocialIcon`, per-platform aria-labels via explicit `SOCIAL_LABEL_KEYS` map (fixes `socialLinkedIn` capital-I case-sensitivity — `t()` fallback would otherwise show raw key), fallback defaults when unset
- [x] **Footer Editor** `dashboard/admin/footer-editor/page.tsx`: new "Social Links" card (platform select + URL rows, add/remove, dedupe on save via Map, save through `saveSocialLinks`)
- [x] **Explore mega-menu** `explore-mega-menu.tsx`: fetches `getExploreConfig()`; `enabled:false` → render null; pinned categories first (admin order), hidden filtered from grid AND trending strip
- [x] **Mobile menu** `mobile-menu.tsx`: same config; when Explore disabled shows plain "All Courses" link (mobile nav never empty)
- [x] **Admin UI** `dashboard/admin/nav-config/page.tsx`: visibility toggle, pinned list (add/reorder/remove), hidden checkboxes, reset to defaults; `ADMIN_PAGES` + `/dashboard/admin/nav-config` (label "Navigation", `admin.sitePages.manage`); sidebar `ADMIN_NAV` + `navConfig` (Compass icon)
- [x] **Notifications bell** `src/components/layout/notifications-bell.tsx`: unread badge (polls `getUnreadCount` 60s), dropdown (`getMyNotifications(8)`), type-icon map, mark-read + navigate on click, Mark All as Read, `Intl.RelativeTimeFormat` relative timestamps, RTL-aware `end-0`, outside-click/Escape close; wired into `header.tsx` before avatar when session exists
- [x] **i18n** en+ar: `nav.navConfig`, `footer.socialX/socialInstagram/socialYoutube/socialTiktok/socialWhatsapp` (+ corrected `socialLinkedIn`), `notifications.loading`/`notifications.viewAll`; parity check 0/0 drift both directions
- [x] **Verified**: `npx tsc --noEmit` exit 0; `CI=1 npx next build` GREEN (`/[locale]/dashboard/admin/nav-config` compiles); live DB round-trip via tsx (set→read→restore) for both JSON keys; live homepage footer renders X/LinkedIn/Facebook defaults with correct aria-labels (en + ar); admin routes unauthenticated → 307 `/sign-in`

## Prompt 13: Study Reminders + Calendar + Course Detail Enrichment + Instructor Recognition (COMPLETE 2026-08-04 10th)

- [x] **Audit**: notification pipeline (service + bell polling) ready for reuse; BullMQ queues/worker singleton pattern established (advertising-expiry); `"use server"` module constraint re-confirmed (no sync exported helpers — classify must be un-exported); instructor `verified` lives on `instructorProfile` (NOT a `profile` relation) — select nesting + flatten needed
- [x] **Schema**: `StudyReminderRecurrence`/`StudyReminderState` enums; `StudyReminder` (userId, courseId?, title, notes, scheduledFor, timeZone, recurrence, customDays Int[], endDate?, state, icsToken @unique, lastFiredAt?, completedAt?); `Course` += `learningOutcomes String[]`, `prerequisites`, `targetAudience`, `estimatedHours Int?`, `certificateAvailable`, `tags String[]`, `faqs Json?`; `db push` + `generate` green; `tsc` exit 0
- [x] **Engine** `src/lib/services/study-reminders.ts`: DST-aware tz helpers, `computeNextOccurrence` (731-day cap, monthly clamp, endDate), `computeOccurrences`, `computePreviousOccurrence`, `buildReminderIcs` (TZID/RRULE/UID/UNTIL, 75-char CRLF folding); **fixed production bug** — `.map(foldLine)` passed index → `width=0` → `RangeError: Invalid array length`; now `.map((line) => foldLine(line))`
- [x] **Queue/worker**: `getStudyReminderQueue`, `enqueueStudyReminder` (deduped `reminder-<id>`), `removeStudyReminderJob`, `enqueueStudyReminderSweep` (15-min repeat); worker `src/lib/jobs/study-reminders.ts` (fire → `createNotification` `study_reminder` + `lastFiredAt`; ONCE→COMPLETED; recurring→reschedule; sweep self-heals); booted in `src/instrumentation.ts`; `NotificationType` += `"study_reminder"`
- [x] **API routes**: `/api/study-reminders/[id]/ics` (session-gated download, Content-Disposition, no-store) + `/api/study-reminders/[id]/feed.ics` (token-gated webcal, `?token=`, 401/404, `Cache-Control: private, max-age=3600`)
- [x] **Actions** `src/actions/study-reminders.ts`: CRUD, duplicate (new icsToken), pause/resume/mark-completed/fire-missed, `getMyStudyReminders`/`getStudyReminderOptions`; `StudyReminderItem` includes `icsToken`; client type refactor (`ReminderRow`/`ClassifiedReminder`/`toItem`)
- [x] **Dashboard UI**: sidebar `STUDENT_NAV` 6th item (CalendarClock) → `/dashboard/study-reminders`; `study-reminders-client.tsx` — CRUD modal (recurrence picker, `wallToUtcIso` tz fixpoint), 6 filters w/ counts, per-row actions, empty state, inline error banner
- [x] **Course detail enrichment** `[slug]/page.tsx`: outcomes grid, prerequisites, audience, tags chips, FAQ accordions; sidebar conditional estimatedHours + certificate; instructor card → `/instructors/<id>` (BadgeCheck/avatar/@username/tier chip); async 4-column RelatedCourses
- [x] **Instructor recognition**: `verified` flattening in `getCourseBySlug`/`getCatalogCourses`/`getRelatedCourses`/homepage fetchers + `homepage/course-card.tsx`/`courses/course-card.tsx` BadgeCheck
- [x] **Instructor editor**: details page enriched fields (outcomes/prereqs/audience/hours/tags/FAQs/certificate); `courseFaqSchema` + `createCourseSchema` enrichment in `src/lib/validations/course.ts`; `createCourse`/`updateCourse` persist all fields
- [x] **i18n** en+ar: root `studyReminders` namespace + `course` enrichment keys (`estimatedHours` plural ICU incl. AR `two`/`few`); parity 0/0 drift
- [x] **Verified**: `npx tsc --noEmit` exit 0; `CI=1 npx next build` GREEN (3 new routes); 20-assertion recurrence/ICS unit test PASS; live worker E2E (delayed fire → COMPLETED + notification row; past-ONCE NO-OP); live HTTP webcal valid → 200 ICS / missing → 401 / bad → 404; ics no session → 401; dashboard unauthenticated → `/sign-in`; test rows/jobs/notifications cleaned up
- [x] **Card-control UI (live interactive verification, headless Chrome + CDP)**: shared modal/harness `study-reminder-form.tsx`; `StudyReminderControl` inline control in Student Dashboard "All Courses" rows + `/dashboard/enrollments` rows (`getStudyReminderForCourse`); Set→create→Active badge+`Next:`→Pause→Paused→Resume→Active→Delete→back to Set verified on both pages; `/dashboard/study-reminders` syncs row. **Fixed real bug:** modal was only in the has-reminder branch — "Set Study Reminder" set `showForm=true` but no modal JSX existed (diagnosed via fiber hook dump); now rendered in the `!reminder` branch too. Test row deleted; `tsc` exit 0 + `CI=1 next build` GREEN after fix

## Prompt 15: Platform-Trust Sweep — Issues 1–3 (COMPLETE 2026-08-05 12th)

- [x] **Issue 1 — demo instructor credential drift (live-repaired + safeguard).** Root cause: password hash rotated during a 07-31 test session, never restored. Fix: centralized `src/lib/demo-accounts.ts` (`DEMO_ACCOUNT_PASSWORD`, 9 accounts), `src/actions/super-admin.ts` imports it; new `src/actions/demo-accounts.ts` (`verifyDemoAccounts`, `repairDemoAccount` — audited `demo.password.repair`, rate-limited, super-admin-gated) + prod-gated page `/dev/demo-accounts-verify` (Run → per-account PASS/FAIL → Reset-to-documented). Instructor hash repaired via `@better-auth/utils/password`; all 9 accounts live-verified (HTTP 200 + session cookie); safeguard UI 9/9.
- [x] **Issue 2 — volunteer dashboards empty + Kanban filter bug.** `prisma/seed-volunteers.ts` had never been run (0 committees/tasks/profiles/points) — ran it: 2 committees (Events, Content), 6 volunteer-family users, 4 tasks, +75/+50/+25 ledger → balance 150. Bug: `/dashboard/volunteer` myTasks filter compared `t.assignedTo?.id` (user id) vs `profile.id` (volunteerProfile id) — never equal → assigned tasks invisible, Complete/Start unreachable; fixed by mapping profile to `{ id: p.user.id, pointsBalance }`. Re-verified: landing redirects, scope enforcement (no cross-committee leak), Kanban transitions, ledger/balance, certificate issuance.
- [x] **Issue 3 — route×role matrix + dangling refs + server-action 500s.**
  - [x] Matrix 34/34: logged-out → `/sign-in` on all shells; landings per `ROLE_PRIORITY`; cross-role guards bounce to own landing (no leak); allowed-route checks.
  - [x] Dangling hrefs fixed (4): `/dashboard/earnings`→`/dashboard/instructor/earnings`, `/dashboard/payouts`→`/dashboard/instructor/earnings` (×3), `/dashboard/sponsored`→`/dashboard/instructor/advertising`, `/dashboard/learning`→`/dashboard/enrollments`; affiliate notification→`/dashboard/wallet`. Zero dangling remaining (hrefs/redirects/pushes all resolve).
  - [x] Server-action 500s fixed (2): wallet page gates instructor-only `getMyPayoutRequests` behind `usePermission` INSTRUCTOR role; `getMyPoints` returns `null` (not `NOT_FOUND` throw) for leadership users without a profile.
  - [x] Wallet ledger invariant 12/12 (balance == SUM(ledger) == last balanceAfter; the legacy reconciliation marker entry is nominal, documented).
  - [x] Click-through 65/65 routes (student/instructor/volunteer/admin/super-admin) — no HTTP ≥400, no error boundaries. Coming Soon spot-check PASS (AI Assistant panel).
  - [x] `npx tsc --noEmit` exit 0; `CI=1 npx next build` GREEN.

## Prompt 16: Instructor Success Hub — Phase 12 (COMPLETE 2026-08-05 13th)

- [x] **Schema + migrations.** New Hub enums (InstructorHubTrack BEGINNER/ADVANCED/EXEMPT, LearningProgramStatus, HubLessonType, HubProgressState, ServiceRequestStatus, ResourceLibraryItemType); models LearningProgram/LearningModule/LearningLesson, InstructorHubProgress (lesson-level `@@unique([userId, lessonId])`), InstructorHubPolicy (singleton `id "singleton"`), PartnerProfile/ServiceType/ServiceRequest/ServiceRequestChangeLog, ResourceLibraryCategory/Item/ProgramLink; InstructorProfile += hubTrack/hubTrackAssignedAt/hubTrackAssignedById/hubTrackReason + `@@index([hubTrack])`; User back-relations. Migrations `20260805104326_instructor_hub` + `20260805104429_instructor_hub_progress_refine` applied; `prisma migrate diff` clean; client regenerated. Pre-existing schema drift (User.isSystem, StudyReminder.icsToken, SitePage locale/slug unique — unrelated to Hub) recorded-as-applied in `20260805000000_reconcile_schema_drift`, replay verified on empty shadow DB.
- [x] **Policy-driven track assignment** `src/lib/services/instructor-hub.ts`: `getOrCreateHubPolicy()` (singleton; minYearsForAdvanced, priorTeachingRequiredForAdvanced, courseCreationRequiredForAdvanced, publishedCoursesForExempt all DB-driven), `computeHubTrack()` order EXEMPT (published ≥ threshold) → ADVANCED (years ≥ min AND creation, toggleable) → BEGINNER; persists on InstructorProfile with reason + assigning admin.
- [x] **Intake** `src/lib/validations/instructor.ts` + `src/actions/instructor.ts` + apply page: `hubIntakeSchema` (priorTeachingYears, priorTeachingDetail, hasPriorCourseCreation, priorCourseCreationDetail, teachingChannel, portfolioUrl, hasPriorStudentTraining, priorStudentTrainingDetail) required in `applyAsInstructor`; stored in RoleApplication.payload (shared entity, no new application model).
- [x] **Admin review** applications page: intake summary card + per-application track override (Set track → select + documented reason, cancel toggle); approve computes track via computeHubTrack unless overridden, sets hubTrackAssignedById + reason; en+ar translations.
- [x] **Admin policy page** `/dashboard/admin/instructor-hub-policy` (new): loads/updates singleton (numeric + checkbox inputs), audit `instructor.hub.policy.update`; gated by `instructor.hub.manage` (permissions.ts + ADMIN_NAV).
- [x] **Hub landing** `/dashboard/instructor/hub` (new): track badge + reason + assigned date, policy summary, program cards (module/lesson counts), placeholder Partner Services / Resource Library; "track not yet assigned" empty state; instructor home Quick Actions link added; en+ar under `instructorHub`.
- [x] **Seed** `prisma/seed.ts`: `seedInstructorHub(superAdminId)` — policy upsert, hubTrack backfill (exempt-first, then experience), 3 PUBLISHED programs (one per track, 1 module/2 lessons).
- [x] **Verified**: `npx tsc --noEmit` exit 0; `CI=1 npx next build` GREEN (both new routes). Live CDP (better-auth REST session + headless Chrome): 4 fresh applicants applied → approved — auto BEGINNER (0 yrs/no creation), auto ADVANCED (10 yrs + creation), admin override EXEMPT (documented reason), auto BEGINNER; intake persisted; profiles carry track/reason/assigning-admin; policy singleton + 3 programs in DB; instructor@ landing EXEMPT + program, hub-advanced@ ADVANCED + program, hub-beginner@ BEGINNER + program; student@ blocked (no nav entry); policy page renders for admin. **Issue found live:** dev server held stale pre-Hub Prisma client (started pre-regenerate) → `db.instructorHubPolicy` undefined → approve crashed after status update; restart resolved (no code change); full re-verify clean.

## Prompt 17: Learning Center — Phase 13 (COMPLETE 2026-08-07)

- [x] **Schema** (migration `20260807150558_learning_center`): `HubProgressState` += `SKIPPED`; `LearningModule` += `isExemptSkippable Boolean @default(false)` + `@@index([programId])`; `InstructorHubProgress` += `watchedDurationSec Float @default(0)`, `lastPingAt DateTime @default(now())`, `skippedAt DateTime?`.
- [x] **Authoring seed** `seedInstructorHub` rewritten deterministic+idempotent (upsert by slug/title, update, delete stale): `instructor-success-basics` (BEGINNER PUBLISHED 4 modules/10 lessons, module 1 `isExemptSkippable`), `advanced-teaching-mastery` (ADVANCED PUBLISHED 3 modules/7 lessons), `exempt-path-tools-networks` (EXEMPT **DRAFT** → coming-soon demo, 2 lessons). Re-runs safe.
- [x] **Validations** `src/lib/validations/learning-center.ts`: program/module/lesson CRUD zods + `hubWatchPingSchema`/`hubMarkCompleteSchema`.
- [x] **Services** `src/lib/services/learning-center.ts`: `computeUnlockedTracks` (BEGINNER → +ADVANCED on completion; EXEMPT → EXEMPT+ADVANCED, foundational skipped), `summarizeProgramCompletion` (required/complete/skip; exempt-skippable module excluded for EXEMPT; SKIPPED satisfies), `isExemptSkippedForUser`, `isLessonDone`.
- [x] **Actions** `src/actions/learning-center.ts` (new; old `getInstructorHubLanding` removed from `src/actions/instructor.ts`): landing (availability available/comingSoon/locked + admin `previewable`), `getLearningProgram` (LOCKED/COMING_SOON gating + admin preview bypass + EXEMPT skip sync), `recordHubWatchPing` (Marketplace anti-cheat discipline: delta ≤ 50% duration, threshold `lesson_completion_threshold` default 80), `markHubLessonComplete`, `getHubLessonProgress`, admin CRUD + `setLearningProgramStatus` lock toggle — `instructor.hub.manage`-gated + audited.
- [x] **Instructor UI**: hub landing rewrite (track/policy card + available/coming-soon/locked grids + progress), program overview `/hub/[slug]` (gates, preview banner, module tree w/ skip badges), lesson player `/hub/learn/[slug]` + `src/components/learning/hub-player.tsx` (video ping, text content, mark-complete, sidebar).
- [x] **Admin UI** `/dashboard/admin/instructor-hub-programs` (+ `/new`, `/[id]` builder): list w/ publish/lock toggle + delete, create form, full module/lesson builder incl. exempt-skippable toggle; sidebar nav `instructorHubPrograms`; en+ar `instructorHub`/`instructorHubAdmin` keys.
- [x] **Verified**: `npx tsc --noEmit` exit 0; `CI=1 npx next build` GREEN (7 new/updated routes). Live DB audit: 3 programs / 8 modules / 19 lessons / policy intact / 8 tracked instructors / progress empty. Pure-logic integration vs live DB: BEGINNER→BEGINNER-only, ADVANCED→ADVANCED-only, EXEMPT→EXEMPT+ADVANCED, skippable module excluded (required 7 after fix — **real bug found+fixed**: `summarizeProgramCompletion` counted required lessons inside exempt-skippable modules for EXEMPT users, now excluded entirely). Auth-gated routes 307→sign-in. No Chrome CDP this session → UI verified at action/logic+type+build level.

## Prompt 18: Hub Assistant — Phase 14 (COMPLETE 2026-08-07)

- [x] **Router** `src/lib/services/hub-assistant.ts` (new): `routeHubHelpRequest` pure deterministic keyword router — NO LLM, honest ("Rule-based assistant — simple answers, real links"). 12 intents (video-editing, marketing-sales, planning, outcomes, recording, completion, ai-tools, branding, thumbnail-cover, content-review, partner-services, resources-help) with EN + Arabic (Egyptian-dialect) keywords; normalization (hamza `[أإآ]→ا`, `ى→ي`, diacritic strip, punctuation → spaces); score = Σ matched keyword word-counts, highest wins; no match → `fallback` (browse services + browse resources + `{supportEmail}`).
- [x] **Track-aware routing**: `pickProgram` — unlocked → available; own-track → available; BEGINNER gets ADVANCED programs as locked teasers (`availability:"locked"`); EXEMPT skips BEGINNER programs entirely; `ensureActions` guarantees ≥1 action card per matched reply (never a dead end). Program action cards carry `availability` (available/locked/comingSoon) badge.
- [x] **Actions** `src/actions/hub-assistant.ts` (new): `chatHubAssistant` (instructor session + `HUB_ASSISTANT` 12/60s rate limit + live-DB context incl. `computeUnlockedTracks` progress + audit `hub.assistant.chat`); `getHubResources`/`getHubServices` browse views; `requestHubService` = **H5 stub** (validates service type, audits `hub.service.request.stub`, returns `{ok:true,status:"COMING_SOON"}` — no fabricated `ServiceRequest`).
- [x] **Seed** `seedHubAssistantData()` (idempotent, deterministic ids): 4 partners (ProCut Studio, BrandBloom Agency, ClearReview Co., PixelPerfect Media) + 8 service types (Video Editing, Audio Enhancement, Thumbnail Design ×2, Marketing / Promo Package, Content Review, Translation / Localization, Course Cover Design); 5 resource categories + 7 items (Lesson Plan Template, Course Launch Checklist, Recording Setup Checklist, AI Tools Starter Guide, Marketing Your Course — Starter Guide, Pricing Your Course, Copyright & Licensing Guide). Re-run safe (verified no dupes).
- [x] **UI** `src/components/hub/hub-assistant.tsx` (new): `HubAssistant` `variant: "floating" | "page"` — typing indicator, welcome suggestion chips, reset, per-action cards (program w/ lock badge, resource, service w/ honest coming-soon hand-off, browse-services/resources). Dedicated page `/dashboard/instructor/hub/assistant` (page variant, primary doorway). Floating FAB mounted on hub landing, program overview `[slug]`, `HubPlayer`, and instructor dashboard; Quick Actions "Ask the Hub Assistant" entry.
- [x] **Browse pages** (new): `/dashboard/instructor/hub/resources` (`?item=` highlight, type badges, tags) and `/dashboard/instructor/hub/services` (`?type=` highlight, pricing/delivery notes, request stubs). Hub landing Partner Services / Resource Library placeholders → real links.
- [x] **i18n** en+ar: `instructorHub.assistant.*` (intent texts + honest caveat + suggestions + request hand-off), `instructorHub.resources.*`, `instructorHub.services.*`, `dashboard.instructor.askAssistant`.
- [x] **Verified**: `npx tsc --noEmit` exit 0; `CI=1 npx next build` GREEN (assistant/resources/services routes dynamic). Live-DB routing test via `tsx` (EXEMPT/BEGINNER/hub-exempt): 12 intents + 5 Arabic samples → real rows, correct availability per track (BEGINNER advanced=locked teaser, EXEMPT no beginner programs), unmatched → graceful fallback, every reply has ≥1 action. Seed idempotent. New routes auth-gate 307→sign-in. `next lint` broken pre-existing (`next lint` arg misparse → "no such directory: lint"); tsc+build are the gates. No Chrome CDP this session → UI verified at action/logic+type+build level.

## Prompt 20: Service Request Lifecycle — H6 (COMPLETE 2026-08-07)

- [x] **Schema** (migrations `20260807170000_service_request_lifecycle` + `20260807170001_service_request_deep_link_url`, applied + fresh-replay verified on `lnkademy_migtest`): `ServiceRequestStatus` enum replaced with `REQUESTED → UNDER_REVIEW → SENT_TO_PARTNER → ACCEPTED → IN_PROGRESS → WAITING_FOR_CUSTOMER → COMPLETED → CLOSED` + terminal `REJECTED`/`CANCELLED` (old `PENDING→REQUESTED`, `SCHEDULED→UNDER_REVIEW` renamed BEFORE new `ADD VALUE`s; default `@default(REQUESTED)`); `ServiceRequest` += `deepLinkUrl`.
- [x] **State machine** `src/lib/services/service-request-state.ts` (new, pure, single source of truth): `SERVICE_REQUEST_STATUSES` / `SERVICE_REQUEST_STATUS_FLOW` / `SERVICE_REQUEST_TERMINAL_STATUSES` / `SERVICE_REQUEST_TRANSITIONS` (explicit edges), `getRejection` (`UNKNOWN_CURRENT`/`INVALID_TRANSITION`/`TERMINAL`), `isValidServiceRequestTransition`, `getAllowedTransitions`. Shared by lifecycle service + actions + UI.
- [x] **Lifecycle service** `src/lib/services/service-request-lifecycle.ts` (new): `createServiceRequest` (offer-verified → REQUESTED, initial changeLog, instructor + admin notifications, audit `hub.service.request.create`, **no dispatch**); `transitionServiceRequest` (validated via `getRejection` in `$transaction`, per-status `TRANSITION_NOTIFICATION` map, audit `hub.service.request.transition`, REJECTED requires note); `routeServiceRequestToPartner` (UNDER_REVIEW-only send; success → SENT_TO_PARTNER + API `HANDED_OFF`+ref / DEEP_LINK hash+url+expiry / MANUAL `PENDING`; failure → stays UNDER_REVIEW + `FAILED` + `integrationDetail.lastError`, retry = route again; audit `hub.service.request.route`; `httpClient` injectable for `MockPartnerApi`; returns `{ok, deepLink}`). `notifyUser` = Notification row + transport (ConsoleLog), failures never fail lifecycle.
- [x] **Notifications**: `NotificationType` union += 10 `service_request_*` types (submitted/under_review/sent_to_partner/accepted/in_progress/waiting_for_customer/completed/closed/rejected/cancelled).
- [x] **Instructor actions** (`src/actions/hub-assistant.ts`): `requestHubService` creates only (REQUESTED; returns status/integrationMode/handoff PENDING — no deepLink at submit); new `cancelMyServiceRequest` (own request only, REQUESTED|UNDER_REVIEW, via `transitionServiceRequest`); `getMyServiceRequests` extended (partnerSlaText, updatedAt, expectedDeliveryAt = createdAt + avgTurnaroundDays·24h, full changeLog with changedByName).
- [x] **Admin actions** (`src/actions/partner-services.ts`): `getServiceRequestQueue(filters?)` (status/partnerId/serviceTypeId, "ALL" sentinel); `reviewServiceRequest` (→ UNDER_REVIEW); `routeServiceRequestToPartnerAction` (returns {ok, deepLink}); `advanceServiceRequestStatus` (validated transition, `to===SENT_TO_PARTNER` → ROUTE_REQUIRED); `markServiceRequestHandled` requires SENT_TO_PARTNER (else NOT_ROUTED). `updateServiceRequestStatus` + `retryServiceRequestHandoff` removed.
- [x] **Validations** `src/lib/validations/partner-services.ts`: `requestStatusTransitionSchema` now `z.enum(SERVICE_REQUEST_STATUSES ...)` + `note` ≤1000.
- [x] **Admin UI** `/dashboard/admin/service-requests`: filters (status/partner/service), Review + Route (incl. retry after FAILED) + mark-handled + poll (API) + transition menu from `getAllowedTransitions(status)` minus SENT_TO_PARTNER + copyable deep link + full history timeline. Duplicated `TRANSITIONS`/`PENDING` map removed.
- [x] **Instructor UI**: `/hub/requests` rewritten (localized status/handoff badges, partner, mode, last update, expected delivery, message, full history, cancel for REQUESTED/UNDER_REVIEW); `/hub/services` + assistant confirmation updated to "submitted for review" (deep link surfaces in My Requests after dispatch).
- [x] **Seed**: new `QuickForge Automation` partner in API mode (`apiEndpointUrl: http://localhost:9999/api/lnkademy/handoff`, `apiSharedSecret` supplied from `MOCK_PARTNER_SECRET`) with 2 services (Subtitles & Captions, Transcription) — the mock-API demo partner; existing partners upsert now writes `apiEndpointUrl`/`apiSharedSecret`. Idempotent.
- [x] **i18n** en+ar: `partnerAdmin.requests.*` status labels (10-status chain) + filter/review/route/deep-link labels; `instructorHub.requests.status.*` (10 keys) + createdOn/lastUpdate/expectedDelivery/cancel/cancelNotePlaceholder/history/historyEmpty; `instructorHub.services.requestUnderReview`; assistant `serviceRequested` message updated. Parity re-verified 1800 = 1800.
- [x] **Verified**: `npx tsc --noEmit` exit 0; `CI=1 npx next build` GREEN. 37/37 lifecycle assertions via `tsx` vs live DB (API full chain through `MockPartnerApi` incl. every intermediate edge + terminal CLOSED rejection, invalid transitions, rejection-note rule, MANUAL PENDING w/o deep link/ref, route failure → retryable UNDER_REVIEW + FAILED + lastError `API_ERROR_503` → retry success, cross-partner offer → `SERVICE_NOT_OFFERED`, changeLog + notifications + audit trail counts), test rows cleaned. EN/AR parity 1800=1800. `next lint` broken pre-existing (tsc + build are the gates).

## Prompt 21: Resource Library — H7 (COMPLETE 2026-08-08)

- [x] **Schema** (migrations `20260807202651_resource_library_downloads` + `20260807203045_resource_library_item_types`, applied + client regenerated): `ResourceLibraryItem` += `fileKey String?` (raw storage key) + `downloadCount Int @default(0)`; `ResourceLibraryItemType` enum += `ARCHIVE` + `AUDIO` (asset packs / free music). `fileUrl` stays the rendered `/api/storage/signed?key=…` URL.
- [x] **Storage** (`src/app/api/storage/signed/route.ts`): MIME allowlist extended beyond images → pdf/doc(x)/xls(x)/ppt(x)/txt/md/csv/zip/rar/7z/mp3/wav/ogg/m4a/ai/fig/psd/svg; `IMAGE_EXTS` set; non-images served with `Content-Disposition: attachment`, images stay `inline` (existing CSP/sandbox preserved). `RESOURCE_UPLOAD_EXTENSIONS` mirrors the allowlist.
- [x] **Validations** `src/lib/validations/resource-library.ts` (new, re-exported from `index.ts`): `resourceLibraryCategorySchema` (slug regex), `resourceLibraryItemSchema` (refine — externalUrl only for LINK), `resourceLibraryFileUploadSchema` (base64 ≤40 MB string), `RESOURCE_UPLOAD_EXTENSIONS`, `RESOURCE_LIBRARY_ITEM_TYPES`.
- [x] **Admin actions** `src/actions/resource-library.ts` (new, `requireAdminHubSession` = `can(user, "instructor.hub.manage")`, rate-limited `ADMIN_ACTION`, audited `hub.resources.*`): category CRUD (`SLUG_TAKEN` on duplicate, delete guarded `CATEGORY_HAS_ITEMS`); item create/update/active-toggle/delete (delete removes storage file; update auto-clears externalUrl/file on type switch); `uploadResourceFile` (extension allowlist, 25 MB cap, replaces superseded file, clears externalUrl). View `AdminResourceItemView`.
- [x] **Instructor actions**: `getResourceLibrary(categorySlug?, search?)` via `requireInstructorSession` (INSTRUCTOR role or hub manage) + `HUB_ASSISTANT` rate limit — active items only, category-slug filter, free-text search over title/description/tags, returns categories (with active counts) + items (downloadCount/fileUrl/externalUrl). `getHubResources`/`HubResourceBrowseView` removed from `hub-assistant.ts`.
- [x] **Download route** `/api/resource-library/[id]/download` (new): instructor/admin session gate; 404/403/409; atomic `downloadCount` increment; audit `hub.resources.item.download` (`viaFile` true/false); 307 → storage signed URL (relative→absolute) or external URL. Single canonical counting point for both file and LINK actions.
- [x] **Instructor UI** `/dashboard/instructor/hub/resources` (rewritten): search box, category filter chips with live counts, type icons (incl. ARCHIVE/AUDIO), tags, `{n} downloads`, Download (in-tab attachment) / Visit (`target=_blank` for LINK) both through the download route; `?item=` highlight preserved.
- [x] **Admin UI** `/dashboard/admin/resource-library` (new): Resources tab (type badge, active toggle, download count, file/link markers, attach-file via `uploadTargetRef` pattern + `ACCEPT`, edit modal, delete confirm) + Categories tab (name/slug/order CRUD, item counts, delete guard).
- [x] **Nav/permissions**: `ADMIN_PAGES` + `ADMIN_NAV` (Library icon) + `INSTRUCTOR_NAV` `resourceLibrary` entries; label `nav.resourceLibrary`.
- [x] **Seed**: 3 new LINK items (Free Music for Course Videos → Pixabay, Thumbnail Template Pack → Canva, Presentation Template Pack → Slidesgo) under recording/marketing/planning → 10 items / 5 categories, idempotent (deterministic `seed-resource-*` ids, externalUrl on create+update).
- [x] **i18n** en+ar: `instructorHub.resources.*` extended (search/searchPlaceholder/all/download/visit/downloads + types.ARCHIVE/AUDIO) + new `resourceLibraryAdmin` namespace. Parity re-verified 1858 = 1858, 0 missing both ways.
- [x] **Verified**: `npx tsc --noEmit` exit 0; `CI=1 npx next build` GREEN (213 pages, `/api/resource-library/[id]/download` present). Live CDP E2E: instructor page renders search + 5 chips + 10 items + "0 downloads"; Marketing filter → 3 cards; search "music" → 2 cards (title + tag match); trusted Visit click → `https://slidesgo.com/` new tab + count 0→1 + audit `viaFile:false`. Admin: item create via modal → attach 303-byte PDF (file-chooser interception, `window.confirm` override) → `file attached` badge + fileKey/fileUrl persisted + file on disk + audit `hub.resources.item.file`; signed URL serves `application/pdf` + `attachment` disposition; instructor then saw the new item → trusted Download → count 0→1 + audit `viaFile:true`. Category create + delete and item delete (file removed from disk) verified; DB clean after (10 items / 5 cats / 0 test rows). Dev :3000 + prod :3100 restarted onto new code (admin page renders on :3100). `next lint` still broken pre-existing (tsc + build are the gates).

## Prompt 23: Implicit Student Access — bug fix (COMPLETE 2026-08-09)

- [x] **Diagnosis (4 steps)**: (1) Student modeled as explicit `RoleAssignment` (`completeSignUp` creates it; admin `grantUserRole`/`revokeUserRole` treat it as any role) — not structural; (2) `reviewInstructorApplication` only ADDS INSTRUCTOR, never revokes STUDENT → not the cause; (3) student pages/layouts have no guards — the rejections live in `dashboard/(student)/page.tsx` (hard `getDashboardRoute` redirect bouncing every non-Student-priority user away from `/dashboard`) and in `permissions.ts` `can()` (STUDENT-only `ACTION_ROLE_MAP` entries + strict membership check, so admin/volunteer/HOV accounts without a STUDENT row are denied); (4) `WorkspaceSwitcher` is dead code (never mounted); the visible "Student option" is the Sidebar's hardcoded `showStudent = true`, and the instructor layout mounts no sidebar at all.
- [x] **Implicit Student baseline** `src/lib/permissions.ts`: `IMPLICIT_BASELINE_ROLES = ["STUDENT"]`; `can()` unions it into the effective roles of every active account; `hasRole(user, "STUDENT")` now true for any active account. STUDENT-only actions (enrollment.create / lesson.complete / submission.create / certificate.issue / instructor.apply) now grant to all active accounts; instructor/admin/volunteer gates unchanged.
- [x] **Universal student landing** `dashboard/(student)/page.tsx`: removed the role-based redirect — `/dashboard` renders StudentDashboard for any authenticated user. Privileged login landings preserved: `(auth)/sign-in/page.tsx` now resolves the landing via `getUserRoles()` + `getDashboardRoute` after sign-in (admin → `/dashboard/admin`, instructor → `/dashboard/instructor`, etc.).
- [x] **Client role feed** `src/actions/auth.ts` `getUserRoles`: appends implicit `STUDENT/GLOBAL` when no active STUDENT row, so `useUserRoles`/`usePermission`/workspace-switcher see the baseline for staff accounts.
- [x] **Pre-existing build fix** `src/actions/hub-overview.ts`: `requestNumber` computed from `id.slice(0,8).toUpperCase()` (not a DB column), lessons select += `type`, progress map as `Map<string, HubLessonProgressView>`.
- [x] **DB audit**: `instructor@` = {STUDENT,INSTRUCTOR}; `student@` active = {STUDENT} only (stale ADMIN/INSTRUCTOR rows already `revokedAt` — matches docs); staff demo accounts legitimately have no STUDENT row (access now implicit). No data changes required.
- [x] **Verified**: `npx tsc --noEmit` exit 0; `npm run build` GREEN; runtime permission harness 11/11 PASS (admin/volunteer/HOV pass student actions, higher gates still denied, `hasStudent` true everywhere). Live CDP E2E deferred (dev server + browsers down this session).

## Prompt 24: Role Dashboard Flash Fix (COMPLETE 2026-08-09)

- [x] **Diagnosis (render-path classification)**: `/dashboard/instructor` is correctly server-gated — `instructor/layout.tsx` runs `auth.api.getSession` + `getUserWithRoles` + `hasRole(user,"INSTRUCTOR")` else `redirect("/dashboard")` — and is NOT inside the `(student)` route group, so there is no shared student shell wrapping it. The instructor overview page (`instructor/page.tsx`, `"use client"`) renders a spinner-then-data view only and never student content. No client role-redirect component exists anywhere in the dashboard tree (no `super-admin-redirect` analogue for instructor). Root cause of the flash is elsewhere:
- [x] **Mechanism 1 — stale page linger (no Suspense boundary)**: there is NO `loading.tsx` anywhere in the dashboard tree. On soft navigation from `/dashboard` (StudentDashboard) to `/dashboard/instructor`, Next.js keeps the outgoing student dashboard rendered until the instructor segment's server components finish streaming (layout = 2 DB round trips), then swaps → visible student→instructor flash "a moment later". Header "Dashboard" menu item also hardcodes `/dashboard` (universal student workspace by design), making the student→instructor transition a common path.
- [x] **Mechanism 2 — sign-in landing race**: `(auth)/sign-in/page.tsx` after `signIn.email` called `getUserRoles()` immediately; if the session cookie isn't yet visible to that server action it returns `[]` (empty-array early return in `src/actions/auth.ts` precedes the implicit-STUDENT append), so `getDashboardRoute([])` → `null` → `?? "/dashboard"` — landing instructors (and admins/volunteers) on the universal student dashboard with nothing redirecting them out.
- [x] **Fix 1 — Suspense loading boundaries**: new shared `src/components/dashboard/dashboard-loading.tsx` (dashboard-shaped pulsing skeleton: hero bar, 4 stat cards, list block, 2×2 panels) mounted as `loading.tsx` in the `instructor`, `admin`, and `volunteer` dashboard segments so navigation renders a neutral loading skeleton immediately instead of the stale outgoing dashboard.
- [x] **Fix 2 — race-free sign-in landing**: `(auth)/sign-in/page.tsx` now polls `authClient.getSession()` (up to 10 × 250 ms) until the session cookie is visible to server reads, then calls `getUserRoles()` and routes via `getDashboardRoute`. Keeps the client-side landing design; `/dashboard` stays the universal student workspace for manual visits.
- [x] **Verified**: `npx tsc --noEmit` exit 0; `npm run build` GREEN (219 pages, exit 0). Live CDP E2E deferred (dev server + CDP browsers not running this session); static verification used.

## Prompt 26: Admin PDF Reports — bug fix (COMPLETE 2026-08-09)

- [x] **Bug 1 — preview/download 404 (data-URL prefix missing)**: `src/app/[locale]/(dashboard)/dashboard/admin/reports/page.tsx` built `dataUrl = \`application/pdf;base64,${result.pdf}\`` without a `data:` prefix. The browser resolved it as a relative URL → `GET /dashboard/admin/application/pdf;base64,...` 404, so the preview iframe and the download both broke even though the server actions returned valid base64 PDFs (RSC 200). Fixed to `data:application/pdf;base64,${result.pdf}`. Latent since the original reports commit (`329a9fd`) — not a recent regression.
- [x] **Bug 2 — platform-overview with date range crashed Prisma**: `generatePlatformOverviewReport` (and `generateFinancialReport`/`generateCommunityReport` via the shared `dateFilter` pattern) built a `createdAt` where-clause, but the `Enrollment` model has **no** `createdAt` (field is `enrolledAt`). The broken line `db.enrollment.count({ where: { ...whereDate, enrolledAt: ... } })` → `PrismaClientValidationError: Invalid prisma.enrollment.count() invocation` whenever a date range was supplied. Fixed to `db.enrollment.count({ where: dateRange ? { enrolledAt: whereDate.createdAt } : {} })` in `src/actions/reports.ts`.
- [x] **Model audit (regression-class sweep)**: all models used in the 5 reports checked for `createdAt` — `User`/`Course`/`WalletLedgerEntry`/`PayoutRequest`/`DiscussionMessage`/`DiscussionChannel`/`PromoCodePurchase` have it; `Enrollment` has `enrolledAt` (fixed); `Certificate` has only `issuedAt` but is never date-filtered (`db.certificate.count()` is unfiltered) so it's safe. No other offenders.
- [x] **i18n**: `pdfPreview` label was missing → added to `messages/{en,ar}/common.json` after `download` ("PDF Preview" / "معاينة PDF").
- [x] **Verified (live, prod `next start`, CDP real UI)**: **5/5 PASS** — platform-overview (with date range), instructor, course, financial (with date range), community (with date range). Each: preview iframe `src = data:application/pdf;base64,JV…` (valid `%PDF-` magic bytes, `LNKADEMY` header present) and the Download button produces a working `data:application/pdf` URL. Test IDs: instructor `cms8zqyyr0004lsdcq9xsq2xd` (Demo Instructor), course `cms913ryt0000omdcphfv1ecb` (java course). `npx tsc --noEmit` exit 0; build GREEN (build7); server restarted on build7.
- [x] **Harness hardening**: course-report "Please enter a Course ID" was a harness bug (the course ID was filled into the instructor input — `fill:[COURSE]` mapped to `texts[0]`) plus a navigation race (waits could pass on the previous page's DOM before the new page committed). `cdp-reports-verify.mjs` now waits for `readyState==="complete" && iframe===null` after navigation, uses verify-and-retry fills, and indexes the fill slots correctly → stable 5/5 across repeated runs.
- [x] **Verified**: `npx tsc --noEmit` exit 0; `CI=1 npx next build` GREEN. `next lint` still broken pre-existing (tsc + build are the gates).

## Prompt 27: Course-completion review prompt — fires in-session, reuses the existing review system (COMPLETE 2026-08-09)

- [x] **Root cause**: `submitCourseReview` (`src/actions/course.ts:504`) was fully built server-side (session gate, enrolled-only, rating 1–5, comment ≤1000, create in `CourseReview` with `@@unique([courseId,userId])`, recompute `course.averageRating`, fire-and-forget `recomputeInstructorBadges`) but **no `.tsx` anywhere called it** — the course page rendered the review list with no write form, and there was no completion prompt at all. The review i18n keys (`course.writeReview`/`yourRating`/`yourReview`/`submitReview`/`reviewSubmitted`/`noReviews`) existed unused. So "the prompt never fires at 100%" was really "the UI half of the review feature was never wired". (`src/components/reviews/review-form.tsx` is an UNRELATED instructor submission-review flow via `createReview` from `@/actions/review` — do not confuse the two.)
- [x] **New reusable form** `src/components/courses/course-review-form.tsx` (client): star picker (hover + click), optional comment (`maxLength 1000`), calls `submitCourseReview`; states idle/submitting/submitted; error mapping (CONFLICT → already-reviewed thanks note; else generic). `alreadyReviewed` prop renders the thanks note instead of the form.
- [x] **Completion prompt** `src/components/learning/course-completion-prompt.tsx` (client): `role=dialog` modal (GraduationCap icon, `course.completionTitle`, `course.completionBody`, the form, "Maybe later" dismiss). Fires in the same client session with NO navigation/refresh.
- [x] **Player trigger** (`src/components/learning/player.tsx`): new `hasReviewed` prop + `useEffect` on `progressPercent >= 100 && !isOwner`, guarded by a once-per-mount ref → opens the modal the instant the last lesson completes in-session (video `onEnded`, watch-ping auto-complete, or the manual button).
- [x] **Fixed two latent in-session completion blockers** (both made "reaching 100% in one session" impossible): (1) the learn page query (`src/app/[locale]/(public)/courses/[slug]/learn/page.tsx`) never selected `LessonProgress`, so the Player mounted with every lesson "incomplete" even when the DB said otherwise — a student at 100% would see 0% and no prompt (the "completion state not reflected without a refresh" bug class). Learn page now resolves `userId` first (quick `db.course.findUnique` lookup → `requireEnrollment`) and selects per-user `progress` (filtered `where:{userId}`, `take:1`) mapped to `completed`/`watchedDurationSec` (same pattern as `getCourseForLearning` in `src/actions/learning.ts`). (2) The marketplace player only rendered "Mark Complete & Next" for VIDEO lessons, so TEXT/other lessons could never be completed in-session (the hub-player already did it right) — the button now shows for all lesson types.
- [x] **Direct review form on the public course page** (`src/app/[locale]/(public)/courses/[slug]/page.tsx`): enrolled, non-owner, not-yet-reviewed viewers see a "Write a Review" form under the review list (`viewerCanReview` computed server-side from session + enrollment + existing `CourseReview`). Same `CourseReviewForm`, same action — no duplicate flow.
- [x] **i18n** en+ar: added `course.completionTitle` ("Course Complete!" / "اكتملت الدورة!"), `completionBody`, `alreadyReviewed`, `skipForNow` ("Maybe later" / "ربما لاحقاً"), `ratingRequired`, `reviewFailed`. Parity re-verified 1982 = 1982, 0 missing.
- [x] **Verified live (prod `next start`, CDP real UI) 5/5**: (1) student `student@lnkademy.com` submits 4★ + comment via the course-page form → "Review submitted successfully!"; (2) reloading the course page shows the comment in the review list and the form is hidden; (3) `dod-new@lnkademy.com` (lec1 already completed in DB) opens the player → progress bar shows the real DB state `1/2` (not `0/2`); (4) completing the final lesson in-session → the "Course Complete!" modal appears with NO navigation/refresh (still on `/learn`); (5) submitting 5★ + comment from the modal dismisses it. DB effects: 2 `CourseReview` rows (4★ student, 5★ dod-new), `course.averageRating` 0 → 4.5 (recompute path), `Certificate` auto-issued to dod-new (`0CD228F7856C`) on 100% — cert issuance still works, dod-new `LessonProgress` both completed, badge pipeline `recomputeInstructorBadges` ran with zero errors (no threshold crossed: `community_trusted` needs 20 reviews, `certified_completions` 10). Anonymous visitors see reviews but NO form; `/ar` renders RTL with the new rating. `npx tsc --noEmit` exit 0; `CI=1 npx next build` GREEN. `next lint` still broken pre-existing.
- [x] Harnesses kept in `/tmp/opencode/`: `cdp-course-review.mjs` (5/5), `cdp-regress.mjs` (anonymous: reviews visible, no form), `cdp-ar.mjs` (RTL + rating). Test accounts: `student@lnkademy.com` with the configured `DEMO_ACCOUNT_PASSWORD`, `dod-new@lnkademy.com` with an env-configured test password (reset for this test), course `cms913ryt0000omdcphfv1ecb` (java-course, 1 VIDEO `cms9142x80006omdcjpwipw77` no videoUrl + 1 TEXT `cms9148gu0008omdcknjm6isd`). Repeat-run reset (the harness is stateful): delete `CourseReview` for the course, `averageRating`→0, delete `Certificate`, reset dod-new `LessonProgress` on the TEXT lesson to incomplete, AND reset dod-new's `Enrollment` status back to `ACTIVE` — `issueCertificate` sets it to `COMPLETED` on cert issuance and `requireEnrollment` (ACTIVE-only) then 404s the player (pre-existing gate, correct).

## Prompt 30: Dynamic Forms — admin builder + public catch-all + submissions (LIVE VERIFIED 2026-08-10)

- [x] **Schema** (`prisma/schema.prisma` + migration `20260809193412_dynamic_forms`): `DynamicForm` (`title`, `description`, unique `path`, `fields` Json, `status` DRAFT|PUBLISHED, `publishedAt`, `updatedByUserId` FK), `DynamicFormResponse` (`answers` Json, `submittedAt`, cascade on delete). No seeds.
- [x] **Validation** (`src/lib/validations/dynamic-forms.ts`): field types `short_text|long_text|email|number|single_select|multi_select|file`; `FORM_PATH_REGEX` `/^\/[a-z0-9]+(?:-[a-z0-9]+)*(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)*$/`; `buildFormAnswerSchema` per-type server rules (TOO_SHORT/TOO_LONG/INVALID_EMAIL/INVALID_NUMBER/BELOW_MIN/ABOVE_MAX/INVALID_OPTION/INVALID_FILE_URL/REQUIRED); file url must start `/api/storage/signed?key=`; ≤50 fields.
- [x] **Actions** (`src/actions/dynamic-forms.ts`, admin-gated via `requireAdminSession` → `admin.sitePages.manage`): `listDynamicForms`/`getDynamicForm`/`createDynamicForm`/`updateDynamicForm` (publish/unpublish sets `publishedAt`, audit `form.publish|unpublish|update|create|delete`)/`deleteDynamicForm`/`listFormResponses` (paged)/`exportFormResponsesCsv`/`exportFormResponsesPdf`; `submitFormResponse` (public, rate-limited, server-validated); `assertPathAvailable` blocks real routes (e.g. `/courses`) via `findRouteConflict` walking `src/app/[locale]` (60s cache) + duplicate paths. Rate limits: admin actions 10/60s, form submit/upload 10/60s.
- [x] **Admin UI** `/dashboard/admin/dynamic-forms` — list + quick-create (title/path + "Create & Edit"); `[id]` editor — Title/Path/Description, "Add field" menu (7 types), per-field label/required/placeholder/helper + type config (min/max length, number min/max/step, select options ≥2, file size/accept chips), DnD reorder, Save → "Saved." banner, publish toggle (`aria-label="Toggle publish"`, "Draft forms return a 404"), "View live" when published; `[id]/responses` — table (Submitted + per-field columns), CSV/PDF export buttons, pagination, "No responses yet…".
- [x] **Public** `/[...formPath]` catch-all (server) → `getPublishedFormByPath` (DRAFT → 404); `DynamicFormRenderer` (client): text/textarea/email/number/select/checkbox list/file-upload with dropzone; client validation + server-error translation (`forms` i18n namespace en+ar); success screen "Submitted successfully". `POST /api/forms/upload` validates extension + `maxSizeMb` server-side, stores `form-files/{id}/{uuid}{ext}`, serves via `/api/storage/signed`.
- [x] **Verified (unparked, live)**: `npx tsc --noEmit` exit 0; `npx next build` GREEN. Live CDP harness `cdp-dynamic-forms.mjs` (kept in `/tmp/opencode/`) as `admin@lnkademy.com` → **12/12 PASS**: list page (H1/subtitle/New Form/empty state); path-conflict guard rejects `/courses` with `PATH_TAKEN: A real application route already exists`; create form (title "Junior Software Engineer Application", path `/apply/jobs/junior-swe`) → editor; all 7 field types added; Save DRAFT → "Saved."; publish toggle + Save → PUBLISHED + "View live"; list row shows Published; public form renders title + all 7 labels + "Accepted formats:" + select placeholder; filled + submitted → "Submitted successfully"; responses page shows 1 response with all values + CSV/PDF buttons; second DRAFT form ("Draft Survey" at `/apply/survey/draft-check`) created. HTTP checks: draft → **404**, published → **200**, real `/courses` route unaffected (200). Test data cleaned afterward (DB empty again).
- [x] Harness notes: React controlled inputs need native setter (`Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set`) + `input`/`change` events; re-inject the `__df` helper after every navigation (page context resets); wait on unique page-content markers (sidebar nav labels can match H1s); ambiguous `clickText` (two "Add option" buttons) must be scoped to the field card; DB cleaned before each run (`df-clean.ts`).

## Prompt 32: Instructor profile customization — Hero customizer (headline/tagline/CTA/background/layout) + friction (COMPLETE 2026-08-10)

- [x] **Audit (as instructed, before building)**: instructor profile customization already had the theme config (colors/font/logo/banner) + per-section layout pickers + DnD/visibility + Custom HTML/CSS editor; the ONE structured-editing gap was the **Hero** section (it rendered from `user.name` + domains + socials with no editable headline/tagline/CTA), and general friction: `SECTION_LAYOUTS` only had default/grid-2/grid-3/centered, and the editor's "preview" was a stale README screenshot — not the live profile. **Hard boundary**: nothing about the custom-HTML/CSS sandbox may be loosened (hero flexibility must come from admin-approved structured options, not from letting instructors run scripts).
- [x] **Schema** (`src/lib/validations/profile-layout.ts`): new `HERO_LAYOUTS` `["default","centered","split","compact"]`, `HERO_BACKGROUNDS` `["inherit","gradient","solid","dots","grid","waves","image"]`, `HERO_CTA_TARGETS` `["top_course","custom","none"]`; new `heroDataSchema` (headline ≤120, tagline ≤300, ctaLabel ≤40, ctaTarget enum, ctaUrl ≤1000 refined `http(s)|mailto|tel` via `sanitizeCtaUrl`, background enum, layout enum) + exported types `HeroData/HeroLayout/HeroBackground/HeroCtaTarget` (via `z.infer`). Hero fields ride inside `ProfileSection.data` (JSON column, persisted by the existing `saveProfileLayoutSchema` flow) — **no Prisma migration**.
- [x] **Renderer** (`src/components/instructor/profile-renderer.tsx`): `HeroSection` rewritten — `heroBackgroundStyle()` maps `inherit` → existing theme bannerStyle/bannerImageUrl, else brand-safe patterns (`gradient`/`solid`/`dots`/`grid`/`waves` from theme colors, `image` → uploaded banner); layout branches default/centered/split/compact; dynamic CTA (`top_course` → `/courses/{topCourse.slug}` via course-aware `topCourse` from `courses` prop; `custom` → `sanitizeCtaUrl` w/ default label; `none` → no CTA); empty headline/tagline fall back to `user.name`/`@username`. `StatsSection` supports grid-3/grid-4, `BioSection` supports `split` (bio + experience side-by-side), `TestimonialsSection` supports grid-4. Legacy data (no `data`) reads `existing?.x ?? ""` → falls back gracefully (backward compatible).
- [x] **Actions** (`src/actions/instructor-profile-layout.ts`): `sanitizeSection` hero branch re-sanitizes save-side — headline/tagline/ctaLabel via `stripHtml`, ctaUrl via `sanitizeCtaUrl` (strips `<[]"'`, rejects `javascript:`/`data:`); banner still only uploadable through the existing `storage.upload` abstraction (validated `image/*`, ≤8MB, `sanitizeUrl` http(s)).
- [x] **Editor** (`src/app/[locale]/(dashboard)/dashboard/instructor/profile-customize/page.tsx`): new `HeroEditor` (headline/tagline inputs, background swatch buttons, layout buttons, CTA target buttons + conditional label/URL inputs, banner upload via `ImageUploader` for `image` background); `handleHeroBannerUpload` sets `bannerImageUrl` only (does NOT force bannerStyle, unlike the theme `handleBannerUpload`); **live preview panel** replaces the stale screenshot — `ProfileRenderer` (`pointer-events-none`, `max-h-[560px]`, Monitor icon) fed by `getInstructorProfile` via `previewData` state loaded from `getMyProfile`, mirroring the real public page; reset-to-defaults + hint copy for guidance.
- [x] **i18n** en+ar (`messages/{en,ar}/common.json`): `sectionDescriptions.hero` rewritten; added `heroHeadline/heroHeadlinePlaceholder/heroTagline/heroTaglinePlaceholder/heroBackground/heroBackgrounds.*/heroBackgroundImageUpload/heroLayout/heroLayouts.*/heroCta/heroCtaTargets.*/heroCtaLabel/heroCtaUrl/heroCtaUrlPlaceholder/heroHint/livePreview/livePreviewHint` + `sectionLayouts.grid-4/split`. Parity re-verified **2153 = 2153**, 0 missing.
- [x] **Verified**: `npx tsc --noEmit` exit 0; `npx next build` GREEN (`Compiled successfully`, 230/230 static). Live end-to-end: injected a custom hero (headline/tagline/CTA `top_course`/background `dots`/layout `centered`) directly in DB → public `/instructors/[id]` rendered all three texts + CTA href `/courses/{slug}` + `radial-gradient` dots pattern + centered layout; live CDP harness `cdp-editor.mjs` (kept in `/tmp/opencode/`) as `instructor@lnkademy.com` → **10/10 PASS**: sign-in, customizer page, HeroEditor fields (Headline/Tagline/Background/Layout/CTA), **live-preview panel mirrors the real hero** (headline/tagline/CTA all present), reset-to-defaults present. Test hero data removed from DB after verification (restored to pre-test state).
- [x] **Sandbox boundary preserved verbatim** (untouched, re-verified by grep): `src/components/instructor/custom-html-sandbox.tsx` still `sandbox=""` (no `allow-scripts`/`allow-same-origin`), `srcDoc={buildCustomHtmlSrcDoc}`, `referrerPolicy="no-referrer"`; `src/lib/sanitize/custom-html.ts` still strips `@import`/`expression`, FORBID_TAGS incl. script/iframe/form/input/button/link/meta, FORBID_ATTR incl. srcdoc/sandbox/target, `url()` allowlist `/api/storage/signed|data:image/|#` with scheme-typed URLs rejected. Hero flexibility is 100% structured admin-approved options, zero sandbox loosening.

## Peer Review full extension — routes wired + live CDP verification (COMPLETE 2026-08-10)

- [x] **Audit** — confirmed `ProjectSubmission`/`PeerReview`/`RubricCriterion` migrated but UI orphaned (`SubmissionForm`/`ReviewForm`/`RubricEditor` unused); scope decision = full extension, no migration.
- [x] **`src/actions/review.ts`** — `getMyReviewHub()` (student hub: pending <3 reviews / not own / not already reviewed + rubric count; my submissions w/ avg; enrollable courses w/ `hasSubmission`), `getReviewerCandidates()` (instructor/admin, excludes author + assigned), `getReviewPageData()` (view, rubric, existing review, `canReview`). Exported interfaces.
- [x] **`src/actions/instructor.ts`** — `getMyCoursesWithPendingSubmissions()` + `CourseWithPendingSubmissions` for instructor dashboard pending card.
- [x] **Components reused/rewritten (i18n `course.peer` + a11y)**: `submission-form`, `review-form` (radiogroup/`role="radio"`/`aria-checked`/`aria-live`), `rubric-editor` (edit/delete, Enter-to-add, `aria-live`).
- [x] **New components**: `review-hub-client`, `submit-project-client` (`?course=`), `review-page-client`, `course-reviews-panel` (+ `AssignReviewersModal` checkbox candidates, Esc close, reload-on-assign).
- [x] **Student routes** (`force-dynamic`): `/dashboard/reviews`, `/dashboard/reviews/submit`, `/dashboard/reviews/[id]`.
- [x] **Instructor route**: `/dashboard/instructor/courses/[id]/reviews` (submissions inbox + rubric toggle).
- [x] **Nav wiring**: sidebar `STUDENT_NAV` + `nav.peerReviews`; instructor dashboard pending card; course detail "Peer Reviews & Rubric" quick action; student-dashboard "Peer Reviews Due" → review links.
- [x] **i18n** `course.peer` namespace en+ar (parity **2149 = 2149**).
- [x] **Verified**: `npx tsc --noEmit` exit 0; `CI=1 npx next build` GREEN (234/234). Live CDP harness `scripts/peer-verification/peer-e2e.mjs` — instructor adds rubric criterion; student submits; 3 reviewers write reviews; status SUBMITTED→REVIEWED at 3; author hub shows Reviewed + avg; instructor panel badge; DB asserts (normalized 0–5). Arabic locale live-checked (`dir=rtl`, translations render).

## Prompt 31: Dashboard sidebar re-architecture — grouped collapsible nav + universal mobile drawer (COMPLETE 2026-08-09)

- [x] **Rewrote `src/components/layout/sidebar.tsx`** into grouped collapsible (accordion) sections while keeping core routes top-level: Home always on top; Student — `STUDENT_NAV` (dashboard / enrollments / notifications) + `STUDENT_GROUPS` Account (wallet, certificates) + Learning (studyReminders, goalsAndStreaks); Instructor — `INSTRUCTOR_NAV` (instructorHome, instructorHub highlighted, myCourses, analytics, earnings) + groups.hub (partnerServices, resourceLibrary, myServiceRequests) + groups.tools (newCourse, assistants, promoCodes, referral, advertising, customizeProfile); Volunteer — unchanged flat 5; Admin — `ADMIN_NAV` core (adminHome, approvalQueue, analytics, reports) + 6 groups: management (users, adminManagement, affiliates, instructorApps, committees, volunteerOversight), finance (topupRequests, payouts, commission, financialPolicy, directCredit, bulkCredit, sponsoredPricing), catalog (courses, certificates, promoCodes, instructorBadges, advertisingPlans, advertisingPurchases), content (homepageEditor, sitePages, footerEditor, navConfig, newsletter, dynamicForms), hub (8 items), system (auditLog, settings) — 39 admin destinations + Home, no destination removed.
- [x] **Group behavior**: toggles are `button[aria-expanded]`, groups default COLLAPSED and auto-open only if they contain the active route, chevron `rotate-180` when open, real CSS transitions (tailwindcss-animate NOT installed). Filtering via `usePermission`: `roleVisible` (roles) for student/instructor/volunteer items, `adminVisible` (`can(action)` + `SUPER_ADMIN_ONLY_ACTIONS` + `canAdminPage`) for admin items. **Active-match bug fixes**: `SECTION_HOME_HREFS` set makes section-home items (Home/adminHome/instructorHome/volunteerHome) match EXACT equality; all other items match `pathname === href || pathname.startsWith(href + "/")` — fixes `/admin/users` highlighting Admin Home and `/admin/instructor-hub-policy` wrongly highlighting `/admin/instructor-hub`.
- [x] **New `src/components/layout/dashboard-shell.tsx`** (client): desktop `aside` (`hidden lg:block w-64 shrink-0 bg-surface border-e sticky top-16 max-h-[calc(100vh-4rem)] overflow-y-auto` + `Sidebar`) + mobile column (hamburger header `lg:hidden sticky top-16 z-40`, button `aria-controls="dashboard-drawer"` + `aria-expanded`) + slide-out drawer (`fixed inset-0 z-50`, backdrop click-to-close, panel `role="dialog" aria-modal aria-label`, `inert` + `aria-hidden` when closed, `-translate-x-full rtl:translate-x-full` → `translate-x-0` open, body scroll lock while open, focus moves to first link on open, Escape closes AND refocuses the hamburger, Tab focus-trap wraps to the close button, drawer header close button + `Sidebar onNavigate={close}`).
- [x] **All four role layouts now use `DashboardShell`** (`dashboard/(student)/layout.tsx`, `instructor/layout.tsx` keeps `<HubAssistant variant="floating"/>`, `volunteer/layout.tsx`, `admin/layout.tsx` keeps `<AdminRouteGuard>`); removed the old nested-`aside` duplication (Sidebar used to emit its own `aside` inside the layouts'). Admin + volunteer previously had NO mobile nav at all.
- [x] **Deleted** `src/components/layout/student-mobile-nav.tsx` + `src/components/layout/instructor-mobile-nav.tsx`; grep over `src/**/*.{ts,tsx}` for `student-mobile-nav|instructor-mobile-nav|StudentMobileNav|InstructorMobileNav` → zero references remain.
- [x] **i18n** en+ar: added `nav.groups.{account,learning,hub,tools,management,finance,catalog,content,system}`. Parity re-verified **2033 = 2033**, 0 missing, 0 ar-only.
- [x] **Verified**: `npx tsc --noEmit` exit 0; `CI=1 npx next build` GREEN (compiled 12.6s, 224/224 static pages). Live CDP real-UI harness `cdp-sidebar-nav.mjs` (kept in `/tmp/opencode/`) → **66/66 PASS**: desktop admin (1440px) — sidebar block visible, 6 group headers (Users & Management / Finance / Catalog / Content & Pages / Instructor Hub / System) + implicit student Account/Learning sections, groups collapsed by default, expand/collapse with `aria-expanded` + rotated chevron, all 47 admin+student+Home destinations reachable (deep group links incl. dynamic-forms); active-state fixes verified live (`/admin/users` highlights Users not Admin Home + auto-opens Management group; `/admin/instructor-hub-policy` does NOT highlight `/admin/instructor-hub`); mobile 390px — desktop sidebar hidden, hamburger visible, no horizontal overflow; student drawer (groups collapsed → 4 links, expand → all 7 destinations), focus trap wraps real Tab to the close button, backdrop click closes + restores scroll, Escape closes + refocuses hamburger; admin drawer (had no mobile nav before) collapsed default → expand all → all 47 reachable; volunteer drawer (had no mobile nav before) all 5 reachable + leadership correctly role-gated hidden for plain VOLUNTEER; RTL `/ar` — `dir=rtl`, drawer parked off-screen at the right edge when closed, docks right when open, destinations reachable, no overflow anywhere.
- [x] Harness note: permissions load asynchronously (`can()`/`canAdminPage`), so drawer tests wait for a role-gated link (e.g. `/dashboard/admin/approval-queue`, `/dashboard/volunteer/profile`) before asserting; focus-trap is tested with real CDP `Input.dispatchKeyEvent` (synthetic `new KeyboardEvent` does not reliably drive the trap).

## Prompt 29: Main site navbar consolidation — dead-code removal + user-menu a11y parity (COMPLETE 2026-08-09)

- [x] **Audit (as instructed, before restructuring)**: the shared header (`src/components/layout/header.tsx`, mounted for ALL pages via `HeaderClient` dynamic-import in `[locale]/layout.tsx`) is already lean — signed-in: logo / Explore mega-menu (`explore-mega-menu.tsx`, 740px) / notifications bell / user menu (Profile/Dashboard/Wallet/Sign out); signed-out: logo / Explore / Sign in / Get started. The task premise (clutter from "workspace switcher, social/marketing additions") did NOT match reality: `src/components/layout/workspace-switcher.tsx` was **dead code** (defined, never imported by any header/sidebar/layout), and social links live ONLY in the footer (`footer.tsx:139`). The genuinely heavy element is the 34-item admin + 14-item instructor **dashboard sidebar**, NOT the header — user chose "Header cleanup" scope.
- [x] **Dead code removed** (all confirmed orphaned by `grep` + `tsc`): deleted `src/components/layout/workspace-switcher.tsx`; removed `WORKSPACES` + `WorkspaceDef` from `src/lib/routes.ts`; removed `useUserRoles` from `src/lib/hooks.ts` (only consumer was the switcher; `usePermission` untouched). No other references anywhere; `nav.student/instructor/volunteer/leadership/admin` translation keys remain in use by the sidebar.
- [x] **User-menu a11y parity with the Explore mega-menu standard** (`src/components/layout/header.tsx`): trigger now has `aria-expanded` + `aria-haspopup="menu"`; panel is `role="menu"` with `aria-label={t("nav.account")}` and every item `role="menuitem"`; Escape closes AND refocuses the trigger (mega-menu behavior); chevron now `rotate-180` when open (matches mega-menu + mobile-menu convention; no `rtl:` variant needed). Added `nav.account` key to en ("Account") + ar ("الحساب").
- [x] **i18n**: parity re-verified **1999 = 1999**, 0 missing.
- [x] **Verified**: `npx tsc --noEmit` exit 0; `CI=1 npx next build` GREEN (221/221 static pages, `Compiled successfully`); live CDP harness `cdp-header-29.mjs` (kept in `/tmp/opencode/`, reuses Prompt-28 PUT `/json/new` + desktop-override patterns) → **41/41 PASS**: signed-out desktop — header height 65px (64px + 1px border), logo → `/`, no bell/user-menu, Sign In + Get Started present, Explore opens on click (`role=menu`), trending strip + `aria-haspopup=true`, Escape closes + refocuses trigger, link coverage `/courses` + `category=` + auth + `/`; mobile 390px — hamburger visible, Explore hidden below md, no horizontal overflow, mobile menu opens with close-button focused + body scroll locked, `/courses` reachable, Escape closes + restores scroll; signed-in instructor desktop — bell + user menu present, user menu opens with `aria-expanded=true`, chevron rotated, destinations Profile `/instructors/{id}` + `/dashboard` + `/dashboard/wallet` + Sign Out, Escape closes + refocuses trigger, notifications panel opens; RTL `/ar` — `dir=rtl`, no overflow, mega panel fully within viewport (left/right ≥ 0 ≤ vw). DoD met: header already compact, dead code removed, every nav destination still reachable, responsive/keyboard/RTL verified, docs synced. `next lint` still broken pre-existing (tsc + build are the gates).

## Prompt 28: Instructor Dashboard navigation/structure parity — persistent sidebar + mobile nav + at-a-glance overview (COMPLETE 2026-08-09)

- [x] **Audit (Prompts 1–2, routing/rendering health)**: instructor route is correctly server-gated (`instructor/layout.tsx` redirects non-INSTRUCTOR), `loading.tsx` Suspense boundary (Prompt 24) present, sign-in hard-nav (Prompt 25) live — **no broken routing/rendering**; the ONLY structural gap vs admin/volunteer/student was that the instructor layout rendered BARE (`{children}` + floating `HubAssistant`, no sidebar shell). Secondary finding: the referral feature (`getMyReferralLink`/`getInstructorReferralStats` in `src/actions/instructor.ts`) was fully built server-side but had **no UI anywhere** (docs claimed a hero referral link, but the redesigned overview had dropped it; only the `/r/[token]` route remained).
- [x] **Sidebar shell** `instructor/layout.tsx` — now matches admin/volunteer/student exactly: `<div className="flex min-h-[calc(100vh-4rem)]"><aside className="w-64 shrink-0 border-r border-border bg-surface hidden lg:block"><Sidebar/></aside><div className="flex-1 flex flex-col overflow-auto"><InstructorMobileNav/><main>{children}</main><HubAssistant variant="floating"/></div></div>` (floating FAB is `fixed`, placement is cosmetic).
- [x] **Mobile nav** `src/components/layout/instructor-mobile-nav.tsx` (new) — mirrors `student-mobile-nav.tsx` (`lg:hidden sticky top-16 z-40` horizontal-scroll pill bar) with 11 pills: Overview, Hub, My Courses, New Course, Earnings, Analytics, Assistants, Promo Codes, Advertising, Referral, Profile. Active = exact for home, prefix for all else.
- [x] **Shared sidebar** `src/components/layout/sidebar.tsx`: `INSTRUCTOR_NAV` += `newCourse` (`FilePlus` → `/dashboard/instructor/courses/new`) + `referral` (`Share2` → `/dashboard/instructor/referral`); instructor items now highlight for sub-routes (`pathname === href || startsWith(href + "/")`, exact-only for home) so "My Courses"/"Hub"/etc. stay lit on their child pages; new optional `highlight` flag makes the **Hub item visually elevated** (primary-tinted bg + border vs the muted rows) so the Success Hub is the visual anchor of the sidebar, not one more equal row. Student/volunteer/admin sections untouched.
- [x] **Referral page** `src/app/[locale]/(dashboard)/dashboard/instructor/referral/page.tsx` (new, client) — copyable link box (`navigator.clipboard` + Copied! state, `dir="ltr"` on the link), two stat cards (referred enrollments, referral revenue), referred-enrollments list (student, course link, amount, date). Reuses the existing `getMyReferralLink` + `getInstructorReferralStats` actions; zero business-logic change. `instructor@lnkademy.com` profile already has `referralToken 47e19f01195d4699` → page renders `http://localhost:3000/r/47e19f01195d4699`.
- [x] **Overview declutter** `instructor/page.tsx`: removed the whole "Quick Actions" panel (it duplicated the sidebar's link list) → replaced with a compact **referral promo card** (at-a-glance, links to the new page); hero CTAs trimmed from 3 (Manage Courses / Promo Codes / Customize Profile) to a single primary **Manage Courses**; kept the flagship `HubEntryCard`, tilt stat cards, badges, journey timeline, earnings chart, course performance, pending items, recent enrollments. Deleted now-unused icon imports (`ClipboardList`, `TrendingUp`, `Compass`, `Bot`, `Palette`, `Tag`, `Clock`). Unused i18n keys (`quickActions`, `promoCodeNav`, `createPromoCode`, `askAssistant`, `earningsAndPayouts`, `viewAnalytics`, `dashboard.instructor.customizeProfile`) left in place (harmless; referenced nowhere now).
- [x] **i18n** en+ar: `nav.newCourse` ("New Course"/"دورة جديدة") + `nav.referral` ("Referral Link"/"رابط الإحالة") + 15 `dashboard.instructor.referral*` keys (title, subtitle, link label, copy/copied, no-link, stats, enrollments list, promo card). Parity re-verified 1998 = 1998, 0 missing.
- [x] **Verified**: `npx tsc --noEmit` exit 0; `CI=1 npx next build` GREEN; live CDP harness `cdp-instructor-nav.mjs` (kept in `/tmp/opencode/`) as `instructor@lnkademy.com` → **34/34 PASS**: sign-in lands on `/dashboard/instructor`; desktop (1440px) sidebar visible with Referral + New Course items; Hub item visually highlighted; Overview item active on home, Hub item active on `/hub`; "Quick Actions" gone; hero trimmed to 1 CTA; HubEntryCard present; referral page shows the real `/r/47e19f01195d4699` link + Copy button; mobile (390px) sidebar hidden, 11-pill nav visible with Referral pill; RTL `/ar` dir=rtl with Arabic sidebar + referral labels; all 14 instructor routes reachable. Admin regression (admin@ sign-in) — sidebar renders block + admin nav items present; Instructor section correctly hidden (admin has no INSTRUCTOR role → role-aware). Note: headless Chrome default viewport is 800px < lg, so CDP checks must set a desktop override or the sidebar is legitimately hidden. `next lint` still broken pre-existing (tsc + build are the gates).

## Prompt 25: Dashboard-bounce root cause + live E2E (COMPLETE 2026-08-09)

- [x] **Root cause (finally proven)**: after sign-in, the soft `router.push(landing)` raced with the session-change server actions fired by the header/sidebar (`getUserRoles` etc.). Those server-action responses re-render the current `/sign-in` tree, which cancels/overrides the in-flight push before the URL commits. Evidence chain: (1) `cdp-nav-stack.mjs` patched `history.pushState`/`replaceState`/`location.assign` — **pushState to `/dashboard` NEVER fired**, only the RSC fetch; (2) dashboard RSC returned 200 with a clean flight (no redirect markers); (3) dashboard components mounted and fired their server actions against the still-current `/sign-in` URL, where Next 16.2 per-route workers don't register them → `Failed to find Server Action` 500s (confirmed the failing IDs `00d01ed2`/`009b329f`/`000fb012`/`403df03b` = `getMyVolunteerProfile`/`getMyTasks`/`getMyCommitteeInfo`/`getVolunteerCommitteeActivity`, all scoped to `/dashboard/volunteer/*` workers in `server-reference-manifest.json`); (4) a hard `Page.navigate` to `/dashboard` right after form sign-in landed fine (200, stayed) → app/SSR healthy, bug was purely the soft-nav commit.
- [x] **Fix — hard navigation** `(auth)/sign-in/page.tsx` + `(auth)/sign-up/page.tsx`: replaced `router.push(landing)` with `window.location.assign(landing)`. The session cookie is already set (HttpOnly) before the redirect, so the server renders the landing directly; full-document navigation has no router race. Intermediate attempts that did NOT work: `await router.push(...)` then `router.refresh()` (bounce persisted), and removing `router.refresh()` alone (flaky: admin/instructor/student passed but hov/volunteer/test3 bounced intermittently — timing-dependent). Only hard nav is deterministic.
- [x] **Sign-up bug fix** `(auth)/sign-up/page.tsx`: `username` was collected in the form but never passed to `authClient.signUp.email()` → better-auth 400 "username is required" (username is a `required` `additionalField` in `src/lib/auth.ts`). Added `username` to the call.
- [x] **Live E2E (prod build, CDP-driven real UI)**: sign-in matrix 9/9 PASS across admin/instructor/student/hov/chead/vicehead/volunteer/vol2/test3 — each lands on its correct role dashboard (`/dashboard/admin`, `/dashboard/instructor`, `/dashboard`, `/dashboard/volunteer/leadership` ×3, `/dashboard/volunteer` ×3), session cookies set, full content rendered, zero server-action errors in the server log. Sign-up E2E: new user navigates to `/dashboard`, session persists across reload (user menu visible), sign-out returns to `/`, and DB shows implicit **STUDENT** role + **Wallet 0.00 EGP** + **PublicProfile visible** (all from `completeSignUp`). Failure paths: wrong password → 401 "Invalid email or password" stays on `/sign-in`; duplicate email → 422 "User already exists. Use another email." stays on `/sign-up`; password mismatch → client-side "Passwords do not match". `/dev/demo-accounts-verify` safeguard live: **9/9** accounts authenticate with documented passwords, all green rows.
- [x] **Residual noise (non-blocking, logged)**: 6 startup-time `UNAUTHORIZED: No session` errors from the notifications bell's `getUnreadCount` poll on stale open tabs after a server restart (client swallows the rejection; only log noise). Open anomaly: `GET /sign-in` with a valid session cookie returns 200 (proxy `isAuthPath && sessionCookie` branch at proxy.ts:38-41 doesn't fire) while anonymous `/dashboard` correctly 307s.
- [x] **Verified**: `npx tsc --noEmit` exit 0; `npm run build` GREEN (5 builds this session); live CDP matrix + sign-up + failure-path + safeguard probes all pass. Harnesses kept in `/tmp/opencode/` (`cdp-verify.mjs` matrix, `cdp-signup.mjs`, `cdp-failure.mjs`, `cdp-safeguard.mjs`, `cdp-nav-stack.mjs`, `cdp-hard-nav.mjs`, `cdp-rsc-full-body.mjs`, `cdp-sa-body.mjs`, `cdp-dash-body.mjs`).

## Prompt 22: Hub Administration — H8 (COMPLETE 2026-08-08)

- [x] **Hub stats service** `src/lib/services/hub-stats.ts` (new): `getHubStats` = all-in-one admin overview + `getProgramCompletionStats` + `getUsageCorrelation`. Overview counts (programs/resources/partners/serviceTypes/serviceRequests) computed as raw `db.*.count()` live (the admin cards); tracks distribution via `InstructorProfile.hubTrack` groupBy; avg turnaround live from `ServiceRequest` COMPLETED/CLOSED rows (createdAt→updatedAt days, per-type `samples`); service request totals `groupBy status`. Program completion rates = PUBLISHED programs × required-lesson completion (required = non-exempt-skippable modules' `isRequired` lessons) over `InstructorHubProgress` groupBy; usage correlation = course `averageRating`/`enrolledCount` avg for used-vs-unused service instructors.
- [x] **Hub stats actions** `src/actions/hub-stats.ts` (new): `getHubStatsOverview` (admin `instructor.hub.manage` + `ADMIN_ACTION` rate limit), `getAssistantIntentMatchStats` (reads `auditLog` `hub.assistant.chat` details: matched intent name vs unmatched), `getServiceUsageStats` (used vs never-used instructor aggregates). No extra reads beyond what the service computes.
- [x] **Instructor journey service** `src/lib/services/instructor-journey.ts` (new): `getInstructorJourney(userId)` derives the full milestone timeline on read (no schema change): joined hub (hubTrackAssignedAt), badge awards (BadgeAward), published courses (Course.publishedAt), lesson completions (InstructorHubProgress COMPLETED with program/module/lesson join), program completions (all required lessons done), service requests (ServiceRequest), reviews received (CourseReview on instructor courses), certifications (CourseCertificate issued). Returns sorted-descending milestones with `kind`, date, title, subtitle + summary cards (badges/programs/published/requests/reviews/certified). Label text inline (DB-driven English; no new i18n keys).
- [x] **Journey action** `getMyInstructorJourney` (`src/actions/hub-stats.ts`) + `getLastHubActivity` (latest milestone timestamp for dashboard previews). Instructor dashboard `src/app/[locale]/dashboard/instructor/page.tsx` now renders the timeline component below overview cards.
- [x] **Timeline UI** `src/components/hub/instructor-journey.tsx` (new): summary stat cards (badges/programs/published/requests/reviews/certified) + vertical milestone list (kind icon, date, title, subtitle, View details link via existing `t("viewDetails")`). Client component; renders empty state when no milestones.
- [x] **Intent-rule uniqueness** `updateHubIntentRule` (`src/actions/admin-hub-intents.ts`) now re-reads the DB for `ruleKey` conflicts on edit (returns `CONFLICT`), matching create-side guard.
- [x] **Admin intent-rules UI** `/dashboard/admin/hub-assistant` (new): table of 12 DB rules (read live via `listHubIntentRules`), add/edit modal with ruleKey/messageKey/keywords/actionSpec builder/enabled/sortOrder, delete confirm; `CONFLICT` surfaced as friendly error; labeled "Rules are read live from the database".
- [x] **Hub landing CMS** actions `getHubLandingCms`/`updateHubLandingCms` (`src/actions/hub-stats.ts`) stored as JSON `PlatformSetting key "hub_landing_cms"` (hero title/subtitle + featured section) validated by new `src/lib/validations/hub-landing.ts`; audited `instructor.hub.landing.update`. Admin hub page lets admins edit these fields → live on the public instructor hub landing.
- [x] **Consolidated admin hub page** `/dashboard/admin/instructor-hub` (new): hero + links to all hub-admin surfaces (policy, programs, partner services, service types, requests, resource library, assistant rules, badges) + inline CMS editor + stats grid (raw counts, tracks distribution, avg turnaround, most-requested services, top partners, program completion rates, assistant intent matches, used-vs-unused correlation). Fully localized.
- [x] **Permissions/sidebar**: `ADMIN_PAGES` entries `instructor-hub` + `hub-assistant` (`instructor.hub.manage`); `partner-services` entry restored (accidentally dropped earlier). Sidebar `ADMIN_NAV` += `instructorHubOverview` (Compass) + `hubAssistantRules` (Bot) labels.
- [x] **Email segment `hub_instructors`**: `email-segments.ts` + validation add the segment (roleAssignments INSTRUCTOR revokedAt null, minus newsletter-unsubscribed); composer `src/components/admin/email-composer.tsx` exposes it as a segment chip.
- [x] **i18n** en+ar: new namespaces `hubAssistantAdmin` + `hubOverviewAdmin` (rule table, modals, stats labels, CMS editor, nav labels). Parity re-verified 1963 = 1963, 0 missing.
- [x] **Verified**: `npx tsc --noEmit` exit 0 (multiple times, incl. after email-composer change); `CI=1 npx next build` GREEN — 219 pages (incl. `/dashboard/admin/instructor-hub`, `/dashboard/admin/hub-assistant`, `/dev/phase12-verify`). Live E2E via dev :3000 + CDP: new `/dev/phase12-verify` action (admin session) 12/12 PASS — 12 intent rules in DB + `loadIntentRules()` routing source; rule CRUD via real admin actions → `hub.assistant.rule.create/update/delete` audits each written + temp row cleaned; stats overview matches raw counts (programs 3 / resources 10 / partners 5 / types 10 / requests 3); tracks ADVANCED=4 BEGINNER=2 EXEMPT=2 sum=DB; avg turnaround 0 completed samples; completion rates e.g. Advanced Teaching Mastery 1/1 100%; instructor journey 22 milestones (3 badges, 5 published, 3 requests; kinds incl. serviceRequested/lessonCompleted/programCompleted/trackAssigned/badgeEarned/reviewReceived) AND react-to-change: completing a lesson pushed 22→24 (test row cleaned); `hub_instructors` segment counts exactly 7 (matches real instructor count); hub_landing_cms JSON round-trip + cleanup; all 7 hub-admin surfaces registered; intent stats source = 3 `hub.assistant.chat` audit rows. Live UI: admin `/instructor-hub` renders all sections (CMS editor, most-requested services, top partners, completion rates, intent matches, used-vs-unused); admin `/hub-assistant` renders all 12 rules; instructor dashboard renders full journey timeline (summary cards + milestones). Restarted dev :3000 (stale pre-generate Prisma client was the cause of the earlier `db.hubAssistantIntentRule` undefined — restart fixed, no code change) + prod :3100. `next lint` still broken pre-existing (tsc + build are the gates).

## Prompt 19: Partner Services — H5 (COMPLETE 2026-08-07)

- [x] **Schema** (migration `20260807160000_partner_integrations`, applied + fresh-replay verified on `lnkademy_migtest`): enums `PartnerIntegrationMode` (API/MANUAL/DEEP_LINK) + `PartnerHandoffStatus` (PENDING/HANDED_OFF/FAILED); `PartnerProfile` += logo/contact/API/categories/SLA/turnaround/integration-mode; `ServiceType.partnerId` dropped → M:N `PartnerServiceOffer` (`@@unique([partnerId, serviceTypeId])`, backfilled 8 offers deterministically BEFORE the drop); `ServiceRequest` += integration fields + `deepLinkTokenHash @unique`/`deepLinkExpiresAt`/`handledById`/`handledAt`.
- [x] **Seed**: `seedHubAssistantData()` rewritten for M:N (matches seeded service types by name, upserts `PartnerServiceOffer` via deterministic `seed-offer-*` ids; integrationMode per partner: ProCut=MANUAL, BrandBloom=DEEP_LINK, ClearReview=MANUAL, PixelPerfect=MANUAL). Idempotent.
- [x] **Deep-link lib** `src/lib/services/deep-link.ts` (new): `createPartnerDeepLinkToken` / `verifyPartnerDeepLinkToken` / `hashPartnerDeepLinkToken` — HMAC-SHA256 keyed by `BETTER_AUTH_SECRET`, payload `{requestId, exp, nonce}`, base64url opaque token, timing-safe compare, 7-day TTL.
- [x] **Integration layer** `src/lib/services/partner-integrations.ts` (new): `PartnerIntegration` interface + `ApiPartnerIntegration` (HMAC POST + poll), `ManualPartnerIntegration`, `DeepLinkPartnerIntegration`, `getPartnerIntegration` factory, `MockPartnerApi` (injectable `IntegrationHttpClient`), `buildServiceRequestPayload`, `PARTNER_MODE_LABELS`.
- [x] **Validations** `src/lib/validations/partner-services.ts` (new): `partnerProfileSchema`, `partnerLogoUploadSchema`, `serviceTypeSchema` (required `partnerIds` min 1), `requestStatusTransitionSchema`, `markHandledSchema`.
- [x] **Admin actions** `src/actions/partner-services.ts` (new, `instructor.hub.manage` + `hubAdmin:*` rate limit, audited): partner CRUD (+ delete blocked when requests exist), `uploadPartnerLogo` (storage abstraction), ServiceType CRUD + `syncOffers`, `getServiceRequestQueue`, `markServiceRequestHandled` (MANUAL-only), `updateServiceRequestStatus` (validated transitions, REJECTED requires note, `$transaction` + changeLog), `retryServiceRequestHandoff`/`pollServiceRequestStatus` (API-only), `testPartnerIntegration` (dry-run, no request row).
- [x] **Instructor request flow** (real, not stub): `requestHubService(serviceTypeId, partnerId, message?)` offer-verified → create `ServiceRequest` (PENDING) → `getPartnerIntegration(mode).send(...)` → persist mode result (API ref / deep-link hash+expiry / manual queued / failure `FAILED`+`integrationDetail`) → audit + rate limit. `getHubServices` → M:N partner lists; new `getMyServiceRequests()`.
- [x] **Deep-link route** `/api/partner-deep-link/[token]` (public): verify signature+expiry + one-token-per-request hash binding → resolve real data server-side → first open transitions DEEP_LINK `PENDING→HANDED_OFF` (idempotent) + audit `hub.service.deepLink.opened` → HTML-escaped hand-off page, never echoes URL params.
- [x] **Admin UI**: `/dashboard/admin/partner-services` (CRUD modal + logo upload + per-partner integration test), `/dashboard/admin/service-types` (CRUD + partner checkboxes), `/dashboard/admin/service-requests` (handoff filter, expandable detail + changeLog, transitions, mark-handled, retry/poll). Nav + `ADMIN_PAGES` entries (`instructor.hub.manage`).
- [x] **Instructor UI**: `/hub/services` → partner picker + optional message + real submit + reference/deep-link confirmation w/ copy; new `/hub/requests` My Requests page; assistant service cards pass `partnerId`, reply with real result (reference + deep link). Sidebar `INSTRUCTOR_NAV` entries.
- [x] **i18n** en+ar: `partnerAdmin.*` (partners/serviceTypes/requests), `instructorHub.requests.*`, `instructorHub.services.*` extension (selectPartner/message/deepLink/copy/turnaround), assistant request-result messages, nav labels. Parity verified 1776 keys each. (Note: mid-session `git checkout` accidentally reverted earlier uncommitted i18n → recovered from `.next` build-cache chunk, restored, and rebuilt; no drift.)
- [x] **Verified**: `npx tsc --noEmit` exit 0; `CI=1 npx next build` GREEN (new admin/requests + `/api/partner-deep-link/[token]` routes listed). 15/15 integration checks via `tsx` (opaque/tampered/expired tokens, hash stability, API send/poll through `MockPartnerApi`, manual queue, deep-link mint→verify, no PII in URL). Live-DB smoke test: real `ServiceRequest` vs seeded offer → DEEP_LINK hash/expiry persisted → hand-off update + changeLog → relations resolve → cleanup. EN/AR parity 1776=1776. `next lint` broken pre-existing.

## Prompt 14: Student Dashboard Sub-Nav (COMPLETE 2026-08-05 11th)

- [x] **Audit**: student dashboard had NO shell — `dashboard/layout.tsx` is auth-only parent of ALL role sections (admin/volunteer nest their own sidebar shells inside; instructor + student pages render bare). Shared `src/components/layout/sidebar.tsx` already defined `STUDENT_NAV` (6 items) but was only rendered by admin/volunteer layouts. Goals/Streaks/badges/heatmap existed only as Overview widgets; no dedicated route.
- [x] **Route group `dashboard/(student)/`**: moved `page.tsx` (Overview), `enrollments/`, `study-reminders/`, `wallet/`, `certificates/`, `notifications/` under `(student)/` so a layout can wrap student pages without double-wrapping admin/instructor/volunteer (URLs unchanged). `/dashboard` role-redirect via `getDashboardRoute` preserved. `CI=1 next build` lists all student routes, no duplicates.
- [x] **Shell `(student)/layout.tsx`**: mirrors volunteer shell (`aside w-64 shrink-0 border-r border-border bg-surface hidden lg:block` + `Sidebar` + `main flex-1 overflow-auto`) with `StudentMobileNav` above `main`.
- [x] **`src/components/layout/student-mobile-nav.tsx`** (new): `lg:hidden sticky top-16 z-40` horizontal-scroll pill tab bar — all 7 sections, icon+label, `pathname === href` active state. Mobile students reach every section in 1 tap.
- [x] **New `/dashboard/goals-and-streaks`** (client page): hosts `StreakDisplay` + `ActivityHeatmap` + `GoalsSection` + `AchievementBadges` moved verbatim from Overview right column (widget files untouched; `getLearningStreak`/`getActivityHeatmap`/`getAchievementBadges`/`getLearningGoals` + `createLearningGoal`/`deleteLearningGoal`/`recomputeGoalProgress` wiring reproduced). Overview `student-dashboard.tsx` cleaned of those 4 widgets + their fetch/state/handlers — keeps insight, hero, stat cards, All Courses rows (+ `StudyReminderControl`), Peer Reviews, Recommendations, Wallet Activity, Certificates, Notifications.
- [x] **`STUDENT_NAV` 7th item**: `goalsAndStreaks` (Flame) → `/dashboard/goals-and-streaks` inserted after `studyReminders` in shared `src/components/layout/sidebar.tsx` (also appears in admin/volunteer shells' Student section, consistent).
- [x] **i18n** en+ar: `nav.goalsAndStreaks` = "Goals & Streaks" / "الأهداف والتقدم"; parity maintained.
- [x] **Verified**: `npx tsc --noEmit` exit 0 (after `npx next typegen` refreshed stale `.next/types` from the move); `CI=1 npx next build` GREEN; live headless-Chrome CDP as `student@lnkademy.com` — desktop sidebar visible with 7 items on all student pages; Overview has NO Goals widget; goals page renders streak (`N days`), Activity (`Last 90 days`), Goals (`Add goal`), Achievements; all 6 student pages render in shell, no application errors; mobile 390px — sidebar hidden, tab bar visible, 1-tap → goals page, no horizontal overflow; build-while-dev note: `next build`/`next typegen` regenerate `.next/types` — run `npx typegen` after moving routes so `tsc` is clean.

## Open Questions (from Architecture Plan)

**ALL RESOLVED as of 2026-07-23.**

| # | Question | Status | Decision |
|---|---|---|---|
| Q1 | Enrollment approval trigger | **RESOLVED** | Automatic activation — instant ACTIVE on wallet debit, no admin approval gate |
| Q2 | Affiliate approval requirement | **RESOLVED** | Requires admin approval via shared RoleApplication entity |
| Q3 | Currency display format | **RESOLVED** | Always "{amount} EGP" via shared formatPrice() utility, Unicode directional isolation in RTL |
| Q4 | Video storage provider | **RESOLVED** | Local filesystem behind abstracted StorageProvider interface |
| Q5 | Redis requirement | **RESOLVED** | Accepted — docker-compose brings it up alongside Postgres |
| Q6 | Email provider | **RESOLVED** | Abstract NotificationTransport interface + ConsoleLogTransport for dev; **ResendTransport wired in prod** (Prompt 11, 2026-08-04) behind `RESEND_API_KEY`, ConsoleLog fallback in dev |
| Q7 | Capstone rubric structure | **RESOLVED** | Simple numeric scale (1-5) per criterion via RubricCriterion table |
