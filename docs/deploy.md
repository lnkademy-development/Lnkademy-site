# Deploying LNKADEMY

This is the whole deploy path: what the app needs, in what order to bring it up,
and how to tell whether it worked. No host has been chosen yet, so nothing here
depends on one: the same steps work on a single VM, on a container platform, or
on a PaaS that can run a Dockerfile. Where a host needs something specific, it
says so.

## What you are deploying

Two processes and three backing services.

| Piece | What it is | Notes |
| --- | --- | --- |
| **web** | The Next.js app (`node server.js` from the standalone bundle) | Serves every page and API route. Runs no background jobs. |
| **worker** | The queue service (`npm run worker`) | Sends email campaigns and ad blasts, expires sponsored placements, recomputes recommendations, fires study reminders. Exactly one process should own it (or more, all of them workers, never a web process). |
| **Postgres** | The database | Must persist. Everything the platform knows lives here. |
| **Redis** | Rate limiting and the job queues | Required. Without it sign-in and enrollment are refused and no job runs. |
| **S3-compatible bucket** | Uploaded files and issued certificates | Required in production: local disk loses top-up proofs and certificates on the next redeploy. |

## Before you start

- Postgres 14 or newer, reachable from both processes.
- Redis 6.2 or newer (BullMQ warns below 6.2; 7.x is the safe default).
- An S3-compatible bucket and its keys. Any of S3, Cloudflare R2, Backblaze B2,
  Bunny Storage or MinIO works.
- A domain with https. Verification and password-reset emails are built from
  it, so it must be the real public origin.
- A Resend account with a verified sending domain, and its API key.
- A container runtime (the Dockerfile is the supported path), or Node 22 if you
  would rather run the app directly.

## Environment variables

`NODE_ENV=production` is set by the image. Everything else:

### Required

| Variable | What it is for |
| --- | --- |
| `DATABASE_URL` | Postgres connection string the app uses. Include `?schema=public`. |
| `DIRECT_URL` | The same database, used by the Prisma CLI for `migrate deploy`. On a host with a connection pooler this is the direct (non-pooled) URL. |
| `BETTER_AUTH_SECRET` | Session and token signing secret. At least 32 characters: `openssl rand -base64 32`. |
| `BETTER_AUTH_URL` | Public https origin. Verification and password-reset links are built from it. |
| `NEXT_PUBLIC_APP_URL` | Public https origin. Signed storage links are built from it. |
| `NEXT_PUBLIC_BASE_URL` | Public base URL for absolute links in emails and notifications. |
| `REDIS_URL` | `redis://host:6379`, or `rediss://` with TLS. |
| `RESEND_API_KEY` | Email transport. Production refuses to boot without it. |
| `EMAIL_FROM` | Verified sender, e.g. `LNKADEMY <no-reply@yourdomain.com>`. |
| `STORAGE_DRIVER` | `s3` in production. |
| `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY` | Bucket and credentials. |
| `S3_REGION` | `auto` for R2; the real region for AWS. |
| `S3_ENDPOINT` | Only for non-AWS providers. |
| `S3_FORCE_PATH_STYLE` | `true` for MinIO and some B2/Bunny endpoints. |

### Per-process

| Variable | web | worker |
| --- | --- | --- |
| `WORKERS_ENABLED` | leave unset or empty | `true` |

`WORKERS_ENABLED` is the switch that decides which process owns the queues. The
web app defaults to off and logs `[workers] not started in this process (web)` at
boot; the worker service turns it on for itself and logs `[workers] started 5/5`.
If both run workers you get two sets of workers racing the same queues, and every
deploy re-registers the periodic sweeps.

### Optional

