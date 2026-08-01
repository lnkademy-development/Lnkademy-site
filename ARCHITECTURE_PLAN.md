# LNKADEMY — Architecture Plan (v2.0)
**Date:** 2026-07-22 (updated 2026-07-28)  
**Status:** APPROVED — All open questions resolved. Implementation in progress.

---

## 1. Resolved Tech Stack

| Package | Version | Date Resolved | Notes |
|---|---|---|---|
| Next.js | 16.2.11 (LTS) | 2026-07-22 | App Router, Turbopack, proxy (not middleware) |
| React | 19.2.8 | 2026-07-22 | |
| TypeScript | ~5.8 (bundled w/ Next 16) | 2026-07-22 | strict mode |
| Prisma | 7.9.0 | 2026-07-22 | |
| Tailwind CSS | 4.3.3 | 2026-07-22 | CSS-first config (v4 style) |
| Radix UI | 1.6.4 (`radix-ui`) | 2026-07-22 | Unified package, headless primitives |
| Zod | 4.4.3 | 2026-07-22 | Schema validation, shared client/server |
| better-auth | 1.6.23 | 2026-07-22 | Next.js 16 compatible, TypeScript-first, plugin model |
| next-intl | 4.13.3 | 2026-07-22 | i18n routing, en/ar, RTL |
| Lucide React | 1.25.0 | 2026-07-22 | |
| BullMQ | 5.80.10 | 2026-07-22 | Background jobs, requires Redis |
| @hello-pangea/dnd | 18.0.1 | 2026-07-22 | Drag-and-drop for homepage CMS editor |
| PostgreSQL | 16+ | — | Database |
| Redis | 7+ | — | Required by BullMQ for job queues |

**Auth Decision:** better-auth over NextAuth/Auth.js.
- Rationale: NextAuth v5 remains beta and is now maintenance-only; the maintainers themselves recommend better-auth for greenfield projects. better-auth is TypeScript-first with full type inference, has a plugin model (admin, RBAC), and is confirmed compatible with Next.js 16 via proxy.

---

## 2. Data Model (Prisma Schema)

### Core Identity & Auth

```
User (base identity — one per person)
  id                UUID (PK)
  email             String (unique)
  name              String
  username          String (unique, slugified)
  avatarUrl         String?
  locale            String ("en" | "ar")
  createdAt         DateTime
  updatedAt         DateTime

  ── relations ──
  roleAssignments   RoleAssignment[]
  wallet            Wallet?
  enrollments       Enrollment[]
  coursesCreated    Course[]           (as instructor)
  certificates      Certificate[]
  notifications     Notification[]
  auditLogs         AuditLog[]         (as actor)
  topUpRequests     TopUpRequest[]
  instructorProfile InstructorProfile?
  volunteerProfile  VolunteerProfile?
  affiliateProfile  AffiliateProfile?
  publicProfile     PublicProfile?
  sessions          Session[]          (better-auth)
  accounts          Account[]          (better-auth, OAuth)
```

### Role & Permission System

```
RoleAssignment
  id                UUID (PK)
  userId            FK → User
  role              Enum [STUDENT, INSTRUCTOR, INSTRUCTOR_ASSOCIATE, AFFILIATE, VOLUNTEER, COMMITTEE_HEAD, COMMITTEE_VICE_HEAD, HEAD_OF_VOLUNTEERS, ADMIN, SUPER_ADMIN]
  scopeType         Enum [GLOBAL, COURSE, COMMITTEE]
  scopeId           String?           (course ID or committee ID when scoped)
  grantedByUserId   FK → User?
  grantedAt         DateTime
  revokedAt         DateTime?
  notes             String?

AdminPageGrant     (per-user per-page access for ADMIN role; SUPER_ADMIN bypasses)
  id                UUID (PK)
  userId            FK → User (cascade)
  page              String            (admin section href, e.g. "/dashboard/admin/payouts")
  grantedByUserId   FK → User? (set null)
  grantedAt         DateTime
  @@unique([userId, page])
```

**Authorization module:** `can(user, action, resource)` — single reusable function called from every server action. Actions are string constants (e.g. `course.create`, `wallet.topup.approve`, `volunteer.task.assign`). Scopes checked against `RoleAssignment.scopeType` + `scopeId`.

### Course Catalog

