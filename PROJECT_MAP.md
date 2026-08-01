# LNKADEMY — PROJECT_MAP.md

**Last updated:** 2026-08-01 (4th — Prompt 4 audit + live-verify of instructor per-course control dashboard; earnings view now approval-state-aware: Pending Approval / Approved & Processing / Total Paid Out split; course controls surfaced on dashboard homepage)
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
- **Admin identity**: `AdminPageGrant` (per-user per-page grants for ADMIN role; SUPER_ADMIN bypasses all page checks)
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
- Admin page access: `AdminPageGrant` rows (`@@unique([userId, page])`) — `canAdminPage()` gates sidebar + route guard for ADMIN; SUPER_ADMIN bypasses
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
- Enrollment, LessonProgress, Certificate
- ProjectSubmission, PeerReview, RubricCriterion
- DiscussionChannel, DiscussionMessage
- Committee, VolunteerProfile, Task, PointsLedgerEntry
- InstructorProfile, AffiliateProfile, ReferralTracking
- HomepageLayoutConfig, SponsoredPlacement, SponsoredPlacementRate
- PlatformSetting, Notification, AuditLog, PromoCode
- CommissionRule, PromoCodePricingSetting, PromoCodeValidityTier, PromoCodePurchase
- LearningGoal (GoalType: COMPLETE_COURSE / STUDY_MINUTES_WEEKLY / COMPLETE_LESSONS)
- AdminPageGrant (userId + page + grantedByUserId; `@@unique([userId, page])`)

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

### Phase 7: Community & Peer Review (Modules 6-7) (COMPLETE)
- Per-course discussion channels (enrollment-gated access)
- Threaded messages with inline reply, pinning by instructor/admin
- Project submission (one per course, enrolled students only)
- Peer review with instructor-defined rubric (1-5 per criterion, normalized to 5.0)
- Reviewer assignment by instructor (enrolled peers, no self-review)
- Auto-status transition: 3 reviews → REVIEWED
- RubricEditor component for instructor rubric CRUD
- 10 verification tests at `/dev/phase7-verify`

### Phase 8: Instructor Dashboard (Module 8) (COMPLETE)
- Instructor application flow: student applies → admin reviews → approve (creates INSTRUCTOR role + InstructorProfile) or reject (with reason)
- Course builder: module CRUD (create/update/delete/reorder), lesson CRUD (VIDEO/TEXT/ATTACHMENT/ASSIGNMENT types, preview flag), attachment management
- Instructor dashboard: redesigned business hub — hero banner, tilt stat cards (courses, students, earnings, pending reviews), earnings bar chart, course performance, needs-attention section (unpublished drafts, pending reviews, payout requests), recent enrollments, quick actions
- Analytics dashboard: live enrollment aggregates, course performance table (students, ratings, reviews, price), recent enrollments
- Earnings view: wallet balance, payout request (bank/Vodafone Cash/InstaPay), transaction ledger, payout history
- Assistant management: appoint INSTRUCTOR_ASSOCIATE scoped to specific course, revoke access
- Admin instructor applications page: list, review, approve/reject with reason
- Public pages: `/for-instructors` landing page, `/apply/instructor` application form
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
- Sponsored pricing `/dashboard/admin/sponsored-pricing` — add new section rates, edit price per day inline, toggle active status; all via `updateSponsoredRate` upsert
- Enrollments management `/dashboard/admin/enrollments` — table view (student, course, status badge, progress bar, enrolled date), status filter tabs, client-side search
- Homepage layout editor `/dashboard/admin/homepage-editor` — add/remove/reorder/toggle visibility on sections; saves to `HomepageLayoutConfig` JSON field via `src/actions/homepage.ts` (server actions, no `pg` in client bundle)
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
- `getHomepageData()` server action: fetches layout config, sponsored placements, personalized recommendations, popular courses, categories, top instructors (all in parallel via `Promise.all`)
- Seven section types: `hero`, `popular_courses`, `recommended_courses`, `sponsored`, `category_browser`, `best_instructors`, `why_lnkademy`
- `parseSections()` normalizes old seed format (`enabled/order/config`) to new format (`id/type/title/visible`)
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

