# Lnkademy

Lnkademy is an Arabic-first education marketplace built around instructor empowerment. Independent experts are trained to turn their knowledge into courses people finish, then given a marketplace to sell them. The platform combines an Instructor Hub (training, programs, templates, consultation), the course and diploma marketplace, and education R&D.

This repository is the web application: the public marketplace, the learning experience, and the instructor, student and admin dashboards.

## Stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16.4 (App Router, Turbopack), React 19, TypeScript 5.8 |
| Styling | Tailwind CSS 4, Radix UI primitives, lucide-react |
| Database | PostgreSQL with Prisma 7 (`@prisma/adapter-pg`) |
| Auth | better-auth (email and password, verification, role-based permissions) |
| Background work | Redis and BullMQ |
| Email | Resend, with a console transport for local development |
| Video | Bunny Stream (signed playback URLs) |
| AI | Google Gemini, for the student and instructor course assistants |
| i18n | next-intl, English and Arabic |
| Documents | jsPDF and html2canvas for certificate PDFs |

## Repository layout

```
src/app/            App Router tree
  [locale]/         All pages, locale-prefixed (en, ar)
    (public)/       Marketing, catalog, course player, diplomas, blog, apply flows
    (auth)/         Sign in, sign up, verification
    (dashboard)/    Student, instructor, admin, super-admin, volunteer areas
  api/              Route handlers (auth, uploads, certificate assets, ICS feeds)
src/actions/        Server actions, grouped by domain (90 modules)
src/components/     UI grouped by area: admin, courses, dashboard, instructor, hub, learning, ...
src/i18n/           next-intl routing, request config, navigation helpers
src/lib/            Auth, permissions, db, queues, rate limiting, services, pdf, certificates, validations
prisma/             Schema (114 models), migrations, seed scripts
messages/           en/common.json and ar/common.json
scripts/            Operational and verification scripts
storage/            Local file storage used in development
public/             Static assets
```

Supporting documents live at the repository root: `PROJECT_MAP.md` (file and module map), `ARCHITECTURE_PLAN.md` (design decisions and change history), `PRODUCTION_READINESS.md` (readiness checklist), `TODO.md` (work log), `CHANGELOG.md`.

## Requirements

- Node.js 20.9 or newer (Next.js 16 requires it)
- Docker, for PostgreSQL and Redis, or your own instances of both
- A PostgreSQL database and a Redis instance reachable from the app

## Getting started

```bash
npm install
cp .env.example .env      # then fill in the values below
npm run db:generate
npm run db:migrate        # or npm run db:push for a scratch database
npm run db:seed           # optional sample data
npm run dev
```

The app runs at http://localhost:3000. The bundled `docker-compose.yml` starts PostgreSQL 16 on port 5433 and Redis 7 on port 6379, which match the defaults in `.env.example`.

`npm install` runs `prisma generate` on postinstall, so Prisma needs a resolvable `DIRECT_URL` before the install finishes.

## Environment variables

`.env.example` covers most of what is needed. Two variables are required by `prisma.config.ts` and are not yet listed there:

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | yes | Pooled connection string used by the app at runtime |
| `DIRECT_URL` | yes | Direct (unpooled) connection string used by Prisma CLI and migrations |
| `SHADOW_DATABASE_URL` | yes | Shadow database Prisma uses for `migrate dev` |
| `BETTER_AUTH_SECRET` | yes | Session signing secret, at least 32 characters |
| `BETTER_AUTH_URL` | yes | Base URL better-auth issues and validates sessions against |
| `NEXT_PUBLIC_APP_URL` | yes | Public base URL used in links, emails and absolute redirects |
| `NEXT_PUBLIC_BASE_URL` | yes | Base URL used when building absolute asset and callback URLs |
| `REDIS_URL` | yes | Redis connection for queues and rate limiting |
| `GEMINI_API_KEY` | for AI features | Enables the student and instructor course assistants |
| `BUNNY_STREAM_API_KEY`, `BUNNY_STREAM_LIBRARY_ID`, `BUNNY_STREAM_TOKEN_AUTH_KEY`, `BUNNY_STREAM_CDN_HOSTNAME` | for video | Bunny Stream library, signing key and pull-zone hostname |
| `RESEND_API_KEY`, `EMAIL_FROM`, `NOTIFICATION_TRANSPORT` | for real email | Leave unset to log notifications to the console instead |
| `DEMO_ACCOUNT_PASSWORD` | optional | Password assigned to seeded demo accounts |

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server with Turbopack |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint via `next lint` |
| `npm run db:generate` | Generate the Prisma client |
| `npm run db:push` | Push the schema to the database without a migration |
| `npm run db:migrate` | Create and apply a migration in development |
| `npm run db:migrate:prod` | Apply pending migrations in production |
| `npm run db:seed` | Seed the database |
| `npm run db:studio` | Open Prisma Studio |
| `npm run mock:partner` | Run the mock partner API used by the integration flow |
| `npm run test:gemini` | Smoke-test the Gemini provider |

