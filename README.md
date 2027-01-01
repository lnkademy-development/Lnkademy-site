<p align="center">
  <img src=".github/assets/banner.svg" alt="Lnkademy: an Arabic-first education marketplace that starts with the instructor" width="100%" />
</p>

<p align="center">
  <b>An Arabic-first education marketplace that starts with the instructor.</b><br />
  Lnkademy trains independent experts to turn what they know into courses people finish, then gives them a marketplace to sell them.<br />
  Courses, diplomas, an Instructor Hub, certificates, wallets and the admin tooling to run all of it.
</p>

<p align="center">
  <a href="https://www.lnkademy.com">Website</a> ·
  <a href="#getting-started">Getting started</a> ·
  <a href="#environment-variables">Environment variables</a> ·
  <a href="#contributing">Contributing</a> ·
  <a href="#licence">Licence</a>
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/licence-MIT-2d63f3" alt="Licence: MIT" /></a>
  <img src="https://img.shields.io/badge/Next.js-16.4-101a35" alt="Next.js 16.4" />
  <img src="https://img.shields.io/badge/TypeScript-5.8-3178c6" alt="TypeScript 5.8" />
  <img src="https://img.shields.io/badge/Prisma-7-1ec8c8" alt="Prisma 7" />
  <img src="https://img.shields.io/badge/locales-en%20%7C%20ar-68748b" alt="Locales: English and Arabic" />
</p>

## Contents

- [What Lnkademy is](#what-lnkademy-is)
- [Who it is for](#who-it-is-for)
- [What is inside](#what-is-inside)
- [How it fits together](#how-it-fits-together)
- [Stack](#stack)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Scripts](#scripts)
- [Repository layout](#repository-layout)
- [Localisation](#localisation)
- [Contributing](#contributing)
- [Licence](#licence)

## What Lnkademy is

Most course marketplaces start with the catalogue and hope instructors fill it. Lnkademy starts one step earlier, with the people who teach.

An expert who knows a subject has usually never been taught how to teach it, and ends up doing content, branding, marketing, video and distribution alone. Lnkademy develops that person first: teaching methodology, production support, templates and consultation through the Instructor Hub. Only then does the marketplace connect them with learners. Learners get practical, local, supported education rather than an abandoned video library, including a course-grounded AI assistant and a community for the moment they get stuck.

This repository is the platform itself: the public marketplace, the learning experience, the instructor workspace and the administration behind it.

## Who it is for

| Audience | What they get |
| --- | --- |
| **Learners** | A catalogue of practical courses and diplomas, a player built for finishing, progress and streaks, certificates, and an assistant that answers from the course material |
| **Instructors** | A workspace to build and sell courses, an Instructor Hub that develops teaching skill, earnings and payouts, and the growth tools to reach students |
| **Administrators** | One place to run the marketplace: users, courses, money, approvals, content, certificates, feature flags and reporting |
| **Organizations** | A public directory of organizations, each with its own page and the instructors who teach under it |

## What is inside

| Area | What you get |
| --- | --- |
| 📚 **Catalogue** | Courses and diplomas with categories, levels, pricing, reviews and a searchable, filterable catalogue |
| 🎬 **Learning experience** | Lessons, video, attachments, previews, notes, discussion, peer review, grades, progress and study reminders that export to a calendar |
| 🎓 **Certificates** | Templates, PDF issuance and verification codes for courses, diplomas and hub programs, with per-instructor branding |
| 🧑‍🏫 **Instructor Hub** | Learning programs on a core and additional roadmap, resources, services, a hub assistant, and a standing score that feeds visibility |
| 💳 **Money** | Wallets and a ledger, top-ups, promo codes, commission, affiliate and referral payouts, and an admin approval queue |
| 📈 **Growth** | Advertising and sponsored placement, promo codes, referrals, newsletters and announcements |
| 🤖 **AI** | Course assistants for learners and instructors, grounded in retrieved course material, with per-plan entitlements and usage limits |
| 🛠️ **Administration** | Users and roles, courses and enrollments, approvals, homepage and footer editors, site pages, blog, dynamic forms, feature flags, audit log and analytics |
| 🤝 **Community** | Volunteer and ambassador modules with committees, tasks, points and volunteer certificates |
| 🌍 **Languages** | Full English and Arabic interfaces, right to left included |

## How it fits together

Pages live under `src/app/[locale]` and read through server components. Every mutation is a server action in `src/actions`, grouped by domain, and Prisma is the only path to PostgreSQL. Shared logic sits in `src/lib`: authentication, permissions, services, queues, PDF generation and validation. better-auth owns sessions, and its roles resolve into permissions that gate both server actions and navigation. Redis backs the BullMQ queues for notifications and longer jobs, and the rate limiter. Certificates render to PDF with jsPDF and are stored; course video is served through signed Bunny Stream URLs; the assistants answer from retrieved course material through Gemini.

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

## Getting started

### Requirements

- Node.js 20.9 or newer
- PostgreSQL and Redis, either from the bundled `docker-compose.yml` or your own instances

### Setup

```bash
npm install
cp .env.example .env      # then fill in the values below
npm run db:generate
npm run db:migrate        # or npm run db:push for a scratch database
npm run db:seed           # optional sample data
npm run dev
```

The app runs at [http://localhost:3000](http://localhost:3000). The bundled `docker-compose.yml` starts PostgreSQL 16 on port 5433 and Redis 7 on port 6379, matching the defaults in `.env.example`.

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
| `GEMINI_API_KEY` | for AI features | Enables the learner and instructor course assistants |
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
.github/assets/     Banner used on this page
```

Deeper documentation sits at the repository root: `PROJECT_MAP.md` maps files and modules, `ARCHITECTURE_PLAN.md` records design decisions, `PRODUCTION_READINESS.md` holds the readiness checklist, and `CHANGELOG.md` and `TODO.md` track the work log.

## Localisation

English is the default locale and Arabic is fully supported. Routing uses `localePrefix: "as-needed"`, so English is served at `/courses` and Arabic at `/ar/courses`, with the choice remembered in a cookie. UI strings live in `messages/en/common.json` and `messages/ar/common.json`.

## Contributing

Work happens on feature branches off `main`, with a pull request for review. Run `npm run lint` and a production build before opening one, keep the project documents above current when behaviour changes, and add migrations with `npm run db:migrate` rather than editing applied ones.

## Licence

Released under the MIT Licence. See [LICENSE](LICENSE) for the full text.