```
Category
  id                UUID (PK)
  name              String (i18n key)
  slug              String (unique)
  icon              String?           (Lucide icon name)
  parentId          FK → Category?    (for nested categories)
  sortOrder         Int
  createdAt         DateTime

Course
  id                UUID (PK)
  slug              String (unique, auto-generated)
  title             String
  description       String (rich text)
  categoryId        FK → Category
  instructorId      FK → User
  price             Decimal?          (null = free, EGP)
  level             Enum [BEGINNER, INTERMEDIATE, ADVANCED]
  language          Enum [EN, AR]
  thumbnailUrl      String?
  previewVideoUrl   String?
  status            Enum [DRAFT, PENDING_REVIEW, PUBLISHED, ARCHIVED]
  publishedAt       DateTime?
  enrolledCount     Int (denormalized, updated on enrollment)
  averageRating     Float (denormalized, updated on review)
  createdAt         DateTime
  updatedAt         DateTime

  ── relations ──
  modules           Module[]
  enrollments       Enrollment[]
  reviews           CourseReview[]
  discussions       DiscussionChannel[]
  submissions       ProjectSubmission[]
  promoCodes        PromoCode[]
  sponsoredPlacements SponsoredPlacement[]

Module
  id                UUID (PK)
  courseId           FK → Course
  title             String
  sortOrder         Int

  ── relations ──
  lessons           Lesson[]

Lesson
  id                UUID (PK)
  moduleId          FK → Module
  title             String
  type              Enum [VIDEO, TEXT, ATTACHMENT, ASSIGNMENT]
  content           String?           (markdown/text for TEXT type)
  videoUrl          String?           (signed URL at serve-time)
  videoDurationSec  Int?              (declared duration, used for anti-cheat)
  attachments       LessonAttachment[]
  sortOrder         Int
  isPreview         Boolean           (free preview or locked)

LessonAttachment
  id                UUID (PK)
  lessonId          FK → Lesson
  fileName          String
  fileUrl           String
  fileSize          Int
```

### Wallet & Payments

```
Wallet
  id                UUID (PK)
  userId            FK → User (unique)
  balance           Decimal           (current balance, derived but cached for performance; authoritative source is ledger sum)
  currency          String ("EGP")
  createdAt         DateTime
  updatedAt         DateTime

  ── relations ──
  ledgerEntries     WalletLedgerEntry[]
  topUpRequests     TopUpRequest[]
  payoutRequests    PayoutRequest[]

WalletLedgerEntry (append-only audit trail)
  id                UUID (PK)
  walletId          FK → Wallet
  amount            Decimal           (+ for credit, - for debit)
  balanceAfter      Decimal           (snapshot after this entry)
  type              Enum [TOP_UP, ENROLLMENT_PURCHASE, ENROLLMENT_REFUND, ADMIN_ADJUSTMENT, INSTRUCTOR_EARNING, PAYOUT, SPONSORED_PLACEMENT, PROMO_DISCOUNT]
  referenceType     String?           (e.g. "TopUpRequest", "Enrollment", "PayoutRequest")
  referenceId       String?           (FK to the originating entity)
  description       String
  createdByUserId   FK → User?        (for ADMIN_ADJUSTMENT)
  reason            String?           (admin-provided reason)
  createdAt         DateTime

TopUpRequest
  id                UUID (PK)
  userId            FK → User
  amount            Decimal
  paymentMethod     Enum [VODAFONE_CASH, INSTAPAY, BANK_TRANSFER, OTHER]
  transactionRef    String
  receiptUrl        String
  status            Enum [PENDING_APPROVAL, APPROVED, REJECTED]
  reviewedByUserId  FK → User?
  rejectionReason   String?
  createdAt         DateTime
  reviewedAt        DateTime?

PayoutRequest
  id                UUID (PK)
  userId            FK → User          (instructor/affiliate)
  amount            Decimal
  paymentMethod     String
  paymentDetails    String             (bank account, wallet number, etc.)
  status            Enum [PENDING_APPROVAL, APPROVED, PROCESSING, COMPLETED, REJECTED]
  reviewedByUserId  FK → User?
  rejectionReason   String?
  dueBy             DateTime?          (SLA window for admin visibility)
  createdAt         DateTime
  reviewedAt        DateTime?
  completedAt       DateTime?

  Note (2026-08-01 4th): `getInstructorEarnings` is approval-state-aware — `pendingPayoutAmount` = PENDING_APPROVAL, `approvedPayoutAmount` = APPROVED+PROCESSING, `completedPayoutAmount` = COMPLETED. Wallet is debited on approval, so APPROVED funds leave `availableForPayout`.

PromoCode
  id                UUID (PK)
  code              String (unique)
  discountType      Enum [PERCENTAGE, FIXED]
  discountValue     Decimal
  maxUses           Int?
  currentUses       Int
  expiresAt         DateTime?
  courseId           FK → Course?       (null = platform-wide)
  isActive          Boolean
  createdByUserId   FK → User
  createdAt         DateTime

PromoCodePurchase
  id                UUID (PK)
  instructorId      FK → User
  courseId           FK → Course
  validityTierId    FK → PromoCodeValidityTier
  studentCount      Int
  courseHours       Float
  packagePrice      Decimal (server-computed)
  proposedCode      String? (instructor's suggested code)
  activatedCode     String? (actual code activated, may differ if admin edited)
  status            Enum [PENDING_APPROVAL, APPROVED, REJECTED]
  reviewedByUserId  FK → User?
  rejectionReason   String?
  reviewedAt        DateTime?
  createdAt         DateTime

Enrollment
  id                UUID (PK)
  userId            FK → User
  courseId           FK → Course
  status            Enum [ACTIVE, COMPLETED, CANCELLED, REJECTED]
  walletDebitEntryId FK → WalletLedgerEntry?  (null for free courses)
  enrolledAt        DateTime
  completedAt       DateTime?
  progressPercent   Float             (0-100, updated from watch tracking)
  lastActivityAt    DateTime

  ── unique constraint ──
  @@unique([userId, courseId])
```

