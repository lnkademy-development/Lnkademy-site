# LNKADEMY — CHANGELOG

---

## 2026-07-28 00:00

### Phase
Approval Queue Deep-Links — Full Context for Every Queue Item

### Type
Feature — Each approval queue item now deep-links to a type-specific detail page showing full context needed to make an informed decision

### Changes

**New files:**

1. `src/app/dashboard/admin/approval-queue/[type]/[id]/page.tsx` — Dynamic detail page rendering type-specific views: TopUpDetail (wallet balance, receipt link, top-up history), PayoutDetail (earnings ledger, payout history, total earnings), CourseReviewDetail (syllabus tree, reviews, instructor profile), InstructorApplicationDetail (full payload, CV link, existing profile), PromoPurchaseDetail (pricing formula breakdown, course link, instructor profile)

**Modified files:**

2. `src/actions/admin.ts` — Added `getQueueItemDetail(type, id)` server action + `QueueItemDetail` type; fetches full context per type with related data (wallet balances, earnings ledgers, module/lesson trees, reviews, instructor profiles, pricing settings)
3. `src/app/dashboard/admin/approval-queue/page.tsx` — Eye icon now links to `/dashboard/admin/approval-queue/{type}/{id}` detail pages; "View" button for COURSE_REVIEW also updated
4. `TODO.md`, `CHANGELOG.md`, `PROJECT_MAP.md` — Updated

### Key Design Decisions

**Single dynamic route over separate pages:** Used `/dashboard/admin/approval-queue/[type]/[id]` instead of 5 separate detail pages. Type parameter drives which detail component renders. Keeps the URL pattern consistent and the queue page's link generation simple.

**Detail pages include approve/reject:** Each detail page has inline approve/reject actions that redirect back to the queue on success. Admin doesn't need to go back to the list to act.

**No deep-link for COURSE_REVIEW reject:** Course review items only show "Publish" (no reject). Rejection is handled through unpublish on the courses page, since course review is a one-way gate.

### Verification
- TypeScript: zero errors
- Build: 65 routes, zero errors
- New route `/dashboard/admin/approval-queue/[type]/[id]` confirmed in build output

---

## 2026-07-27 23:30

### Phase
Admin Dashboard — Unified Approval Queue + Operational Control

### Type
Feature — Admin dashboard with universal approval queue (TopUp, Payout, Course Review, Instructor Application, Promo Purchase), course feature/unfeature, bounded instructor commission overrides, certificate viewer, volunteer oversight, affiliate list; security fix preventing Admin from granting SUPER_ADMIN

### Changes

**New files:**

1. `src/app/dashboard/admin/layout.tsx` — server-side auth guard checking `admin.users.manage` action, redirects non-admins
2. `src/app/dashboard/admin/approval-queue/page.tsx` — unified approval queue: color-coded type badges, filter tabs with counts, inline approve/reject per type with reject reason input, summary banner
3. `src/app/dashboard/admin/commission/page.tsx` — instructor commission override: current max rate display, commission rules table, instructors table with "Set Rate" modal, bounded by `admin_max_commission_rate` PlatformSetting
4. `src/app/dashboard/admin/certificates/page.tsx` — read-only certificate viewer: stats cards, search, paginated table
5. `src/app/dashboard/admin/volunteer-oversight/page.tsx` — operational volunteer oversight: committee cards with expandable member list, info banner about Super Admin restrictions
6. `src/app/dashboard/admin/affiliates/page.tsx` — affiliates list: paginated table with search, wallet balance, enrollments, referrals

**Modified files:**

7. `src/actions/admin.ts` — added approvePromoPurchase, rejectPromoPurchase, listPendingPromoPurchases, getUnifiedApprovalQueue, featureCourse, unfeatureCourse, listCertificatesForAdmin, listInstructorsForAdmin, listCommissionRulesForAdmin, createInstructorCommissionOverride (bounded), listAffiliates; updated getAdminDashboardStats (pendingPromoPurchases, pendingInstructorApps); security fix: grantUserRole/revokeUserRole check ROLE_HIERARCHY
8. `src/components/layout/sidebar.tsx` — ADMIN_NAV updated: Approval Queue, Commission, Certificates, Volunteer Oversight, Affiliates
9. `src/app/dashboard/admin/courses/page.tsx` — added isFeatured to interface, feature/unfeature toggle buttons for PUBLISHED courses
10. `src/app/dashboard/admin/page.tsx` — updated health indicators to link to approval queue, added pendingPromoPurchases + pendingInstructorApps counts, removed unused applications state
11. `prisma/schema.prisma` — added `isFeatured Boolean @default(false)` to Course model
12. `prisma/seed.ts` — seeded `admin_max_commission_rate` PlatformSetting (default 0.5)
13. `src/lib/services/notification.ts` — added `promo_purchase_approved`, `promo_purchase_rejected` notification types
14. `TODO.md`, `CHANGELOG.md`, `PROJECT_MAP.md` — updated

### Key Design Decisions

**Security fix:** Admin cannot grant SUPER_ADMIN or roles at/above their own level. `grantUserRole`/`revokeUserRole` check `ROLE_HIERARCHY` — Admin (level 5) blocked from granting/revoking SUPER_ADMIN (level 6) or ADMIN (level 5).

**Dynamic commission bounds:** `PlatformSetting("admin_max_commission_rate")` defaults to 0.5 (50%). Admin INSTRUCTOR-scoped overrides are bounded by this. Admin can edit the bound in Settings. Super Admin retains unrestricted GLOBAL scope.

**Unified queue downstream effects:** Approving a type triggers same downstream as the original per-type flow: TopUp→wallet credit, Payout→payout processing, Course→publish, InstructorApp→role grant, PromoPurchase→status update + notification.

**No enrollments in queue:** Enrollment auto-approved per Rule 1. Queue shows TopUp, Payout, Course Review, Instructor Application, PromoPurchase only.

### Verification
- TypeScript: zero errors
- Build: 64 routes, zero errors
- All new admin routes in build output: approval-queue, commission, certificates, volunteer-oversight, affiliates
- Security: Admin user attempting SUPER_ADMIN-only action → FORBIDDEN

---

## 2026-07-27 23:00

### Phase
Super Admin Dashboard — Highest Authority Tier, Server-Enforced

