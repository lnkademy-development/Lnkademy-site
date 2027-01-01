# Lnkademy

**An Arabic-first education marketplace that starts with the instructor.**

Lnkademy trains independent experts to turn what they know into courses people finish, then gives them a marketplace to sell those courses. Instead of opening with a catalogue and hoping instructors fill it, the platform develops the supply first: teaching methodology, production support, templates and consultation through the Instructor Hub. Learners get practical, local, supported education, including a course-grounded AI assistant and a community for the moments they get stuck.

This repository is the web application: the public marketplace, the learning experience, and the instructor, learner and admin dashboards.

## Stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16.4 (App Router, Turbopack), React 19, TypeScript 5.8 |
| Styling | Tailwind CSS 4, Radix UI primitives, lucide-react |
| Database | PostgreSQL with Prisma 7 (`@prisma/adapter-pg`) |
| Auth | better-auth: email and password, verification, role-based permissions |
| Background work | Redis and BullMQ |
| Email | Resend, with a console transport for local development |
| Video | Bunny Stream with signed playback URLs |
| AI | Google Gemini for the course assistants |
| Internationalisation | next-intl, English and Arabic |
| Documents | jsPDF and html2canvas for certificate PDFs |

## Features

**Public marketplace.** Home page, course catalogue and course pages, diploma catalogue, instructor directory and public profiles, organizations, blog, FAQ, contact, and application flows for instructors, affiliates and service providers. The course player includes lessons, notes, discussion, grades, peer review, previews and the AI assistant.

**For learners.** A dashboard with enrollments, progress, certificates and diplomas, a wallet and ledger, reviews, learning goals and streaks, study reminders that export to a calendar feed, and notifications.

**For instructors.** Course authoring and submission for review, earnings and payouts, analytics, promo codes, advertising and sponsorship, referrals, assistants, diplomas, certificate branding and profile customisation. The Instructor Hub delivers learning programs with a core and additional roadmap, plus resources, services and a hub assistant.

**For administrators.** Users, courses, enrollments, payouts and commission, top-ups, approvals, feature flags, certificate templates and issuance, homepage and footer editors, site pages, dynamic forms, blog, newsletter, announcements, audit log, analytics and reports. A super-admin layer covers platform-wide settings, financial policy and admin management, and a volunteer and ambassador module handles committees, tasks, points and volunteer certificates.

## How it fits together

Pages live under `src/app/[locale]` and read data through server components; every mutation is a server action in `src/actions`, grouped by domain. Prisma is the only path to PostgreSQL, and shared logic sits in `src/lib` (auth, permissions, services, queues, PDF generation, validations). Redis backs the BullMQ queues used for notifications and long-running work, plus rate limiting. Sessions and roles are handled by better-auth and resolved into permissions that gate both server actions and navigation. Certificates are rendered to PDF with jsPDF and stored; course video is served through signed Bunny Stream URLs; the course assistants answer from retrieved course material through Gemini.

## Requirements

- Node.js 20.9 or newer
- PostgreSQL and Redis, either from the bundled `docker-compose.yml` or your own instances

## Getting started

```bash
npm install
cp .env.example .env      # then fill in the values below
npm run db:generate
npm run db:migrate        # or npm run db:push for a scratch database
npm run db:seed           # optional sample data
npm run dev
```

The app runs at http://localhost:3000. The bundled `docker-compose.yml` starts PostgreSQL 16 on port 5433 and Redis 7 on port 6379, matching the defaults in `.env.example`.

Prisma generates its client during install, so the database URLs below need to be in place before the first `npm install` completes.

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | yes | Pooled connection string used by the app at runtime |
| `DIRECT_URL` | yes | Direct, unpooled connection string used by Prisma CLI and migrations |
| `SHADOW_DATABASE_URL` | yes | Shadow database Prisma uses for `migrate dev` |
| `BETTER_AUTH_SECRET` | yes | Session signing secret, at least 32 characters |
| `BETTER_AUTH_URL` | yes | Base URL better-auth issues and validates sessions against |
| `NEXT_PUBLIC_APP_URL` | yes | Public base URL used in links, emails and absolute redirects |
| `NEXT_PUBLIC_BASE_URL` | yes | Base URL used when building absolute asset and callback URLs |
| `REDIS_URL` | yes | Redis connection for queues and rate limiting |
| `GEMINI_API_KEY` | for AI features | Enables the student and instructor course assistants |
| `BUNNY_STREAM_API_KEY`, `BUNNY_STREAM_LIBRARY_ID`, `BUNNY_STREAM_TOKEN_AUTH_KEY`, `BUNNY_STREAM_CDN_HOSTNAME` | for video | Bunny Stream library, signing key and pull-zone hostname |
| `RESEND_API_KEY`, `EMAIL_FROM`, `NOTIFICATION_TRANSPORT` | for email delivery | Leave unset to log notifications to the console instead |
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

## Repository layout

```
src/app/            App Router tree
  [locale]/         Pages, locale-prefixed (en, ar)
    (public)/       Marketing, catalog, course player, diplomas, blog, apply flows
    (auth)/         Sign in, sign up, verification
    (dashboard)/    Learner, instructor, admin, super-admin, volunteer areas
  api/              Route handlers: auth, uploads, certificate assets, calendar feeds
src/actions/        Server actions, grouped by domain
src/components/     UI grouped by area: admin, courses, dashboard, instructor, hub, learning
src/i18n/           next-intl routing, request config, navigation helpers
src/lib/            Auth, permissions, database, queues, services, pdf, certificates, validations
prisma/             Schema, migrations, seed scripts
messages/           en/common.json and ar/common.json
scripts/            Operational and verification scripts
storage/            Local file storage used in development
public/             Static assets
```

Deeper documentation sits at the repository root: `PROJECT_MAP.md` maps files and modules, `ARCHITECTURE_PLAN.md` records design decisions, `PRODUCTION_READINESS.md` holds the readiness checklist, and `CHANGELOG.md` and `TODO.md` track the work log.

## Localisation

English is the default locale and Arabic is fully supported. Routing uses `localePrefix: "as-needed"`, so English is served at `/courses` and Arabic at `/ar/courses`, with the choice remembered in a cookie. UI strings live in `messages/en/common.json` and `messages/ar/common.json`.

## Contributing

Work happens on feature branches off `main`, with a pull request for review. Run `npm run lint` and a production build before opening one, keep the project documents above current when behaviour changes, and add migrations with `npm run db:migrate` rather than editing applied ones.

## Licence

Lnkademy is proprietary software. This repository is public for reference and collaboration with the team; all rights are reserved and no licence is granted for reuse, redistribution or derivative works without written permission.