### Learning Player & Progress

```
LessonProgress
  id                UUID (PK)
  userId            FK → User
  lessonId          FK → Lesson
  watchedDurationSec Float           (server-side accumulated, anti-cheat)
  completed         Boolean
  completedAt       DateTime?
  lastPingAt        DateTime

  ── unique constraint ──
  @@unique([userId, lessonId])

Certificate
  id                UUID (PK)
  userId            FK → User
  courseId           FK → Course
  verificationCode  String (unique, 12-char alphanumeric)
  issuedAt          DateTime
  pdfUrl            String?

  ── unique constraint ──
  @@unique([userId, courseId])
```

### Peer Review / Capstone

```
ProjectSubmission
  id                UUID (PK)
  courseId           FK → Course
  userId            FK → User
  title             String
  description       String
  submissionUrl     String
  submittedAt       DateTime
  status            Enum [SUBMITTED, UNDER_REVIEW, REVIEWED]

PeerReview
  id                UUID (PK)
  submissionId      FK → ProjectSubmission
  reviewerId        FK → User
  rubricScores      Json              (structured: { criterion: score, ... })
  feedback          String
  score             Float             (computed from rubric)
  createdAt         DateTime

  ── unique constraint ──
  @@unique([submissionId, reviewerId])
```

### Community / Discussion

```
DiscussionChannel
  id                UUID (PK)
  courseId           FK → Course
  name              String
  createdAt         DateTime

DiscussionMessage
  id                UUID (PK)
  channelId         FK → DiscussionChannel
  authorId          FK → User
  content           String
  isPinned          Boolean
  parentMessageId   FK → DiscussionMessage?   (for threaded replies)
  createdAt         DateTime
  updatedAt         DateTime?
```

### Volunteer / Committee / HR

```
Committee
  id                UUID (PK)
  name              String
  description       String?
  headUserId        FK → User?        (Committee Head)
  viceHeadUserId    FK → User?        (Committee Vice-Head)
  createdAt         DateTime

VolunteerProfile
  id                UUID (PK)
  userId            FK → User (unique)
  committeeId       FK → Committee
  pointsBalance     Float             (cached; authoritative = PointsLedger sum)
  joinedAt          DateTime

PointsLedgerEntry
  id                UUID (PK)
  volunteerProfileId FK → VolunteerProfile
  amount            Float             (+ for award, - for deduction)
  balanceAfter      Float
  type              Enum [TASK_COMPLETION, BONUS, PENALTY, MANUAL_ADJUSTMENT]
  taskId            FK → Task?
  awardedByUserId   FK → User
  reason            String
  createdAt         DateTime

Task
  id                UUID (PK)
  committeeId       FK → Committee
  title             String
  description       String?
  pointValue        Float
  assignedToUserId  FK → User?        (null = open to committee)
  status            Enum [TO_DO, IN_PROGRESS, DONE]
  submissionUrl     String?
  notes             String?
  createdByUserId   FK → User
  createdAt         DateTime
  completedAt       DateTime?
```

### Instructor Module

```
InstructorProfile
  id                UUID (PK)
  userId            FK → User (unique)
  bio               String
  experience        String?
  domains           String[]          (teaching domains)
  cvUrl             String?
  socialLinks       Json              (twitter, linkedin, youtube, etc.)
  themeConfig       Json?             (constrained brand-safe tokens: colors, fonts)
  verified          Boolean
  totalStudents     Int (denormalized)
  publishedCourses  Int (denormalized)
  averageRating     Float (denormalized)
  createdAt         DateTime
```

### Affiliate / Marketer

```
AffiliateProfile
  id                UUID (PK)
  userId            FK → User (unique)
  referralCode      String (unique)
  totalReferrals    Int
  totalCommission   Decimal
  createdAt         DateTime

ReferralTracking
  id                UUID (PK)
  affiliateId       FK → AffiliateProfile
  referredUserId    FK → User
  courseId           FK → Course?
  commissionAmount  Decimal
  status            Enum [PENDING, PAID, EXPIRED]
  createdAt         DateTime
```