### Type
Feature — Complete Super Admin dashboard with 8 pages: overview, admin management, audit log, financial policy control, certificate registry, volunteer oversight, PDF reports (5 types), and site-wide analytics; all SUPER_ADMIN-only actions enforced server-side via `requireSuperAdminSession()`

### Changes

**New files:**

1. `src/actions/super-admin.ts` — Super Admin server actions: listAdmins, getAdminActivity, promoteToAdmin, demoteFromAdmin, listAllCertificates, getCertificateStats, listCommitteesWithHeads, appointHeadOfVolunteers, removeHeadOfVolunteers, createCommitteeForSuperAdmin, deleteCommitteeForSuperAdmin, listCommissionRules, createCommissionRuleForSuperAdmin, updatePricingSettingsForSuperAdmin, getPricingSettingsForSuperAdmin, listValidityTiersForSuperAdmin, createValidityTierForSuperAdmin, updateValidityTierForSuperAdmin, deleteValidityTierForSuperAdmin
2. `src/actions/reports.ts` — 5 PDF report generators: generatePlatformOverviewReport, generateInstructorReport, generateCourseReport, generateFinancialReport, generateCommunityReport — all return base64 PDF using shared jsPDF utilities
3. `src/actions/analytics.ts` — Site-wide analytics: getGrowthTrends, getRevenueTrends, getEngagementTrends, getPlatformHealthMetrics
4. `src/lib/pdf/reports.ts` — Shared PDF utilities: createPdfDocument, addHeader, addTable, addBarChart, addFooter, formatCurrency, formatDate
5. `src/components/layout/super-admin-sidebar.tsx` — 8-item purple-accent sidebar navigation
6. `src/app/dashboard/super-admin/layout.tsx` — Server Component with SUPER_ADMIN check + redirect
7. `src/app/dashboard/super-admin/page.tsx` — Overview dashboard: health metrics, stat cards, admin activity feed, quick links
8. `src/app/dashboard/super-admin/admin-management/page.tsx` — Admin account management: list, view activity, promote/demote
9. `src/app/dashboard/super-admin/audit-log/page.tsx` — Enhanced audit log: all filters, expandable JSON, CSV export, pagination
10. `src/app/dashboard/super-admin/financial-policy/page.tsx` — Tabbed control: Commission Rules, Pricing Settings, Validity Tiers with CRUD
11. `src/app/dashboard/super-admin/certificates/page.tsx` — Certificate registry: search/filter, stats, paginated table
12. `src/app/dashboard/super-admin/volunteer-oversight/page.tsx` — Head of Volunteers management, committee CRUD
13. `src/app/dashboard/super-admin/reports/page.tsx` — 5 report cards with date range picker, PDF preview, download
14. `src/app/dashboard/super-admin/analytics/page.tsx` — Growth/revenue/engagement charts, platform health, 7/30/90 day selector

**Modified files:**

15. `src/lib/authorization.ts` — 6 new SUPER_ADMIN-only actions: superadmin.admin.manage, superadmin.audit.export, superadmin.reports.generate, superadmin.analytics.view, superadmin.certificates.registry, superadmin.volunteer.oversight
16. `prisma/schema.prisma` — Added FK relations to CommissionRule: instructor→User (CommissionRuleInstructor), createdBy→User (CommissionRuleCreator); added reverse relations on User model
17. `TODO.md`, `CHANGELOG.md`, `PROJECT_MAP.md` — Updated

### Key Design Decisions

**Super Admin route separation:** `/dashboard/super-admin` is completely separate from `/dashboard/admin`. Not nested under the admin dashboard — distinct layout, sidebar, and purple accent color scheme.

**Authorization enforcement:** `requireSuperAdminSession()` uses `can(user, "admin.audit.view")` which maps to SUPER_ADMIN-only in ACTION_ROLE_MAP. The layout also checks this server-side and redirects non-SUPER_ADMIN users to `/dashboard/admin`.

**PDF reports reuse jsPDF:** 5 PDF report types (Platform Overview, Instructor, Course, Financial, Community) generate real PDFs from real data. Shared utilities in `src/lib/pdf/reports.ts` for headers, tables, bar charts, footers.

**No direct service imports from client:** All DB access routed through `"use server"` actions to prevent `pg`/Node.js-only modules from being bundled in client components (fixed dynamic import of `promo-pricing` in financial-policy page).

### Verification
- TypeScript Passed (zero errors)
- Next Build Passed (62 routes, zero errors)
- All 8 super-admin routes registered as dynamic (`ƒ`)

---

## 2026-07-27 21:30

### Phase
Financial Policy Engine — Commission Rules, Promo Code Pricing, Validity Tiers, Approval Queue

### Type
Feature — Core financial backend: admin-editable commission rates (global/instructor/referral), DB-driven promo pricing formula, dynamic validity tiers, promo code purchase approval queue; unit tests prove formula correctness

### Changes

**New files:**

1. `prisma/migrations/20260727200254_add_financial_policy_engine/` — migration adding:
   - Enums: `CommissionScope { GLOBAL, INSTRUCTOR, REFERRAL }`, `PromoPurchaseStatus { PENDING_APPROVAL, APPROVED, REJECTED }`
   - `CommissionRule` — scope, instructorId?, rate (Decimal 5,4), effectiveFrom, effectiveTo?, createdByUserId
   - `PromoCodePricingSetting` — baseFee (Decimal 10,2, default 2), perHourFee (Decimal 10,2, default 0.5), updatedByUserId
   - `PromoCodeValidityTier` — label, months (Decimal), multiplier (Decimal 5,2), sortOrder, isActive
   - `PromoCodePurchase` — instructorId, courseId, validityTierId, studentCount, packagePrice, status, reviewedByUserId?, rejectionReason?, reviewedAt?
   - New relations: User.promoPurchases, User.reviewedPromoPurchases, Course.promoPurchases
2. `src/lib/services/commission.ts` — commission rate resolution service:
   - `resolveCommissionRate(scope, instructorId?, asOf?)` — temporal versioning via effectiveFrom/effectiveTo
   - `resolveTransactionCommission(instructorId, isReferral, asOf?)` — precedence: INSTRUCTOR override > REFERRAL > GLOBAL
   - `createCommissionRule(params)` — auto-closes previous active rule via effectiveTo