| Variable | Effect when unset |
| --- | --- |
| `GEMINI_API_KEY` | AI chat and transcript features stay off. |
| `BUNNY_STREAM_API_KEY`, `BUNNY_STREAM_LIBRARY_ID`, `BUNNY_STREAM_TOKEN_AUTH_KEY`, `BUNNY_STREAM_CDN_HOSTNAME` | Video hosting off; video operations throw a config error. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google sign-in is hidden. |
| `NOTIFICATION_TRANSPORT` | Auto-detected: Resend when the key is set. Never set it to `console` in production. |
| `STORAGE_DIR` | Local driver only. Ignored when `STORAGE_DRIVER=s3`. |

`.env.production.example` in the repo root has the same list, ready to copy.

## Deploy order

Run these in order. Steps 1 to 4 are one-time; 5 to 9 repeat on every deploy.

1. **Provision the backing services.** Postgres, Redis, and the bucket. Keep
   Postgres and Redis on private networking only; nothing in the app needs them
   exposed to the internet.
2. **Set the environment** on the host (or in `.env.production` for compose).
   Every required variable from the table above. Generate
   `BETTER_AUTH_SECRET` fresh; do not reuse a development one.
3. **Migrate.** One-off, before anything is built or served:
   `npx prisma migrate deploy` with `DIRECT_URL` set. It is idempotent and safe
   to re-run. This comes before the image build because the build reads the
   database (see the next step).
4. **Build the image.** The build prerenders pages that read the database, for
   example `/[locale]/organizations/[slug]`, so it needs a reachable, migrated
   database and will fail with `DatabaseNotReachable` without one:

   ```bash
   docker build -t lnkademy-web --target runner \
     --build-arg DATABASE_URL="$DIRECT_URL" .
   docker build -t lnkademy-worker --target worker .
   ```

   The build generates the Prisma client and produces a standalone Next bundle;
   the runtime image contains no source tree and no dev tooling, and none of the
   build-arg values are baked into it. On a build machine that cannot reach the
   database, point the arg at a migrated copy instead.
5. **Point DNS and TLS at the web process.** It must answer on the https origin
   in `BETTER_AUTH_URL`, `NEXT_PUBLIC_APP_URL` and `NEXT_PUBLIC_BASE_URL`.
6. **Seed reference data**, once per fresh database:
   `npx tsx prisma/seed-production.ts` (`npm run db:seed:prod`). It writes
   categories, commission and payout rules, promo pricing, validity tiers,
   payment methods and the rest of the configuration, and creates no users, no
   demo accounts and no courses. Safe to re-run: it only fills in what is
   missing and never overwrites a value an admin changed.
7. **Create the first admin**, once:
   `ADMIN_EMAIL=you@example.com ADMIN_TEMP_PASSWORD='...' ADMIN_USERNAME=you npx tsx scripts/create-admin.ts`.
   This creates a verified account with a SUPER_ADMIN role. Change the password
   after the first sign-in.
8. **Start the web process**, then **start the worker**. Two commands, two
   services: `node server.js` and `npm run worker`. The worker should restart on
   failure; it is not a web server and needs no port.
9. **Check the health endpoint** (below), then sign in to
   `/dashboard/admin/payment-methods` and set the transfer numbers. The seed
   creates the payment methods with no numbers on purpose, and the top-up flow
   only offers methods that have one, so students cannot top up until this is
   done.

## Health check

`GET /api/health`. No authentication, no caching, nothing secret in the body.

```json
{
  "status": "ok",
  "service": "lnkademy",
  "timestamp": "2027-01-01T13:44:04.571Z",
  "uptimeSeconds": 6,
  "checks": {
    "database": { "status": "ok", "latencyMs": 5 },
    "redis":    { "status": "ok", "latencyMs": 5 },
    "storage":  { "status": "ok", "latencyMs": 5, "driver": "s3" }
  }
}
```

| HTTP | `status` | Meaning | What to do |
| --- | --- | --- | --- |
| 200 | `ok` | Every dependency answered. | Serve traffic. |
| 200 | `degraded` | Database and Redis are fine; storage is failing. Pages serve, uploads fail. | Keep serving, alert: top-up proofs and certificates are failing. |
| 503 | `error` | Database or Redis is down. | Take the instance out of rotation. |