### Shared Role Application (Instructor / Affiliate)

```
RoleApplication
  id                UUID (PK)
  userId            FK → User
  targetRole        Enum [INSTRUCTOR, AFFILIATE]
  status            Enum [APPLIED, PENDING_REVIEW, APPROVED, REJECTED]
  payload           Json              (structured: bio, experience, domains, cvUrl for instructor; referral strategy for affiliate)
  reviewedByUserId  FK → User?
  rejectionReason   String?
  createdAt         DateTime
  reviewedAt        DateTime?

  ── unique constraint ──
  @@unique([userId, targetRole])
```

### Peer Review / Capstone Rubric

```
RubricCriterion
  id                UUID (PK)
  courseId           FK → Course
  title             String            (e.g. "Code Quality", "Design")
  maxScore          Int               (always 5)
  sortOrder         Int
  createdAt         DateTime
```

### Homepage CMS / Layout Config

```
HomepageLayoutConfig
  id                UUID (PK)
  locale            String ("en" | "ar")
  sections          Json              (ordered array of section objects)
  updatedAt         DateTime
  updatedByUserId   FK → User

  ── sections JSON shape ──
  [
    { "type": "hero", "enabled": true, "order": 0, "config": {...} },
    { "type": "trending", "enabled": true, "order": 1, "config": { "limit": 8 } },
    { "type": "categories", "enabled": true, "order": 2, "config": { "style": "rail" } },
    { "type": "sponsored", "enabled": true, "order": 3, "config": { "limit": 6 } },
    { "type": "personalized", "enabled": true, "order": 4, "config": { "limit": 8 } },
    { "type": "instructors", "enabled": true, "order": 5, "config": { "limit": 6 } }
  ]

SponsoredPlacement
  id                UUID (PK)
  courseId           FK → Course
  homepageSection   String            (e.g. "sponsored")
  startDate         DateTime
  endDate           DateTime
  costEntryId       FK → WalletLedgerEntry
  createdAt         DateTime
```

### Platform Settings

```
PlatformSetting
  id                UUID (PK)
  key               String (unique)   (e.g. "min_payout_amount_egp", "enrollment_requires_approval", "certificate_min_progress")
  value             String            (typed via Zod at application layer)
  valueType         Enum [NUMBER, BOOLEAN, STRING, JSON]
  description       String
  updatedAt         DateTime
  updatedByUserId   FK → User
```

### Notifications

```
Notification
  id                UUID (PK)
  userId            FK → User
  type              String            (e.g. "enrollment_approved", "topup_rejected")
  title             String
  body              String
  link              String?           (deep link to relevant page)
  read              Boolean
  createdAt         DateTime
```

### Audit Log

```
AuditLog
  id                UUID (PK)
  actorUserId       FK → User
  action            String            (e.g. "course.publish", "wallet.credit.admin", "role.grant")
  targetType        String            (e.g. "Course", "Wallet", "User")
  targetId          String
  details           Json              (before/after snapshots, reason strings)
  ipAddress         String?
  createdAt         DateTime
```

### Sponsored Placement Pricing (Admin-Managed)

```
SponsoredPlacementRate
  id                UUID (PK)
  sectionKey        String            (e.g. "homepage_sponsored_rail")
  pricePerDay       Decimal           (EGP)
  isActive          Boolean
  createdAt         DateTime
  updatedAt         DateTime
```

---

## 3. Route Map

### Public Routes (no auth required)
| Route | Type | Description |
|---|---|---|
| `/` | Page | Homepage (CMS-driven sections) |
| `/[locale]/...` | i18n prefix | All routes are locale-prefixed |
| `/courses` | Page | Catalog with advanced filtering |
| `/courses/[slug]` | Page | Course detail |
| `/instructors/[id]` | Page | Instructor public profile |
| `/u/[username]` | Page | Student public profile (SEO) |
| `/verify/[code]` | Page | Certificate verification |
| `/for-instructors` | Page | Instructor landing page |
| `/apply/instructor` | Page | Instructor application form |
| `/auth/sign-in` | Page | Sign in |
| `/auth/sign-up` | Page | Sign up |
| `/dev/style-guide` | Page | Internal design token reference |
| `/api/auth/[...all]` | API | better-auth catch-all |

### Protected Routes — Student
| Route | Type | Description |
|---|---|---|
| `/dashboard` | Page | Student dashboard |
| `/dashboard/enrollments` | Page | My enrollments |
| `/dashboard/wallet` | Page | Wallet + top-up |
| `/dashboard/certificates` | Page | My certificates |
| `/dashboard/notifications` | Page | Notification center |
| `/courses/[slug]/learn` | Page | Learning player |