3. `src/lib/services/promo-pricing.ts` — promo pricing service:
   - `calculatePromoPackagePrice({courseHours, studentCount, validityTierId})` — formula: [baseFee + (perHourFee × hours)] × students × multiplier; always reads from DB
   - `getActiveValidityTiers()`, `getPricingSettings()`
4. `src/lib/validations/financial-policy.ts` — Zod schemas: createCommissionRule, updateCommissionRule, updatePricingSettings, createValidityTier, updateValidityTier, deleteValidityTier, purchasePromoCode, reviewPromoPurchase, calculatePromoPrice
5. `src/actions/verify-financial-policy.ts` — 10 unit tests: promo pricing against prompt examples (4hr×100×1mo=400, ×3mo=500, ×12mo=800), custom tier (2wk=300), DB-read pricing settings, dynamic tier count, GLOBAL 30%, REFERRAL 15%, precedence fallback, historical correctness
6. `src/app/dev/verify-financial-policy/page.tsx` — verification page for financial policy tests

**Modified files:**

7. `src/lib/authorization.ts` — added 5 new actions: `commission.manage`, `promo.pricing.manage`, `promo.purchase.create`, `promo.purchase.approve`, `promo.purchase.reject`
8. `src/lib/validations/index.ts` — exported financial-policy schemas
9. `prisma/seed.ts` — added seed data: GLOBAL 30% commission, REFERRAL 15% commission, baseFee=2/perHourFee=0.5 pricing, 5 validity tiers (1mo/3mo/6mo/12mo + custom 2-week at ×0.75)
10. `TODO.md`, `CHANGELOG.md`, `PROJECT_MAP.md` — updated

### Key Design Decisions

**Q1 Preserved:** Enrollment auto-activates on wallet debit (no admin approval per enrollment). Rule 1's "no auto-completion" applies only to new flows (promo code purchases).

**Commission Rate Precedence:** INSTRUCTOR override > REFERRAL > GLOBAL. Temporal versioning via effectiveFrom/effectiveTo ensures historical correctness.

**Promo Pricing Formula:** `package_price = [ base_fee + (per_hour_fee × course_hours) ] × student_count × validity_multiplier`. Computed server-side from DB tables — never trusts client-sent price.

**Validity Tiers are Dynamic:** Admin can add/edit/remove tiers. Default seed includes 5 tiers (not hardcoded 4) plus a custom 2-week tier to prove dynamic behavior.

### Verification
- TypeScript Passed
- Next Build Passed (56 routes, zero errors)
- Seed passed (12 platform settings, 10 categories, 2 homepage layouts, 1 sponsored rate, 2 commission rules, 1 pricing setting, 5 validity tiers)

---

## 2026-07-27 20:00

### Phase
Profile Edit Flow — Header Menu, Edit Modal, Avatar Upload, Share Link

### Type
Feature — Every account type can reach their own profile from the header menu; owners can edit name, avatar, bio, and profile-specific fields; share link copies correct public URL

### Changes

**New files:**

1. `src/lib/validations/profile.ts` — Zod schemas for profile update (name, bio, visible, experience, domains, socialLinks) and avatar upload (base64 data + contentType, JPEG/PNG/WebP/GIF only)
2. `src/components/profile/profile-actions.tsx` — Client component with:
   - Ownership detection via `useSession()`
   - "Edit profile" button (visible only to owner)
   - "Share" button (copies correct public URL to clipboard with feedback)
   - Full edit modal: avatar upload (file picker → base64 → server action → storage), display name, bio (2000 char limit), visibility toggle (students only), experience, domains (comma-separated), social links (platform select + URL, add/remove)
   - Escape key closes modal, loading/success/error states

**Modified files:**

3. `src/lib/authorization.ts` — Added `profile.edit` action to Action type and ACTION_ROLE_MAP (all authenticated roles)
4. `src/actions/profile.ts` — Added three new server actions:
   - `getMyProfile()` — returns user + PublicProfile + InstructorProfile for current session user
   - `updateMyProfile()` — Zod-validated, owner-only or admin, updates User.name + profile-specific fields, creates PublicProfile if missing for students
   - `updateMyAvatar()` — Zod-validated, base64 → storage → User.avatarUrl, 5MB limit, audit logged
5. `src/components/layout/header.tsx` — Added "Profile" link (CircleUser icon) to user-menu dropdown; routes to `/instructors/[id]` for instructors or `/u/[username]` for students; passes `profileHref` to MobileMenu
6. `src/components/layout/mobile-menu.tsx` — Added "Profile" link to mobile drawer auth section; accepts `profileHref` prop
7. `src/app/u/[username]/page.tsx` — Added auth import, server-side session check, ProfileActions component in hero section with profile URL `/u/{username}`
8. `src/app/instructors/[id]/page.tsx` — Added auth import, server-side session check, ProfileActions component in hero section with profile URL `/instructors/{id}`
9. `src/lib/validations/index.ts` — Exported `updateProfileSchema`, `uploadAvatarSchema`, `UpdateProfileInput`

### Authorization
- `profile.edit` action requires any authenticated role (STUDENT+)
- Server-side enforcement: `updateMyProfile()` checks `session.user.id === targetUserId` OR admin role
- Non-owner cannot edit another user's profile (server-enforced, not just UI-hidden)

### Avatar Upload Flow
- Client: file input → FileReader → base64 → `updateMyAvatar()` server action
- Server: Zod validates (content type, size) → storage.upload(key, buffer, contentType) → User.avatarUrl = `/api/storage/signed?key=...`
- 5MB limit enforced both client-side and server-side
- Audit log entry created on successful upload

### Profile Routing
- Header "Profile" menu item routes to `/instructors/[id]` for users with INSTRUCTOR role, `/u/[username]` for others
- Share button copies the correct public URL based on profile type
- Non-owners see the same public profile page (read-only, no edit button)

### Breaking Changes
None

### Verification
- TypeScript Passed (zero errors)
- Next Build Passed (55 routes, zero errors)

---

## 2026-07-27 18:00

### Phase
Navbar Mega-Menu: "Explore" Category Navigation + Mobile Menu

### Type
Feature — Desktop mega-menu for category browsing, mobile slide-out drawer with accordion categories, keyboard-accessible, live DB data