A failing check reports a fixed phrase (`"database did not answer a SELECT 1"`,
`"redis did not answer PING"`, `"storage backend rejected a probe request"`), and
the real error, which can contain a connection string, is written to the server
log only. Each check is bounded at 2.5 seconds, so the endpoint always answers.

For a load balancer: healthy means HTTP 200. If you want to be strict about
storage, alert when `status` is not `ok` rather than removing the instance,
because a bucket problem should not take the whole site down.

The container image already declares this check (`HEALTHCHECK` in the
Dockerfile), so a host that reads Docker health status needs no extra config.

## Running the whole stack locally

`docker-compose.prod.yml` runs the real production images plus Postgres, Redis
and the worker, which is the closest thing to production you can do on one
machine.

```bash
cp .env.production.example .env.production     # fill in every CHANGE ME
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
docker compose -f docker-compose.prod.yml --env-file .env.production --profile seed run --rm seed
docker compose -f docker-compose.prod.yml --env-file .env.production run --rm \
  -e ADMIN_EMAIL=you@example.com -e ADMIN_TEMP_PASSWORD='...' migrate npx tsx scripts/create-admin.ts
curl -s localhost:3000/api/health | jq
```

Notes:

- `docker-compose.yml` (no suffix) is the development dependencies only: Postgres
  and Redis for `npm run dev`.
- The app service waits for `migrate` to finish and for Redis to be healthy. The
  worker service does the same and sets `WORKERS_ENABLED=true`; the app leaves it
  empty.
- Because the app runs with `NODE_ENV=production`, it applies its production
  boot checks: `BETTER_AUTH_URL` and `NEXT_PUBLIC_APP_URL` must be https and not
  localhost, and `RESEND_API_KEY` plus `EMAIL_FROM` must be present. The example
  file ships placeholders that satisfy those checks so a local run boots; real
  email will not send from them.

## Without Docker

The app is a normal Node 22 application:

```bash
npm ci
npx prisma generate
npx prisma migrate deploy   # the build reads the database
npm run build               # produces .next/standalone
npm run db:seed:prod        # once per fresh database
NODE_ENV=production PORT=3000 node .next/standalone/server.js
npm run worker         # separate process, WORKERS_ENABLED=true
```

Copy `.next/static` to `.next/standalone/.next/static` and `public` to
`.next/standalone/public` first; the standalone server expects them there.

## Common failures

| Symptom | Cause |
| --- | --- |
| Boot fails: `EMAIL_NOT_CONFIGURED: RESEND_API_KEY is not set` | Set `RESEND_API_KEY` and `EMAIL_FROM`. This is deliberate: without it, nobody can verify an account. |
| Boot fails: `BETTER_AUTH_URL is "http://localhost:3000"` | Set the real https origin in all three URL variables. |
| Boot fails: `STORAGE_DRIVER=s3 is set but S3_BUCKET ... missing` | Fill in the bucket variables. |
| `[boot] RATE LIMIT STORE UNAVAILABLE` | Redis is not reachable from the web process. Sign-in and enrollment will fail until it is. |
| Sign-in says wrong password for a correct password | Redis is down: the rate limiter cannot answer, so the request is refused. Check `/api/health`. |
| Health says `degraded`, storage error | Bucket name, endpoint, credentials, or the bucket policy. |
| Jobs queue up and nothing happens | No worker is running, or it is running with `WORKERS_ENABLED` unset. Check `docker compose logs worker` for `[workers] started 5/5`. |
| A job seems to run twice | Two processes have workers on. The web app must have `WORKERS_ENABLED` empty. |

## Not covered here

Host choice, TLS termination, backups, log shipping and monitoring are the
host's job. Whatever you pick, it needs: a persistent Postgres, a Redis, a
bucket, a way to run one-off commands (migrations, seed, create-admin), two
long-running processes, and an https origin in front of the web process.
