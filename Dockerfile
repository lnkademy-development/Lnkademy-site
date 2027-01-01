# syntax=docker/dockerfile:1.7
#
# LNKADEMY production image.
#
#   web    (target "runner") — the Next.js app, standalone bundle, non-root, no dev tooling
#   worker (target "worker") — the queue service, `npm run worker`
#   build  (target "builder") — full dependencies + source; also what runs migrations
#
# Build the app image:      docker build -t lnkademy-web --target runner .
# Build the worker image:   docker build -t lnkademy-worker --target worker .

###############################################################################
# 1. deps — install dependencies once, cached on the lockfile
###############################################################################
FROM node:22-alpine AS deps
WORKDIR /app
RUN apk add --no-cache libc6-compat openssl
# `npm ci` runs the package's postinstall, which is `prisma generate`, and that
# loads prisma.config.ts. These are placeholders so generate can read the schema:
# it never connects. Real values are supplied at runtime, never baked in.
ENV DATABASE_URL="postgresql://build:build@127.0.0.1:5432/build" \
    DIRECT_URL="postgresql://build:build@127.0.0.1:5432/build" \
    SHADOW_DATABASE_URL="postgresql://build:build@127.0.0.1:5432/build_shadow"
COPY package.json package-lock.json ./
# The install runs the package's postinstall (`prisma generate`), which needs the
# schema and prisma.config.ts. Copy just those, so the dependency layer still
# caches on the lockfile alone.
COPY prisma.config.ts ./
COPY prisma/schema.prisma ./prisma/schema.prisma
RUN npm ci

###############################################################################
# 2. builder — generate the Prisma client, then build the app
###############################################################################
FROM node:22-alpine AS builder
WORKDIR /app
RUN apk add --no-cache libc6-compat openssl
ENV NEXT_TELEMETRY_DISABLED=1

# The build prerenders pages that read the database (for example
# /[locale]/organizations/[slug]), so it needs a reachable, migrated database.
# These args are scoped to this stage: nothing here reaches the runtime image,
# and the real values still come from the environment at run time.
#   docker build --target runner \
#     --build-arg DATABASE_URL=postgresql://user:pass@host:5432/db \
#     -t lnkademy-web .
ARG DATABASE_URL="postgresql://build:build@127.0.0.1:5432/build"
ARG DIRECT_URL="postgresql://build:build@127.0.0.1:5432/build"
ARG SHADOW_DATABASE_URL="postgresql://build:build@127.0.0.1:5432/build_shadow"
ARG BETTER_AUTH_SECRET="build-time-placeholder-not-a-secret-000000"
ENV DATABASE_URL=$DATABASE_URL \
    DIRECT_URL=$DIRECT_URL \
    SHADOW_DATABASE_URL=$SHADOW_DATABASE_URL \
    BETTER_AUTH_SECRET=$BETTER_AUTH_SECRET
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Explicit rather than relying on postinstall: a build that cannot generate the
# Prisma client must fail here, not at the first query in production.
RUN npx prisma generate
RUN npm run build

###############################################################################
# 3. runner — the web app
###############################################################################
FROM node:22-alpine AS runner
WORKDIR /app
RUN apk add --no-cache libc6-compat openssl

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0

# Non-root: the app has no reason to run as root, and this is the user the
# storage directory must be writable by.
RUN addgroup --system --gid 1001 nodejs \
 && adduser --system --uid 1001 --ingroup nodejs nextjs

# Standalone output: only the files the server actually needs. No source tree,
# no dev dependencies, no `next dev`.
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

# The generated Prisma client is build output, not a package in node_modules
# that standalone tracing can be trusted to find.
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/.prisma ./node_modules/.prisma
COPY --from=builder --chown=nextjs:nodejs /app/node_modules/@prisma ./node_modules/@prisma

# Only used when STORAGE_DRIVER=local. Production should use a bucket; the
# directory still has to exist and belong to the app user.
RUN mkdir -p /app/storage && chown nextjs:nodejs /app/storage

USER nextjs
EXPOSE 3000

# Fails while the database or Redis is down, which is what a host should act on.
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"

CMD ["node", "server.js"]

###############################################################################
# 4. worker — the queue service
###############################################################################
# Runs the same TypeScript job code through tsx, so it needs the full dependency
# set (builder), not the standalone web bundle. It runs no web server and is the
# only process with WORKERS_ENABLED=true.
FROM builder AS worker
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    WORKERS_ENABLED=true
USER node
CMD ["npm", "run", "worker"]