### Changes

**New components:**

1. `src/components/layout/explore-mega-menu.tsx` — desktop mega-menu
   - "Explore" nav item with Compass icon + ChevronDown indicator
   - Opens on hover (desktop convenience) AND click (touch/hybrid accessibility)
   - Panel slides down below header: 560px wide, centered, with category grid (2 columns)
   - Each category shows name + course count, links to `/courses?category={slug}`
   - "Browse Categories" header + "View All Courses →" footer link
   - Lazy-loads categories on first open via `getCategories()` server action
   - Keyboard: Tab to trigger → Enter/Space opens → Tab through categories → Escape closes → Focus returns to trigger
   - Mouse: hover opens with 150ms delay on leave (prevents flicker when moving to panel), click toggles
   - Outside click closes
   - RTL-compatible (uses `start-0` / `end-0` positioning)

2. `src/components/layout/mobile-menu.tsx` — mobile slide-out drawer
   - Triggered by hamburger button (Menu icon) visible only on `md:hidden`
   - Slide-from-start drawer (80vw max, 320px) with backdrop overlay
   - Sections: Explore accordion (categories list), All Courses link, auth section (user info + dashboard links OR sign-in/sign-up)
   - Explore accordion: tap to expand/collapse category list; lazy-loads on first expand
   - Body scroll locked when open
   - Escape key closes, backdrop click closes
   - Focus trap: close button auto-focused on open

**Modified:**
- `src/components/layout/header.tsx`:
  - Added mobile hamburger button (`Menu` icon, `md:hidden`)
  - Added `<ExploreMegaMenu />` in desktop nav
  - Added `<MobileMenu />` rendered outside header with state management
  - `handleSignOut` now closes both menus before signing out
  - Header wrapped in fragment (`<>`) to accommodate MobileMenu as sibling

**Category data:**
- Schema already supports nesting (`parentId` FK + `children` relation in Category model)
- All 10 seeded categories are currently flat — mega-menu displays them flat
- When admins create subcategories via existing CRUD, they will appear in the menu (schema-ready)
- No schema migration needed — nesting was designed into the data model from day one

### Keyboard Accessibility
- Desktop mega-menu: `aria-expanded` on trigger, `role="menu"` on panel, `role="menuitem"` on links, Escape to close with focus return
- Mobile menu: focus-trap (close button auto-focused), Escape to close, backdrop click to close, body scroll locked
- Both menus: all interactive elements are native buttons/links (inherently keyboard-accessible)

### RTL Compatibility
- Mega-menu: centered via `left-1/2 -translate-x-1/2` (mirrors automatically)
- Mobile drawer: `start-0` (slides from start edge — right in RTL, left in LTR)
- All icons: Lucide icons (inherently direction-agnostic)

### Breaking Changes
None

### Verification
- TypeScript Passed (zero errors)
- Next Build Passed (55 routes, zero errors)

---

## 2026-07-27 16:00

### Phase
Homepage Marketplace Restructuring + Footer + "For Instructors" Relocation

### Type
Feature — Homepage CMS extended with new section types; site-wide footer added; "For Instructors" link moved from navbar to footer; hero copy updated for marketplace positioning

### Changes

**New CMS section types registered:**

1. `best_instructors` → `src/components/homepage/instructors-rail.tsx`
   - Shows top 8 instructors sorted by enrolled students
   - Displays: avatar, name, domains, rating, course count, student count
   - Links to `/instructors/[id]`
   - Data fetched in `getHomepageData()` from `InstructorProfile` table

2. `why_lnkademy` → `src/components/homepage/why-lnkademy-section.tsx`
   - 5 platform feature highlights: Certificates, Peer Review, AI Assistant, Wallet, Quality Trust
   - Pure presentational, no DB query needed
   - Responsive grid: 1 col mobile, 2 col sm, 5 col lg

**SectionRenderer updated:**
- `src/components/homepage/section-renderer.tsx` — added `best_instructors` and `why_lnkademy` case branches

**Data layer (`src/actions/homepage.ts`):**
- Added `sections: SectionConfig[]` to `HomepageData` type
- Added `topInstructors: InstructorRailData[]` to `HomepageData` type
- Added full type definitions: `SponsoredCourseData`, `RecommendedCourseData`, `PopularCourseData`, `CategoryData`, `InstructorRailData`
- New instructor query in `getHomepageData()` — fetches top 8 `InstructorProfile` records ordered by `totalStudents desc`
- All 6 data fetches run in parallel via `Promise.all`
- Fallback includes empty `topInstructors: []`

**Hero section (`src/components/homepage/hero-section.tsx`):**
- Copy updated: "Learn Skills. Get Certified. Land Jobs." headline
- Subtitle: "Egypt's course marketplace — taught by verified instructors, backed by peer reviews, and powered by AI"
- Secondary CTA changed from `/apply/instructor` → `/for-instructors` ("Teach on LNKADEMY")

**Header (`src/components/layout/header.tsx`):**
- Removed "For Instructors" nav link — only "Courses" remains in desktop nav

**Footer (`src/components/layout/footer.tsx`):**
- New comprehensive site-wide footer component
- 5-column layout: Brand + tagline, Categories (4 hardcoded + "All Categories" link), Company (About, For Instructors, Careers), Support (FAQ, Contact), Legal (Terms, Privacy)
- Bottom bar: copyright, social links (Twitter/X, LinkedIn, Facebook), locale indicator (`Globe` icon + "EN")
- Uses existing design tokens

**Root layout (`src/app/layout.tsx`):**
- Added `<Footer />` component
- Added `<main className="flex-1">` wrapper for sticky footer pattern
- `<body>` now uses `flex flex-col min-h-screen`

**Seed update (`prisma/seed.ts`):**
- Default homepage layout updated: `hero`, `popular_courses`, `category_browser`, `sponsored`, `why_lnkademy`, `recommended_courses`, `best_instructors`
- Replaced old type names: `trending` → `popular_courses`, `categories` → `category_browser`, `personalized` → `recommended_courses`, `instructors` → `best_instructors`

### Breaking Changes
None — existing old-format sections still work via `parseSections()` normalization

### Verification
- TypeScript Passed (zero errors)
- Next Build Passed (55 routes)
- DB re-seeded with new homepage layout