## Localisation

English is the default locale and Arabic is fully supported. Routing uses `localePrefix: "as-needed"`, so English is served at `/courses` and Arabic at `/ar/courses`, with the choice remembered in a cookie. UI strings live in `messages/en/common.json` and `messages/ar/common.json`.

## Modules

- **Public site**: home page, course catalog and course detail, course player (lessons, notes, discussion, grades, peer review, AI assistant, previews), diploma catalog and detail, instructor directory and public profiles, organizations, blog, FAQ, contact, report a problem, privacy and terms, and application flows for instructors, affiliates and service providers.
- **Accounts**: email and password sign up and sign in, email verification, role assignments, permissions and admin page grants.
- **Student dashboard**: enrollments, certificates, diplomas, wallet and ledger, reviews, learning goals and streaks, study reminders with calendar feeds, notifications.
- **Instructor dashboard**: course authoring and review, earnings and payouts, analytics, the Instructor Hub and its learning programs, promo codes, advertising and sponsorship, referrals, assistants, diplomas, certificates, profile customisation.
- **Admin and super-admin**: users, courses, enrollments, payouts and commission, top-ups, approvals, feature flags, certificate templates and certificate issuance, homepage and footer editors, site pages, dynamic forms, blog, newsletter, announcements, audit log, analytics and reports.
- **Volunteers and ambassadors**: committees, tasks, points, leadership, volunteer certificates.

## Deployment

Nothing is deployed from this repository yet. It has no host configuration (no `vercel.json`, `netlify.toml` or container manifest beyond the local `docker-compose.yml`), no GitHub Pages setup, and no CI workflow on `main`. Any deployment needs a PostgreSQL database, a Redis instance, and the environment variables above.

## Project status

Honest state of the repository as of January 2027:

- **Not deployed.** There is no public URL for this application. The public site at lnkademy.com is a separate static landing page, not this app.
- **`npm ci` fails.** `package-lock.json` is out of sync with `package.json` (`@emnapi/runtime` and `@emnapi/core` are missing from the lock file). Use `npm install` until the lock file is regenerated.
- **`.env.example` is incomplete.** It does not list `DIRECT_URL` or `SHADOW_DATABASE_URL`, both of which `prisma.config.ts` requires.
- **No automated checks on this branch.** A CI workflow exists only on the unmerged `security/certificates-diplomas` branch, which is 6 commits ahead and 2 behind `main` and also carries a backup and restore runbook. The project notes record type checks and production builds passing as of September 2026; that has not been re-verified since.
- **Project documentation trails the code.** `PROJECT_MAP.md` and `TODO.md` were last updated in early September 2026, while code continued to late November 2026.
- **Generated artefacts are committed.** `storage/` contains generated certificate and course-file PDFs from development, and `dev-server.log` is tracked. Both add weight to clones.
- **No licence file.**

## Contributing

Work happens on feature branches off `main`. Run `npm run lint` and a production build before opening a pull request, and keep the project documents above updated when behaviour changes.
