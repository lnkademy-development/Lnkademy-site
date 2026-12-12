# LNKADEMY — PROJECT_MAP.md

**Last updated:** 2026-09-02 (Instructor Dashboard — Decimal serialization fix + collapsible/ranked UI; prior — 2026-08-30 (Instructor Feature Flags full enforcement — every flagged Instructor feature gated at server-route + server-action + nav/UI level: new `instructor_referral` + `instructor_assistants` flags (default ON), route-group `notFound()` layouts for referral/assistants/advertising/promo-codes/diplomas + hub assistant/nearby-places, public `/r/[token]` gate (redirect `/` when off), `getRecordingPlaceFeedback` read-gate gap fixed, sidebar `NavItem.featureFlag` + `useFeatureFlags()` client gating, admin feature-flags page enabled/off pill badges, live toggle-matrix verified (each flag OFF→404 / ON→200, re-enable restores, no data loss), `tsc` 0; bundled fixes: seed PlatformSetting key `require_email_verification`→`signup_verification_enabled`, stale Turbopack dev-route cache fix `rm -rf .next/dev` + restart); prior — 2026-08-25 (Centralized Recommendation/Ranking: expanded signals (rating, sponsored, categoryPopularity), cold-start detection, advertising controls (website + email feature flags), signup verification configurable via PlatformSetting, admin settings UI toggle, tsc clean, build GREEN); prior — 2026-08-24 (Course AI Assistant Foundation: CourseTranscript/CourseAiEntitlement/AiPricingRule models, AI service module, admin AI controls, transcript management, AI entitlement purchase with duration-based pricing, AI_ENTITLEMENT wallet ledger, 6 platform settings seeded, DRAFT blog article, all OFF by default; tsc clean, build GREEN); prior — 2026-08-24 (Course Lifecycle & Learning Experience batch: course-update notifications to enrolled students w/ 6h dedupe (`course_updated` + `src/lib/services/course-notifications.ts`), COMPLETED-enrollment access fix (`requireEnrollment` accepts ACTIVE|COMPLETED), instructor unpublish/republish (owner-or-admin `unpublishCourse`; `submitForReview` accepts ARCHIVED) + soft-delete `deleteCourse` (Course.deletedAt filtered everywhere incl. catalog/homepage/sitemap/learn), free-preview lessons (`Lesson.isPreview` server-enforced via `loadPreviewLesson` + `/courses/[slug]/preview` + PreviewPlayer; wizard isPreview persistence fixed for all types), user account deletion (shared anonymizing core `performSafeUserDeletion`: auth records removed, roles revoked, owned courses auto-unpublished, financial records preserved; self-service `/dashboard/settings` Danger Zone), admin moderation (`banUser`/`unbanUser`/`warnUser`/`adminDeleteUser` + UserWarning model; ban blocks sign-in via Better Auth session-create hook + getUserWithRoles guard); new User fields deletedAt/bannedAt/banReason; tsc clean, build GREEN, 24 live E2E assertions PASS); prior — 2026-08-23 (Support Request System — public `/report-problem` + admin queue, `SupportRequest` model, tsc clean, build GREEN); prior — 2026-08-21 (Student Behavior Analytics COMPLETE — per-course behavior reports admins view free and instructors buy with wallet credit: `WalletLedgerType.ANALYTICS_REPORT` ledger row IS the purchase record (`referenceType:"Course"` + `referenceId` + `createdByUserId`, no new models), metrics computed on read from Enrollment/LessonProgress/QuizAttempt; `instructor_analytics_reports` feature flag (default ON) + `PlatformSetting instructor_analytics_report_price` (50 EGP default); six actions in `src/actions/analytics.ts` (`getCourseBehaviorAnalytics`, `purchaseAnalyticsReport` atomic debit, `getAnalyticsReportPrice`, `hasPurchasedAnalyticsReport`, `listInstructorCoursesForAnalytics`, `listCoursesForAdminAnalytics`); admin + instructor `student-analytics` dashboard pages + sidebar items; audit `analytics_report.purchase`, notification `analytics_report_purchased`; tsc clean, build GREEN; see Phase 6k; prior — Inline PDF Viewer + Richer Certificate PDFs — Part A: `.pdf` added to `INLINE_EXTS`, new `AttachmentViewer` component renders PDFs in iframe with native browser viewer, non-PDFs show download prompt; Part B: `CertificatePdfData` extended with `syllabus: string[]` + `gradeText`, new `drawSyllabusSection` two-column layout with 20-item cap, course certs show chapter/module titles + quiz/peer-review grade, diploma certs show component course titles + aggregate grade, layout restructured for syllabus section, tsc clean; prior — Admin Wallet Debit COMPLETE — Part A: real `/diplomas` browse page (own data source `getCatalogDiplomas` w/ search/category-from-components/instructor/6 sorts/pagination + `getDiplomaInstructors`, `diploma-catalog-client` filter UI, `diplomas`-flag-aware nav in mega-menu+mobile, breadcrumb fix) and query-level exclusion of diplomas from `/courses` (`getCatalogCourses` is `db.course`-only; diploma rail removed from courses page + `catalog-client`; `diploma-catalog-verify.mts` proves zero leakage incl. direct-query bypass). Part B: Certificate Logo System — Super-Admin-managed LNKADEMY platform logo stored as global `PlatformSetting certificate_platform_logo` (upload/remove panel on admin certificate-templates, `/api/certificate-logo/platform` gated `featureflag.manage`, rendered top-center on ALL certificate types via `resolveCertificateTemplate`+`buildCertificatePdf`) + per-course/diploma instructor logo opt-in (`/api/certificate-logo/instructor` ownership-checked upload, `certificateIncludeInstructorLogo`+`certificateLogoKey` on `Course`/`Diploma`, rendered top-right max ~20mm inside border; `issueCertificate`+`tryIssueDiplomaCertificate` resolve it at PDF gen; non-opted-in = default platform-only template); migration `20260815151047_add_certificate_logo_fields`; tsc 0, build GREEN, both verification scripts ALL GREEN; see Phase 6h; prior — Unified Payout Flow + Feature Flag Registry COMPLETE — Part A: one shared role-agnostic withdraw/payout flow for instructors + affiliate commissions + future earner types on the same wallet ledger + withdrawable rule + manual admin-approval; new `PayoutSource` enum `COURSE_SALES|AFFILIATE_COMMISSION|MIXED|WALLET_BALANCE` snapshot per request via `resolvePayoutSource`; single admin payout queue shows the earning SOURCE badge + PROCESSING/COMPLETED statuses; wallet page gates the withdraw form on `payout.request` permission (INSTRUCTOR+AFFILIATE) not role; payout notification links → `/dashboard/wallet`; affiliate sidebar Wallet link. Part B: Super-Admin `FeatureFlag` registry (`FeatureFlag` model + `src/lib/services/feature-flags.ts` `isFeatureEnabled` 15s cache + admin `/dashboard/admin/feature-flags` toggle list) replaces ad-hoc booleans; 7 flags all default ON (affiliate_program, ai_hub_assistant, code_execution, diplomas, promo_codes, advertising_purchases, explore_menu), off degrades gracefully (no data loss / no mid-flow crash), on restores; migrations `20260815141014_add_payout_source` + `20260815141316_add_feature_flags`; seed upserts 7 rows; tsc 0, build GREEN; see Phase 6g; prior — 2026-08-14 (Affiliate Program COMPLETE — first AFFILIATE program: apply via existing `RoleApplication` (targetRole AFFILIATE) + admin approve/reject; one unique tracking link per affiliate (`/a/{code}`, demo `MOHA-VT9NKG`) with first-touch `aff_attribution` httpOnly cookie (window-enforced); **one-time** first-conversion commission (CommissionRule AFFILIATE scope + `AFFILIATE_COMMISSION` wallet ledger entry); PENDING→PAID/EXPIRED `ReferralTracking` closure = no double credit; program enable/rate/window live-admin-editable (`/dashboard/admin/affiliate-program`); affiliate dashboard `/dashboard/affiliate` (link/clicks/conversions/pending/paid/withdrawable); instructor referral stays separate — `Enrollment.referredByUserId` untouched; migrations `20260814151500_add_affiliate_program` + `20260814152000_add_affiliate_clicks` (`CommissionScope.AFFILIATE`, `AffiliateProfile` incl. `clicks`, `ReferralTracking`); `src/lib/services/affiliate.ts` + `src/actions/affiliate.ts` + `/a/[code]` route (click/tracking writes fixed fire-and-forget→awaited mid-E2E); tsc 0, build GREEN, live CDP E2E verified single-credit/no-double-credit/post-window EXPIRED/live rate change 5%→10% (exactly 15.00 EGP on 150 EGP course)/toggle-off no-credit, then full cleanup; see Phase 6f; prior — 2026-08-14 (Course Content Blocks COMPLETE — migration `20260814100947_course_content_blocks`: `Lesson.videoTranscript`/`codeExercise`(node|python starter+expectedOutput)/`assignment` Json, `Lesson.content` → `RichTextContent`, new `LessonAttachment` model; per-type authoring wizard `lesson-wizard.tsx` + rich-text editor + real video upload (`/api/course-files/upload` + signed URLs) + transcript; Docker-sandboxed code exercises (`runCodeExercise`, `--network none --memory 256m --cpus 1 --pids-limit 64 --user 65534:65534`, 5s timeout + kill, 60k cap, 10/min limit; `code-sandbox-test.ts` 8/8); two bugs fixed live — wizard i18n MISSING_MESSAGE crash (`TYPE_KEYS` map) + sandbox EACCES (`chmodSync` 0o777 workdir / 0o644 source); tsc 0, build GREEN, live CDP E2E + cleanup; see Phase 6e; prior — 2026-08-14 (BUG FIX POLICY batch 4 COMPLETE: homepage editor save ZodError fixed — `title` optional in `src/lib/validations/homepage.ts` + normalized in `saveHomepageLayout` (DB en row stores intentional empty titles); newsletter campaigns fixed — `src/instrumentation.ts` uses Resend only when `EMAIL_FROM` isn't `onboarding@resend.dev`, else ConsoleLogTransport (sandbox rejected all recipients); `/apply/instructor` — footer Company links For Instructors/Apply as Instructor, intake questions moved to `PlatformSetting instructorIntakeConfig` (JSON `NonFileDynamicFormField[]`, canonical 8-field defaults, fallback on corrupt), new `boolean` dynamic-form field type (validation/editor/renderer), new admin `/dashboard/admin/instructor-intake` editor page (add/reorder/delete/required/options, Save/Reset, admin-only + rate-limited + `instructor.intake.update` audit; server-action-loaded to avoid `pg` in browser bundle), apply page rewritten config-driven, `computeHubTrack` reads only priorTeachingYears + hasPriorCourseCreation defensively; promo codes now usable on course + diploma purchase UI — shared `src/components/checkout/promo-input.tsx` + wiring in `enroll-button.tsx`/`diploma-buy-card.tsx`, promo entry also in `insufficient_balance` state (re-enables on coverage), controlled `appliedPromo` chip; i18n `promo.*` + `footer.applyInstructor` + `applyInstructor.*` en+ar; tsc 0; build GREEN; live CDP 25/25 + DB effects + cleanup; prior — 2026-08-11 (Quiz lessons COMPLETE: migration `20260811190246_add_lesson_quizzes` — `LessonType.QUIZ` + `Lesson.quiz` Json + `QuizAttempt` model (`@@unique([userId, lessonId, attemptNumber])`) + `QuizAttemptStatus` PASSED/FAILED/PENDING_REVIEW; `src/lib/validations/quiz.ts` (MCQ exact-sorted auto-grade / TRUE_FALSE / SHORT_ANSWER manual-only, passPercent default 60, maxAttempts null=unlimited); `src/lib/services/quiz-grading.ts` + `src/actions/quiz.ts` (submit w/ enrollment+rate-limit+maxAttempts → PENDING_REVIEW if open-ended else immediate PASS/FAIL; pass → lessonProgress + `issueCertificate` + recommendation/badge recompute; instructor review queue + per-question score caps + `quiz.review` audit + `quiz_graded` notification); authoring `QuizEditor` in course builder (`saveQuizDefinition`), student `quiz-player.tsx` states (passed/awaiting/failed+retake/max-attempts), instructor `/quiz-reviews` grading queue + control-center link; `markLessonComplete` rejects QUIZ (completion only via pass); i18n `learning.quizAnswerRequired`/`quizResult` parity 2315=2315; tsc 0; build GREEN 240/240; live CDP E2E author→attempt1 FAILED(50%)→retake→attempt2 PASSED(100%)→completed+audit; 3 E2E-found bugs fixed (Prisma include+select conflict, post-grade status stuck PENDING, player ignored fresh result); see Phase 6d; prior — Diplomas COMPLETE: migration `20260811105924_add_diplomas` — `Diploma`/`DiplomaCourse`/`DiplomaCertificate` + `Enrollment.diplomaId?`; `src/actions/diploma.ts` instructor CRUD + submit/publish/archive + price guard ≤ component sum + `getDiplomaPurchaseContext` + atomic `purchaseDiploma` (owned-credit finalPrice, single wallet debit, commission settlement, badge/recommendation recompute; all-components-owned = 0-EGP grant instead of HTTP-500 CONFLICT); `src/actions/diploma-certificates.ts` idempotent `tryIssueDiplomaCertificate` (P2002-concurrency-hardened) hooked from `issueCertificate`; routes `/dashboard/instructor/diplomas` + admin DIPLOMA_REVIEW + public `/diplomas/[slug]`; `diploma-buy-card`/`diploma-card`/`course-diploma-banner`; BUNDLE_ONLY blocks individual enroll; i18n parity 2313=2313; tsc 0; build GREEN; CDP 6/6 + DB 18/18; see Phase 6c; prior — Course Detail Redesign COMPLETE: `/courses/[slug]` rebuilt into a marketplace page — gradient hero (breadcrumb + category deep-link, title, line-clamped one-liner, instructor deep-link `/instructors/{id}` w/ verified + badge tier, at-a-glance stats rating/students/language/level/self-paced, last-updated) + prominent enroll card overlapping the hero (`lg:-mt-56`) + sticky on desktop (`lg:sticky lg:top-24`) with price/Free + `EnrollButtonClient` + money-back + includes + tags + `order-*` mobile-first card-above-tabs; tabbed content rail About/Outcomes/Modules/Testimonials/Recommendations behind new client `course-detail-tabs.tsx` (ARIA tablist/tabpanel, localized ariaLabel, keyed `Fragment` panels); all tabs render from real data, graceful degradation (Outcomes hidden when no learningOutcomes, Recommendations hidden when no related courses, Testimonials honest empty state); i18n `course.detail` en+ar parity 2264=2264; tsc exit 0; build GREEN 236 pages; course-detail-e2e 20/20 exit 0 (en + ar RTL + java enrichment-restore + html empty-testimonials, zero console errors); prior — Course Hub COMPLETE: `/courses/[slug]/learn` rebuilt from a single tabbed page into a persistent-sidebar hub — `CourseHubShell` (client) with a toggle-aware 7-item sidebar (Course Material / Discussion / AI Assistant / Grades & Progress / Notes / Course Info / Peer Review), mobile drawer, header back link + `{completed}/{total}` progress bar, right `xl:` course-outline quick-links panel; 6 bookmarkable section pages under `learn/`; new `src/lib/learn-course.ts` loader (PUBLISHED gate → requireEnrollment → per-user `LessonProgress` flattened, `progressSummary`); Prisma migration `20260811021131_add_course_notes` (`CourseNote`, cascade FKs, `@@index([courseId, userId])`) + `src/actions/notes.ts` (get/add 5000-cap, owner-only delete) + `course-notes.tsx` client UI; Player `embedded` prop + AiAssistantPanel `defaultOpen`; per-course toggle-disabled sections hidden from sidebar + direct URLs redirect to Course Material; i18n `course.hub`/`course.notes` en+ar with post-audit dead-key cleanup + Course Info modules-card fix (`modulesLabel`/`moduleCount`) + `noPeerScores` empty state — parity 2243=2243; tsc exit 0; build GREEN; hub-e2e 17/17 exit 0 (SECTIONS precompile + navTo + NEXT_LOCALE reset + process.exit); prior — 2026-08-10 Peer Reviews per-course config + reporting COMPLETE: Prisma migration `20260810120536_add_peer_review_config` — `RubricCriterion.type/required` (NUMERIC/PASS_FAIL/TEXT), `PeerReviewConfig` singleton (minReviews/anonymous/deadlineDays/minFeedbackLength/eligibility), `PeerReview` reporting fields; `src/actions/review.ts` rewritten (config upsert + audit `review.config.update`, dynamic answer validation, anonymous masking, report/resolve, course+admin reported lists, fallback defaults); rubric type editor + new `review-config-editor.tsx`, author ReportButton, instructor Reported Reviews tab, admin `/dashboard/admin/reported-reviews`; i18n parity 2193=2193; tsc exit 0; build GREEN; TWO live distinct-config E2Es — java numeric-attributed-min3 16/16 (`peer-e2e.mjs`) + html-css-js pass/fail+anonymous+deadline+20-char 12/12 (`config-e2e.mjs`); then Prompt 30 dynamic-forms LIVE VERIFIED (unparked): admin CRUD + 7-type field builder + publish/unpublish + route-conflict guard + public catch-all + `/api/forms/upload` + responses table + CSV/PDF export — 12/12 CDP as admin + draft→404/published→200/`/courses`→200, tsc 0, build GREEN; then Prompt 32 — Instructor profile Hero customizer + friction: brand-safe hero options (headline/tagline/CTA target+URL/background enum/layout enum) in `ProfileSection.data` (JSON, no migration), live-preview panel mirrors public profile, `SECTION_LAYOUTS` += grid-4/split, sandbox boundary preserved verbatim; 10/10 CDP + public render + tsc 0 + build GREEN; Prompt 31 — Dashboard sidebar re-architecture: `sidebar.tsx` rewritten into grouped collapsible accordion sections (Student Account/Learning, Instructor Hub/Tools, Admin Management/Finance/Catalog/Content & Pages/Instructor Hub/System), core routes stay top-level, active-match prefix bugs fixed (`/admin/users` no longer highlights Admin Home; `/admin/instructor-hub-policy` no longer highlights `/admin/instructor-hub`); new `dashboard-shell.tsx` gives every role a slide-out mobile drawer + hamburger with full keyboard a11y (focus trap, Escape close + refocus, inert/aria-hidden, scroll lock) + RTL — admin & volunteer previously had NO mobile nav; deleted the old pill navs; verified 66/66 live CDP desktop/mobile/RTL/keyboard + all destinations reachable, tsc exit 0, build GREEN 224/224, i18n parity 2033=2033; Prompt 29 — Main site navbar consolidation: audit proved the shared header was already lean (logo / Explore mega-menu / notifications bell / user menu; no workspace switcher or marketing items in it); removed the DEAD `workspace-switcher.tsx` (never imported) + orphaned `WORKSPACES`/`WorkspaceDef` (`routes.ts`) + `useUserRoles` (`hooks.ts`); hardened the user menu to the Explore mega-menu a11y standard (`aria-expanded`, `role=menu`/`menuitem`, Escape close + refocus, rotating chevron); added `nav.account` key en+ar; verified 41/41 live CDP desktop/mobile/RTL/keyboard + link coverage, tsc exit 0, build GREEN 221/221; prior — Prompt 28 — Instructor Dashboard navigation/structure parity: persistent sidebar shell + mobile nav now match Admin/Volunteer/Student (instructor layout was rendering bare), overview reorganized into a genuine at-a-glance summary (Quick Actions duplicate removed, hero trimmed to one CTA, Hub stays flagship via highlighted sidebar item + HubEntryCard), new Referral Link page (feature existed server-side with no UI) + New Course sidebar items; verified 34/34 live CDP desktop/mobile/RTL/routes + admin regression; prior — Prompt 27 course-completion review prompt: fires in the SAME session (no refresh) and submits into the existing `CourseReview`/`submitCourseReview` system with the badge auto-award pipeline intact — built the missing direct course-page review form + player completion modal + fixed the player not reflecting DB progress on mount + non-video lessons having no in-session completion button; verified 5/5 live incl. cert issuance + badge recompute; prior — Admin PDF Reports bug fix: missing `data:` prefix on the PDF data-URL broke preview/download (404) and a `createdAt` filter on the `Enrollment` model (field is `enrolledAt`) crashed Platform Overview with a date range; both fixed + all 5 report types verified 5/5 live; prior — Dashboard Bounce root cause found & fixed — soft `router.push` after sign-in raced with session server-actions and never committed; replaced with deterministic hard nav (`window.location.assign`) in sign-in + sign-up; sign-up `username` bug fixed; live 9/9 sign-in matrix + sign-up/failure-path/safeguard E2E all green; prior — Role Dashboard Flash Fix: loading.tsx Suspense boundaries in instructor/admin/volunteer segments + race-free sign-in landing; prior — Implicit Student Access bug fix: Student is now a structural baseline for every active account — `can()`/`hasRole`/`getUserRoles` treat STUDENT as implicit, `/dashboard` renders for any authenticated user, staff accounts keep their higher gates; also pre-existing `hub-overview.ts` build fix; prior — Hub Administration H8: live stats + instructor journey timeline + consolidated admin overview + intent-rules admin + landing CMS + hub instructor email segment; also Resource Library H7; also Service Request Lifecycle H6; also Partner Services H5; prior: 2026-08-05 (13th) — Instructor Success Hub Phase 12; also "Learning Center (Phase 13)"; 12th — Platform-Trust Sweep)
---

## [TECH_STACK]

| Package | Version | Resolved Date | Status |
|---|---|---|---|
| Next.js | 16.2.11 | 2026-07-22 | Stable LTS |
| React | 19.2.8 | 2026-07-22 | Stable |
| TypeScript | ~5.8 | 2026-07-22 | Strict mode |
| Prisma | 7.9.0 | 2026-07-22 | Stable |
| Tailwind CSS | 4.3.3 | 2026-07-22 | Stable |
| Radix UI | 1.6.4 | 2026-07-22 | Stable |
| Zod | 4.4.3 | 2026-07-22 | Stable |
| better-auth | 1.6.23 | 2026-07-22 | Stable |
| next-intl | 4.13.3 | 2026-07-22 | Stable |
| Lucide React | 1.25.0 | 2026-07-22 | Stable |
| BullMQ | 5.80.10 | 2026-07-22 | Stable (requires Redis) |
| @hello-pangea/dnd | 18.0.1 | 2026-07-22 | Stable |
| PostgreSQL | 16+ | 2026-07-22 | Database |
| Redis | 7+ | 2026-07-22 | Job queue backend |

---

## Platform Trust — Demo Accounts & Route/Role Matrix (2026-08-05 12th)

### Demo accounts (single source of truth: `src/lib/demo-accounts.ts` → `DEMO_ACCOUNT_PASSWORD`)
All 9 accounts are live-verified (HTTP 200 + `better-auth.session_token`). There is no hardcoded password fallback: the shared development password is read only from `DEMO_ACCOUNT_PASSWORD`, and demo utilities fail closed when it is unset. The sign-in page no longer shows a demo box; credentials are managed by super-admin UI (`/dashboard/admin/admin-management` → Demo Accounts) and the safeguard page `/dev/demo-accounts-verify` (prod-gated, Run → PASS/FAIL per account, Reset-to-documented). `repairDemoAccount` rehashes via `@better-auth/utils/password` and is audited (`demo.password.repair`), rate-limited.

| Email | Credential source | Roles |
|---|---|---|
| `admin@lnkademy.com` | `DEMO_ACCOUNT_PASSWORD` (env) | SUPER_ADMIN |
| `instructor@lnkademy.com` | `DEMO_ACCOUNT_PASSWORD` (env) | INSTRUCTOR (+ STUDENT) |
| `student@lnkademy.com` | `DEMO_ACCOUNT_PASSWORD` (env) | STUDENT (ADMIN/INSTRUCTOR assignments revoked 07-31/08-01) |
| `hov@lnkademy.com` | `DEMO_ACCOUNT_PASSWORD` (env) | HEAD_OF_VOLUNTEERS |
| `chead@lnkademy.com` | `DEMO_ACCOUNT_PASSWORD` (env) | COMMITTEE_HEAD (Content committee) |
| `vicehead@lnkademy.com` | `DEMO_ACCOUNT_PASSWORD` (env) | COMMITTEE_VICE_HEAD (Content committee) |
| `volunteer@lnkademy.com` | `DEMO_ACCOUNT_PASSWORD` (env) | VOLUNTEER (Content committee) |
| `vol2@lnkademy.com` | `DEMO_ACCOUNT_PASSWORD` (env) | VOLUNTEER |
| `test3@test.com` | `DEMO_ACCOUNT_PASSWORD` (env) | VOLUNTEER (Events committee, points balance 150) |

### Route×Role matrix (34/34 PASS, 2026-08-05, live CDP)
- **Logged-out** → `307 /sign-in` on `/dashboard`, `/dashboard/admin`, `/dashboard/instructor`, `/dashboard/volunteer`, `/dashboard/volunteer/leadership`, `/dashboard/super-admin`, `/dashboard/admin/users`.
- **Landings** (`ROLE_PRIORITY` in `src/lib/routes.ts`): SUPER_ADMIN/ADMIN → `/dashboard/admin`; HEAD_OF_VOLUNTEERS/COMMITTEE_HEAD/COMMITTEE_VICE_HEAD → `/dashboard/volunteer/leadership`; INSTRUCTOR → `/dashboard/instructor`; VOLUNTEER → `/dashboard/volunteer`; AFFILIATE/INSTRUCTOR_ASSOCIATE/STUDENT → `/dashboard`.
- **Guards** (layout-level, then `/dashboard` → own landing): student↛admin/instructor/volunteer/leadership; instructor↛admin/volunteer/leadership; admin↛instructor/volunteer/leadership; volunteer↛admin/instructor. Volunteer family may access `/dashboard/volunteer` (leadership included).
- **Per-role click-through**: 65 dashboard routes (student 7 / instructor 14 / volunteer 5 / admin+super-admin 39) — zero HTTP ≥400, zero error boundaries. Coming Soon spot-check: course learn page + AI Assistant panel placeholder, no errors.
- **Wallet ledger invariant**: `balance == SUM(WalletLedgerEntry.amount) == last balanceAfter` for all 12 wallets. The one chain-break is the documented `ADMIN_ADJUSTMENT` "Ledger reconciliation: opening seed balance (legacy)" (+1000 nominal, balanceAfter intentionally unchanged) — not a defect.

### Implicit Student baseline (2026-08-09)
"Every account is a Student first" is now structural, not data-dependent:
- `STUDENT` is an implicit baseline role for every **active** account (`src/lib/permissions.ts` `IMPLICIT_BASELINE_ROLES`). `can()` unions it into the effective role set, so STUDENT-only actions (`enrollment.create`, `lesson.complete`, `submission.create`, `certificate.issue`, `instructor.apply`) pass for instructors/admins/volunteers/leadership too; `hasRole(user,"STUDENT")` is true for any active account. Higher gates (instructor/admin/volunteer) unchanged.
- `/dashboard` is the universal student workspace and renders for any authenticated user (`dashboard/(student)/page.tsx` — no role-based bounce). Privileged **login landings** still come from `ROLE_PRIORITY`/`getDashboardRoute`, now resolved in the sign-in flow (`(auth)/sign-in/page.tsx`).
- Client role feed `getUserRoles()` (`src/actions/auth.ts`) appends an implicit `STUDENT/GLOBAL` entry when no active STUDENT row exists.
- Staff demo accounts (admin/volunteer/leadership) therefore have student access **without** needing a STUDENT `RoleAssignment` row; the rows remain for students by signup convention.
- Stale-doc note: `student@lnkademy.com`'s ADMIN/INSTRUCTOR grants ARE revoked in DB (2026-07-31/08-01); the earlier "still active" reading was an unfiltered-`revokedAt` query artifact.

### Role dashboard flash fix (2026-08-09)
Reported symptom: the Instructor Dashboard briefly showed the Student/default view before flipping to the real instructor view. Render-path classification found the instructor route is **correctly server-gated** (`dashboard/instructor/layout.tsx`: session + `getUserWithRoles` + `hasRole(user,"INSTRUCTOR")` else `redirect("/dashboard")`; NOT inside the `(student)` route group, so no shared student shell) and the instructor overview page is a client spinner→data view with no role-swap logic. Two real mechanisms fixed:
- **Missing Suspense boundary**: no `loading.tsx` existed anywhere in the dashboard tree, so soft navigation `/dashboard` → `/dashboard/instructor` kept the outgoing StudentDashboard rendered until the instructor segment streamed (2 DB round trips) → visible student→instructor flash. Fixed with a shared `src/components/dashboard/dashboard-loading.tsx` (pulsing dashboard skeleton) mounted as `loading.tsx` in the `instructor`, `admin`, and `volunteer` segments.
- **Sign-in landing race**: `(auth)/sign-in/page.tsx` could call `getUserRoles()` before the session cookie set by `signIn.email` was visible, returning `[]` (empty-array early return precedes the implicit-STUDENT append) → `getDashboardRoute([])` null → `?? "/dashboard"` → instructor stranded on the universal student dashboard. Fixed by polling `authClient.getSession()` (up to 10 × 250 ms) before computing the `getDashboardRoute` landing. `/dashboard` remains the universal student workspace for manual visits.

### Dashboard bounce root cause (2026-08-09, Prompt 25)
Reported symptom: after sign-in the router intermittently bounced back to `/sign-in` (the "dashboard bounce"). **Root cause — soft-nav race, not a server/gate issue**: `router.push(landing)` after sign-in raced with the session-change server actions fired by the header/sidebar (`getUserRoles` etc.); those responses re-render the current `/sign-in` tree and cancel the in-flight push before the URL commits. Proof: CDP history-patch probe (`cdp-nav-stack.mjs`) showed **pushState to `/dashboard` never fired**; the dashboard RSC fetched 200 with a clean flight; dashboard components then fired their server actions against the still-current `/sign-in`, where Next 16.2 per-route workers don't register them → `Failed to find Server Action` 500s (`00d01ed2`/`009b329f`/`000fb012`/`403df03b` = `getMyVolunteerProfile`/`getMyTasks`/`getMyCommitteeInfo`/`getVolunteerCommitteeActivity`, scoped to `/dashboard/volunteer/*` workers in `server-reference-manifest.json`); a hard `Page.navigate` to `/dashboard` right after sign-in landed fine.
- **Fix**: `window.location.assign(landing)` in both `sign-in/page.tsx` and `sign-up/page.tsx` (session cookie is HttpOnly and already set, so SSR renders the landing directly; full-document navigation has no router race). `await router.push` + `router.refresh()`, and refresh-removal-only, both failed to fully fix it — hard nav is deterministic.
- **Sign-up `username` bug**: form collected it but the handler never passed it to `authClient.signUp.email()` → 400 "username is required". Fixed.
- **Live verification**: 9/9 sign-in matrix (all role landings correct, zero server-action errors), sign-up E2E (STUDENT + Wallet + PublicProfile created, session persists, sign-out works), failure paths (wrong password 401, duplicate email 422, mismatch client-side), `/dev/demo-accounts-verify` 9/9. Residual noise: 6 startup `UNAUTHORIZED: No session` from the notifications bell's `getUnreadCount` on stale tabs after restart (client-swallowed); `GET /sign-in`+valid-cookie→200 proxy anomaly open (non-blocking).

### Admin PDF Reports fix (2026-08-09, Prompt 26)
Reported symptom: every admin report's preview/download was broken, and the Platform Overview report failed with a date range. Live CDP repro (sign in `admin@lnkademy.com` with `DEMO_ACCOUNT_PASSWORD` → `/dashboard/admin` → `/en/dashboard/admin/reports`) found two independent bugs, both latent since the original reports commit (`329a9fd`):
- **Missing `data:` prefix** (`src/app/[locale]/(dashboard)/dashboard/admin/reports/page.tsx`): `dataUrl` was `application/pdf;base64,${result.pdf}` — no `data:` scheme. Network capture proved `GET /dashboard/admin/application/pdf;base64,…` → 404 while the action returned a valid base64 PDF (RSC 200). Fixed to `data:application/pdf;base64,${result.pdf}`.
- **`Enrollment.createdAt`** (`src/actions/reports.ts`): the platform-overview `db.enrollment.count({ where: { ...whereDate, enrolledAt: ... } })` built a `createdAt` range, but `Enrollment` has no `createdAt` — the field is `enrolledAt` → `PrismaClientValidationError` with any date range. Fixed to `{ where: dateRange ? { enrolledAt: whereDate.createdAt } : {} }`. Model audit: only `Enrollment` lacks `createdAt` among all report models (`Certificate` has `issuedAt` but is never date-filtered).
- **i18n**: added `pdfPreview` to `messages/{en,ar}/common.json` ("PDF Preview" / "معاينة PDF").
- **Verified 5/5 live** (prod `next start`, build7): Platform Overview (with date range), Per-Instructor (`cms8zqyyr0004lsdcq9xsq2xd`), Per-Course (`cms913ryt0000omdcphfv1ecb`), Financial (with date range), Community (with date range) — every iframe `src` is `data:application/pdf;base64,JV…` (`%PDF-` magic, `LNKADEMY` header), Download issues a working `data:application/pdf` URL. Stable across 2 runs. The course test's earlier "Please enter a Course ID" was a harness defect (value in the wrong input + pre-commit navigation race), not an app bug.

### Course-completion review prompt (2026-08-09, Prompt 27)
Reported symptom: the review/feedback prompt never fires when a student reaches 100% on a course. Root cause: `submitCourseReview` (`src/actions/course.ts:504`) was fully built server-side (session gate, enrolled-only, rating 1–5, comment ≤1000, create in `CourseReview` `@@unique([courseId,userId])`, recompute `averageRating`, fire-and-forget `recomputeInstructorBadges`) but **no `.tsx` called it** — the course page rendered reviews with no write form and no completion prompt existed. Plus two latent in-session blockers made "100% in one session" impossible:
- **Player ignored DB progress**: the learn page (`src/app/[locale]/(public)/courses/[slug]/learn/page.tsx`) never selected `LessonProgress`, so the Player mounted with every lesson "incomplete" (0/…) even when the DB had progress — a student at 100% would see 0% and no prompt. Fixed: the page resolves `userId` first (quick lookup → `requireEnrollment`) then selects per-user `progress` (`where:{userId}`, `take:1`) mapped to `completed`/`watchedDurationSec` (mirrors `getCourseForLearning`).
- **Non-video lessons couldn't complete**: the marketplace player only rendered "Mark Complete & Next" for VIDEO lessons (the hub-player already handled all types). Fixed to show for all lesson types.
- **New UI, no duplicate flow**: `src/components/courses/course-review-form.tsx` (reusable star+comment form → `submitCourseReview`; `alreadyReviewed` prop → thanks note) + `src/components/learning/course-completion-prompt.tsx` (`role=dialog` modal) + Player trigger (`useEffect(progressPercent >= 100 && !isOwner)` once-per-mount, `hasReviewed` prop) + direct "Write a Review" form on the public course page for enrolled/non-owner/not-reviewed viewers (`viewerCanReview`).
- **i18n** en+ar: `course.completionTitle/completionBody/alreadyReviewed/skipForNow/ratingRequired/reviewFailed` added (parity 1982 = 1982).
- **Verified 5/5 live** (prod `next start`, CDP real UI): direct form submit (student 4★), review shown + form hidden on reload, player shows real DB progress `1/2` (dod-new), completion modal fires in-session with NO refresh, modal submit (5★) dismisses. DB: 2 `CourseReview`, `averageRating` 0→4.5, `Certificate` auto-issued to dod-new (`0CD228F7856C`), badge recompute zero errors. Anonymous: reviews only, no form; `/ar` RTL ok. Test IDs: `student@lnkademy.com` with the configured `DEMO_ACCOUNT_PASSWORD`, `dod-new@lnkademy.com` with an env-configured test password (reset for the test), course `cms913ryt0000omdcphfv1ecb`. Repeat runs must reset dod-new's `Enrollment` to `ACTIVE` too — `issueCertificate` sets `COMPLETED` and `requireEnrollment` (ACTIVE-only) then 404s the player.

---

## Instructor Success Hub (2026-08-05 13th)

### Track model (policy-driven, admin-configurable)
Every instructor profile carries a `hubTrack` (BEGINNER / ADVANCED / EXEMPT) + `hubTrackAssignedAt` / `hubTrackAssignedById` / `hubTrackReason`. Assignment order in `computeHubTrack` (`src/lib/services/instructor-hub.ts`): **EXEMPT** (already has ≥ policy-threshold published courses on platform) → **ADVANCED** (prior teaching years ≥ min AND prior course creation — each toggleable in policy) → **BEGINNER**. All thresholds live in the `InstructorHubPolicy` singleton (`/dashboard/admin/instructor-hub-policy`), never hardcoded.

### Application → track pipeline
`/apply/instructor` collects a structured `hubIntake` (teaching years + details, course-creation checkbox + details, teaching channel, portfolio URL, student-training checkbox + details), stored in the shared `RoleApplication.payload`. **2026-08-14:** the intake questions are now admin-configurable — `PlatformSetting` key `instructorIntakeConfig` holds a JSON `NonFileDynamicFormField[]` (canonical 8-field defaults in `src/lib/services/instructor-intake.ts`, fallback on missing/corrupt); the apply page renders them dynamically (types short_text/long_text/email/number/single_select/multi_select/boolean) with client + server (`buildFormAnswerSchema`) validation; new admin editor `/dashboard/admin/instructor-intake` (sidebar "Instructor Intake Questions", admin-only, rate-limited, audit `instructor.intake.update`, Save/Reset-to-defaults). `computeHubTrack` reads only `priorTeachingYears` + `hasPriorCourseCreation` (defensively coerced) so renames/reorders of other fields never break track placement. On admin approval (`/dashboard/admin/instructor-applications`) the track is auto-computed, or the admin may override per-application (Set track → BEGINNER/ADVANCED/EXEMPT + documented reason). Auto/override track + reason + assigning admin persist on `InstructorProfile`; the applicant is granted INSTRUCTOR.

### Hub landing
`/dashboard/instructor/hub` (INSTRUCTOR role only, linked from instructor home Quick Actions): track badge + reason + assigned date, the current policy summary, program progress cards (module/lesson counts per track), and placeholder cards for Partner Services and the Resource Library (UIs deferred). Programs live in `LearningProgram` (track-scoped, status PUBLISHED; `LearningModule` → `LearningLesson`; `InstructorHubProgress` is lesson-level).

### Learning Center (Phase 13 — authored programs, gating, progress)
- **Availability model (always-open)**: every published program is accessible to **every** instructor — there is no track-based lock/unlock. `programAvailability(status)` (`src/lib/services/learning-center.ts`) resolves `availability` = `"available"` (PUBLISHED) or `"comingSoon"` (DRAFT/ARCHIVED = admin-disabled, shown as Coming Soon, never on the dashboard, no card). Programs carry `isCore` (core roadmap vs. optional additional) and `sortOrder` (roadmap step number on the Hub landing). `computeUnlockedTracks` is retained only for the Hub assistant's context and EXEMPT-skip nuance, not for content gating. Completing **additional** (`!isCore`) programs grants a visibility/standing bonus (`getAdditionalProgramBonusMap` → `getInstructorStandingScoreMap` → `standingWeight` in `recommendation.ts`). Admins (`instructor.hub.manage`) can preview non-published programs.
- **Admin authoring** `/dashboard/admin/instructor-hub-programs` (+ `/new`, `/[id]` builder): program CRUD (slug/title/description/track/status/thumbnail/sortOrder), module CRUD (title + `isExemptSkippable` toggle), lesson CRUD (VIDEO/TEXT/ATTACHMENT/ASSIGNMENT/QUIZ/LIVE_SESSION/REFLECTION, content/videoUrl/videoDurationSec/externalUrl/isRequired), status lock toggle (`setLearningProgramStatus`), all audited (`hub.*`).
- **Rigorous per-lesson progress** (`InstructorHubProgress`, written by `src/actions/learning-center.ts`): `recordHubWatchPing` applies the same anti-cheat as the Marketplace player — only accumulated forward delta ≤ 50% of duration counts; auto-complete at `lesson_completion_threshold` setting (default 80%); `markHubLessonComplete` is the manual override. EXEMPT-track instructors auto-skip exempt-skippable modules: `SKIPPED` rows are persisted defensively and excluded from required counts (`summarizeProgramCompletion`).
- **Player** `/dashboard/instructor/hub/learn/[slug]` (`src/components/learning/hub-player.tsx`): video with 10s ping, text content, mark-complete, module/lesson sidebar that hides skipped lessons.

### Hub Assistant (Phase 14 — natural-language help entry point)
- **Honest rule-based router** (`src/lib/services/hub-assistant.ts`): `routeHubHelpRequest` is a pure deterministic keyword router — no LLM, and the UI says so ("Rule-based assistant — simple answers, real links"). 12 intents (video-editing, marketing-sales, planning, outcomes, recording, completion, ai-tools, branding, thumbnail-cover, content-review, partner-services, resources-help) with EN + Arabic (Egyptian-dialect) keyword sets, hamza/tatweel normalization, word-count scoring (highest wins). Every rule resolves to real rows: `LearningProgram` slugs, seeded `ResourceLibraryItem`s, seeded `ServiceType`s.
- **Track-aware suggestions**: `pickProgram` — unlocked programs available; one's own-track program usable; BEGINNER sees ADVANCED programs as locked teasers (`availability:"locked"` badge); EXEMPT never receives foundational-program suggestions; `ensureActions` guarantees ≥1 action card per reply (never a dead end). Unmatched → graceful fallback (browse services + browse resources + `{supportEmail}`).
- **Actions** (`src/actions/hub-assistant.ts`): `chatHubAssistant` (instructor session, `HUB_ASSISTANT` 12/60s rate limit, live-DB context incl. unlock computation, audit `hub.assistant.chat`); `getHubResources` / `getHubServices` browse views; `requestHubService` = the Phase 15/H6 wire-in (see Partner Services below) — creates a real `ServiceRequest` in `REQUESTED`.
- **Surfaces**: `HubAssistant` component (`variant: "floating" | "page"`; typing indicator, suggestion chips, action cards). Routes: `/dashboard/instructor/hub/assistant` (page chat, primary doorway), `/hub/resources` (browse + `?item=` highlight), `/hub/services` (browse + `?type=` highlight + request stubs). Floating FAB mounted on hub landing, program overview, learn player, and instructor dashboard; Quick Actions entry "Ask the Hub Assistant".
- **Data seeded** (`seedHubAssistantData` in `prisma/seed.ts`, idempotent): 4 partner profiles + 8 service types (Video Editing, Audio Enhancement, Thumbnail Design ×2, Marketing / Promo Package, Content Review, Translation / Localization, Course Cover Design); 5 resource categories + 7 items (Lesson Plan Template, Course Launch Checklist, Recording Setup Checklist, AI Tools Starter Guide, Marketing Your Course — Starter Guide, Pricing Your Course, Copyright & Licensing Guide).
- **H5/H6 service-request flow BUILT**: assistant + services page submit a real request (see Partner Services below) — no more "coming soon" stub.

### Hub Administration (H8 — live analytics, journey, admin surface, CMS)
- **Live stats, no schema** (`src/lib/services/hub-stats.ts` → `src/actions/hub-stats.ts`): every number computed per request from the DB — raw counts (`db.*.count()`), track distribution (`InstructorProfile.hubTrack` groupBy), service-request turnaround (COMPLETED/CLOSED `ServiceRequest` createdAt→updatedAt, per type), program completion rates (PUBLISHED programs × required-lesson completion over `InstructorHubProgress`; required = non-exempt-skippable modules' `isRequired` lessons), assistant intent-match stats (parsed from `hub.assistant.chat` audit details: matched intent vs unmatched), and used-vs-unused correlation (course rating/enrollments averaged for instructors who did vs didn't use a partner service).
- **Instructor journey timeline** (`src/lib/services/instructor-journey.ts` → `getMyInstructorJourney`; UI `src/components/hub/instructor-journey.tsx` on the instructor dashboard): derived-on-read milestone timeline — joined hub (`hubTrackAssignedAt`), badge awards, published courses, lesson + program completions, service requests, reviews received, certifications — plus summary cards (badges/programs/published/requests/reviews/certified).
- **Consolidated admin surface** `/dashboard/admin/instructor-hub` (H8): hero + links to every hub-admin surface (policy, programs, partner services, service types, requests, resource library, assistant rules, badges) + stats grid (counts, tracks, turnaround, most-requested services, top partners, completion rates, intent matches, correlation) + inline landing CMS editor.
- **Intent-rules admin** `/dashboard/admin/hub-assistant` (H8): live table of the 12 DB rules via `listHubIntentRules`; create/edit/delete with `ruleKey` uniqueness re-checked on edit (`CONFLICT`); each mutation audited (`hub.assistant.rule.create/update/delete`).
- **Landing CMS** (`getHubLandingCms`/`updateHubLandingCms`): `hub_landing_cms` JSON `PlatformSetting` (hero title/subtitle + featured section), validated by `src/lib/validations/hub-landing.ts`, audited `instructor.hub.landing.update`; drives the public instructor hub landing.
- **Email segment `hub_instructors`**: roleAssignments INSTRUCTOR revokedAt null minus newsletter-unsubscribed; selectable in the admin email composer.
- **Nav/permissions**: `ADMIN_PAGES` += `/dashboard/admin/instructor-hub` + `/dashboard/admin/hub-assistant` (both `instructor.hub.manage`; partner-services entry restored); sidebar `ADMIN_NAV` += Instructor Hub Overview + Hub Assistant Rules. New i18n namespaces `hubOverviewAdmin` + `hubAssistantAdmin` (en+ar; parity 1963).

### Demo track state (live DB)
Seed + E2E: `instructor@lnkademy.com` → EXEMPT (5 published courses, backfilled), `hub-advanced@lnkademy.com` → ADVANCED, `hub-exempt@lnkademy.com` → EXEMPT (admin override, documented), `hub-beginner@` / `hub-test@lnkademy.com` → BEGINNER. Policy singleton: min 2 teaching years, prior teaching required, course creation required, 1 published course for exemption. Demo credentials for the three `hub-*` accounts are the passwords recorded in the E2E scripts under `/tmp/opencode` (not part of the documented demo set).

---

## [SYSTEM_FLOW]

### Student Journey
1. Sign up (email/password or Google OAuth) → auto-assigned Student role
2. Browse homepage (CMS-driven sections) → discover courses
3. Filter/search catalog (URL-state-driven)
4. View course detail → enroll (free: instant / paid: wallet debit → ACTIVE instantly)
5. If paid: top up wallet first (submit transfer receipt → admin approval → wallet credited)
6. Consume course in learning player (real watch-time tracking)
7. Complete course → certificate auto-issued
8. Verify certificate via public `/verify/[code]` page
9. Participate in course discussions, peer-review capstone projects

### Instructor Journey
1. Apply as instructor via shared RoleApplication (submit experience, domains, CV) → Admin approval
2. Role activated → see Instructor dashboard in Workspace Switcher
3. Create course via course builder (modules/lessons, pricing)
4. Submit for review → `PENDING_REVIEW` → Admin approves → `PUBLISHED`
5. View analytics, manage assistants, request payouts
6. (Optional) Purchase sponsored placement for course visibility

### Admin Journey
1. Review unified approval queue (top-ups, payouts, courses, instructor apps, promo purchases)
2. Approve/reject with inline actions — each triggers same downstream as original per-type flow
3. Feature/unfeature published courses on the homepage
4. Set per-instructor commission rate overrides (bounded by admin_max_commission_rate)
5. View issued certificates (read-only)
6. View volunteer committees and members (operational; creation reserved for Super Admin)
7. Browse affiliates list with wallet/enrollment/referral data
8. Manage promo codes and sponsored pricing
9. Manage homepage layout via drag-and-drop CMS editor

### Super Admin Journey
1. Overview dashboard with platform health metrics and recent admin activity
2. Manage admin accounts: promote users to admin, demote admins, view admin activity
3. **Invite new admins by email** (temp-password flow, per-page permission grants) + **per-admin page-grant editor** (`/dashboard/admin/admin-management`)
4. Full audit log with CSV export
4. Financial policy control: commission rules, pricing settings, validity tiers
5. Certificate registry: search and view all issued certificates
6. Volunteer oversight: appoint/remove Head of Volunteers, manage committees
7. Generate PDF reports (Platform Overview, Instructor, Course, Financial, Community)
8. Site-wide analytics: growth, revenue, engagement trends, platform health

### Volunteer Journey
1. Join committee (approved by Head/Vice-Head)
2. Receive task assignments → status tracking
3. Earn points (traceable via points ledger)
4. Report progress, submit work

---

## [ARCHITECTURE]

### Module Boundaries
- **Auth**: better-auth (email/password + Google OAuth, session management)
- **Identity**: User + RoleAssignment (composable permission system)
- **Authorization**: `can(user, action, resource)` — single reusable module
- **Admin identity**: `AdminPageGrant` (per-user per-page grants for ADMIN role; operational `ADMIN_DEFAULT_PAGES` implicitly granted to any ADMIN; SUPER_ADMIN bypasses all page checks)
- **Wallet**: Wallet + WalletLedgerEntry (append-only audit trail)
- **Catalog**: Course + Module + Lesson + Category
- **Enrollment**: Instant ACTIVE on wallet debit (no admin approval gate)
- **Learning**: LessonProgress (server-side watch tracking) + Certificate
- **Community**: DiscussionChannel + DiscussionMessage (per-course scoped)
- **Instructor**: InstructorProfile + CourseBuilder + Analytics
- **Affiliate**: AffiliateProfile + ReferralTracking (requires admin approval via RoleApplication)
- **Volunteer**: Committee + Task + PointsLedger
- **Admin**: Unified approval queue, promo codes, sponsored pricing, commission overrides, certificates, volunteer oversight, affiliates, CMS editor
- **Super Admin**: Admin management, full audit, platform settings, financial policy, certificate registry, volunteer oversight, PDF reports, analytics
- **Recommendations**: Scored pipeline (weighted, explainable, async)
- **Notifications**: Generic entity + NotificationTransport interface (ConsoleLogTransport for dev)
- **SEO**: Dynamic sitemap, metadata, JSON-LD
- **Storage**: Abstracted interface (provider-agnostic, local filesystem for dev)
- **Jobs**: BullMQ queues (notifications, recommendations, certificates, payouts) — Redis-backed

### Permission Model
- Base identity: `User`
- Additive layers: `RoleAssignment` records (scoped: GLOBAL / COURSE / COMMITTEE)
- Admin page access: `AdminPageGrant` rows (`@@unique([userId, page])`) — `canAdminPage()` gates sidebar + route guard for ADMIN; SUPER_ADMIN bypasses. Operational pages (`ADMIN_DEFAULT_PAGES`: admin home, approval-queue, topup-requests, users, courses, instructor-applications, payouts, promo-codes, advertising-purchases) are implicitly granted to any ADMIN (no grant row needed); grant rows fine-tune the remaining selective pages; new Admins default to `ADMIN_DEFAULT_PAGES` on promote/invite.
- Authorization: `can()` function called from every server action
- Roles: STUDENT, INSTRUCTOR, INSTRUCTOR_ASSOCIATE, AFFILIATE, VOLUNTEER, COMMITTEE_HEAD, COMMITTEE_VICE_HEAD, HEAD_OF_VOLUNTEERS, ADMIN, SUPER_ADMIN
- Super-Admin-only actions: `admin.audit.view`, `superadmin.reports.generate`, `superadmin.analytics.view` (ADMIN holds none of these)

---

## [DATA_MODEL]

See `ARCHITECTURE_PLAN.md` Section 2 for full Prisma schema specification.

### Key Entities
- User, RoleAssignment, RoleApplication
- Course, Module, Lesson, LessonAttachment, Category
- Wallet, WalletLedgerEntry, TopUpRequest, PayoutRequest
- CommissionSettlement (atomic gross/net/commission record per enrollment; dual ledger FKs)
- Enrollment, LessonProgress, Certificate
- QuizAttempt (QuizAttemptStatus PASSED/FAILED/PENDING_REVIEW, `@@unique([userId, lessonId, attemptNumber])`) + `Lesson.quiz Json?` + `LessonType.QUIZ`
- ProjectSubmission, PeerReview, RubricCriterion
- Diploma, DiplomaCourse, DiplomaCertificate
- DiscussionChannel, DiscussionMessage
- Committee, VolunteerProfile, Task, PointsLedgerEntry
- InstructorProfile, AffiliateProfile, ReferralTracking
- HomepageLayoutConfig, SponsoredPlacement, SponsoredPlacementRate
- PlatformSetting, Notification, AuditLog, PromoCode
- CommissionRule, PromoCodePricingSetting, PromoCodeValidityTier, PromoCodePurchase
- LearningGoal (GoalType: COMPLETE_COURSE / STUDY_MINUTES_WEEKLY / COMPLETE_LESSONS)
- AdminPageGrant (userId + page + grantedByUserId; `@@unique([userId, page])`)
- EmailCampaign (subject, Json bodyBlocks, Json segment, EmailCampaignStatus, createdBy → User)
- SupportRequest (userId nullable, category, description, attachmentUrl, pageContext, status OPEN/IN_PROGRESS/RESOLVED, adminNotes, resolvedById; `SupportRequestStatus` enum)
- UserWarning (userId Cascade FK, message, issuedById SetNull; admin moderation warnings)
- User account-state fields: `deletedAt` (anonymizing soft-delete), `bannedAt`/`banReason` (moderation ban); `Course.deletedAt` (instructor soft-delete)

### Wallet & Ledger Invariants (Prompt 4, 2026-08-02)
- **Append-only ledger**: `sum(WalletLedgerEntry.amount) === Wallet.balance` always; `withdrawable` is DERIVED, never stored.
- **Withdrawable rule**: `max(0, min(balance, sum(TOP_UP + INSTRUCTOR_EARNING + AFFILIATE_COMMISSION)))`. `ADMIN_ADJUSTMENT` credits are spendable but NOT withdrawable (admin-sent funds can't be cashed out); refunds excluded (no buy-then-refund cash-out).
- **Atomic settlement**: instructor NET + platform commission entries + `CommissionSettlement` record are written in the same transaction on every paid enrollment (`settleCourseCommissionInTx`).
- **Platform Revenue Wallet**: system-owned `platform@lnkademy.com` (`User.isSystem: true`), hidden from admin/super-admin listings; platform cut lands here (GLOBAL 30% / REFERRAL 15% on NET-price base).
- **Part C**: Super Admin self-funding allowed + audited (`details.isSelfFund`); regular Admin self-funding forbidden.
- **Withdrawal UX (2026-08-03)**: Wallet dashboard exposes total / withdrawable / derived non-withdrawable balances, a "Withdraw Funds" form, and withdrawal history (`getMyPayoutRequests`, statuses Pending Approval/Approved/Processing/Completed/Rejected); `requestPayout` also rejects a new request while one `PENDING_APPROVAL` exists (pending payouts don't touch the ledger until approval, so a cap guard alone would allow stacking).

---

## [ORPHANS & PENDING]

### Implemented (Phase 1 — Foundation)
- Full Prisma schema with 25+ models and 15 enums (Prisma 7.9.0 + PrismaPg adapter)
- better-auth server + client config with Prisma adapter
- `can()` authorization module (35+ actions, 10 roles, role hierarchy, scope checking)
- Zod validation schemas (auth, course, wallet, admin, volunteer)
- Abstracted file storage interface (localStorage provider)
- Platform settings service (typed getters)
- Notification service (CRUD + unread count)
- Audit log service (create + query)
- Wallet + ledger service (transactional balance updates, balance verification)
- Seed data (admin, instructor, student accounts + 10 platform settings + 10 categories)
- Base UI: layout, header (role-aware nav + Explore mega-menu), sidebar, workspace switcher, site-wide footer
- Auth pages: sign-in, sign-up
- Route protection via proxy.ts (Next.js 16)
- Dev style-guide page
- **Build passes with zero TypeScript errors**

### Implemented (Phase 4 — Course Catalog & Discovery / Module 3)
- Category CRUD (admin-managed) + public read
- Course CRUD (instructor creates, admin publishes) with slug auto-generation
- Course catalog page with 7-filter URL-state system (category, level, language, price, rating, search, sort)
- Course detail page with syllabus, reviews, pricing, enroll CTA placeholder
- Instructor public profile (`/instructors/[id]`) with verified badge, bio, social links, auto-computed stats, PUBLISHED courses only
- Student public profile (`/u/[username]`) with bio, verified certificates, empty state
- 12 seeded test courses + 10 reviews + instructor/student profile data

### Implemented (Phase 5 — Wallet, Payments & Enrollments / Module 4)
- Wallet top-up request flow (submit → admin approve/reject → ledger entry + notification)
- Admin direct wallet credit
- Wallet invariant verified: `sum(WalletLedgerEntry.amount) === Wallet.balance`
- Course enrollment: free (instant ACTIVE) + paid (atomic wallet debit + enrollment)
- Promo code system: FIXED/PERCENTAGE discounts, per-course or platform-wide, usage limits, expiry — validated atomically in enrollment
- Sponsored placement purchasing: rate-card priced from `SponsoredPlacementRate`, wallet debit + placement record
- Instructor payout requests: minimum threshold from PlatformSetting, admin approve/reject with SLA `dueBy` timestamp
- Instructor earnings accrual: `INSTRUCTOR_EARNING` wallet entries on each paid enrollment (percentage from PlatformSetting)
- Refund action: wallet credit + enrollment CANCELLED
- Enroll button on `/courses/[slug]` wired with real logic (free, paid, insufficient balance, already enrolled)
- 5 verification tests per phase (5a, 5b, 5c) — all passing
- Platform settings: `instructor_earning_percent` (70), `payout_sla_days` (7), `min_payout_amount_egp` (500)

### Implemented (Phase 6 — Learning Player & Progress / Module 5, Phase 6a)
- Learning player at `/courses/[slug]/learn` — tabbed layout (Attachments/Discussion/Notes) + module/lesson sidebar with completion checkmarks
- AI Assistant panel — floating chat UI per course with static "still in development" response (polished frontend, no real AI backend)
- Notes tab — client-side localStorage persistence per lesson
- Server-side access control — `requireEnrollment` blocks non-enrolled users (404)
- Server-side cumulative watch-time tracking via periodic pings (`LessonProgress.watchedDurationSec`)
- Anti-cheat: scrub/seek forward rejected when delta > 50% of duration
- Auto-complete at configurable threshold from `PlatformSetting("lesson_completion_threshold")`
- Manual "Mark Complete & Next" button
- Authorization: `lesson.read` (STUDENT+), `lesson.complete` (STUDENT only)
- 5 verification tests at `/dev/phase6a-verify`

### Phase 6b: Certificates (COMPLETE)
- Certificate auto-issuance on 100% course completion (idempotent)
- `tryIssueCertificate` wired into `recordWatchPing` (auto-complete) and `markLessonComplete` (manual)
- Enrollment flips to COMPLETED + `completedAt` on issuance
- Public verification page at `/verify/[code]` (no auth required)
- PDF export via jsPDF (A4 landscape, decorative border, verification code)
- Authorization: `certificate.issue` (STUDENT only)
- 6 verification tests at `/dev/phase6b-verify`

### Phase 6c: Diplomas — instructor bundles + owned-credit purchase + auto-issued certificates (2026-08-11, migration `20260811105924_add_diplomas`) (COMPLETE)
- **Models**: `Diploma` (slug/title/description/cover/`instructorId` Restrict/`price Decimal(10,2)`/`pricingPolicy` `BUNDLE_ONLY|BUNDLE_OR_SEPARATE`/`status` `DRAFT|PENDING_REVIEW|PUBLISHED|ARCHIVED`/`publishedAt`/`certificateAvailable`; indexes slug/instructorId/status/[status,publishedAt]), `DiplomaCourse` (`@@unique([diplomaId, courseId])`, sortOrder, cascade FKs), `DiplomaCertificate` (`@@unique([userId, diplomaId])`, unique `verificationCode`, `pdfUrl`, `certificateTemplateId`), `Enrollment.diplomaId?` FK (SetNull) + `@@index([diplomaId])`.
- **Actions `src/actions/diploma.ts`**: instructor CRUD + `submitDiplomaForReview`/`publishDiploma` (admin)/`archiveDiploma`/`deleteDiploma`; `assertDiplomaPriceValid` (price ≤ component sum); `getMyPublishedCoursesForDiploma` (owned published picker, `price` serialized to `Number` — avoids Decimal→client hydration break); `getDiplomaPurchaseContext`; `purchaseDiploma` (rate-limited, owned-credit `finalPrice = max(0, price − credit)`, single atomic wallet debit `INSUFFICIENT_FUNDS` guard, commission settlement, instructor-earning notification, badge + recommendation recompute; **all-components-owned = 0-EGP grant** linking existing enrollments via `diplomaId` + audit `alreadyOwnedAll` — was an HTTP-500 CONFLICT before).
- **Certificates `src/actions/diploma-certificates.ts`**: `tryIssueDiplomaCertificate` idempotent (PUBLISHED + owns-diploma via linked enrollment + all components COMPLETED → PDF `certificates/diploma/{id}.pdf` + `pdfUrl` + audit `certificate.diploma.issued` + notification `diploma_certificate_issued` → `/verify/{code}`); P2002-concurrency-hardened (reuses the winning concurrent row). Hooked best-effort from `issueCertificate` (`src/actions/certificate.ts` ~L143) for every PUBLISHED diploma containing the completed course.
- **UI/routes**: `/dashboard/instructor/diplomas` (list + `new` picker + `[id]` editor), admin DIPLOMA_REVIEW publishing in `/dashboard/admin/approval-queue`, public `/diplomas/[slug]`; components `diploma-buy-card.tsx` (client state machine + owned-credit display + `currency: "EGP"` i18n arg fix), `diploma-card.tsx`, `course-diploma-banner.tsx`; BUNDLE_ONLY course pages block individual enroll (`enroll-button.tsx`) and deep-link to the diploma, BUNDLE_OR_SEPARATE keeps enroll + "also part of" callout; i18n `diploma.*` en+ar parity **2313=2313**.
- **Verified**: tsc exit 0; build GREEN; CDP `diploma-e2e.mjs` **6/6** (price guard, create+submit both diplomas, admin publishes from queue, public pages, BUNDLE_ONLY block + "also part of", BUNDLE_OR_SEPARATE keeps enroll, student buy card 600 EGP after 200 owned credit, single atomic −600 debit 925→325, 0-EGP bundle grant); `diploma-complete.mts` **18/18** (purchase invariants + real `issueCertificate` completes java + auto-issued diploma A cert w/ PDF/notification/audit + idempotence + diploma B withheld until all components complete).

### Phase 6d: Quiz lessons — authoring, auto + manual grading, pass-grade completion gate (2026-08-11, migration `20260811190246_add_lesson_quizzes`) (COMPLETE)
- **Models**: `LessonType` += `QUIZ`; new enum `QuizAttemptStatus` (`PASSED`/`FAILED`/`PENDING_REVIEW`); `Lesson.quiz Json?` (author's definition snapshot); `QuizAttempt` (`answers Json`, `autoScore`/`manualScore`/`totalScore`/`totalPoints`/`gradePercent`, `passed`, `status` default PENDING_REVIEW, `attemptNumber`, `reviewedByUserId`/`reviewedAt`; `@@unique([userId, lessonId, attemptNumber])`, indexes `[lessonId, status]` + `[userId]`); `User.quizAttempts` (QuizAttemptUser) + `User.quizReviewed` (QuizReviewer).
- **Validation `src/lib/validations/quiz.ts`**: `quizQuestionSchema` (MULTIPLE_CHOICE 2–10 options with bounds-checked `correctIndices`, TRUE_FALSE 2 options/1 correct, SHORT_ANSWER with `maxLength` 1–5000; points 0–1000 default 1) — single object + `.refine` (not discriminatedUnion: TS inference fought partial updates); `quizDefinitionSchema` (`passPercent` default 60, `maxAttempts` null=unlimited, 1–100 questions); `submitQuizSchema`/`quizReviewSchema`.
- **Grading `src/lib/services/quiz-grading.ts`** (pure): `parseQuizDefinition`, `isAutoGraded`, `gradeAutoQuestion` (exact sorted `selectedIndices` match), `gradeQuizSubmission`, `computeGradePercent`, `decideFinalStatus(grade, pass, manualRequired, manualPending)` → PENDING_REVIEW while a manual question is ungrated else PASSED/FAILED by `>= passPercent`.
- **Actions `src/actions/quiz.ts`**: `submitQuizAttempt` (session, lesson must be QUIZ, ACTIVE enrollment, rate-limit `quizSubmit` 10/60s, `maxAttempts` count enforcement, `{id,type}` question snapshot, `quiz.attempt` audit; open-ended present → PENDING_REVIEW on submit else immediate PASSED/FAILED; PASSED → `markQuizLessonComplete` → `tryIssueCertificate` + recommendation/instructor-badge recompute); `getMyLatestQuizAttempt`; `getQuizReviewQueue` (instructor/admin owner check, PENDING_REVIEW per quiz lesson + definition); `reviewQuizAttempt` (owner check, rate-limit `quizReview` 20/60s, per-question score capped at points, final status recomputed, `quiz.review` audit, `quiz_graded` notification, PASSED → complete + cert). `src/actions/module.ts`: `saveQuizDefinition` (auth + `assertLessonOwner`, `quiz.definition.save` audit); `src/actions/learning.ts` `markLessonComplete` rejects QUIZ.
- **UI**: course builder `edit/page.tsx` (QUIZ in type dropdown + per-lesson "Add quiz"/"Edit quiz" → `QuizEditor` modal `src/components/instructor/quiz-editor.tsx`: pass%/maxAttempts, add MCQ/TF/short-answer, points, options, correct toggles); student `src/components/learning/quiz-player.tsx` (passed card w/ `learning.quizResult`, awaiting-instructor-review, failed + Retake w/ attempts-left, previous-failed banner, "answer every question" validation; QUIZ hides manual complete button) wired via `src/lib/learn-course.ts` (`quiz` + latest `quizAttempt`); instructor `/dashboard/instructor/courses/[id]/quiz-reviews` grading queue + control-center link. Rate limits `QUIZ_SUBMIT`/`QUIZ_REVIEW`; `NotificationType` += `quiz_graded`.
- **Verified**: tsc exit 0; build GREEN (240/240); live CDP real-UI E2E — author quiz (MCQ+short-answer) in builder → persisted; student attempt 1 (wrong MCQ) PENDING_REVIEW; instructor grade 1/1 → 50% < 60% FAILED; retake attempt 2 (correct) PENDING_REVIEW; grade → 100% PASSED → `LessonProgress.completed` + `quiz.passed` audit + idempotent cert hook; i18n parity **2315=2315**. 3 bugs fixed during E2E: Prisma `include`+`select` conflict on same relation (`getModulesForCourse` → nested select), post-grade status stuck PENDING_REVIEW (`manualPending=false`), player blank after submit (read fresh `result`).

### Phase 6e: Course Content Blocks — per-type authoring wizard + real video upload/transcript + sandboxed code exercises (2026-08-14, migration `20260814100947_course_content_blocks`) (COMPLETE)
- **Models**: `Lesson.videoTranscript String?`; `Lesson.codeExercise Json?` (`codeExerciseValidationSchema`: `language` `node|python`, `starterCode`, `expectedOutput`); `Lesson.assignment Json?`; `Lesson.content` → `RichTextContent` Json; new `LessonAttachment` (`lessonId` cascade FK, `fileName`, `fileSize`, `contentType`, `fileKey`, `description String?`, `sortOrder`, `createdAt`, `@@index([lessonId])`).
- **Validations**: `src/lib/validations/instructor.ts` (`createModuleSchema`/`updateLessonSchema`/`lessonSavingSchema` with per-type `codeExercise`+`assignment` validation/`createRichTextContentSchema`), `src/lib/validations/course.ts` (`courseValidationSchema`/`saveCourseDraftSchema`), `src/lib/validations/code-execution.ts` (`codeExecutionRequestSchema` — language allowlist, source maxLength, expectedOutput, 5s timeout, 60k output cap).
- **Actions**: `src/actions/module.ts` (createModule/updateLessonSaving/deleteLesson/saveLessonAttachment/removeLessonAttachment/updateModule/deleteModule/getModulesForCourse with client-safe serialization); `src/actions/code-exercise.ts` `runCodeExercise` (session + ACTIVE enrollment + `CODE_EXECUTION` 10/min + zod source → sandbox).
- **Storage**: `src/app/api/course-files/upload/route.ts` (courseId/lessonId/purpose-scoped → `storage/course-files/<courseId>/<purpose>/` + `LessonAttachment` rows) + `src/app/api/storage/signed/route.ts` (signed video upload).
- **Authoring UI**: `src/components/instructor/lesson-wizard.tsx` (per-type VIDEO/TEXT/ATTACHMENT/ASSIGNMENT/QUIZ/CODE_EXERCISE; video upload + transcript field; code starter/expected output; Review step + Save Lesson) + `rich-text-editor.tsx`. **i18n crash fixed live:** `t(\`type${item.type}\`)` produced `typeCODE_EXERCISE` keys vs camelCase message keys → next-intl MISSING_MESSAGE crash-rendered the wizard; `TYPE_KEYS` map + 3 usages replaced.
- **Learning UI**: `src/components/learning/player.tsx` (video + Transcript section), `code-exercise-player.tsx` (prefilled starter, Run → sandbox stdout/stderr, "Output matches the expected output." pass badge, NET BLOCKED on network attempts), via `src/lib/learn-course.ts` + learn page.
- **Sandbox `src/lib/services/code-execution.ts`**: ephemeral Docker per run (`node:22-alpine`/`python:3.13-alpine`), `--network none --memory 256m --cpus 1 --pids-limit 64 --user 65534:65534 -v <mkdtemp workdir>:/workspace`, 5s exec timeout + `docker kill` by name, 60k output cap. **EACCES bug fixed live:** workdir/source were host 0700 → container uid 65534 couldn't read → `chmodSync(0o777)` + source `{ mode: 0o644 }` (per-run throwaway, deleted on exit).
- **Verified**: tsc 0; build GREEN; `scripts/peer-verification/code-sandbox-test.ts` **8/8** (JS/Python happy path; host `.env` blocked ENOENT; network blocked ENETUNREACH/OSError; OOM 139; infinite-loop timeout 137). Live CDP E2E (java-course ch1, instructor + student): VIDEO upload (real MP4) → row + Edit + transcript on review; TEXT rich-text; CODE_EXERCISE python → Save → row; QUIZ → QuizEditor "Quiz: {title}"; ATTACHMENT + description → DB row verified; edit flow transcript → "Saved." → student renders `EDITED-` transcript; student Run → pass badge; malicious socket → NET BLOCKED. 12 test lessons + storage files cleaned (course = lec1/lec2/Quiz Check, zero attachments).

### Phase 6f: Affiliate Program — apply/review, unique tracking link, first-touch cookie attribution, one-time windowed commission (2026-08-14, migrations `20260814151500_add_affiliate_program` + `20260814152000_add_affiliate_clicks`) (COMPLETE)
- **Models**: `CommissionScope` += `AFFILIATE`; new `AffiliateProfile` (`userId` unique FK, `referralCode` unique, `clicks Int` (migration 2), `totalReferrals`, `totalCommission Decimal(10,2)`); new `ReferralTracking` (`affiliateId`/`referredUserId` FKs, `@@unique([affiliateId, referredUserId])`, `status` PENDING|PAID|EXPIRED, `courseId?`, `enrollmentId?`, `commissionAmount`); `RoleApplication.targetRole` accepts AFFILIATE. Reuses existing `RoleApplication` (apply/approve/reject flow), `CommissionRule` (AFFILIATE scope rate), `WalletLedgerEntry` (`AFFILIATE_COMMISSION` type), `PlatformSetting` (program toggle + window).
- **Service `src/lib/services/affiliate.ts`** (new): cookie helpers (`aff_attribution` = `{affiliateProfileId, firstVisitAt}`, httpOnly, sameSite=lax, maxAge = window); `resolveAffiliateAttribution` — enabled-gate + window-enforced cookie OR manual `referralCode` fallback, self-referral blocked, expired → PENDING→EXPIRED + cookie cleared; `recordAffiliateClick`; `upsertAffiliateTrackingPending` (first-touch PENDING); `resolveAffiliateCommissionRate`; `creditAffiliateCommission` — atomic, PAID/EXPIRED closure guard (no double credit), `AFFILIATE_COMMISSION` ledger entry (referenceType Enrollment|Diploma), tracking → PAID, profile totals++, P2002 race no-op.
- **Actions `src/actions/affiliate.ts`** (new): `applyAsAffiliate` / `getMyAffiliateApplication` / `getAffiliateApplications` / `reviewAffiliateApplication` (approve → AFFILIATE roleAssignment + `AffiliateProfile.create` via `generateAffiliateCode`; `affiliate.application.review` audit; notifications) / `getMyAffiliateDashboard` / `getAffiliateProgramConfig` / `updateAffiliateProgramConfig` (admin, `affiliate.program.manage` audit, settings + `createCommissionRule`).
- **Enrollment/diploma settlement**: `src/actions/enrollment.ts` + `diploma.ts` call `resolveAffiliateAttribution`/`creditAffiliateCommission`/`clearAffiliateCookie` in their own transaction AFTER the purchase `$transaction` (finalPrice > 0); independent of instructor-referral split — `Enrollment.referredByUserId` untouched; old hardcoded `referral_affiliate_percent` fallback + manual wallet/tracking writes removed. Diploma settles with `courseId: null` + referenceType "Diploma".
- **Route + UI**: `/a/[code]` GET (first-touch cookie + `recordAffiliateClick` + authenticated non-self visitor → PENDING row; writes awaited — fire-and-forget died after redirect, fixed mid-E2E); `/apply/affiliate` (motivation form, states); `/dashboard/affiliate` (AFFILIATE-gated layout, link copy/open, program info, 4 stats, withdrawable CTA, recent referrals); admin `/dashboard/admin/affiliate-program` (enabled, windowDays 1–365, rate 0–1); approval-queue handles `AFFILIATE_APPLICATION`; sidebar AFFILIATE workspace + admin Affiliate Program; `src/lib/routes.ts` `AFFILIATE: "/dashboard/affiliate"`; seed: settings true/7 + AFFILIATE CommissionRule 0.05 + demo affiliate for student@lnkademy.com (code `MOHA-VT9NKG`).
- **Verified**: tsc 0; build GREEN (routes in output). Live CDP E2E on dev server (buyers cleaned after): fresh signup → `/a/MOHA-VT9NKG` → cookie + PENDING row + click; 200 EGP course → **exactly 1** AFFILIATE_COMMISSION entry **10.00** (5%), tracking PAID, wallet 325→335, `Enrollment.referredByUserId` null; dashboard UI (5%, 7d, Active, CLICKS 7, CONVERSIONS 1, PAID 10.00, withdrawable 335.00); second course → no new entry (double-credit guard); window→1d + backdated cookie → PENDING→**EXPIRED**, no credit; admin live-edit rate 0.05→0.10 → fresh 150 EGP purchase credited exactly **15.00**; toggle OFF → purchase not credited (tracking stayed PENDING); restored + full cleanup (test courses/buyers/rules/ledger entries deleted, profile/wallet/settings restored).

### Phase 6g: Unified Payout Flow + Feature Flag Registry (2026-08-15, migrations `20260815141014_add_payout_source` + `20260815141316_add_feature_flags`) (COMPLETE)
- **Part A (unified payout)**: `enum PayoutSource { COURSE_SALES AFFILIATE_COMMISSION MIXED WALLET_BALANCE }` + `PayoutRequest.source PayoutSource @default(COURSE_SALES)`. `src/lib/services/wallet.ts` `resolvePayoutSource(walletId)` snapshots what the withdrawable balance is composed of at request time (distinct `INSTRUCTOR_EARNING`/`AFFILIATE_COMMISSION` in `WITHDRAWABLE_LEDGER_TYPES` → MIXED/AFFILIATE_COMMISSION/COURSE_SALES/WALLET_BALANCE). `src/actions/payout.ts` `requireInstructorSession`→`requireEarnerSession`; `requestPayout` stores `source` + audit detail; payout notifications (`payout_requested`/`payout_approved`/`payout_rejected`) link → `/dashboard/wallet`. `src/actions/admin.ts` `listAllPayoutRequests` status cast += PROCESSING/COMPLETED. Client: wallet page withdraw form gated by `can("payout.request")` (permission = INSTRUCTOR+AFFILIATE) instead of `roles.some(INSTRUCTOR)`; admin payouts page `SOURCE_LABELS` badge + PROCESSING/COMPLETED in `STATUS_FILTERS`/`STATUS_COLORS`; affiliate sidebar Wallet link (`AFFILIATE_GROUPS`).
- **Part B (Feature Flag registry)**: `model FeatureFlag { key @id; label; description; enabled @default(true); defaultValue @default(true); updatedByUserId?; updatedAt; @@index([enabled]) }` + `User.featureFlagsUpdated`. `src/lib/services/feature-flags.ts` — `FEATURE_FLAGS` registry (7 flags: `affiliate_program`, `ai_hub_assistant`, `code_execution`, `diplomas`, `promo_codes`, `advertising_purchases`, `explore_menu`; all default ON), `isFeatureEnabled` (15s Map cache + default fallback), `getAllFeatureFlags`, `setFeatureFlag`, `refreshFeatureFlags`. `src/actions/feature-flags.ts` — Super-Admin-only `listFeatureFlags`/`updateFeatureFlag` (`featureflag.manage`, audit `featureflag.update`) + public `getFeatureFlagStatus(key)` for client UI gating. `permissions.ts` `Action` += `featureflag.manage` (Super Admin); `ADMIN_PAGES` += `/dashboard/admin/feature-flags`; sidebar `groups.system` item; admin page = toggle cards + default badge + saved state; i18n `nav.featureFlags` + `dashboard.admin.featureFlags*` en+ar.
- **Flag wiring (off → graceful, no data loss / no mid-flow crash; on → restores)**:
  - `affiliate_program`: `getAffiliateProgramEnabled()` → `isFeatureEnabled`; `updateAffiliateProgramConfig` writes the flag (was `affiliate_program_enabled` setting); `applyAsAffiliate` throws CONFLICT when off; `/a/[code]` redirects `/`; apply page shows "program unavailable" screen via `getFeatureFlagStatus`.
  - `ai_hub_assistant`: `chatHubAssistant` returns `{ok:false, error:"FEATURE_DISABLED: …"}` (UI shows generic error, no crash).
  - `code_execution`: `runCodeExercise` throws CONFLICT.
  - `diplomas`: `getDiplomaBySlug`→null (public detail 404s), `getCatalogDiplomas`/`getCourseDiplomas`→[], `purchaseDiploma`/`getDiplomaPurchaseContext` guarded; instructor diplomas page shows unavailable screen.
  - `promo_codes`: `enrollCourse` promo branch, `purchaseDiploma` promo branch, `validatePromoCode`, `createPromoPurchaseRequest` all throw CONFLICT; `PromoInput` renders null; instructor promo-codes page unavailable screen.
  - `advertising_purchases`: `createAdvertisingPurchaseRequest` throws, `getAdvertisingPlans`→[]; instructor advertising page unavailable screen.
  - `explore_menu`: `getExploreConfig()` → `{...DEFAULT_EXPLORE_CONFIG, enabled:false}` (mega-menu/mobile-menu already render null on `enabled:false`).
- **Seed**: upserts all 7 `FeatureFlag` rows (enabled true) under super admin.
- **Verified**: tsc 0; build GREEN; seed → "7 feature flags seeded"; non-destructive migration drift fix (empty `20260814151336_add_affiliate_program/migration.sql` bootstrap); ledger invariant holds (verify-financial-policy 13/14, 1 pre-existing fail).

### Phase 6h: Diplomas dedicated section + Certificate Logo System (2026-08-15, migration `20260815151047_add_certificate_logo_fields`) (COMPLETE)
- **Part A (dedicated `/diplomas` section)**: `src/actions/diploma.ts` — `getCatalogDiplomas` extended to `{ diplomas, total, limit, offset }` with `DiplomaCatalogFilters { search, category, instructorId, instructor, sort: newest|popular|rating|price-low|price-high|title, limit, offset }` + `sortDiplomas` + `getDiplomaInstructors()` (distinct instructors of PUBLISHED diplomas). Category filter = `where.courses.some.course.categoryId` from the `DiplomaCourse` join + existing `Category` slugs (no schema change). New public `/diplomas` page (`PAGE_SIZE = 12`, `publishedAt` serialized to ISO string) + `diploma-catalog-client.tsx` (debounced search, category select with course counts, instructor select, sort select, `FilterChip` + clear-all, `DiplomaCard` grid, URL `page` pagination). `/courses` de-coupled at the query level: diploma rail removed from `courses/page.tsx` + `catalog-client.tsx` (props now `{ courses, total, categories, currentFilters }`), `getCatalogCourses` documented `db.course`-only. Nav: `explore-mega-menu` + `mobile-menu` add `Award`/`t("nav.diplomas")`/`t("nav.viewAllDiplomas")` gated on the `diplomas` feature flag; diploma detail breadcrumb → `/diplomas`. i18n `diploma.catalog.*` en+ar.
- **Part B (certificate logos)**: `src/lib/certificates/logos.ts` — `PLATFORM_LOGO_SETTING_KEY` (`certificate_platform_logo` global `PlatformSetting`), `get/save/clearPlatformLogo(Key)`, `resolveStorageLogoDataUrl`, `logoDataUrlFromBuffer`, `CERTIFICATE_LOGO_STORAGE_PREFIX`, allowlist (`png/jpg/jpeg/webp`, 2MB). `/api/certificate-logo/platform` GET/POST/DELETE (Super-Admin `featureflag.manage`, rate-limited, `storage.upload`, audit) + admin `PlatformLogoManager` panel on `certificate-templates` page. `/api/certificate-logo/instructor` POST (instructor-role + per-course/diploma ownership with admin bypass, key `certificates/logos/instructors/<userId>/<scope>/<scopeId><ext>`). `InstructorLogoField` (opt-in checkbox + upload/preview/remove) on course edit-details + diploma edit pages; `updateCourseSchema`/`updateDiplomaSchema` + actions persist `certificateIncludeInstructorLogo` + `certificateLogoKey`. `Course` + `Diploma` columns added by migration. `resolveCertificateTemplate` attaches `logoDataUrl` to every type (COURSE/VOLUNTEER/HUB/DIPLOMA); `buildCertificatePdf` renders platform logo top-center (org header shifts down) + instructor logo top-right (max 20mm×9mm aspect-preserving, anchored to the inner border). Issuance: `issueCertificate` + `tryIssueDiplomaCertificate` resolve instructor logo only when flag+key present (else default platform-only template); VOLUNTEER/HUB inherit platform logo automatically.
- **Verified**: tsc 0; build GREEN (incl. `/locale/diplomas`, both new API routes); `diploma-catalog-verify.mts` ALL GREEN (2 published diplomas, zero leakage into `/courses` incl. direct-query bypass); `certificate-logos-verify.mts` ALL GREEN (opted-in PDF 5511 bytes / default 4879 bytes; all 4 types inherit platform logo via live storage→dataURL path; null key → no instructor logo; platform setting restored after test).

### Phase 6i: Blog system — Prompt F (2026-08-15, migration `20260815163800_add_blog`) (COMPLETE)
- **Schema**: `enum BlogStatus` (DRAFT/PUBLISHED); `BlogCategory` (name, slug @@unique, sortOrder); `BlogTag` (name, slug @@unique); `BlogArticle` (slug @@unique, title, summary, coverImageUrl?, content Json, categoryId? SetNull, authorId? `@relation("BlogAuthor")` SetNull, status, featured, publishedAt?, taskId String? @@unique → Task SetNull, seoTitle?, seoDescription?, updatedByUserId → User `@relation("BlogUpdater")` Restrict, timestamps; indexes `[status,publishedAt]`/`[categoryId]`/`[featured,status]`); `BlogArticleTag` join (Cascade both, @@unique([articleId,tagId])); `User.blogArticles`/`User.blogArticlesUpdated`/`Task.blogArticle` back-relations.
- **Actions** (`src/actions/blog.ts`, "use server"): public `getBlogCategories`/`getBlogTags`/`getPublishedBlogArticles({page,pageSize,categorySlug})`/`getPublishedBlogArticleBySlug`; admin category/tag CRUD, `listBlogArticles`, `getBlogArticle`, `create/update/deleteBlogArticle`, `searchBlogAuthors`; auth-free cores `publishArticleCore`/`applyTaskCompletionAward`/`toggleFeaturedCore` (exported for session-free verification). `checkBlogSlugAvailable` reuses `getRoutePrefixes()`/`normalizeFormPath` from `src/lib/dynamic-form-paths.ts` filtered to **static** routes only — matching the dynamic `/blog/[slug]` route is the normal case, so a slug is rejected only when it shadows a static route at/under `/blog/<slug>` (intentional contrast with `findRouteConflict`, used for form paths where dynamic-route shadowing IS the conflict). First publish of a task-linked article completes the task (DONE + completedAt), writes a `PointsLedgerEntry` (TASK_COMPLETION, task.pointValue), bumps `pointsBalance`, and credits the assignee as author when none is set.
- **Permissions/notifications**: `blog.manage` (ADMIN, SUPER_ADMIN) in `Permission` union + `ACTION_ROLE_MAP` + `ADMIN_PAGES` + sidebar content group (Newspaper). `NotificationType` gains `blog_published` + `blog_featured`; publish/feature notify the author; `sendBlogArticleNotification` is the admin "send as notification" action.
- **Validations** (`src/lib/validations/blog.ts`): `blogArticleSchema` reuses the existing `sitePageBlockSchema` discriminated union (heading/paragraph/image/list/cta), slug regex `^[a-z0-9]+(?:-[a-z0-9]+)*$`, content ≤ 60 blocks, tagIds ≤ 20; `blogCategorySchema`, `blogTagSchema`; all exported from the validations index.
- **Public UI**: `src/app/[locale]/(public)/blog/page.tsx` (paginated 9/page, category filter pills, featured-first) + `blog/[slug]/page.tsx` (breadcrumb, author/date meta, tags, `BlocksRenderer`, JSON-LD `Article` schema) + `src/components/blog/blog-card.tsx`.
- **Admin UI**: `/dashboard/admin/blog` (articles table — edit/view/feature/notify/publish/delete, status filter, pagination — plus categories & tags tabs with inline CRUD) and `/dashboard/admin/blog/[id]` (drag-and-drop block editor identical to site-pages, plus author search, category select, tag pills, volunteer task link, cover URL, SEO fields, publish + featured toggles).
- **Sitemap/i18n**: `src/app/sitemap.ts` adds `/blog` + all published articles; `messages/en|ar/common.json` — `sidebar.blog` label + `blog.*` namespace (title/subtitle/all/empty/prev/next/backToBlog/readMore).
- **Verified**: tsc 0; build GREEN (routes `/[locale]/blog`, `/[locale]/blog/[slug]`, `/[locale]/dashboard/admin/blog`, `/[locale]/dashboard/admin/blog/[id]`); `scripts/peer-verification/blog-verify.mts` ALL GREEN — slug `archive` rejected against a temporarily-created real `/blog/archive` route (removed after test), safe slug accepted, draft hidden, publish completes task + awards 25 pts (ledger entry, balance 10→35) + credits volunteer author, article live at custom slug with real author name, category/tag attached, category-filter listing, `blog_published` + `blog_featured` notifications real, full cleanup; live `/en/blog`, `/en/blog/why-edtech-matters` (JSON-LD), `/ar/blog`, `/sitemap.xml` verified; demo article `why-edtech-matters` kept. (Stale-Prsima-client dev server restarted.)


### Phase 6j: Navbar upgrade Part A (Diplomas prominence) + site-wide en/ar language switcher with default-English (Part B) (2026-08-16) (COMPLETE)
- **Part A — nav surface** (`src/components/layout/explore-mega-menu.tsx`): featured Diplomas band at the top of the Explore panel (`Award` icon, `nav.diplomas` + `nav.diplomasTagline`, `rtl:rotate-180` arrow, closes on click) + bottom-right CTA swap ("View All Courses" outline ↔ "Browse Diplomas" filled primary) + Blog link (Newspaper) in the bottom-left cluster — all `diplomas` flag-aware; `mobile-menu.tsx` gains the Blog row (`/blog`) after the flag-aware Diplomas row. Top-level desktop nav count stays 1 (Explore only); Blog chosen over Instructors-directory per user decision.
- **Part B — locale**: new `src/lib/locale.ts` (`NEXT_LOCALE` cookie, 1yr maxAge, `applyLocale`, `writeLocaleCookie`); `src/i18n/routing.ts` persists the cookie; default-English override in `src/proxy.ts` (anonymous → forced `accept-language: en`); new `src/components/layout/language-switcher.tsx` (desktop dropdown) + mobile segmented EN/AR control; switches hard-navigate to canonical URLs (unprefixed EN, `/ar/...` AR) — full reload required because the App-Router client dedupes unprefixed pushes against the internally-rewritten locale path, and next-intl's own `useRouter(...,{locale})` forces non-canonical `/en/...` prefixes.
- **Critical proxy fix**: Next 16.2.11 `middleware` → `proxy` rename; Turbopack requires the file at `src/proxy.ts` (root `proxy.ts` was silently ignored dead code — auth redirects never ran; deprecated `src/middleware.ts` was being compiled). `git mv proxy.ts src/proxy.ts`, `git rm src/middleware.ts`. Auth redirects (`/dashboard` protection, `/sign-in`/`/sign-up` session bounce) now live.
- **Verified**: tsc 0; build GREEN (68 routes + `ƒ Proxy (Middleware)`); prod smoke matrix (ar browser → EN default, cookie → `/ar`, path wins, auth redirects + callbackUrl, no debug header); `scripts/peer-verification/nav-locale-e2e.mjs` ALL PASS (3 fresh profiles: default-English for Arabic browser with no cookie, EN↔AR switching RTL-correct + persistent cookie + canonical unprefixed URLs, mega-menu band/Blog/CTA swap, mobile drawer Diplomas/Blog/EN-AR with no RTL overflow, top-level count = 1, privacy no-cookie for anonymous EN).

### Phase 6k: Student Behavior Analytics — purchasable per-course reports (2026-08-21) (COMPLETE)
- **What**: Per-course student behavior analytics reports. SUPER_ADMIN/ADMIN view any course free at `/dashboard/admin/student-analytics`; INSTRUCTORS buy per-course access with wallet credit and view the same report at `/dashboard/instructor/student-analytics` (detail route `/dashboard/instructor/student-analytics/[courseId]` deep-linked from the purchase notification). **No new Prisma models** — every metric is computed per request from existing rows.
- **Data model (computed, not stored)**: `getCourseBehaviorAnalytics(courseId)` (`src/actions/analytics.ts`) reads `Enrollment` (progressPercent/enrolledAt/lastActivityAt/completedAt/status), per-course `LessonProgress` via `lesson.module.courseId` (`completed`, `watchedDurationSec` vs `Lesson.videoDurationSec`), and `QuizAttempt`s (best attempt per user by `attemptNumber`) → `CourseBehaviorAnalytics`: totalEnrolled/totalCompleted/totalActive, averageProgressPercent, averageTimeToFirstLesson (enrolledAt → first progress ping, days), averageTimeToDropOff (stalled ACTIVE enrollments), funnel-style `lessons[]` (per lesson: totalStarted/totalCompleted/completionRate/avgWatchPercent/dropOffRate — the denominator cascades from the previous lesson's completions), `quizzes[]` (best-attempt avgScore/passRate), worst `dropOffPoint`, 30-day `enrollmentTrend` (shared `groupByDay` helper).
- **Schema**: `WalletLedgerType` += `ANALYTICS_REPORT` (last value, after `HUB_SERVICE`). The ledger row IS the purchase record: negative amount, `referenceType:"Course"`, `referenceId:<courseId>`, `createdByUserId:<purchaser>` — purchase status is always derived by querying these rows (`hasPurchasedReport`), never stored in a separate table.
- **Feature flag + pricing**: `instructor_analytics_reports` added to the `FEATURE_FLAGS` registry in `src/lib/services/feature-flags.ts` (default ON; Super-Admin toggle at `/dashboard/admin/feature-flags`); `PlatformSetting instructor_analytics_report_price` NUMBER default 50 EGP (seeded in `prisma/seed.ts`, read via `getNumberSetting("instructor_analytics_report_price", 50)`).
- **Server actions** (`src/actions/analytics.ts`): `getCourseBehaviorAnalytics(courseId)` — admin OR (instructor + owns course + purchased; ownership via `verifyCourseAccess`, purchase via ledger lookup, else FORBIDDEN); `purchaseAnalyticsReport(courseId)` — requireInstructorSession → flag-off CONFLICT → ownership check → duplicate-purchase CONFLICT → price ≤ 0 CONFLICT → balance INSUFFICIENT_BALANCE → atomic `$transaction` (re-read balance, create −price `ANALYTICS_REPORT` entry, update `wallet.balance`) → audit `analytics_report.purchase` → notification `analytics_report_purchased`; `getAnalyticsReportPrice()`; `hasPurchasedAnalyticsReport(courseId)`; `listInstructorCoursesForAnalytics()` → `{ courses[{id,title,slug,enrolledCount,purchased}], reportPrice, featureEnabled }`; `listCoursesForAdminAnalytics()` → all courses `{id,title,slug,enrolledCount,instructorName}` ordered by enrolledCount desc.
- **UI**: Admin page `src/app/[locale]/(dashboard)/dashboard/admin/student-analytics/page.tsx` — course dropdown (all courses with enrolledCount + instructor name, auto-selects first) + full report view, client-gated via `usePermission` + `<Forbidden>`. Instructor page `src/app/[locale]/(dashboard)/dashboard/instructor/student-analytics/page.tsx` — course list showing purchased (open) vs locked states, price card, buy button → `purchaseAnalyticsReport`, per-course detail view with back navigation, feature-disabled screen when the flag is off.
- **Nav/i18n/notifications**: sidebar `studentAnalytics` items for admin (`actions: ["superadmin.analytics.view"]`) and instructor (`roles: ["INSTRUCTOR"]`, BarChart3) in `src/components/layout/sidebar.tsx`; i18n `sidebar.studentAnalytics` + `dashboard.admin.studentAnalytics.*` / `dashboard.instructor.studentAnalytics.*` namespaces (en+ar parity); `NotificationType` += `analytics_report_purchased`.
- **Verified**: tsc clean; build GREEN.

### Phase 7: Community & Peer Review (Modules 6-7) (COMPLETE)
- Per-course discussion channels (enrollment-gated access)
- Threaded messages with inline reply, pinning by instructor/admin
- Project submission (one per course, enrolled students only)
- Peer review with instructor-defined rubric (1-5 per criterion, normalized to 5.0)
- Reviewer assignment by instructor (enrolled peers, no self-review)
- Auto-status transition: 3 reviews → REVIEWED
- RubricEditor component for instructor rubric CRUD
- 10 verification tests at `/dev/phase7-verify`
- **Extended 2026-08-10 (full extension, no migration)**: UI wired to real routes — student hub `/dashboard/reviews` + `/submit` + `/reviews/[id]`, instructor inbox `/dashboard/instructor/courses/[id]/reviews`; actions `getMyReviewHub`/`getReviewerCandidates`/`getReviewPageData`/`getMyCoursesWithPendingSubmissions`; components `review-hub-client`/`submit-project-client`/`review-page-client`/`course-reviews-panel` (AssignReviewersModal) + a11y'd `submission-form`/`review-form`/`rubric-editor`; sidebar `nav.peerReviews`; i18n `course.peer` en+ar (parity 2149=2149); verified live via CDP `scripts/peer-verification/peer-e2e.mjs` (SUBMITTED→REVIEWED @3 reviews, avg normalized 0–5).
- **Config + reporting 2026-08-10 (migration `20260810120536_add_peer_review_config`)**: per-course rubric criterion types (NUMERIC/PASS_FAIL/TEXT + required) via `RubricCriterion.type/required`; per-course `PeerReviewConfig` singleton (minReviews, anonymous, deadlineDays, minFeedbackLength, eligibility `ANY_ENROLLED|CAPSTONE_SUBMITTED`) with fallback defaults when absent; `PeerReview` += `reported/reportReason/reportResolved`. `src/actions/review.ts` rewritten (`getCourseReviewConfig`/`updateCourseReviewConfig` audited upsert, `assignReviewers` deadline+eligibility, `createReview` dynamic `validateAnswers` + `INVALID_FEEDBACK` min-length + auto-REVIEWED at minReviews, `reportReview` author-only + double-report guard + `peer_review_reported` notify, `getReportedReviews(courseId?)` course/admin, `resolveReviewReport`). UI: `review-form` dynamic controls, `review-page-client` author ReportButton + anonymous label + deadline banner, `rubric-editor` type selector, new `review-config-editor`, `course-reviews-panel` Reported Reviews tab, admin `/dashboard/admin/reported-reviews` (permissions `review.report`/`review.config.manage`/`review.report.resolve`). Verified: tsc 0, build GREEN, parity 2193=2193, CDP java 16/16 + html-css-js 12/12 (`config-e2e.mjs`) incl. report→instructor→admin resolve.

### Phase 8: Instructor Dashboard (Module 8) (COMPLETE)
- Instructor application flow: student applies → admin reviews → approve (creates INSTRUCTOR role + InstructorProfile) or reject (with reason)
- Course builder: module CRUD (create/update/delete/reorder), lesson CRUD (VIDEO/TEXT/ATTACHMENT/ASSIGNMENT types, preview flag), attachment management
- Instructor dashboard: redesigned business hub — hero banner, tilt stat cards (courses, students, earnings, pending reviews), earnings bar chart, course performance, needs-attention section (unpublished drafts, pending reviews, payout requests), recent enrollments, quick actions
- Analytics dashboard: live enrollment aggregates, course performance table (students, ratings, reviews, price), recent enrollments
- Earnings view: wallet balance, payout request (bank/Vodafone Cash/InstaPay), transaction ledger, payout history
- Assistant management: appoint INSTRUCTOR_ASSOCIATE scoped to specific course, revoke access
- Admin instructor applications page: list, review, approve/reject with reason
- Public pages: `/for-instructors` landing page, `/apply/instructor` application form (2026-08-14: now config-driven — intake questions render from `PlatformSetting instructorIntakeConfig`, default canonical 8-field set, server re-validated via `buildFormAnswerSchema`; footer Company column links both pages)
- 14 validation schemas for instructor module
- 4 new notification types: `application_submitted`, `application_approved`, `application_rejected`, `assistant_appointed`
- Fixed Phase 7 validation drift (createReviewSchema score max 5 → 10)
- Removed dead code in submission.ts (no-op enrolledCount increment)
- 10 verification tests at `/dev/phase8-verify`
- 30 routes total, zero build errors

### Phase 9: Committees, Tasks & Points Ledger (Module 9) (COMPLETE)
- Committee CRUD (create/update/delete) with head/vice-head FK relations to User
- Membership: join request flow, head/vice-head approval, removal; auto-assign VOLUNTEER role
- Task lifecycle: create/assign/update/delete, status transitions (TO_DO → IN_PROGRESS → DONE), points on completion
- Points ledger: append-only `PointsLedgerEntry` with `balanceAfter` running total; award/deduct
- Cross-committee activity feed: paginated combined view across all committees
- Volunteer dashboard: home (stats, quick actions, recent tasks), tasks (status filter), points (ledger)
- Admin committee management page: committee list, create/edit/delete
- 14 new authorization actions for volunteer/committee/task/points management
- 6 new notification types: `task_completed`, `points_awarded`, `points_deducted`, `committee_joined`, `committee_member_added`, `committee_member_removed`
- 6 new validation schemas for volunteer module
- `src/actions/volunteer.ts` — 19 server actions for committee/membership/task/points CRUD
- Seed data: 2 committees, 1 volunteer profile, 3 tasks, 3 points entries
- Points balance reconstruction verified — sum of all ledger amounts matches `volunteerProfile.pointsBalance`
- 10 verification tests at `/dev/phase9-verify`
- 35 routes total, zero build errors

### Phase 10a: Admin Panel — Core (Module 10, Part 1) (COMPLETE)
- Fixed Phase 9 bugs: `deleteCommittee` member/task guard before delete; `updateTask`/`deleteTask`/`awardPoints` now use `getUserWithRoles()` → `UserWithRoles` for `can()` calls
- `src/actions/admin.ts` — `getAdminDashboardStats`, `listUsers` (paginated, searchable, includes role assignments), `getUserDetail`, `grantUserRole` (creates RoleAssignment + audit + notification), `revokeUserRole` (sets revokedAt + audit + notification), `listAllCourses` (all statuses), `listEnrollments` (filterable), `getPlatformSettings`, `updatePlatformSetting`
- `src/actions/audit-viewer.ts` — `queryAuditLogs` (action, actor, date range, pagination), `getAuditActions` (distinct action list)
- `src/lib/services/audit.ts` — extended `getAuditLogs` with `actionPrefix`, `startDate`, `endDate` params; added `getDistinctActions()`
- Admin home `/dashboard/admin` — redesigned control center: hero banner, tilt stat cards (users, courses, platform balance, pending total), platform health queue (4 deep-linkable indicators for top-ups/reviews/applications/payouts), audit log activity feed, revenue overview, management quick links
- User management `/dashboard/admin/users` — search by name/email, paginated list with role badges, detail modal with wallet/enrollment/role info, grant/revoke roles via proper RoleAssignment (audit-logged + notification-sent)
- Top-up queue `/dashboard/admin/topup-requests` — pending requests list, approve/reject wired to Phase 5a actions, Decimal serialization fix
- Course review `/dashboard/admin/courses` — all-status listing (DRAFT/PENDING_REVIEW/PUBLISHED/ARCHIVED), status filter tabs, publish/unpublish wired to Phase 4a actions
- Settings editor `/dashboard/admin/settings` — all PlatformSettings with typed inputs (BOOLEAN toggle, NUMBER input, STRING text, JSON textarea), inline edit+save, takes effect without restart
- Audit log viewer `/dashboard/admin/audit-log` — filterable by action type, actor ID, start/end date; shows actor name/email, target type/ID, details JSON
- `grantUserRole`/`revokeUserRole` send `role_granted`/`role_revoked` notifications + audit logs
- 10 verification tests at `/dev/phase10a-verify`
- 37 routes total, zero build errors

### Phase 10b: Admin Panel — Remaining (Module 10, Part 2) (COMPLETE)
- Payout queue `/dashboard/admin/payouts` — all-status listing (PENDING_APPROVAL/APPROVED/REJECTED), approve wired to existing `approvePayoutRequest` (wallet debit + audit + notification), reject with reason; `listAllPayoutRequests` added to admin.ts
- Promo code CRUD `/dashboard/admin/promo-codes` — create (code, type, value, max uses, expiry), active/inactive toggle via `updatePromoCode`, delete with confirmation
- **2026-08-14:** promo codes now usable end-to-end on the **purchase UI** — shared `src/components/checkout/promo-input.tsx` (`validatePromoCode(code, scopeKey)`, course scopeKey=courseId / diploma scopeKey=`""`, i18n `promo.*`) wired into `src/components/courses/enroll-button.tsx` + `src/components/diplomas/diploma-buy-card.tsx` (discounted price + strikethrough original; promo entry also rendered in the `insufficient_balance` state and re-enables to idle when the promo covers the shortfall; controlled `appliedPromo` chip persists across state transitions). Backend `enrollCourse`/`purchaseDiploma` already validated + deducted promos atomically.
- Sponsored pricing `/dashboard/admin/sponsored-pricing` — add new section rates, edit price per day inline, toggle active status; all via `updateSponsoredRate` upsert
- Enrollments management `/dashboard/admin/enrollments` — table view (student, course, status badge, progress bar, enrolled date), status filter tabs, client-side search
- Homepage layout editor `/dashboard/admin/homepage-editor` — add/remove/reorder/toggle visibility on sections; saves to `HomepageLayoutConfig` JSON field via `src/actions/homepage.ts` (server actions, no `pg` in client bundle)
- **2026-08-14 BUG 1:** editor save threw ZodError `"Section title is required"` because the DB en row stores intentional empty titles (fallback `section.title || th(...)` in `section-renderer.tsx`) while the save schema required `title: min(1)`. Fixed: `title` optional in `src/lib/validations/homepage.ts`, `saveHomepageLayout` normalizes to `title: string`. Empty-title save + edit save live-verified green.
- **2026-08-14 BUG 2:** newsletter broadcast always FAILED because `src/instrumentation.ts` wired `ResendTransport` whenever `RESEND_API_KEY` existed and `.env` `EMAIL_FROM = "LNKADEMY <onboarding@resend.dev>"` (Resend sandbox) rejects all recipients except the account owner. Fixed: Resend only when `EMAIL_FROM` does not contain `onboarding@resend.dev`; otherwise `ConsoleLogTransport`. Real broadcast QUEUED → SENT verified.
- 42 routes total, zero build errors

### Phase 11: CMS & Recommendations (Module 11) (COMPLETE)
- `RecommendationScore` model: `@@unique([userId, courseId])`, indexed on `[userId, compositeScore(desc)]`, computed at timestamp
- Weighted recommendation scoring: categoryAffinity (0.35), recencyScore (0.25, 14-day half-life exponential decay), completionSignal (0.20), popularityScore (0.20)
- `recomputeAndPersistScores(userId)` — scores all published non-enrolled courses, persists top 100 in `RecommendationScore` table
- `getRecommendedCourses(userId, limit)` — reads persisted scores, includes course details, sorted by compositeScore
- BullMQ async scoring: queue `recommendations`, job `recompute`, deduplication with 2s delay, concurrency 5, rate limited 20/min
- Worker starts on server boot via Next.js `instrumentation.ts` hook
- Scoring triggered after enrollment (`enqueueRecommendationRecompute`) and course completion (`enqueueRecommendationRecompute`)
- Homepage renders purely from `HomepageLayoutConfig` — zero hardcoded section order
- **2026-08-11 BUG FIX POLICY incident:** homepage "much smaller" / `/apply/instructor` "deleted" report traced to a silently-shrunk `HomepageLayoutConfig` `en` row (4 of 9 sections, no audit), NOT a code deletion. Restored `en` to the canonical 9-section set (search_hero, category_pills, trending_courses, popular_courses, new_releases, category_browser, sponsored, why_lnkademy, best_instructors) in editor new-format with empty titles (localized i18n headings; old seed-shape configs render raw type names). `sponsored-rail.tsx` fixed `??`→`||` so empty-title sections get the localized "Sponsored" heading. Canonical layout seed = `prisma/seed.ts` `default_homepage_layout` (9 sections, upsert `update:{}` so reseeding does NOT repair a reduced row).
- `getHomepageData()` server action: fetches layout config, sponsored placements, personalized recommendations, popular courses, categories, top instructors (all in parallel via `Promise.all`)
- Seven section types: `hero`, `popular_courses`, `recommended_courses`, `sponsored`, `category_browser`, `best_instructors`, `why_lnkademy`
- `parseSections()` normalizes old seed format (`enabled/order/config`) to new format (`id/type/title/visible`)
- **2026-08-03 expansion:** `SectionConfig` gains `subtitle?` + `config?` (`SectionConfigData`: curated `courses?`/`instructors?`, `style?`, `limit?`); `SECTION_STYLES = ["default","surface-muted","primary","accent"]` + `SectionStyleKey` live in `src/lib/homepage-layout.ts` (a `"use server"` file may only export async functions); `getHomepageData` resolves curated rails server-side in stored order into `curatedCourses`/`curatedInstructors` maps keyed by section.id (batched queries, PUBLISHED courses / active INSTRUCTOR roles); admin editor rebuilt: SECTION_REGISTRY (11 types), CuratedListPanel (async search via `searchCoursesForEditor`/`searchInstructorsForEditor` + hydration via `getCoursesByIds`/`getInstructorsByIds`), per-section subtitle/style/limit panel, single shared DragDropContext routed by droppableId (`homepage-sections` vs `courses-${id}`/`instructors-${id}`); `section-renderer.tsx` STYLE_PRESETS (wrapper + light/dark tone); `course-rail.tsx`/`instructors-rail.tsx` subtitle/limit/tone props
- Sponsored rail structurally separate from organic: reads `SponsoredPlacement` table, "AD" badge, accent border, never mixed into `CourseRail`
- Non-logged-in users see popular courses; authenticated users see personalized recommendations
- Seed: two users with different enrollment histories (web dev vs data science) proving personalized rails differ
- 10 verification tests at `/dev/phase11-verify`
- 43 routes total, zero build errors

### Phase 12: SEO (Module 13) (COMPLETE)
- Dynamic robots.txt via `src/app/robots.ts` (`MetadataRoute.Robots`): disallows `/dashboard/`, `/dev/`, `/api/`, `/sign-in`, `/sign-up`, `/apply/`; includes sitemap URL
- Dynamic sitemap.xml via `src/app/sitemap.ts` (`MetadataRoute.Sitemap`): queries DB for published courses (priority 0.8), instructor profiles (0.7), public student profiles (0.4), certificate verification pages (0.3), static pages (0.5–1.0)
- Course detail `generateMetadata()`: title, description, OG tags (title/description/url/site_name/type/image), Twitter card, canonical URL
- Course detail JSON-LD `Course` schema: name, description, provider (Organization), instructor (Person), category, courseLevel, inLanguage, numberOfLessons, duration, aggregateRating, offers (price + currency + availability), image, url
- Instructor profile `generateMetadata()`: title, description, OG tags, Twitter card, canonical URL
- Instructor profile JSON-LD `Person` schema: name, url, jobTitle, description, knowsAbout (domains), sameAs (social links), memberOf (Organization), aggregateRating
- Student profile `generateMetadata()`: title, description, OG tags, Twitter card, canonical URL
- Catalog page enriched static metadata with OG/Twitter tags
- `NEXT_PUBLIC_BASE_URL` env var required for sitemap/canonical URLs
- 45 routes total, zero build errors
- All run-time verified: robots.txt correct, sitemap includes all live data, JSON-LD validates as structured data

### Phase 14: Security Hardening + Full Regression (FINAL PHASE) (COMPLETE)
- Rate limiting via Redis-backed `rate-limiter-flexible`: watch ping (10/min), enrollment (5/min), top-up (3/min), admin credit (10/min), payout (3/min), homepage layout (5/min), sign-up (5/min)
- Security response headers: X-Frame-Options DENY, X-Content-Type-Options nosniff, Referrer-Policy strict-origin-when-cross-origin, Permissions-Policy camera=()/microphone=()/geolocation=(), X-XSS-Protection 0
- XSS sanitization: DOMPurify on TEXT lesson `dangerouslySetInnerHTML` content (stored XSS vector closed)
- Audit logging gaps filled: watch ping auto-completion, manual lesson completion, homepage layout save, sign-up
- Zod validation gaps filled: watchPing, markComplete, refundEnrollment, requestPayout, deletePromoCode, issueCertificate, saveLayout
- Full regression pass: all 49 routes build cleanly; all pages verified at HTTP 200
- TypeScript strict compilation: zero errors

### Bug Fix: DB Crash Resilience + Missing Student Dashboard Routes (COMPLETE)
- Root cause (crash): `getHomepageData()` had 4 unprotected Prisma calls with no try/catch; homepage crashed entirely when Postgres/Redis unreachable
- `getHomepageData()` wrapped in try/catch — returns safe empty defaults on any DB failure
- `docker-compose.yml` created: Postgres (5433) + Redis (6379), both `restart: unless-stopped`
- `src/app/error.tsx` global error boundary — catches unhandled errors with user-friendly UI
- Root cause (404): Sidebar, header, workspace switcher all linked to 5 student routes that were never built
- Created 5 student pages: `/dashboard`, `/dashboard/wallet`, `/dashboard/enrollments`, `/dashboard/certificates`, `/dashboard/notifications`
- `getMyWalletLedger()` + `getTopUpRequestsByUser()` Decimal serialization fixes added to wallet.ts
- `src/actions/notification-dashboard.ts` created — thin wrappers around existing notification service
- TypeScript strict: zero errors; `next build`: 54 routes (was 49); all routes verified HTTP 200
- DB resilience verified: stop Postgres → homepage HTTP 200 (graceful degradation) → restart Postgres → full recovery

### Bug Fix: Zod Validation UUID/Cuid Mismatch (COMPLETE)
- Root cause: all 40 Prisma models use `@default(cuid())` but all 49 Zod validators used `.uuid()` — every valid entity ID rejected with "Invalid UUID"
- Fixed `.uuid()` → `.min(1)` in all 5 validation files (49 instances): learning.ts (2), wallet.ts (14), volunteer.ts (18), course.ts (10), admin.ts (5)
- `discussion.ts` and `submission.ts` already used `.min(1)` — no change needed
- `EnrollButton` error extraction improved — handles Error instances, serialized objects, and falls back gracefully
- Test 6 added to Phase 5b verification — Zod validation regression test (cuid accepted, empty rejected)
- TypeScript strict: zero errors; `next build`: 54 routes; all 49 routes HTTP 200

### Dashboard Redesign — Student, Instructor, Admin (COMPLETE)
- Confirmed issue: all three dashboards used same `StatCard` → flat list → quick actions template
- New data layer: `src/actions/recommendation.ts` (recommendations, pending peer reviews, notifications)
- New shared components: `stat-ring.tsx` (animated SVG progress), `tilt-card.tsx` (3D hover), `earnings-chart.tsx` (CSS bar chart), `activity-feed.tsx` (audit log), `recommendation-rail.tsx` (horizontal course cards), `health-indicator.tsx` (queue badges)
- Student dashboard: accent color, hero banner, progress rings, recommendations, certificates, wallet, notifications
- Instructor dashboard: primary color, hero banner, earnings chart, course performance, pending items, recent enrollments
- Admin dashboard: hot color, hero banner, platform health queue (4 deep-linkable indicators), audit log feed, revenue overview
- TypeScript: zero errors; build: 55 routes, zero errors

### Homepage Marketplace Restructuring + Footer (COMPLETE)
- Hero copy updated: "Learn Skills. Get Certified. Land Jobs." — marketplace positioning
- Two new CMS section types added to `SectionRenderer` switch:
  - `best_instructors` → `instructors-rail.tsx`: top 8 instructors by enrolled students, avatar/name/domains/stats, links to `/instructors/[id]`
  - `why_lnkademy` → `why-lnkademy-section.tsx`: 5 platform features (certificates, peer review, AI assistant, wallet, quality trust)
- "For Instructors" removed from header nav; now linked in footer
- Site-wide footer created (`src/components/layout/footer.tsx`): 5-column layout (brand, categories, company, support, legal) + bottom bar (copyright, social links, locale indicator)
- Footer added to root layout with sticky footer pattern (`flex flex-col min-h-screen`)
- Seed layout updated with new section types; DB re-seeded
- TypeScript: zero errors; build: 55 routes, zero errors

### Navbar Mega-Menu + Mobile Menu (COMPLETE)
- Desktop: "Explore" nav item with Compass icon triggers slide-down mega-menu panel (560px, 2-column category grid)
- Mega-menu opens on hover (desktop) and click (touch/accessibility) — not hover-only
- Keyboard accessible: `aria-expanded`, `role="menu"`, `role="menuitem"`, Escape to close with focus return
- Categories lazy-loaded from DB via `getCategories()` server action on first open
- Each category links to `/courses?category={slug}` (reuses Phase 4b URL-state filter pattern)
- Mobile: hamburger button (`md:hidden`) opens slide-from-start drawer with Explore accordion + all nav links + auth section
- Mobile drawer: body scroll locked, Escape/backdrop close, focus-trap (close button auto-focused)
- Category schema already supports nesting (`parentId` FK) — all 10 seeded categories flat; subcategories will appear automatically when created
- RTL-compatible: mega-menu centered (auto-mirrors), mobile drawer uses `start-0` (slides from correct edge)
- TypeScript: zero errors; build: 55 routes, zero errors

### Profile Edit Flow (COMPLETE)
- Header user-menu "Profile" link routes to `/instructors/[id]` for instructors, `/u/[username]` for students — detected via role fetch on menu open
- Mobile menu also has Profile link with same routing
- `ProfileActions` client component: ownership detection via `useSession()`, "Edit profile" button (owner-only), "Share" button (copies correct public URL)
- Edit modal: avatar upload (file → base64 → server action → storage), display name, bio (2000 char), visibility toggle (students), experience/domains/social links (instructors)
- Server actions: `getMyProfile()`, `updateMyProfile()` (Zod-validated, owner-or-admin enforced), `updateMyAvatar()` (Zod-validated, 5MB limit, audit-logged)
- `profile.edit` authorization action added — all authenticated roles
- Avatar stored via existing `StorageProvider` abstraction, URL = `/api/storage/signed?key=...`
- Profile data edits update User.name + profile-specific fields (PublicProfile or InstructorProfile)
- Changes reflected immediately on page refresh and everywhere names/avatars are displayed (discussion posts, enrollment lists, etc.)
- TypeScript: zero errors; build: 55 routes, zero errors

### Dashboard Routing Bug Fix (COMPLETE)
- Root cause: `/dashboard/page.tsx` was `"use client"` and unconditionally rendered Student dashboard; all "Dashboard" links (header, mobile menu, sidebar) hardcoded to `/dashboard`
- Fix: Converted `/dashboard/page.tsx` to a Server Component that reads session + roles, redirects by priority: ADMIN → `/dashboard/admin`, INSTRUCTOR → `/dashboard/instructor`, VOLUNTEER → `/dashboard/volunteer`, else renders Student dashboard
- Extracted student dashboard UI into `src/components/dashboard/student-dashboard.tsx` client component
- All existing "Dashboard" links now automatically route to the correct workspace with zero client-side changes
- Workspace Switcher was already working (navigated to correct URLs on click) — the bug was in the other navigation entry points
- TypeScript: zero errors; build: 55 routes, zero errors

### Phase 12: Financial Policy Engine
- **New Prisma models:** CommissionRule (temporal versioning), PromoCodePricingSetting (singleton), PromoCodeValidityTier (dynamic list), PromoCodePurchase (approval queue)
- **New enums:** CommissionScope { GLOBAL, INSTRUCTOR, REFERRAL }, PromoPurchaseStatus { PENDING_APPROVAL, APPROVED, REJECTED }
- **Commission rate precedence:** INSTRUCTOR override > REFERRAL > GLOBAL — with temporal queries via effectiveFrom/effectiveTo
- **Promo pricing formula:** [baseFee + (perHourFee × hours)] × students × multiplier — DB-driven, server-computed
- **Validity tiers:** Admin-addable; 5 default seeded (1mo/3mo/6mo/12mo + custom 2-week)
- **Unit tests:** 10 tests at `/dev/verify-financial-policy` proving formula correctness + commission resolution
- TypeScript: zero errors; build: 56 routes, zero errors

### Phase 15: Super Admin Dashboard (COMPLETE)
- **Route:** `/dashboard/super-admin` — completely separate from `/dashboard/admin`, own layout + purple accent sidebar
- **Authorization:** 6 new SUPER_ADMIN-only actions in `authorization.ts` (`superadmin.*`); `requireSuperAdminSession()` enforces via `can(user, "admin.audit.view")`; layout redirects non-SUPER_ADMIN
- **Prisma:** CommissionRule FK relations added (instructor→User, createdBy→User)
- **Admin Management:** list admins, view activity log, promote/demote with audit + notification
- **Audit Log:** enhanced filters (action/actor/date/targetType), expandable JSON details, CSV export
- **Financial Policy:** tabbed CRUD for Commission Rules, Pricing Settings, Validity Tiers
- **Certificate Registry:** search/filter, stats cards, paginated table of all certificates
- **Volunteer Oversight:** Head of Volunteers appoint/remove, committee CRUD
- **PDF Reports:** 5 types (Platform Overview, Instructor, Course, Financial, Community) — real PDFs from real data via jsPDF with shared utilities (`src/lib/pdf/reports.ts`)
- **Analytics:** growth/revenue/engagement trends, platform health metrics, 7/30/90 day selector
- TypeScript: zero errors; build: 62 routes, zero errors

### Phase 16: Admin Dashboard (COMPLETE)
- **Route:** `/dashboard/admin/*` — server-side auth guard checks `admin.users.manage`; redirects non-admins
- **Unified Approval Queue:** `/dashboard/admin/approval-queue` — aggregates TopUpRequest, PayoutRequest, Course PENDING_REVIEW, RoleApplication INSTRUCTOR, PromoCodePurchase into single feed with color-coded type badges, filter tabs, inline approve/reject
- **Security:** `grantUserRole`/`revokeUserRole` check ROLE_HIERARCHY — Admin cannot grant/revoke SUPER_ADMIN or roles at/above their own level
- **Course Featuring:** `Course.isFeatured` boolean field; Admin can toggle on PUBLISHED courses
- **Commission Overrides:** Admin can set per-instructor commission rates, bounded by `PlatformSetting("admin_max_commission_rate")` (default 0.5 = 50%); Admin can edit the bound
- **Certificate Viewer:** read-only certificate registry with stats, search, pagination
- **Volunteer Oversight:** operational committee view with expandable member list (creation/Head management reserved for Super Admin)
- **Affiliates:** paginated affiliate list with search, wallet balance, enrollment/referral counts
- **Sidebar:** ADMIN_NAV updated — Approval Queue, Commission, Certificates, Volunteer Oversight, Affiliates
- **Dashboard Stats:** now includes pendingPromoPurchases + pendingInstructorApps counts
- **Migration:** `20260727211009_add_course_featured_and_admin_commission_bound` — Course.isFeatured + admin_max_commission_rate seed
- **Queue Deep-Links:** `/dashboard/admin/approval-queue/[type]/[id]` — type-specific detail pages with full context (wallet balances, earnings ledgers, syllabus, reviews, pricing breakdowns); inline approve/reject from detail page
- TypeScript: zero errors; build: 65 routes, zero errors

### Prompt 4: Instructor Dashboard Rebuild (COMPLETE)
- **Schema:** `Course.aiAssistantEnabled` (Boolean, default true), `Course.communityEnabled` (Boolean, default true) — migration `20260728002236_add_course_feature_toggles`
- **Feature Toggles:** `toggleCourseAiAssistant`, `toggleCourseCommunity` server actions; `updateCourse` accepts both fields; `getCoursesByInstructor` returns all toggle values
- **Player Enforcement:** AI panel hidden when `aiAssistantEnabled === false`; Discussion tab hidden when `communityEnabled === false`; enforced at `/courses/[slug]/learn/page.tsx` + `src/components/learning/player.tsx`
- **Per-Course Control Center:** `/dashboard/instructor/courses/[id]` — course overview (title, status, enrollment, rating, price, modules), feature toggles (AI assistant, community) with live ToggleSwitch, quick actions (edit content, edit details, submit for review, preview)
- **My Courses List:** Updated to link to control center instead of directly to module editor; shows revenue (price × enrolledCount)
- **Metadata Edit Form:** `/dashboard/instructor/courses/[id]/edit/details` — edit title, description, category, price, level, language, thumbnail URL, preview video URL; fetches existing data via `getCourseForInstructor`, saves via `updateCourse`
- **Discussion UI:** `isInstructor` prop on MessageItem; instructor badge + highlight for instructor messages; prominent pin indicator with "Pinned by instructor" label; reply threading shows instructor distinction
- **Earnings View:** `getInstructorEarnings` returns `pendingPayoutAmount` + `completedPayoutAmount` breakdown; earnings page shows 4-card layout (Available Balance, Pending Payouts, Total Earned, Total Paid Out)
- **Sidebar:** INSTRUCTOR_NAV updated with "Customize Profile" link (Palette icon)
- TypeScript: zero errors; build: 65 routes, zero errors

### Prompt 4: Wallet & Ledger — Parts A/B/C (COMPLETE 2026-08-02)
- **Schema:** `User.isSystem Boolean @default(false)`; `WalletLedgerType.PLATFORM_COMMISSION`; `CommissionSettlement` model (`enrollmentId @unique`, instructorId, `grossAmount`/`commissionAmount`/`netAmount` Decimal(10,2), ruleId, scope, `instructorLedgerEntryId`/`platformLedgerEntryId` dual FKs via "SettlementInstructorEntry"/"SettlementPlatformEntry" named relations with SetNull, indexes) — applied via `db push` (non-destructive) + `prisma generate`
- **Platform Revenue Wallet:** system-owned `platform@lnkademy.com` user (`isSystem: true`) + wallet, seeded by `prisma/seed.ts`; `PLATFORM_REVENUE_EMAIL` + `ensurePlatformWalletInTx` (find-or-create) in `src/lib/services/wallet.ts`; hidden from admin/super-admin listings (`isSystem: false` filters in `admin.ts` + `super-admin.ts`)
- **Wallet service (`src/lib/services/wallet.ts`):** `createWalletEntryTx(tx, params)` (in-transaction), `createWalletEntry` (transactional wrapper), `WITHDRAWABLE_LEDGER_TYPES = [TOP_UP, INSTRUCTOR_EARNING, AFFILIATE_COMMISSION]`, `getWithdrawableBalance = max(0, min(balance, sum(eligible)))`, `assertSufficientWithdrawableBalance`, `verifyWalletBalance` (balance vs ledger sum), `settleCourseCommissionInTx`/`settleCourseCommission`
- **Atomic settlement (`src/actions/enrollment.ts`):** commission resolved before `$transaction` (`instructorShare = 1 − rate` — fixes round-3 bug crediting instructor with the platform cut); wallet debit + enrollment + settlement all in one transaction; post-commit notification via `result.settlement?.netAmount`; audit log records `instructorShare`/`commissionRate`/`netAmount`/`commissionAmount`/`commissionRuleId`/`commissionScope`
- **Part A — non-withdrawable admin funds:** `requestPayout` (`src/actions/payout.ts`) guards on `assertSufficientWithdrawableBalance` (was raw balance); `getMyWalletBalance`/`getAnyWalletBalance` return `withdrawableBalance`; student wallet page shows total + Withdrawable line; financial report (`reports.ts`) shows "Admin Direct Credits (Cost)" + "Platform Commission (Settled)" + "Instructor Earnings (Net)" rows
- **Part B — NET-first display:** instructor earnings page card = NET − Commission ("Gross: … − Commission: …"); dashboard card primary = `netEarnings`; `getInstructorEarnings` returns `netEarnings`/`grossEarnings`/`commissionTotal` (+ legacy `totalEarnings`/`availableForPayout` aliases)
- **Part C — Super Admin self-funding:** `adminDirectCredit` blocks regular Admin self-credit (`FORBIDDEN: Admins cannot credit their own wallet…`); Super Admin self-credit allowed + `details.isSelfFund: true` audit; regular Admins credit others normally
- **Verification:** 14 financial-policy tests (11 admin grant non-withdrawable + invariant; 12 withdrawable min() + invariant; 13 atomic settlement + invariant; 14 payout cap boundary 200/200.01) → 13 PASS / 1 FAIL (only pre-existing custom-2-week-tier fail); live dev-server run: 1000 EGP enrollment → instructor +700 NET / platform +300 / CommissionSettlement 1000=300+700, failed attempt rolled back cleanly, +500 admin grant kept instructor withdrawable at 1120 (1120 payout OK, 1120.01 blocked), regular Admin self-credit FORBIDDEN / Super Admin OK + `isSelfFund`, student wallet view balance 950 / withdrawable 950, instructor earnings net=820 / gross=1120 / commission=300; test cleanup now reverts shared platform-wallet commission entries; legacy instructor-wallet ledger drift reconciled (all wallets at zero drift); `tsc` clean + `CI=1 next build` green (154/154)

### Prompt 4 follow-up: Withdrawal exposed in Wallet dashboard + audit fixes (COMPLETE 2026-08-03)
- **Wallet dashboard withdrawal flow (`dashboard/wallet/page.tsx`)**: balance card shows Total / Withdrawable / derived Non-withdrawable (`balance − withdrawable`); "Withdraw Funds" form (amount, payment method, payment details) reuses `requestPayout`; "Withdrawal History" via existing `getMyPayoutRequests` (status badges: Pending Approval / Approved / Processing / Completed / Rejected); validation + eligibility messages — non-eligible roles (students) see "withdrawals available to instructors and affiliates only"; withdrawal is discoverable directly in the Wallet area (no disconnected page)
- **Audit fixes**: `getInstructorEarnings.availableForPayout` now returns derived `getWithdrawableBalance` (was raw `wallet.balance` — overstated "Available Balance" after admin grants); instructor earnings payout form now collects `paymentDetails` (was `""` → always failed `requestPayoutSchema.paymentDetails.min(1)`, every submit errored); `requestPayout` now rejects a new request while one `PENDING_APPROVAL` exists (`CONFLICT: You already have a pending payout request for {amount} EGP…`)
- **i18n**: wallet-namespace withdrawal keys + instructor-namespace payment-details keys (en + ar)
- **Verification:** verify suite 13 PASS / 1 FAIL (unchanged, only pre-existing custom-2-week-tier); full-table ledger scan all wallets `sum===balance`; pending-guard proven live (pre-existing pending → CONFLICT; after clearing + temp TOP_UP boost → first request OK / second CONFLICT / pendingCount 1; temp route + fixtures removed, instructor restored to 417.50); `tsc` exit 0 + `CI=1 next build` green

### Prompt 4 follow-up (2nd): Homepage CMS expansion + Admin Users User ID + Bulk Wallet Funding (COMPLETE 2026-08-03)
- **Homepage CMS expansion (in-place, backward compatible):** `SectionConfig` gains `subtitle?` + `config?` (`SectionConfigData`: curated `courses?`/`instructors?`/`style?`/`limit?`); `SECTION_STYLES`/`SectionStyleKey` moved to `src/lib/homepage-layout.ts` (a `"use server"` file may only export async functions); `parseSections` normalizes old + new shapes; `getHomepageData` resolves curated rails in stored order into `curatedCourses`/`curatedInstructors` (batched queries keyed by section.id) — public + logged-in homepages consume automatically; editor rebuilt with SECTION_REGISTRY (11 types), CuratedListPanel (async `searchCoursesForEditor`/`searchInstructorsForEditor` + hydration via `getCoursesByIds`/`getInstructorsByIds`), per-section subtitle/style/limit panel, single shared DragDropContext routed by droppableId; `section-renderer.tsx` STYLE_PRESETS (default/surface-muted/primary/accent → wrapper + tone); `course-rail.tsx`/`instructors-rail.tsx` subtitle/limit(8)/tone props; `src/lib/validations/homepage.ts` rewritten (courses ≤40 / instructors ≤20 / style enum / limit 1–40 / subtitle ≤200 / sections ≤30); i18n en+ar `dashboard.admin` keys
- **Homepage CTA cleanup:** removed "Become an Instructor" second CTA from `search-hero.tsx` + `hero-section.tsx` (single "Browse Courses"); removed `homepage.hero.ctaInstructor`/`becomeInstructorCta`/`becomeInstructorButton` (en+ar); zero references in `src/components/homepage/*` (footer "For Instructors" stays)
- **Admin Users User ID:** users table + detail modal expose copyable system User ID (`UserIdCopy`); `listUsers` search matches User ID substring too
- **Bulk Wallet Funding (`src/actions/wallet.ts`):** `previewBulkAdminCredit` (read-only per-recipient VALID/INVALID + name/email/balance/withdrawable + self-credit/not-found checks, valid/invalid counts + total) and `bulkAdminCredit` (single `$transaction`; per-recipient `createWalletEntryTx` ADMIN_ADJUSTMENT with `referenceType:"BulkWalletCredit"` + `referenceId:batchId`; per-recipient `wallet.credit.admin` audit with `bulk:true`; ONE ADMIN_CREDIT rate-limit slot per batch — deliberate policy; non-Super-Admin self-credit blocked; returns batchId + per-recipient results + totals); `searchUsersForFunding`; `src/lib/validations/wallet.ts` `bulkRecipientSchema`/`bulkAdminCreditSchema` (1–100 recipients, amount ≠ 0, reason ≤500)
- **Bulk credit UI `/dashboard/admin/bulk-credit`:** Search & Select (async) + Paste User IDs (`userId` or `userId,amount` per line), per-recipient editable amounts, confirmation summary BEFORE execution (valid/invalid counts, total EGP, invalid skip list, current balances, non-reversible warning), per-recipient success/failure report AFTER (batchId, ledger entry ids, error reasons); sidebar `bulkCredit` nav entry (action `wallet.credit.admin`); cross-links between direct-credit and bulk-credit pages
- **Verification:** `tsc` exit 0; `CI=1 next build` green (Turbopack `"use server"` fix for `SECTION_STYLES`); verify suite 13 PASS / 1 FAIL (unchanged pre-existing custom-2-week-tier); full-table ledger scan all wallets `sum===balance` before + after; bulk-credit smoke test (real Super Admin session via temp dev page): student +25 / instructor +10 credited, unknown UUID NOT_FOUND skipped, 2 ledger entries + 2 audits tagged with `batchId`, invariant held (student 900→925, instructor 1117.50→1127.50); search-by-ID smoke test for `listUsers` + `searchUsersForFunding` (prefix/full-ID match, 0 false positives); temp dev pages removed after tests

### Prompt 5/6: Instructor Profile Page Builder (COMPLETE)
- **Validation:** `src/lib/validations/profile-layout.ts` — Zod schemas for `ProfileSection` (8 types: hero, stats, bio, courses, social, testimonials, faq, why_learn), `ProfileTheme` (12-color enum, 4-font enum, 3 banner styles), `saveProfileLayoutSchema`; defaults defined
- **Server Actions:** `src/actions/instructor-profile-layout.ts` — `getMyProfileLayout` (self), `getProfileLayout` (public), `saveProfileLayout` (Zod-validated, writes to `InstructorProfile.themeConfig` Json, audit log), `uploadProfileImage` (MIME/5MB validation, storage upload, theme update)
- **ProfileRenderer:** `src/components/instructor/profile-renderer.tsx` — Dynamic renderer switching on section.type; hero (banner gradient/solid/image, avatar, domains, social icons via ProfileActions), stats (4-card grid: courses, students, rating, experience), bio (bio + experience), courses (CourseCard grid), social (link buttons), testimonials (quote cards with avatar), faq (question/answer expandable list), why_learn (heading + points); theme colors/font via inline styles
- **Editor:** `/dashboard/instructor/profile-customize` — @hello-pangea/dnd DnD reorder, Eye/EyeOff visibility toggles, section addition from ALL 8 types grouped (Content + Custom) with duplicate prevention and descriptions, "Reset to defaults" button, inline bio/experience/domains/socialLinks editing via `updateMyProfile()`, custom section editors (testimonials/FAQ/why_learn), ThemeColorPicker (12 swatches), ThemeFontPicker (4 fonts), ImageUploader (FileReader → base64 → server action), Save/Publish; HTML/JS sanitized server-side via `stripHtml()`
- **Prompt 32 Hero customizer** — `HeroSection` rewritten (brand-safe `HERO_BACKGROUNDS` enum gradient/solid/dots/grid/waves/image via `heroBackgroundStyle()`, `HERO_LAYOUTS` default/centered/split/compact, `HERO_CTA_TARGETS` top_course→`/courses/{topCourse.slug}`/custom→`sanitizeCtaUrl`/none; empty headline/tagline → name/@username); new `HeroEditor` + live-preview panel in the editor (`ProfileRenderer` fed by `getInstructorProfile`, `pointer-events-none`); `SECTION_LAYOUTS` += grid-4/split (stats/bio/testimonials). Hero fields ride in `ProfileSection.data` (JSON, no migration); save-side `sanitizeSection` re-sanitizes (`stripHtml` + `sanitizeCtaUrl`). Sandbox untouched.
- **Public Profile:** `/instructors/[id]` — Uses ProfileRenderer; parses `themeConfig` for sections/theme, falls back to defaults; JSON-LD preserved
- **Data:** `getInstructorProfile` selects + returns `themeConfig`
- **Sidebar:** "Customize Profile" link with Palette icon in INSTRUCTOR_NAV
- **Homepage Editor:** `/dashboard/admin/homepage-editor` — Upgraded from arrow-button reordering to @hello-pangea/dnd drag-and-drop with grip handle; Eye/EyeOff visibility icons
- **Security:** No raw HTML/CSS/JS input; colors from enum, fonts from enum, custom sections store typed JSON only; content limited by Zod max lengths; hero CTA locked to `http(s)|mailto|tel` via `sanitizeCtaUrl`; banner uploads only via `storage` (image/*, ≤8MB)
- **TypeScript:** zero errors; build: 65 routes, zero errors

### Dynamic Forms (Prompt 30 — admin builder + public catch-all, LIVE VERIFIED 2026-08-10)
- **Schema:** `DynamicForm` (title, description, unique `path`, `fields` Json, `status` DRAFT|PUBLISHED, `publishedAt`, `updatedByUserId`) + `DynamicFormResponse` (`answers` Json, cascade delete); migration `20260809193412_dynamic_forms`
- **Validation:** `src/lib/validations/dynamic-forms.ts` — field types `short_text|long_text|email|number|single_select|multi_select|boolean|file` (`boolean` added 2026-08-14; required boolean must equal `true`, error `REQUIRED`/`INVALID_BOOLEAN`), path regex `/^\/[a-z0-9]+(?:-[a-z0-9]+)*$/` (multi-segment), `buildFormAnswerSchema` server rules (TOO_SHORT/TOO_LONG/INVALID_EMAIL/INVALID_NUMBER/BELOW_MIN/ABOVE_MAX/INVALID_OPTION/INVALID_FILE_URL/REQUIRED), file url must be `/api/storage/signed?key=`, ≤50 fields; also exports `nonFileDynamicFormFieldSchema` + `NonFileDynamicFormField` (reused by the instructor intake config)
- **Actions:** `src/actions/dynamic-forms.ts` — admin CRUD + publish/unpublish (audit `form.*`), paged responses, CSV/PDF export; public `submitFormResponse` (rate-limited 10/60s, server-validated); `assertPathAvailable`/`findRouteConflict` (walks `src/app/[locale]`, 60s cache) blocks real routes like `/courses` and duplicate paths
- **Admin UI:** `/dashboard/admin/dynamic-forms` (list + quick-create), `[id]` editor (Title/Path/Description, "Add field" 8-type menu incl. Yes/No, per-field required/placeholder/helper + type config, DnD reorder, publish toggle, "View live"), `[id]/responses` (table + CSV/PDF export, pagination)
- **Public:** `/[...formPath]` catch-all (DRAFT → 404), `DynamicFormRenderer` client renderer (validation + server-error translation via `forms` i18n namespace), `POST /api/forms/upload` (extension + maxSizeMb server checks, stores `form-files/{id}/{uuid}{ext}`, served via `/api/storage/signed`)
- **Sidebar:** Content & Pages group → "Dynamic Forms" (`admin.sitePages.manage`)
- **Verified:** tsc exit 0, build GREEN; CDP harness `cdp-dynamic-forms.mjs` 12/12 (list, `/courses` conflict → PATH_TAKEN, create → editor, 7 field types, save/publish → PUBLISHED + View live, public render, submit → success, responses 1 row + CSV/PDF, DRAFT created); HTTP draft→404 / published→200 / `/courses`→200; test data cleaned

### Promo Code Purchase Flow (COMPLETE)
- **Schema extended:** `PromoCodePurchase` now has `proposedCode` (instructor's input), `activatedCode` (the code that actually activated, may differ if admin edited), `courseHours` (for audit)
- **Server actions:** `src/actions/promo-purchase.ts` — `calculatePromoPrice` (server-authoritative DB-driven calculation), `createPromoPurchaseRequest` (creates PENDING_APPROVAL with uniqueness check on proposed code), `getMyPromoPurchases` (instructor's list with statuses), `getMyCoursesForPromo` (published courses with computed hours from lesson `videoDurationSec`), `getActiveTiers`
- **Atomic approval:** `approvePromoPurchase` rewritten as single `$transaction` — validates wallet balance, creates PROMO_DISCOUNT ledger entry (wallet debit), creates PromoCode entity (100% PERCENTAGE, maxUses=studentCount, expiresAt from validityTier.months), updates purchase status to APPROVED with `activatedCode`; admin's `editedCode` override supported; rejects if code already taken
- **Instructor UI:** `/dashboard/instructor/promo-codes` (list with status badges), `/dashboard/instructor/promo-codes/new` (form with course selector, student count, validity tier, proposed code input, live server-side price calculator, pricing breakdown display)
- **Admin detail page:** `PromoPurchaseDetail` now shows proposed code with editable admin override field; approve action passes `editedCode`
- **Navigation:** "Promo Codes" link with Tag icon added to INSTRUCTOR_NAV sidebar; "Promo Codes" button in instructor dashboard hero banner; "Create Promo Code" link in Quick Actions
- TypeScript: zero errors; build: 67 routes (was 65), zero errors

### Base Volunteer Dashboard (COMPLETE)
- **Routing audit:** `ROLE_PRIORITY["VOLUNTEER"]` = `/dashboard/volunteer` confirmed; plain VOLUNTEER role reaches the route correctly
- **Server actions:** `getMyCommitteeInfo` (committee with head/vice-head names, member/task counts), `getVolunteerCommitteeActivity` (recent task creations + points ledger entries in volunteer's committee)
- **Dashboard rewrite:** `/dashboard/volunteer/page.tsx` — hero banner, 4 stat cards, Kanban board (TO_DO / IN_PROGRESS / DONE columns with color-coded cards), task cards with inline status transitions + expandable submission URL/notes form, points summary with recent ledger, committee info card (head/vice-head), available unassigned tasks section, committee activity feed, volunteer certificates placeholder, ambassador program placeholder
- **Key design:** Only assigned tasks are actionable (matches `updateTaskStatus` auth); unassigned tasks shown as "available" with guidance to ask head for assignment; certificates + ambassador are empty-state placeholders for Prompt 11 integration
- TypeScript: zero errors; build: 67 routes, zero errors

### Leadership Dashboard — Server Actions (SHIPPED)
- **Prisma schema additions:** `AmbassadorMetricType` enum, `AmbassadorProfile` model (volunteerProfileId+userId+institutionName), `AmbassadorTarget` model (ambassadorId+metricType+targetNumber+currentValue+deadline+label), `VolunteerCertificate` model (userId+volunteerProfileId+committeeId+issuedByUserId+verificationCode+title+message+pdfUrl)
- **Validation:** `src/lib/validations/leadership.ts` — 7 Zod schemas: registerVolunteerSchema, createAmbassadorSchema, setAmbassadorTargetSchema, updateAmbassadorTargetProgressSchema, issueVolunteerCertificateSchema, addCommitteeMemberSchema, removeCommitteeMemberSchema
- **Authorization:** `src/lib/authorization.ts` — 5 new actions: `committee.member.add`, `volunteer.register`, `ambassador.manage`, `volunteer.certificate.issue` with role mappings
- **Server actions:** `src/actions/leadership.ts` — 14 actions:
  - **Volunteer registration:** `registerVolunteer` creates User + Account (credential provider) with temp password; `addCommitteeMember`/`removeCommitteeMemberAction` manage membership on existing users
  - **Task Kanban:** `createLeadershipTask` with assigned-user notification; `updateTaskKanban` for drag-and-drop status changes
  - **Dashboard:** `getLeadershipDashboardSummary` returns committees, tasks, members, ambassadors scoped by role
  - **Points:** `awardPointsForTask` atomically creates PointsLedgerEntry and updates balance
  - **Ambassadors:** `getAmbassadors`, `createAmbassador`, `setAmbassadorTarget`, `updateAmbassadorProgress` — HoV-only creation; targets with enum+optional-custom metric
  - **Certificates:** `issueVolunteerCertificate` (unique verification code, PDF-ready), `getVolunteerCertificates`, `getAllLeadershipCertificates`
- **Scope enforcement:** All actions use `isCommitteeLeader()` — COMMITTEE_HEAD/VICE_HEAD scoped to own committee, HEAD_OF_VOLUNTEERS scoped globally
- **Password hashing:** Uses `@better-auth/utils/password` hashPassword with Node.js scrypt for invite-flow credential creation
- Build: zero errors

### Leadership Dashboard — Full UI (SHIPPED)
- **Route:** `/dashboard/volunteer/leadership/page.tsx` — 5-tab "use client" dashboard:
  - **Overview tab:** Committee cards with head/vice-head, task breakdown by status (To Do / In Progress / Done), member count, ambassador count; recent 10-task activity feed
  - **Members tab:** Inline volunteer registration form (name + email + committee select, returns temp password in green success panel), members table (name, email, points, ambassador status, join date)
  - **Tasks tab:** Create-task form (title, description, point value, committee, assignee), 3-column Kanban board with inline TO_DO→IN_PROGRESS→DONE→TO_DO cycle buttons, card details (assignee, committee, points)
  - **Ambassadors tab:** Assign-ambassador form (select volunteer + institution name), ambassador cards with target progress bars, target-setting modal (metric type, custom metric name, target number, label, deadline)
  - **Certificates tab:** Issue-certificate form (select volunteer + title + message), issued certificates table (volunteer, title, committee, issuer, verification code, date)
  - Committee filter dropdown (all committees or specific) for HoV cross-committee view
  - Hero banner, 4 stat cards (Members/Tasks/Points/Ambassadors), tab navigation
- **Sidebar:** `src/components/layout/sidebar.tsx` — Added "Leadership" link with Users icon for COMMITTEE_HEAD/COMMITTEE_VICE_HEAD/HEAD_OF_VOLUNTEERS; added `HEAD_OF_VOLUNTEERS` to visibility check
- 2026-07-31: `ADMIN_NAV`/`INSTRUCTOR_NAV`/`VOLUNTEER_NAV` item maps now filter by `item.roles` (`hasRole`), so SUPER_ADMIN-only links (Settings, Audit Log) and INSTRUCTOR-only links no longer render for lesser roles (cosmetic; server guards unchanged)
- 2026-07-31 (dashboard access + profile pages): Full role/dashboard access audit + profile-page fixes:
  - **Access matrix verified live (dev + prod)**: every account lands only in its own dashboard scope; all cross-scope direct URLs (admin/instructor/volunteer/super-admin) deny server-side via layout guards and redirect to the account's own dashboard. Middleware (`proxy.ts`) remains session-presence-only; layout guards are the authoritative role enforcement layer (decision: keep, no per-request DB lookups in middleware).
  - **Role data cleanup**: demo `student@lnkademy.com` returned to `STUDENT + ADMIN` (test-granted `INSTRUCTOR` revoked, audited `role.revoke`); it was the source of the "student account seeing Instructor+Admin scopes" report (multi-role is a designed feature — workspace switcher / `ROLE_PRIORITY`).
  - **`/u/[username]` 404 fixed**: `completeSignUp` now auto-creates `PublicProfile` (bio `""`, `visible true`); all 7 existing users backfilled. Every account's header Profile link now resolves (previously 404 when `PublicProfile` was only created lazily on first profile edit).
  - **`/instructors/[id]` owner 500 fixed**: `ProfileActions` no longer calls better-auth `useSession()` (which crashed in the Turbopack SSR bundle with `Cannot read properties of null (reading 'useRef')` in `better-auth/react` `react-store`); `isOwner` is now passed as a prop from the server pages. Fixed in dev + production.
- 2026-08-01 (3 Admin symptoms live verification + profile-edit routing bug):
  - **STEP 0 inventory (complete)**: single canonical dashboard tree `src/app/[locale]/(dashboard)/dashboard/**`; no misplaced/duplicate/orphaned dashboard code; the three Admin features (unified approval queue `/dashboard/admin/approval-queue` [+`[type]/[id]` details], admin profile, course review/publish under `/dashboard/admin/courses`) all correctly Admin-scoped with verified guards and links.
  - **Approval actions & course review queue verified live end-to-end** (were previously unverifiable — all queues empty): seeded pending top-up → approved → wallet 150→650 + ledger `TOP_UP +500 balanceAfter 650` + `topup_approved` notification; PENDING_REVIEW course → published → `PUBLISHED` + `publishedAt` + audit `course.publish`; pending instructor application → approved → INSTRUCTOR role granted (GLOBAL) + `InstructorProfile` auto-created + notification + audit.
  - **BUG-C fixed (profile-edit routing)**: `updateMyProfile` instructor-first if/else wrote student edits to an orphaned `InstructorProfile` (student@lnkademy.com still holds the row after its INSTRUCTOR role was revoked 2026-07-31). `updateProfileSchema` now takes optional `profileType` ("student"|"instructor"); `updateMyProfile`/`getMyProfile` route by it (legacy heuristic retained when omitted); `profile-actions.tsx` passes it from the modal. Live-verified: student edit writes `PublicProfile.bio`; instructor legacy path still writes `InstructorProfile.bio`.
- Build: zero errors (68 routes)
- 2026-08-01 (3rd) **Admin identity isolation + Super-Admin admin creation flow**:
  - **Part A diagnosis (conclusive)**: ADMIN and SUPER_ADMIN are distinct `RoleAssignment` grants with separate `can()` sets; `SUPER_ADMIN_ONLY_ACTIONS` (`admin.audit.view`, `superadmin.reports.generate`, `superadmin.analytics.view`) confirmed SUPER_ADMIN-only in `ACTION_ROLE_MAP`; DB audit showed zero plain-ADMIN accounts exist — only `admin@` = SUPER_ADMIN.
  - **`AdminPageGrant` schema**: per-user per-page grants (`@@unique([userId, page])`, cascade on user, set-null on granter); migration `20260801000100_add_admin_page_grants` (applied via `db push` non-destructively; recorded in `_prisma_migrations`).
  - **`src/lib/permissions.ts`**: `ADMIN_PAGES` (16 sections), `SUPER_ADMIN_ONLY_ACTIONS`, `isSuperAdmin`, `canAdminPage`; `getMyAdminPageGrants` in `src/actions/auth.ts`; `usePermission` extended.
  - **`src/actions/super-admin.ts`**: `searchUsers`, `inviteAdmin` (temp-password via `@better-auth/utils/password`, audit `superadmin.admin.invite`), `updateAdminPageGrants` (transactional replace + audit), `getAdminPageGrants`, `listDemoAccounts` (metadata only; passwords come from `DEMO_ACCOUNT_PASSWORD` in dev tooling), `promoteToAdmin(userId, pages)`, `listAdmins` with `pages`.
  - **UI**: grant-aware sidebar admin nav, `AdminRouteGuard` client guard in `dashboard/admin/layout.tsx`, 3-tab `admin-management` (Admins / Add Admin / Demo Accounts), demo box removed from sign-in page.
  - **Fixed**: `student@lnkademy.com` password had been rotated (sign-in failed) — reset to the configured `DEMO_ACCOUNT_PASSWORD` via psql with a fresh hash, verified MATCH + live sign-in.
  - **Verified live**: 13/13 verify suite PASS (plain ADMIN blocked from `can(admin.audit.view)`, un-granted pages, superadmin pages); new ADMIN signs in with temp password and reaches granted page; student blocked from admin; sign-in demo box markup gone. **Final regression** (real plain-ADMIN `reg-admin@`): action-level 28/28 — all 7 SUPER_ADMIN-only actions `can()=false` for plain ADMIN / `true` for SUPER_ADMIN, `canAdminPage` honored, ADMIN capabilities preserved, AuditLog rows confirmed; route-level — plain ADMIN redirected off all 8 `/dashboard/super-admin/*` routes → `/dashboard/admin/*`. `tsc` clean, `CI=1 next build` green (154 pages).


### Role→Route Mapping Consolidation (COMPLETE)
- **Root cause:** Four independent copies of role→route logic (`dashboard/page.tsx`, `workspace-switcher.tsx`, `sidebar.tsx`, `header.tsx`) — each hardcoded with different role subsets. Every time a new role was added to the system, at most one or two of the four were updated, causing wrong redirects or missing workspace entries.
- **Fix:** Created `src/lib/routes.ts` as the single source of truth for:
  - `ROLE_PRIORITY` — every role from the `Role` type mapped to its correct dashboard route
  - `ROLE_PRIORITY_ORDERED` — priority-sorted array (SUPER_ADMIN highest, STUDENT lowest) for deterministic multi-role redirect
  - `getDashboardRoute(roles)` — helper that returns the highest-priority route from a set of roles
  - `ADMIN_ROLES`, `INSTRUCTOR_ROLES`, `VOLUNTEER_ROLES`, `LEADERSHIP_ROLES` — role group constants used by sidebar section gates
  - `WORKSPACES` — workspace definitions consumed by the Workspace Switcher
- **Bugs fixed:**
  - SUPER_ADMIN now redirects to `/dashboard/super-admin` (was `/dashboard/admin`)
  - HEAD_OF_VOLUNTEERS now redirects to `/dashboard/volunteer/leadership` (was `/dashboard/volunteer`)
  - COMMITTEE_HEAD now redirects to `/dashboard/volunteer/leadership` (was `/dashboard/volunteer`)
  - COMMITTEE_VICE_HEAD now redirects to `/dashboard/volunteer/leadership` (was `/dashboard/volunteer`)
  - AFFILIATE and INSTRUCTOR_ASSOCIATE now have explicit entries (→ `/dashboard`, student fallback) instead of silently falling through
  - Workspace Switcher now has separate "Leadership" and "Super Admin" workspaces (were lumped into Volunteer/Admin)
  - Sidebar section gates now use shared role group constants from `@/lib/routes`
- **Consumers updated:**
  1. `src/app/dashboard/page.tsx` — uses `getDashboardRoute()` from shared source
  2. `src/components/layout/workspace-switcher.tsx` — imports `WORKSPACES` from shared source
  3. `src/components/layout/sidebar.tsx` — section gates use shared `ADMIN_ROLES`, `INSTRUCTOR_ROLES`, `VOLUNTEER_ROLES`
  4. `src/components/layout/header.tsx` — volunteer check uses shared `VOLUNTEER_ROLES`

### Known Gaps — External Dependencies (Require Real Service/Account)
- **Real email delivery not yet wired** — `NotificationTransport` interface is clean and swappable; a single `EmailNotificationTransport` class (e.g. Resend/SendGrid) is needed + `SENDGRID_API_KEY` or `RESEND_API_KEY` env var. See `PRODUCTION_READINESS.md` for wiring instructions. ConsoleLogTransport for dev.
- **Real video CDN/DRM not yet implemented** — `StorageProvider` interface is clean and swappable; an `S3StorageProvider` class (e.g. AWS S3 + CloudFront) is needed + `AWS_*` env vars. Local filesystem for dev. See `PRODUCTION_READINESS.md`.
- **Real AI backend not yet implemented** — AI assistant panel has a polished frontend shell with static "coming soon" response. Wiring a real LLM backend requires replacing the `handleSend` function in `src/components/learning/ai-assistant-panel.tsx` with an API call to a model provider. The data model and course context are already available for prompt construction.

### Known Gaps — Feature Incomplete (No External Service Required)
- **No demo account with a pure AFFILIATE or INSTRUCTOR_ASSOCIATE role** — the `/dashboard` fallback landing for these roles is code-verified via `ROLE_PRIORITY` but not live-clicked by a real account (there is no such demo user; `test3@test.com` used to carry INSTRUCTOR_ASSOCIATE but is now VOLUNTEER). Create one if live verification is ever needed.
- **Phase 13 (i18n) COMPLETE as of 2026-07-31** — previously marked "NOT IMPLEMENTED" (stale since the i18n skeleton phase, which predated the full `src/app/[locale]/` migration). Infrastructure was already in place: `next-intl/plugin` in `next.config.ts`, `src/i18n/{routing,request,navigation}.ts` (`locales: ["en","ar"]`, `defaultLocale: "en"`, `localePrefix: "as-needed"`), full `src/app/[locale]/` route tree with `generateStaticParams`, `NextIntlClientProvider` + `dir="rtl"` for ar in `[locale]/layout.tsx`, and 1200+ keys in `messages/{en,ar}/common.json`. The 2026-07-31 completion pass closed the en↔ar key-parity gaps (missing `dashboard.instructor.*` in ar; ar-only keys back-ported to en) so every key resolves in both locales (verified by script).
- **No dedicated dashboard for AFFILIATE** — users with only the AFFILIATE role fall back to the Student dashboard (`/dashboard`). An Affiliate-specific dashboard (tracking referrals, commissions, payouts) has not been built.
- **No dedicated dashboard for INSTRUCTOR_ASSOCIATE** — users with only the INSTRUCTOR_ASSOCIATE role fall back to the Student dashboard (`/dashboard`). They share some instructor pages (course builder for assigned courses) but have no dedicated overview page.

---

## Instructor Badge System

### Data Model
- **`InstructorBadge`** (`key @unique`, `title`, `description`, `metric` ∈ `BadgeMetric`, `threshold Float`, `points Int`, `icon`, `enabled`, `sortOrder`) — DB-driven, admin-managed criteria (index `[enabled,sortOrder]`)
- **`InstructorBadgeAward`** (`instructorId`→User cascade, `badgeId`→InstructorBadge cascade, `metricValue`, `awardedAt`, `@@unique([instructorId,badgeId])`, indexes `[instructorId]`+`[badgeId]`) — idempotent ledger-style award
- **`RecommendationScore.instructorStanding`** `Float @default(0)` — persisted badge standing per student-course candidate
- **`PlatformSetting` `instructor_badge_weight`** (default `0.05`, admin-tunable 0–0.5)
- **`User.badgeAwards`** relation (`@relation("BadgeAwardInstructor")`)

### Metrics (seed)
| Metric | Badge | Points | Threshold |
|---|---|---|---|
| `first_published` | First Published Course | 5 | ≥1 published course |
| `published_author` | Published Author | 15 | ≥5 published courses |
| `students_100` | 100 Students Taught | 15 | ≥100 students |
| `students_500` | 500 Students Taught | 25 | ≥500 students |
| `top_rated` | Top-Rated Instructor | 15 | avg rating ≥4.5 |
| `community_trusted` | Community Trusted | 15 | ≥20 reviews |
| `certified_completions` | Certified Completions | 10 | ≥10 certificates |

### Tier Titles (by total points)
80 → Master Instructor · 50 → Expert Instructor · 25 → Established Instructor · 10 → Rising Instructor

### Flow
1. Admin manages badge criteria in `/dashboard/admin/badges` (CRUD, toggle, recompute-all, weight) — all audit-logged (`admin.badges.manage`)
2. Real events auto-trigger `recomputeInstructorBadges` (fire-and-forget): publish, enrollment (free/promo/paid), certificate issued, course review submitted (new `submitCourseReview` action, also recomputes course averageRating)
3. Engine computes live metric values (distinct `Enrollment.userId` for student counts), upserts awards under `@@unique([instructorId,badgeId])`, emits `badge_earned` Notification
4. Ranking: Phase 11 composite = `(1-w)*classic + w*standing`, `w = getInstructorBadgeWeight()`; homepage best-instructors rail tiebreaks `totalStudents` then `badgePoints`
5. Instructor dashboard: `getMyBadgeStanding` action → "Instructor Badges" card (tier chip, points→max bar, next-tier hint, earned dates + live value/threshold progress for unearned)
6. Rendering: hero tier chip + BadgesSection grid on public profile (layout section type `badges`), Award chip on homepage/catalog/course cards

### Verification (2026-08-03 3rd, live)
Auto-award PASS (5★ review → `top_rated` without manual action); A/B PASS (badged vs plain instructor, all else equal — rail 1 vs 4, composite diff 0.0025); SSR PASS (tier + points + earned/unearned grid). `tsc` exit 0, `CI=1 next build` green.

---

## Instructor Advertising System (Prompt 8, COMPLETE 2026-08-03 4th)

### Data Model
- **`AdvertisingPlan`** — admin-CRUD pricing catalog: `name`, `description?`, `adType` ∈ `AdvertisingAdType {TOP_PLACEMENT, EMAIL_BLAST, BOTH}`, `durationDays Int`, `price Float`, `isActive`, `sortOrder`, `purchases` (delete blocked while referenced)
- **`AdvertisingPurchase`** — `instructorId`→User cascade, `planId`→Plan Restrict, `courseId`→Course Restrict, price snapshot (display only), `status` ∈ `AdvertisingPurchaseStatus {PENDING_APPROVAL, APPROVED, REJECTED, EXPIRED}`, `startDate?/endDate?`, `targetingSegment?` (JSON segment, Prompt 12 hook), `blastDispatchedAt?`, `reviewedByUserId?`, `rejectionReason?`, `reviewedAt?`
- **`WalletLedgerType.ADVERTISING`** — ledger entry created on approve (wallet debit)
- Indexes: `[status]`, `[instructorId]`, `[planId]`, `[courseId]`

### Flows
1. Instructor browses `/dashboard/instructor/advertising` (status list) → `/advertising/new`: selects published course, ad type (segmented cards), plan (adType-filtered), category for EMAIL_BLAST/BOTH; `createAdvertisingPurchaseRequest` creates PENDING_APPROVAL — **no debit** — price snapshot stored for display, rate-limited (`advertisingPurchase` 5/60s)
2. Admin approves in approval queue (`/dashboard/admin/approval-queue` or `/advertising-purchases`): atomic `$transaction` — re-reads **CURRENT** plan price (never the snapshot), validates balance, creates ADVERTISING ledger debit, updates wallet, creates `SponsoredPlacement` (`sponsored`, `startDate=now`, `endDate=now+durationDays`), purchase → APPROVED, notification + audit + blast job enqueue. Rate-limited (`adminAdvertising` via ADMIN_ACTION)
3. Reject: sets REJECTED + reason + reviewedAt, notification + audit — **never touches wallet**
4. Expiry (background hygiene): `advertising-expiry` worker (15-min interval, boots via instrumentation) sweeps APPROVED with `endDate<now` → EXPIRED + notification + audit; the Sponsored rail query filters by `startDate<=now && endDate>=now` independently, so rails clear on time regardless of job state
5. EMAIL_BLAST (Prompt 12 forward): on approve, worker `advertising-blast` resolves segment via `resolveSegmentUserIds` (ACTIVE students in PUBLISHED category courses) → in-app `advertising_blast_sent` notifications via existing transport, sets `blastDispatchedAt`
6. Display: homepage Sponsored rail (Megaphone + Ad label) renders only live-date placements; calculator (`getAdvertisingPlanData`) reflects admin edits immediately

### Files
- Actions: `src/actions/advertising.ts` (instructor + admin), `src/actions/admin.ts` (queue integration)
- Services: `src/lib/services/advertising-segments.ts`, `src/lib/services/advertising-expiry.ts`
- Jobs: `src/lib/jobs/advertising-blast.ts`, `src/lib/jobs/advertising-expiry.ts`; queue defs in `src/lib/queue.ts`
- Rate limits: `src/lib/rate-limit.ts` (`ADVERTISING_PURCHASE`, ADMIN_ACTION reuse, `resetRateLimitKey`)
- Validations: `src/lib/validations/advertising.ts`
- UI: admin `advertising-plans` + `advertising-purchases`, approval-queue `[type]/[id]` `AdvertisingPurchaseDetail` + "Approve & Activate"; instructor `advertising` + `advertising/new`
- Verification suite (kept): `src/actions/verify-advertising.ts`, `dev/phase8c-verify` (instructor), `dev/phase8d-verify` (admin)

### Verification (2026-08-03 4th, live)
3 sessions 16/16 PASS. Phase 1 (instructor) 6/6 — calculator prices, PENDING_APPROVAL no-debit, segment serialization, guards. Phase 2 (admin) 7/7 — plan edit 100→120 reflected immediately; approve debits CURRENT 120 (not snapshot) + ADVERTISING ledger + SponsoredPlacement 7-day window + wallet/ledger invariant; EMAIL_BLAST blast dispatched; reject leaves wallet untouched + no ledger/placement; double-approve CONFLICT; expiry → EXPIRED + notification/audit, rail filters by dates; insufficient-balance guard. Phase 3 (instructor) 3/3 — calculator shows 120, statuses APPROVED(2)/REJECTED(1) ISO-serialized, courses surfaced. Homepage sponsored rail rendered live (persisted `en` layout incl. `sponsored`). `tsc` exit 0, `CI=1 next build` green (170 pages).
**Known inconsistency (documented, not altered):** Phase 5c `purchaseSponsoredPlacement` auto-activates on debit (pre-Q1); new advertising flow requires admin approval (Q1). Both coexist and feed the same Sponsored rail.

---

## Sandboxed Custom HTML/CSS Blocks (Prompt 9, COMPLETE 2026-08-03 5th)

### Security model (defense in depth — each layer neutralizes injection alone)
1. **Server-side sanitizer** (`src/lib/sanitize/custom-html.ts`) — `sanitizeCustomHtml` via isomorphic-dompurify (existing dep, no new packages): `FORBID_TAGS` `script/iframe/object/embed/form/style/svg/video`; `FORBID_ATTR` `srcdoc/sandbox/formaction`; hooks strip non-allowlisted `src` and any CSS `url()`; `sanitizeCss` strips `@import`/`-moz-binding`/`behavior`/`expression`/`javascript:` and rewrites disallowed `url()`→`none`. Runs on **save** (`saveProfileLayout`) and **again on render**.
2. **Strict sandboxed iframe** (`src/components/instructor/custom-html-sandbox.tsx`) — `<iframe sandbox="" srcDoc referrerPolicy="no-referrer">` with **no `allow-scripts`** (v1 is script-free by design) + scoped CSP in the srcdoc: `default-src 'none'; style-src 'unsafe-inline'; img-src 'self' data: <origin>; connect-src 'none'; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'`.
3. **Independent image policy** — both layers enforce storage-only images: only `#`, `data:image/`, and the `SITE_ORIGIN` `/api/storage/signed` source are allowed.

### Schema (existing `themeConfig` JSON — no migration)
- `custom_html` added to `ALLOWED_SECTION_TYPES` (existing registry); `profileSectionSchema` + optional `layout` ∈ `SECTION_LAYOUTS = ["default","grid-2","grid-3","centered"]`; `customHtmlSchema` = `html` (≤30k) + `css` (≤30k) + `height` (100–2000, default 400); `ALLOWED_COLORS` 12→20.

### Files
- Sanitizer: `src/lib/sanitize/custom-html.ts` (sanitizer + CSS sanitizer + srcdoc/CSP builder + size constants)
- Validation: `src/lib/validations/profile-layout.ts` (`customHtmlSchema`, `SECTION_LAYOUTS`, expanded colors, `layout` field)
- Action: `src/actions/instructor-profile-layout.ts` (sanitize on save)
- Render: `src/components/instructor/custom-html-sandbox.tsx` (client iframe) + `src/components/instructor/profile-renderer.tsx` (`CustomHtmlSection` re-sanitizes, renders `section.title` + `section.layout` — also FIX 1)
- Storage route (FIX 3): `src/app/api/storage/signed/route.ts` — `validateSignedUrl` token check, path resolved under `storage/`, image-only MIME allowlist (`.svg` → 415), CSP `default-src 'none'; sandbox` + cache headers
- Editor: `[locale]/(dashboard)/dashboard/instructor/profile-customize/page.tsx` — `CustomHtmlEditor` (blank/award-badges/contact-card/feature-grid templates, height, HTML+CSS left / live sandboxed preview right + refresh), layout pickers
- Actions fix (FIX 2): `src/actions/profile.ts` — empty social links filtered pre-validation
- Validations fix (FIX 4): `storageImageUrlSchema` for `profileThemeSchema` image URLs

### Verification (2026-08-03 5th, live)
- Pipeline audit: reorder + color + testimonial save → correctly rendered public page; renamed section titles appear; bio/social save succeeds (empty socials no longer abort); image URLs render after upload.
- Security DoD in headless Chrome: **sanitizer alone** strips script/on*/javascript:/iframe/object/embed/form/svg + exfil `url()`; **sandbox alone** (raw unsanitized attack srcdoc) blocks script exec, cookie read/write, localStorage, parent-origin access/navigation — zero probe hits vs working static control probe; site isolation intact; public page renders sandboxed iframe + `text-center`/`grid-2` layouts in-browser.
- `tsc` exit 0; `CI=1 next build` GREEN. Demo instructor restored to clean default config.
- **FLAGGED (future, NOT implemented)**: full script-execution support would need `allow-scripts` + subdomain/`document.domain` isolation — separate larger security review.

---

## SitePage CMS + Footer Management + Newsletter (Prompt 10, COMPLETE 2026-08-03 6th)

### Data model (Prisma)
- `SitePageStatus {DRAFT, PUBLISHED}`; `SitePage` (`@@unique([locale, slug])`, Json `blocks`, `seoTitle`/`seoDescription`, `publishedAt`, `createdBy`/`updatedBy` → User `sitePagesUpdated`), `SiteFooterConfig` (`@@unique([locale])`, Json `groups`), `NewsletterSubscriber` (unique `email`, `unsubscribeToken` uuid, `unsubscribedAt`) — applied via `prisma db push` + `generate`.

### Site pages (per-locale, block-based)
- Blocks: discriminated union of 5 types — `heading`/`paragraph`/`image`/`list`/`cta` (no raw HTML per Q&A). ≤50 blocks, slug `^[a-z0-9]+(?:-[a-z0-9]+)*$`, auto-dedup `-2` on slug collision.
- Public route `src/app/[locale]/(public)/page/[slug]/page.tsx` → `getPublishedSitePage` (status-filtered; `status` field stripped from `PublishedSitePage`); metadata from `seoTitle`/`seoDescription`; drafts → `notFound()`. Rendered via `src/components/site/blocks-renderer.tsx`. Sitemap appends `/`{locale}`/page/{slug}` (0.5, weekly).
- Admin: `dashboard/admin/site-pages` (en/ar locale tabs, search, create, publish toggle, delete) + `site-pages/[id]` drag-drop block editor (`@hello-pangea/dnd`). Guards: `admin.sitePages.manage`, `SLUG_TAKEN` on update; audit-logged; `RATE_LIMITS.ADMIN_ACTION`.

### Footer management
- `saveSiteFooter(locale, groups)` (≤8 groups, ≤30 links) persists `SiteFooterConfig`; public `getSiteFooter` returns config when present, else `null` → footer component falls back to translated defaults; "Use defaults" = save `groups: []`.

### Newsletter (single opt-in)
- `subscribeNewsletter` → `subscribed` / `already_subscribed` (idempotent) / `reactivated`; `unsubscribeNewsletter(token)`; admin `listNewsletterSubscribers` (pagination, name/email search, active-only filter, stats) + delete. Rate-limited `NEWSLETTER_SUBSCRIBE` 5/60s. Email transport wired in Prompt 11 (`ResendTransport` behind `RESEND_API_KEY`, ConsoleLog fallback).

### i18n
- `nav.sitePages`/`nav.footerEditor`/`nav.newsletter` + `newsletter` namespace in `messages/{en,ar}/common.json`; parity 1399/1399 both directions.

### Bug fixed — newsletter rate-limit 500
- `checkRateLimit` called `limiter.consume` before the module-level Redis (`lazyConnect: true`, fire-and-forget `connect()`) finished connecting → `Stream isn't writeable` → treated as a rate-limit denial (`RATE_LIMITED` + 60s wait) on the very first subscribe. Fix: idempotent `ensureRedisConnected()` (cached connect promise) awaited inside `checkRateLimit`/`resetRateLimitKey`; also fixed a latent `retryAfter` ReferenceError in the catch fallback (now returns `retryAfterMs`).

### Verification (2026-08-03 6th, live, admin session)
- Suite `src/actions/verify-site-cms.ts` via `GET /api/dev-verify-site-cms` → **11/11 PASS**: newsletter subscribe / duplicate idempotent / unsubscribe+reactivate; create page / draft not public / slug dedup `-2` / publish + public read (blocks=2, seoTitle honored, status stripped) / SLUG_TAKEN guard / footer save + roundtrip / unknown-locale fallback `null` / cleanup.
- `tsc` exit 0; `CI=1 next build` GREEN. Temp debug route removed.

---

## Email Broadcast Campaigns (Prompt 11, COMPLETE 2026-08-04 7th)

### Data model (Prisma)
- `EmailCampaignStatus {QUEUED, PROCESSING, SENT, PARTIAL, FAILED}`; `EmailCampaign` (subject, Json `bodyBlocks`, Json `segment`, status, `recipientCount`/`failedCount`, `queuedAt`/`startedAt`/`sentAt`, `createdBy` → User) — applied via `prisma db push` + `generate`.

### Transport (Q6 abstraction now production-wired)
- `src/lib/services/transports/resend-transport.ts`: `ResendTransport implements NotificationTransport` (`new Resend(RESEND_API_KEY)`, `EMAIL_FROM` env, throws on `result.error`).
- `src/instrumentation.ts` wires `setNotificationTransport(new ResendTransport())` only when `RESEND_API_KEY` is set **and** `EMAIL_FROM` does not contain `onboarding@resend.dev` (Resend sandbox rejects all recipients except the owner — the 2026-08-14 BUG 2 root cause); otherwise ConsoleLog fallback. Starts `@/lib/jobs/email-campaigns`.
- `.env` (gitignored): `RESEND_API_KEY` + `EMAIL_FROM`; key never hardcoded.
- Dev note: Turbopack chunks keep separate module instances of `notification.ts` — a transport override from a route chunk doesn't reach the worker chunk; the worker uses the transport wired at boot.

### Segments (real queries at send time)
- `src/lib/services/email-segments.ts`: `all_users` (excludes newsletter-unsubscribed emails), `newsletter_subscribers` (active only), `course_students` (ACTIVE/COMPLETED enrollment in a course), `category_interest` (reuses `resolveSegmentUserIds`), `ml_recommended` (RecommendationScore `compositeScore >= 0.3`). `resolveEmailSegmentRecipients` + `countEmailSegmentRecipients`.
- `src/lib/validations/email-campaigns.ts`: `emailSegmentSchema` discriminatedUnion + `emailCampaignSchema` (subject ≤200, blocks reuse `sitePageBlockSchema`, ≤50).

### Dispatch pipeline
- `src/lib/services/email-html.ts` → `renderEmailHtml(subject, blocks)`: table-based HTML, all text escaped.
- `src/lib/queue.ts`: `email-campaign` queue + `enqueueEmailCampaign` (deduped `campaign-<id>`).
- `src/lib/jobs/email-campaigns.ts`: resolves recipients at send time, renders HTML once, per-recipient `getNotificationTransport().send()` (try/catch → `failedCount`), QUEUED→PROCESSING→SENT/PARTIAL/FAILED, `emailCampaign.dispatch` audit; `failed` handler marks campaign FAILED.
- `src/actions/email-campaigns.ts` (guard `admin.sitePages.manage` + `RATE_LIMITS.ADMIN_ACTION`): options / preview (count only) / create (EMPTY_SEGMENT guard, audit create+queue) / list / detail / segment-recipient preview.

### Admin UI
- `dashboard/admin/newsletter` → Subscribers / Compose tabs; `src/components/admin/email-composer.tsx`: subject, segment selector (course/category pickers), 5-block editor (add/remove/reorder), preview count, send with confirm, campaign-history panel. English-only per admin convention.

### Verification (2026-08-04 7th, live)
- Suite `src/actions/verify-email-campaigns.ts` via `GET /api/dev-verify-email-campaigns` → **8/8 PASS**: schema accept/reject; newsletter segment count; deduped resolution; HTML escape/render; unsubscribe suppression; queue→worker terminal transition (dev: FAILED — Resend rejects sends from unverified `onboarding@resend.dev` sender, worker records failedCount + terminal state); audit trail; cleanup.
- Prompt 10 regression (admin session) **11/11 PASS**; `tsc` exit 0; `CI=1 next build` GREEN.
- Deployment: verify a Resend domain, set `EMAIL_FROM` to an address on it before real sends.

---

## Navbar & Footer Configuration (Prompt 12, COMPLETE 2026-08-04 9th)

### Platform-wide social links (footer bottom bar)
- New `PlatformSetting` JSON key `footerSocialLinks`: `{ links: [{ platform, url }] }`, platforms `facebook|instagram|linkedin|x|youtube|tiktok|whatsapp` (validated in `src/lib/validations/nav-config.ts`, max 20). Absent/empty config → default x/linkedin/facebook.
- `src/components/site/social-icons.tsx` — `SocialIcon` brand SVG path map for all 7 platforms. Footer (`src/components/layout/footer.tsx`) renders `getSocialLinks()` with per-platform aria-labels (i18n `footer.social*`, en+ar; `LinkedIn` key corrected to `socialLinkedIn`).
- Admin UI: "Social Links" card in `/dashboard/admin/footer-editor` (platform select + URL rows, add/remove, dedupe on save).
- Actions `src/actions/nav-config.ts`: public `getSocialLinks`/`getExploreConfig` (schema-safe fallback); admin `saveSocialLinks`/`saveExploreConfig` gated `admin.sitePages.manage` + `RATE_LIMITS.ADMIN_ACTION`, persisted via `setSetting(JSON)`, audit `socialLinks.update`/`navConfig.update`. Constants/setting keys in `src/lib/nav-config.ts`.

### Explore menu curation + visibility
- New `PlatformSetting` JSON key `exploreMenuConfig`: `{ enabled, pinned: [slugs], hidden: [slugs] }`. Additive on the live `getCategories()` list — pinned first (admin order), hidden filtered from the grid and trending strip; `enabled: false` hides Explore entirely.
- Applied in `explore-mega-menu.tsx` (desktop) and `mobile-menu.tsx` (mobile shows a plain "All Courses" link when disabled so the nav never empties).
- New admin page `/dashboard/admin/nav-config` ("Navigation", sidebar + `ADMIN_PAGES` entry, `admin.sitePages.manage`): visibility toggle, pinned list (add/reorder/remove), hidden checkboxes, reset to defaults.

### Header notifications bell
- `src/components/layout/notifications-bell.tsx`: unread-count badge (`getUnreadCount`, 60s polling), dropdown (`getMyNotifications(8)`), per-item mark-read + navigate via `link`, Mark All as Read, relative timestamps (`Intl.RelativeTimeFormat`), RTL-aware (`end-0`), outside-click/Escape close; wired into `header.tsx` before the avatar for signed-in users. Reuses existing notification service/actions — no schema change.

### Main site header consolidation (2026-08-09, Prompt 29)
- **Audit result**: the shared header (`src/components/layout/header.tsx`, mounted for ALL pages via `HeaderClient` dynamic-import in `[locale]/layout.tsx`) was already lean — signed-in: logo / Explore mega-menu (`explore-mega-menu.tsx`) / notifications bell / user menu (Profile/Dashboard/Wallet/Sign out); signed-out: logo / Explore / Sign in / Get started. No workspace switcher or social/marketing items were present; social links live ONLY in the footer. The genuine clutter is the dashboard **sidebar** (34 admin + 14 instructor stacked items) — out of scope for this prompt (user chose "Header cleanup").
- **Dead code removed** (all confirmed orphaned): deleted `src/components/layout/workspace-switcher.tsx`; removed `WORKSPACES` + `WorkspaceDef` from `src/lib/routes.ts`; removed `useUserRoles` from `src/lib/hooks.ts` (its only consumer). History sections above that mention `workspace-switcher.tsx` (e.g. the Phase-1 component list and the role→route consolidation note) describe the pre-removal state; the switcher's only remaining live presence is `nav.student/instructor/volunteer/leadership/admin` label keys, still used by `sidebar.tsx`.
- **User-menu a11y parity with the Explore mega-menu standard** (`header.tsx`): trigger now `aria-expanded` + `aria-haspopup="menu"`; panel `role="menu"` + `aria-label={t("nav.account")}`; items `role="menuitem"`; Escape closes AND refocuses the trigger; chevron `rotate-180` when open (matches mega-menu/mobile-menu convention, RTL-safe). Added `nav.account` en "Account" / ar "الحساب".
- **Verified 41/41** (CDP harness `cdp-header-29.mjs`, `/tmp/opencode/`): desktop signed-out (header 65px incl 1px border, logo, sign-in/get-started, no bell/user-menu, Explore open/close + Escape refocus + `aria-haspopup`, link coverage `/courses` + `category=` + auth + `/`), mobile 390px (hamburger, Explore hidden below md, no overflow, menu focus trap + scroll lock + Escape restore), signed-in instructor (bell + user menu, `aria-expanded` toggle, rotated chevron, Profile `/instructors/{id}` + `/dashboard` + `/dashboard/wallet` + Sign Out, Escape refocus, notifications panel), RTL `/ar` (`dir=rtl`, no overflow, mega panel within viewport). tsc exit 0; `CI=1 next build` GREEN 221/221; i18n parity 1999 = 1999.

### i18n
- `nav.navConfig`, `footer.socialX/Instagram/YouTube/Tiktok/Whatsapp`, `notifications.loading`/`viewAll` added en+ar; parity verified (no key drift).

### Verification (2026-08-04 9th)
- `tsc` exit 0; `CI=1 next build` GREEN (`/[locale]/dashboard/admin/nav-config` compiled).
- Live DB round-trip (set→read→restore) for both JSON keys via tsx; footer renders defaults with correct aria-labels (en + ar) on live homepage; admin routes unauthenticated → 307 `/sign-in`.

---

## Dashboard sidebar re-architecture — grouped collapsible nav + universal mobile drawer (Prompt 31, COMPLETE 2026-08-09)

### `src/components/layout/sidebar.tsx` (rewritten)
- Grouped collapsible (accordion) sections, core routes stay top-level. Home always on top (`/dashboard`). Per role:
  - **Student**: `STUDENT_NAV` (dashboard / enrollments / notifications) top-level + `STUDENT_GROUPS` — Account (wallet, certificates), Learning (studyReminders, goalsAndStreaks).
  - **Instructor**: `INSTRUCTOR_NAV` (instructorHome, instructorHub *highlighted*, myCourses, analytics, earnings) + groups.hub (partnerServices, resourceLibrary, myServiceRequests) + groups.tools (newCourse, assistants, promoCodes, referral, advertising, customizeProfile).
  - **Volunteer**: unchanged flat 5 (volunteerHome, profile, leadership, tasks, points).
  - **Admin**: `ADMIN_NAV` core (adminHome, approvalQueue, analytics, reports) + 6 groups — management, finance, catalog, content, hub (8), system (auditLog, settings). 39 admin destinations + Home; nothing removed.
- Toggles are `button[aria-expanded]`; groups default **collapsed**, auto-open only when they contain the active route; chevron `rotate-180` when open; real CSS transitions (`tailwindcss-animate` NOT installed).
- Filtering: `roleVisible` (via `usePermission().roles`) for student/instructor/volunteer items; `adminVisible` = `can(action)` + `SUPER_ADMIN_ONLY_ACTIONS` + `canAdminPage` for admin items. Student section shows for everyone (implicit priming).
- **Active-match fixes**: `SECTION_HOME_HREFS` Set (`/dashboard`, `/dashboard/instructor`, `/dashboard/volunteer`, `/dashboard/admin`) → exact-equality matching for section homes; everything else `pathname === href || pathname.startsWith(href + "/")`. Kills two real bugs: `/admin/users` used to highlight Admin Home (`startsWith` without trailing slash), and `/admin/instructor-hub-policy` used to highlight `/admin/instructor-hub`.

### `src/components/layout/dashboard-shell.tsx` (new — used by all four role layouts)
- Desktop `aside`: `hidden lg:block w-64 shrink-0 bg-surface border-e sticky top-16 max-h-[calc(100vh-4rem)] overflow-y-auto` + `Sidebar`.
- Mobile column: hamburger header `lg:hidden sticky top-16 z-40` (`button aria-controls="dashboard-drawer"` + `aria-expanded`), `main flex-1`.
- Slide-out drawer: `fixed inset-0 z-50` wrapper, backdrop (click-to-close, `aria-hidden`), panel `role="dialog" aria-modal aria-label` with header close button + `Sidebar onNavigate={close}`. Closed state: `inert` + `aria-hidden` + `-translate-x-full rtl:translate-x-full`; open: `translate-x-0`. Body scroll lock while open; focus moves to the first link on open; Escape closes AND refocuses the hamburger; Tab focus-trap wraps to the close button.
- Layouts updated: `dashboard/(student)/layout.tsx`, `instructor/layout.tsx` (keeps `<HubAssistant variant="floating"/>`), `volunteer/layout.tsx`, `admin/layout.tsx` (keeps `<AdminRouteGuard>`). Deleted the old nested-`aside` duplication and the pill navs (`student-mobile-nav.tsx`, `instructor-mobile-nav.tsx` — grep confirms zero references).
- **Prior state**: admin + volunteer had NO mobile nav at all (desktop-only `hidden lg:block` aside); student/instructor used horizontal-scroll pill bars. Now every role has the same slide-out drawer.

### i18n
- `nav.groups.{account,learning,hub,tools,management,finance,catalog,content,system}` added en+ar. Parity **2033 = 2033**, 0 missing, 0 ar-only.

### Verification
- `npx tsc --noEmit` exit 0; `CI=1 npx next build` GREEN (224/224 static pages, compiled 12.6s).
- Live CDP real-UI harness `cdp-sidebar-nav.mjs` (kept in `/tmp/opencode/`, role-switching via `Network.clearBrowserCookies`) — **66/66 PASS**: desktop admin grouped sidebar (6 group headers + implicit student sections, collapsed by default, expand/collapse `aria-expanded` + rotated chevron, all 47 admin+student+Home links incl. deep group destinations); active-state fixes live (`/admin/users` → Users highlighted, Admin Home not, Management auto-opened; `/admin/instructor-hub-policy` → hub-policy highlighted, instructor-hub overview not); mobile student drawer (collapsed → 4 links, expand → all 7 destinations, focus-trap wraps real Tab to close button, backdrop close + scroll restore, Escape close + refocus hamburger); mobile admin + volunteer drawers (both previously had NO mobile nav) fully reachable; volunteer `leadership` correctly hidden for plain VOLUNTEER; RTL `/ar` drawer parks off-screen at the right edge closed / docks right open, no horizontal overflow anywhere.
- Harness notes: permissions (`can()`/`canAdminPage`) load asynchronously → tests `waitFor` a role-gated link before asserting drawer contents; the focus trap is verified with real CDP `Input.dispatchKeyEvent` (synthetic `new KeyboardEvent` does not reliably drive it).

---

## Study Reminders + Calendar (Prompt 13, COMPLETE 2026-08-04 10th)

### Data Model
- `StudyReminderRecurrence {ONCE, DAILY, WEEKDAYS, WEEKLY, MONTHLY, CUSTOM}`; `StudyReminderState {ACTIVE, PAUSED, COMPLETED}`.
- `StudyReminder` (after `LearningGoal`): `id, userId→User, courseId?→Course, title, notes @default(""), scheduledFor, timeZone @default("UTC"), recurrence, customDays Int[] @default([]), endDate?, state @default(ACTIVE), icsToken @unique, lastFiredAt?, completedAt?, createdAt, updatedAt` + 3 indexes; `Course.studyReminders` / `User.studyReminders` back-relations.
- `Course` enrichment (scalars → included by raw includes): `learningOutcomes String[], prerequisites String @default(""), targetAudience String @default(""), estimatedHours Int?, certificateAvailable Boolean @default(true), tags String[], faqs Json?`.

### Recurrence + ICS engine (`src/lib/services/study-reminders.ts`)
- DST-aware: `tzOffsetMs`/`wallMs`/`fromWall`; `computeNextOccurrence` (731-day cap, monthly end-of-month clamp, endDate respected), `computeOccurrences`, `computePreviousOccurrence`, `classifyStudyReminder` (un-exported — `"use server"` modules can't export sync helpers).
- `buildReminderIcs`: UID `study-reminder-<id>@lnkademy`, DTSTART/DTEND `TZID=` for non-UTC (1h event), RRULEs (DAILY / `WEEKLY;BYDAY=MO,TU,WE,TH,FR` / WEEKLY / MONTHLY / CUSTOM BYDAY sorted), UNTIL UTC, 75-char CRLF folding via `foldLine`. **Production bug fixed:** `.map(foldLine)` passed index → `width=0` → `RangeError: Invalid array length`; now `.map((line) => foldLine(line))`.

### BullMQ + worker
- `getStudyReminderQueue` ("study-reminder"), `enqueueStudyReminder` (deduped `reminder-<id>`), `removeStudyReminderJob`, `enqueueStudyReminderSweep` (15-min repeat `study-reminder-sweep`) in `src/lib/queue.ts`.
- Worker `src/lib/jobs/study-reminders.ts` (singleton; booted in `src/instrumentation.ts`): fire → `createNotification({type:"study_reminder", title:"Time to study <title>!", body, link:"/dashboard/study-reminders"})` + `lastFiredAt`; ONCE → COMPLETED; recurring → reschedule; sweep self-heals. `NotificationType` gained `"study_reminder"`.

### Calendar routes
- `/api/study-reminders/[id]/ics` — session-gated `.ics` download (401 without cookie), `Content-Disposition: attachment`, no-store.
- `/api/study-reminders/[id]/feed.ics?token=<icsToken>` — token-gated webcal (401 no token, 404 bad token), `Cache-Control: private, max-age=3600`; stateless feed (no DB polling).

### Dashboard UI
- Sidebar `STUDENT_NAV` 6th item (CalendarClock) → `/dashboard/study-reminders`; `src/components/dashboard/study-reminders-client.tsx`: CRUD modal (recurrence picker, `wallToUtcIso` iterative tz fixpoint), 6 filter chips w/ counts, per-row actions (i-studied/pause/resume/mark-completed/edit/duplicate/download-ics/copy-webcal/delete), empty state, inline error banner. `StudyReminderItem` exposes `icsToken`.
- **Card-control UI (every enrolled-course card)** — `src/components/dashboard/study-reminder-form.tsx` = shared modal/harness (`StudyReminderFormModal`, `EMPTY_FORM`, `isoToLocalInput`, `nowLocalInput`, `wallToUtcIso`, `formatWall`, `CourseOption`, `TIMEZONES`/`RECURRENCES`; `useEffect` syncs form on `open` change). `src/components/dashboard/study-reminder-control.tsx` (`StudyReminderControl`) = inline Set / Edit / Active-Paused-Completed badge / quick pause-resume / delete + `Next: <formatWall>` line + loading/error states; wired into Student Dashboard "All Courses" rows (`student-dashboard.tsx`) and `/dashboard/enrollments` rows; `getStudyReminderForCourse(courseId)` action (enrollment FORBIDDEN guard, `scheduledFor` asc). Reminders page uses the same shared modal. **Fixed real bug:** modal was only rendered in the has-reminder return branch, so "Set Study Reminder" opened nothing — now also in the `!reminder` branch.

### Course detail + instructor recognition
- `[locale]/(public)/courses/[slug]/page.tsx` (redesigned 2026-08-11): marketplace layout — gradient hero (breadcrumb + category deep-link, title, line-clamped one-liner, instructor deep-link `/instructors/<id>` with avatar/`BadgeCheck`/`@username`/tier chip, at-a-glance stats rating/students/language/level/self-paced, last-updated) + prominent enroll card overlapping the hero (`lg:-mt-56`) + sticky on desktop (`lg:sticky lg:top-24`, price/Free + `EnrollButtonClient` + money-back + includes list + tags, `order-*` keeps the card above tabs on mobile) + tabbed content rail behind new client `course-detail-tabs.tsx` (ARIA tablist/tabpanel, localized `ariaLabel`, keyed `Fragment` children): About (description, Requirements + audience, instructor card, FAQ `<details>`), Outcomes (learningOutcomes grid + estimatedHours/certificate callouts), Modules (module accordions + preview badges + durations), Testimonials (rating summary + distribution bars + review cards + empty state + enrolled-only write-review form), Recommendations (async related `CourseCard` grid). Graceful degradation: Outcomes tab hidden when no `learningOutcomes`, Recommendations tab hidden when no related courses, Testimonials honest empty state when no reviews. JSON-LD kept; no schema/action changes.
- Verified badge: `verified` on `instructorProfile` (NOT a `profile` relation) — select nesting `instructor: { select: { ..., instructorProfile: { select: { verified: true } } } }`, flattened `.instructor.instructorProfile?.verified ?? false`. Carried by `getCourseBySlug`, `getCatalogCourses`, `getRelatedCourses`, homepage fetchers, `homepage/course-card.tsx`, `courses/course-card.tsx`.
- Instructor editor details page: outcomes (newline), prerequisites, audience, estimatedHours, tags (comma), FAQs ("Q :: A" per line), certificate; persisted via `createCourse`/`updateCourse` (+ `courseFaqSchema`, `createCourseSchema` enrichment fields in `src/lib/validations/course.ts`).

### i18n
- Root `studyReminders` namespace (subtitle, CRUD, filters, recurrenceTypes, daysOfWeek, iStudied/pause/resume/markCompleted/duplicate/downloadIcs/webcalCopied/confirmDelete, course/noCourse, timezone); `course` gained `estimatedHours` (plural ICU, `one/two/few/other` in AR), `audience`, `tags`, `faqs`, `includesEstimatedHours`, `includesCertificate`. en/ar parity verified.

### Verification (2026-08-04 10th)
- `tsc` exit 0; `CI=1 next build` GREEN (all 3 new routes compile).
- 20-assertion recurrence/ICS unit test PASS; live worker E2E fired delayed job → COMPLETED + notification row; past-ONCE correctly NO-OP.
- Live HTTP: webcal valid token → 200 full ICS; missing → 401; bad → 404; ics no session → 401; dashboard unauthenticated → 307 `/sign-in`. (Fresh dev restart required — pre-change server's Prisma client lacked the model → 500.)
- Test rows/jobs/notifications cleaned up; stale processes killed.

---

## Student Dashboard Sub-Nav (2026-08-05 11th)

### Why
Students previously had NO dashboard shell — `dashboard/layout.tsx` (auth-only) wraps ALL role sections; admin/volunteer render their own sidebar shells inside it, while student + instructor pages rendered bare. The shared `src/components/layout/sidebar.tsx` already defined `STUDENT_NAV` but only admin/volunteer layouts ever rendered `Sidebar`.

### Structure (route group — URLs unchanged)
- **`dashboard/(student)/`** now owns `page.tsx` (Overview), `enrollments/`, `study-reminders/`, `wallet/`, `certificates/`, `notifications/`, new `goals-and-streaks/` + `layout.tsx`. `admin/`, `instructor/`, `volunteer/`, `super-admin/` stay siblings (their own layouts, sidebars, role guards). `/dashboard` role-redirect (`getDashboardRoute`) preserved in the moved `page.tsx`.
- **`(student)/layout.tsx`**: `flex min-h-[calc(100vh-4rem)]` → `aside w-64 shrink-0 border-r border-border bg-surface hidden lg:block` (`Sidebar`) + right column (`StudentMobileNav` + `main flex-1 overflow-auto`). No role guard added (preserves current behavior: any authenticated user can open student pages; only `/dashboard` redirects non-students).
- **`src/components/layout/student-mobile-nav.tsx`** (new, `"use client"`): `lg:hidden sticky top-16 z-40 border-b border-border bg-surface` horizontal-scroll pill tab bar — icons + `nav.*` labels for all 7 sections, active = `pathname === href`.

### Nav
- `STUDENT_NAV` (shared sidebar, 7 items): dashboard, myCourses, studyReminders, **goalsAndStreaks** (Flame, `/dashboard/goals-and-streaks`), wallet, certificates, notifications. Student section also renders inside admin/volunteer shells (consistent, unchanged otherwise).
- i18n: `nav.goalsAndStreaks` en "Goals & Streaks" / ar "الأهداف والتقدم" (parity maintained).

### Goals & Streaks page (`/dashboard/goals-and-streaks`)
- Hosts the 4 widgets moved verbatim from the Overview right column — `StreakDisplay`, `ActivityHeatmap`, `GoalsSection`, `AchievementBadges` (files untouched). Client page re-wires `getLearningStreak`/`getActivityHeatmap`/`getAchievementBadges`/`getLearningGoals` + `createLearningGoal`/`deleteLearningGoal`/`recomputeGoalProgress` exactly like the old Overview handlers; grid `lg:grid-cols-2`.
- Overview (`student-dashboard.tsx`) now keeps: insight line, hero banner, 4 TiltCard stats, Continue Learning card, All Courses rows (+ `StudyReminderControl`), Peer Reviews Due, Recommendations, Wallet Activity, Certificates, Notifications.

### Verification (2026-08-05 11th)
- `npx tsc --noEmit` exit 0. **Note:** moving route folders leaves stale paths in `.next/types/validator.ts` → run `npx next typegen` (or a build) first.
- `CI=1 npx next build` GREEN — all student routes present incl. new `/dashboard/goals-and-streaks`, no duplicates.
- Live headless-Chrome CDP (logged-in `student@lnkademy.com`): desktop sidebar visible on all student pages (7 items); Overview has NO Goals widget; goals page renders streak/activity/goals/achievements; all 6 student pages render with no app errors; mobile 390px — sidebar hidden, tab bar visible, 1-tap → Goals & Streaks, no horizontal overflow.

---

## Instructor Referral System

### Data Model
- **`InstructorProfile.referralToken`** (String?, unique) — auto-generated 16-char hex token per instructor
- **`Enrollment.referredByUserId`** (String?, FK → User) — stores the referring instructor's user ID when a student enrolls via referral link
- **`User.referralEnrollments`** — back-relation from `Enrollment.referredByUserId`

### Flow
1. Instructor shares link: `https://lnkademy.com/r/{referralToken}`
2. Visiting student sets cookie → redirected to instructor profile
3. On enrollment, cookie is read; if instructor matches course, `referredByUserId` is stored and `isReferral=true` passed to commission engine
4. Cookie cleared after enrollment — one-time use per course

### Commission
Referral commission uses the existing `REFERRAL` scope in `CommissionRule` (seeded at 15%). Precedence: INSTRUCTOR override > REFERRAL > GLOBAL. The `resolveTransactionCommission()` function's `isReferral` parameter gates the REFERRAL scope lookup.

### Anti-Abuse
Admin dashboard shows a "Referral Anomaly" health indicator when any instructor has >10 referral-attributed enrollments from ≤2 distinct courses within a 1-hour window. Manual review (no auto-blocking), consistent with existing anomaly handling patterns.

---

## Partner Services (2026-08-07 15th) — H5 real requests + three-mode hand-off

### Data model
- Enums `PartnerIntegrationMode {API, MANUAL, DEEP_LINK}` + `PartnerHandoffStatus {PENDING, HANDED_OFF, FAILED}`.
- `PartnerProfile` += `logoKey/logoUrl`, `contactMethods Json?`, `apiEndpointUrl`, `apiSharedSecret`, `categoriesServed String[]`, `slaText`, `averageTurnaroundDays`, `integrationMode`.
- `ServiceType.partnerId` **removed** → M:N `PartnerServiceOffer` (`@@unique([partnerId, serviceTypeId])`, `isActive`, `sortOrder`); migration `20260807160000_partner_integrations` backfills 8 offers with deterministic md5 ids before the drop; fresh replay verified on `lnkademy_migtest`.
- `ServiceRequest` += `integrationMode`, `handoffStatus`, `externalReferenceId`, `externalStatus`, `integrationDetail Json?`, `deepLinkTokenHash @unique`, `deepLinkExpiresAt`, `handledById/handledAt` (`@relation("ServiceRequestHandler")`), `deepLinkUrl` (H6 — persisted copyable deep link for the admin queue).
- **H6 lifecycle** (migrations `20260807170000_service_request_lifecycle` + `20260807170001_service_request_deep_link_url`, applied + fresh-replay clean): `ServiceRequestStatus` = `REQUESTED → UNDER_REVIEW → SENT_TO_PARTNER → ACCEPTED → IN_PROGRESS → WAITING_FOR_CUSTOMER → COMPLETED → CLOSED` + terminal `REJECTED`/`CANCELLED`; old values renamed (`PENDING→REQUESTED`, `SCHEDULED→UNDER_REVIEW`) before new `ADD VALUE`s; default `REQUESTED`. State machine lives in `src/lib/services/service-request-state.ts` (`SERVICE_REQUEST_TRANSITIONS`, `getRejection`, `getAllowedTransitions` — the single source shared by service + actions + UI). Lifecycle service `src/lib/services/service-request-lifecycle.ts`: `createServiceRequest` (offer-verified → REQUESTED, **no dispatch**), `transitionServiceRequest` (validated in `$transaction`, per-status notifications, REJECTED requires note), `routeServiceRequestToPartner` (UNDER_REVIEW-only send; failure → stays UNDER_REVIEW + `FAILED` + lastError, retry = route again).

### Integration layer (`src/lib/services/partner-integrations.ts` + `deep-link.ts`)
- `PartnerIntegration { send(payload, ctx), poll?(ctx, referenceId) }`; `getPartnerIntegration(mode, deps)` is the only wire-in for the request flow and the admin test button.
- API: HMAC-signed POST (`x-lnkademy-signature`), response `{referenceId, status}`, poll `GET /status/<ref>`; `MockPartnerApi` (`IntegrationHttpClient`) = zero-network test target.
- MANUAL: `externalStatus: QUEUED_FOR_MANUAL_HANDLING`, nothing leaves the platform; ops marks handled in the admin queue.
- DEEP_LINK: HMAC-SHA256 token (payload `{requestId, exp, nonce}`, `BETTER_AUTH_SECRET`, 7-day TTL, timing-safe compare); URL carries zero instructor data; row stores one-time `deepLinkTokenHash`; `/api/partner-deep-link/[token]` verifies signature+expiry+hash, resolves data server-side (HTML-escaped), first open → `HANDED_OFF` (idempotent) + audit.

### Flow
- `requestHubService(serviceTypeId, partnerId, message?)` — offer-verified real `ServiceRequest` created in **`REQUESTED`** (no dispatch; H6), audits `hub.service.request.create`, rate-limited; returns status/mode + handoff PENDING.
- Dispatch is admin-reviewed: `reviewServiceRequest` (→ UNDER_REVIEW) then `routeServiceRequestToPartner` → `SENT_TO_PARTNER` + persists mode result (API `HANDED_OFF`+ref / DEEP_LINK hash+url+expiry / MANUAL queued `PENDING`); failure → stays UNDER_REVIEW + `FAILED` + `integrationDetail.lastError` (retry = route again). Audits `hub.service.request.route`.
- `transitionServiceRequest` (changeLog + status atomically; REJECTED requires note; per-status `service_request_*` notifications to the instructor; audit `hub.service.request.transition`). Instructor `cancelMyServiceRequest` allowed only on own request in `REQUESTED`/`UNDER_REVIEW`.
- Admin queue (`/dashboard/admin/service-requests`): filters (status/partner/service), Review + Route + mark-handled (requires SENT_TO_PARTNER) + poll (API) + transition menu from `getAllowedTransitions` + copyable deep link. Audit actions `hub.partner.*`, `hub.serviceType.*`, `hub.service.request.*`.
- Admin registry: `/dashboard/admin/partner-services` (CRUD + logo upload via storage abstraction + integration test), `/dashboard/admin/service-types` (partner checkboxes + `syncOffers`). Both gated by `instructor.hub.manage` (same `ADMIN_PAGES` grant convention as instructor-hub-policy/programs).
- Instructor UI: `/hub/services` (per-service partner picker + optional message + real submit; "submitted for review" confirmation — deep link appears in My Requests after dispatch), `/hub/requests` (localized status/handoff badges, partner, mode, last update, expected delivery, full history, cancel). Assistant service cards pass `partnerId` and reply with the real result.

### Verification (2026-08-07)
`tsc` exit 0; `CI=1 next build` GREEN; H6 37/37 lifecycle assertions via `tsx` (API full chain through `MockPartnerApi`, invalid/terminal edges, rejection-note rule, MANUAL PENDING w/o deep link/ref, failure→retryable→retry success, `SERVICE_NOT_OFFERED`, changeLog+notifications+audits), test rows cleaned; plus H5 15/15 integration checks (tokens: opaque/tamper/expiry/hash; API send+poll; manual queue; deep-link mint→verify→no PII); EN/AR parity 1800 keys each. `next lint` broken pre-existing.

---

## Resource Library (2026-08-08 16th) — H7 browsable/downloadable library + admin CRUD

### Data model (migrations `20260807202651_resource_library_downloads` + `20260807203045_resource_library_item_types`, applied + generate)
- `ResourceLibraryItem` += `fileKey String?` (raw storage key), `downloadCount Int @default(0)`; `fileUrl` remains the rendered `/api/storage/signed?key=…` URL.
- `ResourceLibraryItemType` enum += `ARCHIVE` (icons/asset packs) + `AUDIO` (free music). Existing `DOCUMENT/VIDEO/LINK/TEMPLATE/TOOL` unchanged.
- Storage `/api/storage/signed` MIME allowlist extended beyond images to pdf/doc(x)/xls(x)/ppt(x)/txt/md/csv/zip/rar/7z/mp3/wav/ogg/m4a/ai/fig/psd/svg; non-images get `Content-Disposition: attachment`.

### Actions (`src/actions/resource-library.ts`, new)
- **Admin** (gated `instructor.hub.manage`, rate-limited `ADMIN_ACTION`, audited `hub.resources.*`): `listResourceCategories`, `createResourceCategory` (`SLUG_TAKEN`), `updateResourceCategory`, `deleteResourceCategory` (guarded `CATEGORY_HAS_ITEMS`); `listResourceLibraryItems`, `createResourceItem`, `updateResourceItem` (auto-clears externalUrl/file on type switch), `setResourceItemActive`, `deleteResourceItem` (storage file cleanup), `uploadResourceFile` (extension allowlist, 25 MB cap, replaces superseded file).
- **Instructor** (`requireInstructorSession`, `HUB_ASSISTANT` limit): `getResourceLibrary(categorySlug?, search?)` — active items, category-slug filter, free-text search over title/description/tags, returns categories (with active counts) + items (downloadCount/fileUrl/externalUrl).

### Download route (`/api/resource-library/[id]/download`)
Session-gated (instructor or hub admin). Atomic `downloadCount` increment, audit `hub.resources.item.download` (`viaFile`), then 307 → storage signed URL (relative → absolute) or external URL. Single counting point used by both file and LINK actions.

### UI + i18n
- Instructor `/dashboard/instructor/hub/resources` (rewritten): search box + category filter chips (live counts) + cards with type icons (incl. ARCHIVE/AUDIO), tags, `{n} downloads`, Download (in-tab attachment) / Visit (LINK opens new tab); `?item=` highlight preserved. `getHubResources`/`HubResourceBrowseView` removed from `hub-assistant.ts`.
- Admin `/dashboard/admin/resource-library` (new): Resources tab (type badge, active toggle, downloads, file/link markers, attach-file, edit modal, delete) + Categories tab (name/slug/order CRUD, item counts, delete guard).
- Nav/permissions: `ADMIN_PAGES` + `ADMIN_NAV` (Library icon) + `INSTRUCTOR_NAV` `resourceLibrary`; label `nav.resourceLibrary`. i18n: `instructorHub.resources.*` extended + new `resourceLibraryAdmin` namespace; EN/AR parity 1858 keys each.
- Seed: 3 new LINK items (Pixabay Music, Canva templates, Slidesgo) → 10 items / 5 categories, idempotent.

### Verification (2026-08-08)
`tsc` exit 0; `CI=1 next build` GREEN (213 pages); dev :3000 + prod :3100 restarted (admin page verified on :3100). CDP E2E: instructor page search/chips/10 items; Marketing filter → 3; search "music" → 2 (title + tag match); trusted Visit → slidesgo tab + count 0→1 + audit; admin create + attach-file (PDF) → badge/fileKey/audit; signed URL serves `application/pdf` + attachment; instructor download of new item → 0→1 + audit `viaFile:true`; category create/delete + item delete (file removed) verified; DB clean after (10/5/0). `next lint` broken pre-existing.

---

## Instructor Feature Flags — full enforcement (2026-08-30)

- **Registry** — `src/lib/services/feature-flags.ts` `FEATURE_FLAGS` now includes `instructor_referral` + `instructor_assistants` (default ON, seeded); flags: affiliate_program, ai_hub_assistant, code_execution, diplomas, promo_codes, advertising_purchases, explore_menu, recording_places, advertising_website_enabled, advertising_email_enabled, instructor_referral, instructor_assistants. `isFeatureEnabled` ~15s Map cache.
- **Server route gates** — route-group layouts `notFound()` when disabled: `dashboard/instructor/(referral)`→instructor_referral, `(assistants)`→instructor_assistants, `(advertising)`→advertising_purchases, `(promo-codes)`→promo_codes, `(diplomas)`→diplomas; `hub/(assistant)`→ai_hub_assistant, `hub/(nearby-places)`→recording_places. Public `/r/[token]` → 302 `/` when referral off.
- **Action gates** — `src/actions/instructor.ts` (appoint/revoke/listAssistants; getMyReferralLink→null, getInstructorReferralStats), `hub-assistant.ts` `chatHubAssistant`, `recording-places.ts` (nearby/reveal/submit + **`getRecordingPlaceFeedback` read-gap** → `[]`), `advertising.ts` (plans + purchase), `promo-purchase.ts` `createPromoPurchaseRequest`. Off → CONFLICT / null / empty.
- **Client gates** — `sidebar.tsx` `NavItem.featureFlag?` (hidden when `isEnabled(key) === false`); `useFeatureFlags()` hook (`src/lib/hooks.ts`, async `getFeatureFlagMap`); instructor overview (advertise button + referral promo card), courses page (advertise link), `hub-entry-card`/`hub-player` (assistant entry).
- **Admin UI** — `/dashboard/admin/feature-flags` per-flag enabled/off pill badge + toggle (Super Admin `featureflag.manage`); ~17s propagation due to cache.
- **Data preservation** — disabling only flips `FeatureFlag.enabled`; rows untouched; re-enable restores.
- **Verified (2026-08-30)** — dev :3000 toggle matrix: 7/7 flags OFF→404, ON→200, re-enable restores; `tsc --noEmit` 0; DB flag states restored after.
- **Bundled fixes** — seed `PlatformSetting` key `require_email_verification` → `signup_verification_enabled`; Turbopack dev cache (`rm -rf .next/dev` + restart) resolved stale-route 404s.

---



## Profile Customize Builder — error fixes + 3-column upgrade (2026-09-02, COMPLETE)

- **`dashboard/instructor/profile-customize`** — 3-column editor: Blocks & Sections (drag-order, visibility, add-select optgroups, 12-cap) / Editor + live preview + Profile Content / Properties (5 color pickers, font, banner style/image, logo, navbar manager). Per-type editors incl. hero (background/layout/CTA/image), list sections, skills 0-100, CTA, plain text, media, custom HTML (templates+height), courses drag-reorder.
- **Validations** — 18 `ALLOWED_SECTION_TYPES`; 5-color theme (primary/secondary/accent/background/text) + font + banner; `profileNavbarSchema` (enabled + ≤8 items, `superRefine` sectionId existence); `DEFAULT_NAVBAR`, `DEFAULT_PROFILE_THEME`.
- **Server action** — `saveProfileLayout(sections, theme, navbar)`; navbar persisted in themeConfig; sanitizers (stripHtml / sanitizeCtaUrl / level 0-100 / media URL allowlist) for all new section types.
- **Renderer** — theme → CSS custom properties (--pc-primary/-secondary/-accent/-bg/-text); 18-type section map; sticky internal navbar + `#section-{id}` anchors; public `/instructors/[id]` passes navbar.
- **`GET /api/storage/signed`** — `profiles/` + `avatars/` key namespaces now public; all other keys keep auth gates (certificates/logos = any user; support-attachments = admin).
- **i18n (en+ar)** — sectionLabels/sectionDescriptions 9→18, `coursesDragHint`, ~44 editor keys; audit: 107 keys used / 0 missing / 0 dups.
- **Verified** — tsc exit 0; signed-URL matrix (profiles/avatars 404-not-403, admin key 403); fully backward compatible (old themeConfig merges defaults).



## Instructor Dashboard — Decimal serialization fix + collapsible/ranked UI (2026-09-02, COMPLETE)

- **Serialization bug (RSC warning)** — `getInstructorEarnings()` (src/actions/instructor.ts) leaked the full `WalletLedgerEntry` via `{ ...e, amount: Number }` spread → `balanceAfter: Decimal` crossed the server→client Flight boundary ("Only plain objects… Decimal objects are not supported"). Fixed by projecting `ledgerEntries` to `{id, amount:Number, type, description, createdAt}` and `payoutRequests` to `{id, amount:Number, status, paymentMethod, createdAt}`, passed through the existing `serializeDecimal` util (src/lib/utils.ts); also wrapped `getInstructorAnalytics()` + `getInstructorDashboardSummary()` returns in `serializeDecimal`. Removed redundant client-side price/totalEarnings re-conversion in the page.
- **No business logic / schema changes** — wallet/earnings/payout calculations untouched; all monetary values still `Number`; no migration. Only exposed fields narrowed to what the dashboard UI reads (security: less financial data to client).
- **Manage Courses collapsible** — collapsed by default; header toggle (icon + live count badge + chevron, aria-expanded); View All Courses stays visible; all actions (Manage, Advertise, Create New, status/students/rating/revenue) preserved in expanded state.
- **Course Performance ranked BEST→WORST** — deterministic `rankPerformance` over real data: liveEnrollmentCount desc → averageRating desc → reviewCount desc → title asc tiebreak; rank badges (1..5).
- **Verified** — tsc 0; fresh loads of /dashboard/instructor + /earnings both 200 with 0 "Decimal objects are not supported" and 0 errors; both getInstructorEarnings consumers work.

## [OPEN_QUESTIONS]

**ALL RESOLVED as of 2026-07-23.** See ARCHITECTURE_PLAN.md Section 7 for full decision text.

| # | Question | Resolution |
|---|---|---|
| Q1 | Enrollment approval trigger | **RESOLVED:** Automatic activation — instant ACTIVE on wallet debit, no admin approval gate |
| Q2 | Affiliate approval requirement | **RESOLVED:** Requires admin approval via shared RoleApplication entity (INSTRUCTOR / AFFILIATE target roles) |
| Q3 | Currency display format | **RESOLVED:** Always "{amount} EGP" via shared formatPrice() utility, with Unicode directional isolation in RTL |
| Q4 | Video storage provider | **RESOLVED:** Local filesystem behind abstracted StorageProvider interface |
| Q5 | Redis requirement | **RESOLVED:** Accepted — already in stack, docker-compose brings it up |
| Q6 | Email provider | **RESOLVED:** Abstract NotificationTransport interface + ConsoleLogTransport for dev; real provider not yet wired (known gap) |
| Q7 | Capstone rubric structure | **RESOLVED:** Simple numeric scale (1-5) per criterion via RubricCriterion table |