---

## 2026-07-27 14:00

### Phase
Bug Fix: Zod Validation UUID/Cuid Mismatch + Silent Enrollment Failure

### Type
Bug Fix — Systemic validation mismatch: all 40 Prisma models generate `cuid()` IDs but all 49 Zod validators used `.uuid()`, causing every server action accepting an entity ID to reject valid inputs with "Invalid UUID"

### Changes

**Root cause (systemic):**
- `prisma/schema.prisma`: every model uses `@default(cuid())` for its `id` field (40 models)
- `src/lib/validations/*.ts`: every ID field validated with `z.string().uuid()` (49 validators across 5 files)
- Cuid strings (e.g. `cmrwp5s9s000udydc0drz9xsx`) do NOT match RFC4122 UUID format — every valid ID was rejected by Zod
- This broke: enrollment, wallet operations, course/module/lesson CRUD, volunteer/committee operations, admin user management, payout processing, certificate issuance, learning progress, sponsored placement, promo codes, and every other mutation accepting an entity ID

**Fix — Validation strategy corrected platform-wide:**
- Changed `.uuid()` → `.min(1)` in all 5 validation files (49 instances total):
  - `src/lib/validations/learning.ts` — 2 validators (watchPingSchema, markCompleteSchema)
  - `src/lib/validations/wallet.ts` — 14 validators (adminCredit, approveTopUp, rejectTopUp, enrollCourse, createPromoCode, updatePromoCode, purchaseSponsoredPlacement, payoutReview, refundEnrollment, deletePromoCode, issueCertificate)
  - `src/lib/validations/volunteer.ts` — 18 validators (updateCommittee, deleteCommittee, joinCommittee, approveJoinRequest, removeVolunteer, createTask, updateTask, deleteTask, updateTaskStatus, awardPoints)
  - `src/lib/validations/course.ts` — 10 validators (createCategory, updateCategory, reorderCategories, createCourse, updateCourse, createModule, createLesson, updateLesson, publishCourse, unpublishCourse, submitForReview)
  - `src/lib/validations/admin.ts` — 5 validators (updateUserRole, revokeUserRole, reviewInstructorApplication, reviewCourse)
- `src/lib/validations/discussion.ts` and `src/lib/validations/submission.ts` already used `.min(1)` — no change needed

**Fix — Error surfacing in EnrollButton:**
- `src/components/courses/enroll-button.tsx`: improved error extraction in `handleEnroll` catch block — now handles Error instances, serialized error objects with `.message`, and falls back to "Enrollment failed"

**Regression test added:**
- `src/actions/verify-phase5b.ts`: new Test 6 — Zod validation accepts cuid IDs, rejects empty strings

**Regression results:**
- TypeScript strict compilation: zero errors
- `npx next build`: 54 routes, zero errors
- Inline Zod test: cuid accepted ✓, empty rejected ✓, UUID also accepted ✓, old `.uuid()` correctly rejected cuid (confirms bug) ✓
- All 49 routes: HTTP 200
- Security headers: all present

### Files
- `src/lib/validations/learning.ts` — MODIFIED: `.uuid()` → `.min(1)` (2 instances)
- `src/lib/validations/wallet.ts` — MODIFIED: `.uuid()` → `.min(1)` (14 instances)
- `src/lib/validations/volunteer.ts` — MODIFIED: `.uuid()` → `.min(1)` (18 instances)
- `src/lib/validations/course.ts` — MODIFIED: `.uuid()` → `.min(1)` (10 instances)
- `src/lib/validations/admin.ts` — MODIFIED: `.uuid()` → `.min(1)` (5 instances)
- `src/components/courses/enroll-button.tsx` — MODIFIED: improved error extraction in catch block
- `src/actions/verify-phase5b.ts` — MODIFIED: added Test 6 (Zod validation regression)

---

## 2026-07-27 12:00

### Phase
Bug Fix: DB Crash Resilience + Missing Student Dashboard Routes

### Type
Bug Fix — Two reported crashes (1) homepage crashes when Postgres/Redis are unreachable and (2) any student clicking "Dashboard" in sidebar/header hits 404

### Changes

**Problem 1 — Homepage crash on DB outage:**
- Root cause: `getHomepageData()` in `src/actions/homepage.ts` had 4 unprotected Prisma calls; `src/app/page.tsx` called it directly with no error boundary
- Fix: Wrapped entire `getHomepageData()` body in try/catch; returns safe empty defaults (`sections: [], courses: [], categories: []`) on any DB failure — homepage renders gracefully instead of crashing
- Created `docker-compose.yml` (Postgres on 5433 + Redis on 6379, both with `restart: unless-stopped`) — restart policies prevent indefinite outage after server reboot
- Created `src/app/error.tsx` global error boundary — catches unhandled errors from any page with a user-friendly "Something went wrong" UI + "Try again" button + "Back to Home" link
- Verified: stop Postgres → load homepage → HTTP 200, graceful degradation → restart Postgres → homepage fully recovers

**Problem 2 — Missing student dashboard routes (404):**
- Root cause: Sidebar (`sidebar.tsx:37-41`), header (`header.tsx:64,72`), and workspace switcher (`workspace-switcher.tsx:17`) all link to 5 routes that were never built
- Created 5 new pages:
  - `/dashboard` — student dashboard home (enrolled courses with continue button, certificates count, wallet balance, notification count)
  - `/dashboard/wallet` — wallet balance display, top-up request form (amount + payment method + transaction ref + receipt URL), top-up history, wallet ledger history with debit/credit colors
  - `/dashboard/enrollments` — enrolled courses list with status filter (ALL/ACTIVE/COMPLETED/REFUNDED), progress bar, continue learning button
  - `/dashboard/certificates` — certificates list with verification code, course name, issuance date, verify link
  - `/dashboard/notifications` — notifications list with unread indicator, mark read, mark all read, notification type icons

**Server actions added:**
- `getMyWalletLedger()` in `src/actions/wallet.ts` — fetches own wallet ledger entries with Decimal → number serialization
- `getTopUpRequestsByUser()` in `src/actions/wallet.ts` — updated to serialize Decimal amounts to numbers
- `src/actions/notification-dashboard.ts` — thin server action wrappers: `getMyNotifications`, `getUnreadCount`, `markNotificationRead`, `markAllNotificationsRead` (uses existing notification service)