### Protected Routes — Instructor
| Route | Type | Description |
|---|---|---|
| `/dashboard/instructor` | Page | Instructor overview — hero (Manage Courses CTA) + stats + earnings + Manage Courses per-course control cards + course performance + recent enrollments + quick actions |
| `/dashboard/instructor/courses` | Page | Course list |
| `/dashboard/instructor/courses/new` | Page | Course builder (create) |
| `/dashboard/instructor/courses/[id]/edit` | Page | Course builder (edit) |
| `/dashboard/instructor/analytics` | Page | Analytics dashboard |
| `/dashboard/instructor/earnings` | Page | Earnings & payouts |
| `/dashboard/instructor/assistants` | Page | Manage assistants |
| `/dashboard/instructor/promo-codes` | Page | Promo code purchases list |
| `/dashboard/instructor/promo-codes/new` | Page | Create promo code package |

### Protected Routes — Volunteer
| Route | Type | Description |
|---|---|---|
| `/dashboard/volunteer` | Page | Volunteer dashboard |
| `/dashboard/volunteer/tasks` | Page | Task list |
| `/dashboard/volunteer/points` | Page | Points history |

### Protected Routes — Admin
| Route | Type | Description |
|---|---|---|
| `/dashboard/admin` | Page | Admin dashboard |
| `/dashboard/admin/users` | Page | User management |
| `/dashboard/admin/topup-requests` | Page | Top-up approvals |
| `/dashboard/admin/courses` | Page | Course review/publish |
| `/dashboard/admin/role-applications` | Page | Instructor/Affiliate application approvals |
| `/dashboard/admin/payouts` | Page | Payout approvals |
| `/dashboard/admin/promo-codes` | Page | Promo code management |
| `/dashboard/admin/settings` | Page | Platform settings |
| `/dashboard/admin/audit-log` | Page | Audit trail (super admin) |
| `/dashboard/admin/homepage-editor` | Page | Drag-and-drop homepage CMS |
| `/dashboard/admin/sponsored-pricing` | Page | Sponsored placement rate card |
| `/dashboard/admin/committees` | Page | Committee management |
| `/dashboard/admin/affiliates` | Page | Affiliate overview |
| `/dashboard/admin/admin-management` | Page | Admin account management (SUPER_ADMIN only) — promote/invite admins, per-page grants, demo accounts |

### API Routes (Server Actions preferred for mutations)
Most mutations will be implemented as Next.js Server Actions (typed, co-located with forms). Data fetching will use typed Server Component patterns or dedicated data-fetching utility modules.

---

## 4. Module Boundaries

### Module 1: Auth & Identity
- better-auth config (email/password + Google OAuth)
- User creation on signup (base Student role auto-assigned)
- Session management (cookie-based, server-side validation)
- `proxy.ts` for route protection (Next.js 16 style)
- Acceptance criteria: sign up, sign in, sign out, session persists, OAuth works

### Module 2: Roles & Permissions
- `RoleAssignment` model + CRUD
- `can(user, action, resource)` authorization function
- Role grant/revoke server actions with audit logging
- Workspace Switcher component (header dropdown to toggle dashboards)
- Acceptance criteria: user can hold multiple roles, see all dashboards, blocked server-side from unauthorized actions

### Module 3: Course Catalog & Discovery
- Category CRUD (admin-managed)
- Course CRUD (instructor creates, admin approves)
- Slug auto-generation (sanitize `&` → `and`, etc.)
- Course detail page with syllabus, preview, reviews, pricing
- Catalog page with URL-state filters (category, price, level, language, rating, duration)
- Instructor public profile (auto-computed stats)
- Student public profile (`/u/[username]`)
- Acceptance criteria: filter state round-trips through URL, stats are computed

### Module 4: Wallet, Payments & Enrollment
- Wallet + WalletLedgerEntry (append-only)
- Top-up request flow (submit → admin approve/reject → ledger entry + notification)
- Admin direct credit
- Enrollment flow (free = instant, paid = wallet debit + enrollment ACTIVE instantly)
- Promo code system (admin-managed)
- Sponsored placement purchasing (wallet debit → placement record)
- Instructor payout requests
- Acceptance criteria: no hardcoded prices/thresholds (all from PlatformSetting table), wallet balance reconstructable from ledger

### Module 5: Learning Player & Progress
- Player layout (video pane + sidebar lesson tree)
- Real watch-time tracking (server-side pings, anti-cheat: 80% threshold)
- Manual "Mark complete" button
- LessonProgress model (append-only watch accumulator)
- Certificate issuance on 100% completion
- Certificate verification page (`/verify/[code]`)
- Public profile certificate display
- Acceptance criteria: fast-forward does not complete lesson, real-time 80% does, verification page works

### Module 6: Peer Review / Capstone
- ProjectSubmission + PeerReview models
- Instructor-defined rubric
- Peer assignment + scoring UI
- Acceptance criteria: submission → review → score workflow

