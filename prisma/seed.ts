/**
 * @deprecated Use `npm run db:seed` for the production-safe seed, or
 * `npm run db:seed:dev` for the development-only demo seed.
 *
 * This shim exists so any old invocation of `prisma/seed.ts` runs the safe
 * production initialization instead of the demo seed. It never creates users,
 * credentials, roles, or demo accounts.
 */
import "./seed.production";