**Regression results:**
- TypeScript strict compilation: zero errors
- `npx next build`: 54 routes (was 49), zero errors
- All 5 new student routes: HTTP 200 for admin, instructor, and student accounts
- All existing routes (21 dashboard routes + 10 public routes + learning player): HTTP 200
- Security headers: all present (X-Frame-Options DENY, X-Content-Type-Options nosniff, Referrer-Policy, Permissions-Policy)

### Files
- `docker-compose.yml` — NEW: Postgres + Redis containers with restart policies
- `src/app/error.tsx` — NEW: global error boundary
- `src/app/dashboard/page.tsx` — NEW: student dashboard home
- `src/app/dashboard/wallet/page.tsx` — NEW: wallet + top-up + ledger
- `src/app/dashboard/enrollments/page.tsx` — NEW: enrolled courses list
- `src/app/dashboard/certificates/page.tsx` — NEW: certificates list
- `src/app/dashboard/notifications/page.tsx` — NEW: notifications list
- `src/actions/wallet.ts` — MODIFIED: added `getMyWalletLedger`, fixed `getTopUpRequestsByUser` Decimal serialization
- `src/actions/notification-dashboard.ts` — NEW: thin notification wrappers
- `src/actions/homepage.ts` — MODIFIED: `getHomepageData()` wrapped in try/catch

---

## 2026-07-27 10:00

### Phase
Phase 14 (Security Hardening + Full Regression — FINAL PHASE)

### Type
Feature — Rate limiting, security headers, XSS sanitization, audit/validation gap filling, full regression pass

### Files
- `src/lib/rate-limit.ts` (new — Redis-backed rate limiter using `rate-limiter-flexible`, configurable per-key limits)
- `src/lib/sanitize.ts` (new — DOMPurify wrapper with restricted allowlist for TEXT lesson content)
- `next.config.ts` (updated — added security response headers: X-Frame-Options DENY, X-Content-Type-Options nosniff, Referrer-Policy, Permissions-Policy, X-XSS-Protection)
- `src/components/learning/player.tsx` (updated — XSS sanitization on `dangerouslySetInnerHTML` for TEXT lessons)
- `src/lib/validations/learning.ts` (new — `watchPingSchema`, `markCompleteSchema`)
- `src/lib/validations/homepage.ts` (new — `saveLayoutSchema`)
- `src/lib/validations/wallet.ts` (updated — added `refundEnrollmentSchema`, `deletePromoCodeSchema`, `issueCertificateSchema`)
- `src/actions/learning.ts` (updated — rate limiting on `recordWatchPing` and `markLessonComplete`, Zod validation, audit logging on completion events)
- `src/actions/wallet.ts` (updated — rate limiting on `submitTopUpRequest` and `adminDirectCredit`)
- `src/actions/enrollment.ts` (updated — rate limiting on `enrollCourse`, Zod validation on `refundEnrollment`)
- `src/actions/payout.ts` (updated — rate limiting on `requestPayout`, Zod validation)
- `src/actions/homepage.ts` (updated — rate limiting on `saveHomepageLayout`, Zod validation, audit logging)
- `src/actions/auth.ts` (updated — rate limiting on `completeSignUp`, Zod validation, audit logging)
- `src/actions/certificate.ts` (updated — Zod validation on `issueCertificate`)
- `src/actions/promo.ts` (updated — Zod validation on `deletePromoCode`)

### Summary
Implemented rate limiting on 7 sensitive mutation points (watch ping, enrollment, top-up, admin credit, payout, homepage layout, sign-up) using Redis-backed `rate-limiter-flexible`. Added security response headers (X-Frame-Options DENY, X-Content-Type-Options nosniff, Referrer-Policy strict-origin-when-cross-origin, Permissions-Policy, X-XSS-Protection). Sanitized stored XSS vector in TEXT lesson content via DOMPurify. Filled 4 audit logging gaps (watch ping auto-completion, manual lesson completion, homepage layout save, sign-up). Filled 7 Zod validation gaps across enrollment, payout, certificate, learning, and homepage actions. Full regression pass verified: 49 routes build cleanly, all admin pages (13), instructor pages (5), volunteer pages (3), learning player, SEO (robots.txt, sitemap.xml, JSON-LD, OG tags), auth flows, course catalog, course detail, instructor profile, student profile — all returning HTTP 200. TypeScript strict compilation: zero errors.

### Reason
Phase 14 is the final phase — full-system security hardening and regression pass. Rate limiting protects against brute-force and spam. Security headers harden against clickjacking, MIME sniffing, and information leakage. XSS sanitization closes a stored XSS vector in instructor-authored TEXT lesson content. Audit/validation gap filling ensures complete observability and input validation across all mutation points. Regression pass confirms all prior phases still function correctly after security additions.

### Regression Risk
Medium — rate limiting could affect legitimate high-frequency users; mitigated by generous limits (10/min for watch pings, 5/min for enrollments, etc.). Security headers could theoretically break iframe embedding if used externally; X-Frame-Options DENY is appropriate for a learning platform. DOMPurify sanitization is restrictive but preserves all standard rich-text formatting.

---

## 2026-07-27 03:40

### Phase
Phase 12 (SEO — Module 13)

### Type
Feature — Dynamic robots.txt, dynamic sitemap.xml, per-page metadata with OG/Twitter cards, JSON-LD structured data on course and instructor pages, canonical URLs

### Files
- `src/app/robots.ts` (new — dynamic `MetadataRoute.Robots`, disallows `/dashboard/`, `/dev/`, `/api/`, `/sign-in`, `/sign-up`, `/apply/`, includes sitemap URL)
- `src/app/sitemap.ts` (new — dynamic `MetadataRoute.Sitemap`, queries DB for published courses, instructor profiles, public student profiles, certificate verification pages, static pages)
- `src/app/courses/[slug]/page.tsx` (updated — added `generateMetadata()` with title/description/OG/Twitter/canonical + JSON-LD Course schema)
- `src/app/instructors/[id]/page.tsx` (updated — added `generateMetadata()` with title/description/OG/Twitter/canonical + JSON-LD Person schema)
- `src/app/u/[username]/page.tsx` (updated — added `generateMetadata()` with title/description/OG/Twitter/canonical)
- `src/app/courses/page.tsx` (updated — enriched static metadata with OG/Twitter tags)
- `.env` (updated — added `NEXT_PUBLIC_BASE_URL`)