### Module 7: Community / Discussion
- Per-course discussion channels
- Threaded messages, pinning
- Instructor/assistant moderation
- Acceptance criteria: scoped to course, pinning works

### Module 8: Instructor Module
- Application flow (submit → admin approve → role activated)
- Course builder (module/lesson editor, video upload/links)
- Assistant appointment (scoped to instructor's courses)
- Analytics dashboard (charts, earnings ledger)
- Profile customization (brand-safe token constraints)
- Promo code purchase flow (calculator → purchase request → admin approve/reject)
- Acceptance criteria: unapproved instructor blocked server-side from dashboard routes

### Module 9: Volunteer / Committee / HR
- Committee CRUD
- Task management (create, assign, track, complete)
- Points ledger (append-only)
- Membership hierarchy (Head → Vice-Head → Volunteer)
- Super Admin activity feed
- Acceptance criteria: every point traceable to actor, task, and time

### Module 10: Admin Panel
- User management (search, role assignment)
- Top-up approval queue
- Course review/publish queue
- Instructor/Affiliate application review (shared RoleApplication model)
- Payout approval queue
- Platform settings editor
- Promo code CRUD
- Sponsored placement rate card editor
- Homepage drag-and-drop CMS editor (using @hello-pangea/dnd)
- Audit log viewer (super admin only)
- Committee management
- Affiliate overview
- Acceptance criteria: every admin mutation produces an audit log row

### Module 11: Homepage CMS & Recommendation Engine
- `HomepageLayoutConfig` model (persisted section order/config)
- Drag-and-drop editor in admin panel
- Dynamic homepage rendering from config
- Scored recommendation pipeline (weighted scoring: enrolled categories, browse history, completion behavior, explicit interests)
- Async recomputation via BullMQ background job
- Sponsored rail (separate from personalized rail, clearly labeled)
- Acceptance criteria: two users with different histories see different personalized rails, sponsored rail visually distinct

### Module 12: AI Assistant (Frontend Scaffold)
- Chat-style UI component on course detail/learn pages
- Per-course context indicator
- Swappable service interface (mock implementation)
- Loading/error states
- Acceptance criteria: UI renders, contract is defined, no backend

### Module 13: SEO
- Dynamic `robots.txt`
- Dynamic `sitemap.xml` (courses, instructor profiles, student profiles, certificate verification)
- Per-page metadata (title/description/canonical/OG tags) from real content
- JSON-LD structured data (Course schema, Person schema)
- Acceptance criteria: sitemap includes real slugs, metadata is content-driven

### Module 14: Security Hardening
- Signed short-lived video URLs (provider-agnostic storage abstraction)
- Right-click/download deterrent on player (acknowledged as non-real security)
- Rate limiting on video URL issuance, auth endpoints, payment-adjacent endpoints
- Input validation via Zod everywhere
- Prisma parameterized queries (no raw SQL)
- CSRF on state-changing routes
- Secure cookie flags
- Audit logging for admin actions, wallet mutations, role grants, course publishes
- Acceptance criteria: revoked video URL returns 403, every admin mutation produces audit row

### Module 15: Notifications
- Generic Notification entity (type + payload)
- NotificationTransport interface (provider-agnostic)
- ConsoleLogTransport for development (logs payloads instead of sending)
- Type-specific template rendering
- In-app notification center
- Trigger events: enrollment approval/rejection, top-up approval/rejection, instructor application decision, course publish decision, task assignment, certificate issuance, payout status
- Acceptance criteria: all specified events produce notifications

### Module 16: i18n
- next-intl config (en/ar locales)
- Locale prefix routing (`/en/...`, `/ar/...`)
- RTL layout mirroring for ar
- All user-facing strings through i18n layer from day one
- Test RTL on instructor card grid and hero sections
- Acceptance criteria: full RTL mirroring, not just text direction

---

## 5. File Structure

```
src/
├── app/
│   ├── [locale]/
│   │   ├── (public)/           # layout: no auth required
│   │   │   ├── page.tsx        # Homepage
│   │   │   ├── courses/
│   │   │   │   ├── page.tsx    # Catalog
│   │   │   │   └── [slug]/
│   │   │   │       ├── page.tsx            # Course detail
│   │   │   │       └── learn/
│   │   │   │           └── page.tsx        # Learning player
│   │   │   ├── instructors/[id]/page.tsx
│   │   │   ├── u/[username]/page.tsx
│   │   │   ├── verify/[code]/page.tsx
│   │   │   ├── for-instructors/page.tsx
│   │   │   └── apply/instructor/page.tsx
│   │   ├── (auth)/             # layout: auth pages
│   │   │   ├── sign-in/page.tsx
│   │   │   └── sign-up/page.tsx
│   │   └── (dashboard)/        # layout: sidebar + workspace switcher
│   │       ├── dashboard/
│   │       │   ├── page.tsx               # Student dashboard
│   │       │   ├── enrollments/page.tsx
│   │       │   ├── wallet/page.tsx
│   │       │   ├── certificates/page.tsx
│   │       │   ├── notifications/page.tsx
│   │       │   ├── instructor/            # Instructor sub-routes
│   │       │   ├── volunteer/             # Volunteer sub-routes
│   │       │   └── admin/                 # Admin sub-routes
│   │       └── ...other dashboard routes
│   ├── api/
│   │   └── auth/[...all]/route.ts  # better-auth
│   └── dev/style-guide/page.tsx
├── lib/
│   ├── auth.ts                    # better-auth server config
│   ├── auth-client.ts             # better-auth client config
│   ├── db.ts                      # Prisma client singleton
│   ├── authorization.ts           # can(user, action, resource)
│   ├── storage.ts                 # Abstracted file storage interface
│   ├── queue.ts                   # BullMQ queue setup
│   ├── jobs/                      # Background job definitions
│   │   ├── notifications.ts
│   │   ├── recommendations.ts
│   │   ├── certificates.ts
│   │   └── payouts.ts
│   ├── i18n/                      # next-intl config
│   ├── validations/               # Zod schemas (shared client/server)
│   │   ├── auth.ts
│   │   ├── course.ts
│   │   ├── wallet.ts
│   │   ├── admin.ts
│   │   └── ...
│   ├── services/                  # Domain service layer
│   │   ├── wallet.ts
│   │   ├── enrollment.ts
│   │   ├── course.ts
│   │   ├── progress.ts
│   │   ├── certificate.ts
│   │   ├── recommendation.ts
│   │   ├── notification.ts
│   │   ├── volunteer.ts
│   │   └── settings.ts
│   ├── queries/                   # Server-side data fetching functions
│   │   ├── courses.ts
│   │   ├── wallet.ts
│   │   ├── admin.ts
│   │   └── ...
│   └── types/                     # Shared TypeScript types
├── components/
│   ├── ui/                        # Base primitives (Radix-wrapped)
│   ├── layout/                    # Header, Footer, Sidebar, WorkspaceSwitcher
│   ├── courses/                   # CourseCard, CourseGrid, CourseBuilder
│   ├── dashboard/                 # Dashboard-specific components
│   ├── player/                    # VideoPlayer, LessonTree, ProgressBar
│   ├── community/                 # Discussion components
│   ├── admin/                     # Admin panel components
│   │   ├── homepage-editor/       # Drag-and-drop CMS
│   │   ├── settings-editor/       # Platform settings
│   │   └── ...
│   ├── ai-assistant/              # AI scaffold components
│   └── shared/                    # Cross-cutting shared components
├── actions/                       # Server Actions (mutations)
│   ├── auth.ts
│   ├── course.ts
│   ├── wallet.ts
│   ├── enrollment.ts
│   ├── admin.ts
│   ├── volunteer.ts
│   └── ...
└── middleware.ts                   # (Next.js 16 uses proxy.ts instead)
```

---

## 6. Key Design Decisions

### 6.1 Auth: better-auth
- Plugin model: `admin()` plugin for RBAC
- `nextCookies()` plugin for Server Action cookie handling
- Prisma adapter for database
- Custom `RoleAssignment` table (better-auth manages User/Session/Account; we extend with our own role model)

### 6.2 Server Actions over API Routes
- All mutations via Server Actions (typed, co-located, CSRF-protected by Next.js)
- Data fetching via Server Components or typed query functions
- API routes only where needed (webhook endpoints, video URL signing)

### 6.3 Wallet Ledger Pattern
- Never mutate `balance` directly
- All mutations go through `WalletLedgerEntry` creation
- `balance` is a cached/convenience field, always reconcilable from ledger sum
- Property test: `sum(ledgerEntries.amount) === wallet.balance`

### 6.4 Enrollment State Machine
- **ACTIVE** (instant on wallet debit for paid courses, or instant for free courses) → **COMPLETED** (orthogonal flag at 100% progress, not a gate) → **REJECTED/REFUNDED** (only via explicit admin/instructor refund action)
- State transitions are server-side only, gated by `can()` authorization
- Insufficient balance fails the enroll action synchronously with zero DB rows created — no PENDING_APPROVAL state
- Wallet top-up approval is the financial control gate; enrollment activates automatically post-debit

### 6.5 Homepage CMS
- `HomepageLayoutConfig` stores section order + config as JSON
- Admin editor uses `@hello-pangea/dnd` for drag-and-drop reordering
- Homepage renders sections dynamically from persisted config
- Zero hardcoded section order in component tree

### 6.6 Video Protection (Interim)
- Storage abstraction layer (`lib/storage.ts`) with interface: `getSignedUrl(key, expiresIn)`, `upload(key, file)`, `delete(key)`
- Initial implementation: local filesystem / S3-compatible placeholder
- Signed URLs expire in 15 minutes, per-session tracking
- Right-click/download deterrent on player UI (explicitly acknowledged as non-security)
- Rate limiting on URL issuance (Redis-backed)

### 6.7 Recommendation Engine
- Weighted scoring model (transparent, explainable):
  - Category affinity (from enrolled courses)
  - Recency-weighted browse/click history
  - Completion rate signal
  - Explicit interest tags
- Scores stored in a `RecommendationScore` table (or computed and cached)
- Recomputation via BullMQ background job on enrollment/completion events
- Sponsored placements are structurally separate from organic recommendations

### 6.8 i18n Strategy
- `next-intl` handles locale routing (`/en/...`, `/ar/...`)
- `en` is default (redirect `/` → `/en`)
- All strings extracted to JSON message files
- RTL layout handled via CSS `dir` attribute + Tailwind RTL utilities
- Component-level RTL testing for critical layouts (hero, instructor cards)

---

## 7. OPEN QUESTIONS — ALL RESOLVED

### Q1: Enrollment Approval Trigger — RESOLVED: Automatic Activation
Once a paid enrollment successfully debits the wallet (single atomic transaction), the Enrollment goes straight to ACTIVE. No separate manual admin-approval step per enrollment. Enrollment state machine simplifies to: ACTIVE (instant on debit or free enroll) → COMPLETED (orthogonal flag at 100% progress, not a gate) → REJECTED/REFUNDED (only via explicit admin/instructor refund action). Insufficient balance fails the enroll action synchronously with zero DB rows created — no PENDING_APPROVAL state at all. Wallet top-up approval remains the financial control gate.

### Q2: Affiliate Approval — RESOLVED: Requires Admin Approval, Shared RoleApplication Entity
Requires Admin approval, same APPLIED → PENDING_REVIEW → APPROVED/REJECTED pattern as Instructor applications. Modeled as a shared `RoleApplication` entity parameterized by target role (INSTRUCTOR | AFFILIATE) instead of duplicating the workflow. One database model, one admin queue, two target roles.

### Q3: Currency Display Format — RESOLVED: Always "{amount} EGP"
Always "{amount} EGP" (e.g. "500 EGP"), in both en and ar locales — never localized to "ج.م" and never reordered. One shared `formatPrice(amount)` utility used at every price render site. When inside Arabic/RTL text, wrapped with Unicode directional isolation characters (U+2066 U+2069) so the numeral+unit doesn't visually scramble.

### Q4: Interim Video Storage — RESOLVED: Local Filesystem
Local filesystem for this phase, strictly behind the already-abstracted `StorageProvider` interface in `src/lib/storage.ts`. No code outside that one storage module may assume filesystem specifics.

### Q5: Redis — RESOLVED: Accepted, No Action Needed
Already in the tech stack (BullMQ dependency). Docker-compose brings Redis up alongside Postgres. No further action needed.

### Q6: Email Provider — RESOLVED: Abstract Interface, Console Transport for Dev
Abstract now via a `NotificationTransport` interface with `send(payload)` method. Implement a `ConsoleLogTransport` for development (logs the payload instead of sending). Do not wire a real provider yet. "Real email delivery not yet wired" remains in PROJECT_MAP.md's [ORPHANS & PENDING] until a real transport exists — this is a real gap, not a closed item.

### Q7: Capstone Rubric — RESOLVED: Simple Numeric Scale (1-5)
Simple numeric scale (1-5) per criterion. A `RubricCriterion` table scoped to a course, referenced by PeerReview line items. Criteria defined by the instructor at rubric-setup time. Data model extensible for weighted criteria later.

---

## 8. Implementation Order (Per Delivery Protocol)

1. ✅ Architecture plan (this document) → **APPROVED** (v2.0, all questions resolved)
2. Auth/Identity (better-auth setup, signup/signin/session)
3. Roles & Permissions (`can()` module, role assignments, workspace switcher)
4. Prisma schema + migrations + seed data
5. Wallet & Ledger primitives
6. Course catalog/CRUD
7. Enrollment/Payment flow (dependent on Q1 answer)
8. Learning player/Progress/Certificates
9. Community/Discussion
10. Instructor dashboard
11. Volunteer/HR module
12. Admin panel
13. Homepage CMS/Recommendation engine
14. SEO
15. i18n polish
16. Security hardening pass
17. AI assistant frontend scaffold

After each module: implement → verify → update PROJECT_MAP.md → next.

---

*This plan is the single source of truth for architectural decisions. All items in Section 7 (OPEN QUESTIONS) are resolved as of 2026-07-23. See v2.0 for decision text.*