### Prompt 5/6: Instructor Profile Page Builder (COMPLETE)
- **Validation:** `src/lib/validations/profile-layout.ts` — Zod schemas for `ProfileSection` (8 types: hero, stats, bio, courses, social, testimonials, faq, why_learn), `ProfileTheme` (12-color enum, 4-font enum, 3 banner styles), `saveProfileLayoutSchema`; defaults defined
- **Server Actions:** `src/actions/instructor-profile-layout.ts` — `getMyProfileLayout` (self), `getProfileLayout` (public), `saveProfileLayout` (Zod-validated, writes to `InstructorProfile.themeConfig` Json, audit log), `uploadProfileImage` (MIME/5MB validation, storage upload, theme update)
- **ProfileRenderer:** `src/components/instructor/profile-renderer.tsx` — Dynamic renderer switching on section.type; hero (banner gradient/solid/image, avatar, domains, social icons via ProfileActions), stats (4-card grid: courses, students, rating, experience), bio (bio + experience), courses (CourseCard grid), social (link buttons), testimonials (quote cards with avatar), faq (question/answer expandable list), why_learn (heading + points); theme colors/font via inline styles
- **Editor:** `/dashboard/instructor/profile-customize` — @hello-pangea/dnd DnD reorder, Eye/EyeOff visibility toggles, section addition from ALL 8 types grouped (Content + Custom) with duplicate prevention and descriptions, "Reset to defaults" button, inline bio/experience/domains/socialLinks editing via `updateMyProfile()`, custom section editors (testimonials/FAQ/why_learn), ThemeColorPicker (12 swatches), ThemeFontPicker (4 fonts), ImageUploader (FileReader → base64 → server action), Save/Publish; HTML/JS sanitized server-side via `stripHtml()`
- **Public Profile:** `/instructors/[id]` — Uses ProfileRenderer; parses `themeConfig` for sections/theme, falls back to defaults; JSON-LD preserved
- **Data:** `getInstructorProfile` selects + returns `themeConfig`
- **Sidebar:** "Customize Profile" link with Palette icon in INSTRUCTOR_NAV
- **Homepage Editor:** `/dashboard/admin/homepage-editor` — Upgraded from arrow-button reordering to @hello-pangea/dnd drag-and-drop with grip handle; Eye/EyeOff visibility icons
- **Security:** No raw HTML/CSS/JS input; colors from enum, fonts from enum, custom sections store typed JSON only; content limited by Zod max lengths
- **TypeScript:** zero errors; build: 65 routes, zero errors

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
  - **`src/actions/super-admin.ts`**: `searchUsers`, `inviteAdmin` (temp-password via `@better-auth/utils/password`, audit `superadmin.admin.invite`), `updateAdminPageGrants` (transactional replace + audit), `getAdminPageGrants`, `listDemoAccounts` (passwords via `DEMO_ACCOUNT_PASSWORDS`), `promoteToAdmin(userId, pages)`, `listAdmins` with `pages`.
  - **UI**: grant-aware sidebar admin nav, `AdminRouteGuard` client guard in `dashboard/admin/layout.tsx`, 3-tab `admin-management` (Admins / Add Admin / Demo Accounts), demo box removed from sign-in page.
  - **Fixed**: `student@lnkademy.com` password had been rotated (sign-in failed) — reset to `Student123!` via psql with fresh hash, verified MATCH + live sign-in.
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
- **Phase 13 (i18n) COMPLETE as of 2026-07-31** — previously marked "NOT IMPLEMENTED" (stale since the i18n skeleton phase, which predated the full `src/app/[locale]/` migration). Infrastructure was already in place: `next-intl/plugin` in `next.config.ts`, `src/i18n/{routing,request,navigation}.ts` (`locales: ["en","ar"]`, `defaultLocale: "en"`, `localePrefix: "as-needed"`), full `src/app/[locale]/` route tree with `generateStaticParams`, `NextIntlClientProvider` + `dir="rtl"` for ar in `[locale]/layout.tsx`, and 1200+ keys in `messages/{en,ar}/common.json`. The 2026-07-31 completion pass closed the en↔ar key-parity gaps (missing `dashboard.instructor.*` in ar; ar-only keys back-ported to en) so every key resolves in both locales (verified by script).
- **No dedicated dashboard for AFFILIATE** — users with only the AFFILIATE role fall back to the Student dashboard (`/dashboard`). An Affiliate-specific dashboard (tracking referrals, commissions, payouts) has not been built.
- **No dedicated dashboard for INSTRUCTOR_ASSOCIATE** — users with only the INSTRUCTOR_ASSOCIATE role fall back to the Student dashboard (`/dashboard`). They share some instructor pages (course builder for assigned courses) but have no dedicated overview page.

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