### Summary
Implemented full SEO layer: dynamic robots.txt and sitemap.xml generated from live DB data; per-page `<title>`, `<meta>` description, OpenGraph, Twitter cards, and canonical URLs on course detail, instructor profile, student profile, and catalog pages; JSON-LD structured data (`Course` and `Person` schemas) on course and instructor pages for search engine rich results. Sitemap dynamically enumerates all published courses, instructor profiles, public student profiles, and certificate verification URLs. Build passes at 45 routes, zero errors. All verification complete at runtime.

### Reason
SEO module required by Module 13 of Architecture Plan. Dynamic generation from DB ensures sitemap/robots.txt always reflect live state without manual rebuilds. JSON-LD structured data enables rich result previews in Google and other search engines.

### Regression Risk
Low — additive-only changes; no existing behavior modified.

### Architecture Impact
Minor — adds two new route handlers (`robots.ts`, `sitemap.ts`) and metadata exports on four existing pages.

### Breaking Changes
None

### Verification
- TypeScript Passed
- Next Build Passed

---

## 2026-07-27 16:00

### Phase
Dashboard Redesign — Student, Instructor, Admin Control Centers

### Type
Feature — Complete visual and structural redesign of all three role dashboards with role-specific layouts, real data widgets, and motion polish

### Changes

**Confirmed issue (pre-fix):**
- All three dashboards used the same `StatCard` component (icon + label + number) → flat list → quick actions
- Identical visual language, zero charts, zero progress visualization, zero role-specific layout

**New data layer:**
- `src/actions/recommendation.ts` — new server action file:
  - `getRecommendedCoursesForDashboard(limit)` — wraps `lib/services/recommendation.ts` for client use
  - `getMyPendingPeerReviews()` — queries SUBMITTED submissions in enrolled courses, filters out own/already-reviewed
  - `getMyNotifications(limit)` — thin wrapper for notification service

**New shared components (6):**
- `src/components/dashboard/stat-ring.tsx` — animated SVG circular progress ring with count-up animation
- `src/components/dashboard/tilt-card.tsx` — perspective 3D tilt on mouse hover
- `src/components/dashboard/earnings-chart.tsx` — CSS-only bar chart with staggered entrance animation
- `src/components/dashboard/activity-feed.tsx` — scrollable audit log feed with action-type icons/colors
- `src/components/dashboard/recommendation-rail.tsx` — horizontal scrollable course recommendation cards
- `src/components/dashboard/health-indicator.tsx` — color-coded status badge with count, deep-links to queues

**Student dashboard — REWRITTEN:**
- Hero banner, tilt stat cards, animated progress rings per course, peer reviews due, recommendation rail, certificates gallery, wallet activity, notifications

**Instructor dashboard — REWRITTEN:**
- Hero banner, tilt stat cards, earnings bar chart, course performance, needs-attention section, recent enrollments, quick actions

**Admin dashboard — REWRITTEN:**
- Hero banner, tilt stat cards, platform health queue (4 deep-linkable indicators), audit log activity feed, revenue overview, management links

### Verification
- TypeScript: zero errors
- Build: 55 routes, zero errors

---

## 2026-07-27 15:30

### Phase
Learning Player Redesign + AI Assistant Panel

### Type
Feature — UI redesign of `/courses/[slug]/learn` layout and addition of persistent AI assistant panel

### Changes

**New component:**
- `src/components/learning/ai-assistant-panel.tsx` — Floating AI assistant panel with polished chat UI
  - Message bubbles (user right-aligned, assistant left-aligned)
  - Input box with send button and Enter-to-send
  - Typing indicator animation (three bouncing dots)
  - Collapsible: starts as floating FAB button, expands to 380x520px panel
  - Static "still in development" response — no real AI backend calls
  - ONE instance per course page load (single `<AiAssistantPanel>` at Player root)
  - RTL-compatible (uses `end-6` instead of `right-6`)

**Rewritten component:**
- `src/components/learning/player.tsx` — Complete player redesign
  - **Tabs**: Attachments | Discussion | Notes replace flat stack layout
    - Attachments tab: hidden when lesson has no attachments, shows file list with icon + name + size
    - Discussion tab: existing `DiscussionThread` component, unchanged
    - Notes tab: local textarea with `localStorage` persistence per lesson, no backend
  - **Lesson info card**: wrapped in rounded `bg-surface` card with border for visual separation
  - **AI panel integration**: single `<AiAssistantPanel courseId={course.id} />` at component root
  - All existing logic preserved: video playback, watch pings (anti-cheat), mark complete, module sidebar, URL-based lesson navigation

**Design decisions:**
- AI panel uses floating FAB → expand pattern (not collapsible side panel) to avoid stealing horizontal space from the lesson sidebar
- Notes use `localStorage` keyed by lesson ID — no backend needed, client-only
- Tabs filter hides "Attachments" tab entirely when lesson has no attachments
- `animate-in slide-in-from-bottom-4 fade-in` for panel open animation

### Verification
- TypeScript: zero errors (`npx tsc --noEmit` passes)
- Build: 55 routes, zero errors (`npx next build` passes)
- Unauthenticated learning page returns 404 (correct — `requireEnrollment` throws → `notFound()`)
- No regressions to video playback, anti-cheat pings, mark-complete, or discussion

---

## 2026-07-22 16:30

### Phase
Phase 2

### Type
Feature — Database Setup & Auth Verification

### Files
- `.env`
- `prisma.config.ts`
- `prisma/seed.ts`
- `prisma/migrations/20260722162541_init/migration.sql`
- `src/lib/auth.ts`
- `src/lib/hooks.ts`
- `src/actions/auth.ts`
- `src/components/layout/sidebar.tsx`
- `src/components/layout/workspace-switcher.tsx`

### Summary
Set up PostgreSQL via Docker (container `my-postgres`, port 5433, password `your_password`). Created database `lnkademy` and applied initial Prisma migration. Re-seeded with fixed password hashes (using `hashPassword` from `better-auth/crypto` instead of raw `crypto.scryptSync`). Verified full auth flow: sign-in (all 3 demo accounts), sign-up (auto-assigns Student role + Wallet), session persistence, sign-out. Created `useUserRoles()` client hook to replace broken `session.user.roleAssignments` pattern in sidebar and workspace-switcher. Added `getUserRoles()` and `completeSignUp()` server actions. Removed `autoAssignStudentRole` plugin (was crashing server process); sign-up page calls `completeSignUp` server action as fallback. All 5 users verified in database with correct roles and wallets. `npx next build` passes with zero errors.

### Reason
Phase 2 is the critical verification checkpoint — ensures the database layer, Prisma migrations, seed data, and auth flows all work end-to-end before building feature modules on top.

### Regression Risk
Medium — database schema applied, seed data loaded; subsequent modules depend on these tables.

### Architecture Impact
Moderate — establishes verified auth flow, role assignment pattern, and DB access layer.

### Breaking Changes
None

### Decisions
- **Password hashing**: Must use `hashPassword` from `better-auth/crypto` (not `crypto.scryptSync`); stored format is `salt:hash` (hex)
- **Role assignment**: Client-side `completeSignUp` server action instead of `databaseHooks` plugin (plugin crashed server)
- **better-auth provider**: `"postgresql"` (not `"prisma"`) for Prisma adapter
- **useUserRoles() hook**: Server action + client hook replaces accessing `roleAssignments` from better-auth session

### Verification
- TypeScript Passed
- Prisma Migrate Passed (`20260722162541_init`)
- Prisma Generate Passed
- Seed Passed (3 users, 4 role assignments, 3 wallets, 10 settings, 10 categories)
- Sign-In Passed (all 3 demo accounts)
- Sign-Up Passed (creates user + auto-assigns Student role + Wallet)
- Session Persistence Passed
- Sign-Out Passed
- Next Build Passed (zero type errors)

---

## 2026-07-22 00:02

### Phase
Phase 1

### Type
Feature — Services & Validation

### Files
- `src/lib/services/wallet.ts`
- `src/lib/services/settings.ts`
- `src/lib/services/notification.ts`
- `src/lib/services/audit.ts`
- `src/lib/storage.ts`
- `src/lib/validations/auth.ts`
- `src/lib/validations/course.ts`
- `src/lib/validations/wallet.ts`
- `src/lib/validations/admin.ts`
- `src/lib/validations/volunteer.ts`
- `src/lib/validations/index.ts`
- `src/lib/utils.ts`

### Summary
Created domain service layer: wallet (transactional balance updates with verification), platform settings (typed getters), notifications (CRUD + unread count), audit (create + query). Implemented abstracted file storage interface with localStorage provider. Created comprehensive Zod validation schemas for auth, course, wallet, admin, and volunteer domains.

### Reason
Service layer and validation are prerequisites for all server actions in subsequent modules.

### Regression Risk
Low

### Architecture Impact
Minor — establishes patterns used by all feature modules.

### Breaking Changes
None

### Verification
- TypeScript Passed
- Next Build Passed

---

## 2026-07-22 00:03

### Phase
Phase 1

### Type
Feature — UI Foundation

### Files
- `src/app/layout.tsx`
- `src/app/page.tsx`
- `src/components/layout/header.tsx`
- `src/components/layout/sidebar.tsx`
- `src/components/layout/workspace-switcher.tsx`
- `src/app/dev/style-guide/page.tsx`

### Summary
Created base application layout, header with auth-aware user menu, role-aware sidebar navigation, and multi-role workspace switcher component. Created design token reference page for development.

### Reason
UI foundation needed for all page implementations in subsequent modules.

### Regression Risk
Low

### Architecture Impact
Minor — establishes component patterns and design system.

### Breaking Changes
None

### Verification
- TypeScript Passed
- Next Build Passed

---

## 2026-07-27 22:00

### Phase
Dashboard Routing Bug Fix — Server-Side Role-Based Redirect

### Type
Bug Fix — Multi-role accounts (Admin, Instructor, Volunteer, Committee Head) all saw the Student dashboard regardless of workspace selection; "Dashboard" links in header, mobile menu, and sidebar were hardcoded to `/dashboard`

### Changes

**New files:**

1. `src/components/dashboard/student-dashboard.tsx` — Extracted client component containing all student dashboard UI (was previously inline in `page.tsx`)

**Modified files:**

2. `src/app/dashboard/page.tsx` — Converted from `"use client"` student-only page to a Server Component that:
   - Reads session via `auth.api.getSession()`
   - Queries `RoleAssignment` table for user's active roles
   - Redirects to role-specific dashboard by priority: ADMIN/SUPER_ADMIN → `/dashboard/admin`, INSTRUCTOR → `/dashboard/instructor`, VOLUNTEER/COMMITTEE_HEAD/COMMITTEE_VICE_HEAD → `/dashboard/volunteer`
   - Renders `<StudentDashboard />` only for STUDENT-only accounts

### Root Cause
Three separate issues combined:
1. Header "Dashboard" link hardcoded `href="/dashboard"`
2. Mobile menu "Dashboard" link hardcoded `href="/dashboard"`
3. Sidebar "Home" link hardcoded `href="/dashboard"`
4. `/dashboard/page.tsx` was a `"use client"` component that unconditionally rendered the Student dashboard with no server-side role check

### Fix
Rather than updating every "Dashboard" link individually, the root `/dashboard` page now acts as a smart router: it checks the user's roles server-side and redirects to the appropriate workspace. All existing links to `/dashboard` automatically benefit from this fix with zero client-side changes.

### Summary
Server-side role-based redirect at `/dashboard` root ensures every "Dashboard" entry point (header, mobile menu, sidebar, workspace switcher) routes multi-role accounts to their correct workspace. Workspace Switcher was already working correctly — it navigated to the right URLs on click, but the "Dashboard" link elsewhere ignored the selection.

### Reason
Multi-role accounts need distinct dashboards per their roles. The workspace switcher selected the correct route but other navigation entry points were hardcoded to the student dashboard.

### Regression Risk
Low — only adds a server-side redirect; existing role-specific pages unchanged.

### Architecture Impact
None — reuses existing role-specific dashboard pages.

### Breaking Changes
None

### Verification
- TypeScript Passed
- Next Build Passed (55 routes, zero errors)
