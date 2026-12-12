# Backup and Restore Runbook (RL-09)

**Owner:** Platform engineering / on-call
**Last reviewed:** 2026-12-12
**Scope:** PostgreSQL (application data), Bunny Storage (uploaded files and generated PDFs), and the Redis cache (non-durable).
**Status:** Documented and reviewed; **no backup, restore, or production operation has been performed as part of this change.**

> This runbook is intentionally explicit about what has been verified from
> provider documentation and what is an assumption that must be checked in the
> actual dashboard before an incident. Do not treat an assumption as a fact
> during recovery.

---

## 1. Data inventory

| Data | Location | Durable? | Recovery mechanism |
| --- | --- | --- | --- |
| Users, roles, courses, enrollments, wallets, ledger entries, payouts, settings, sessions | PostgreSQL `DATABASE_URL` / `DIRECT_URL` (currently a Neon endpoint in local `.env`) | Yes | Neon point-in-time restore (PITR), snapshots, logical `pg_dump` |
| Uploaded files, course assets, certificate/diploma PDFs | Bunny Storage (`BUNNY_STORAGE_*`) or local `./storage` in development | Depends on provider configuration | Provider-side copy/versioning, or object copy to a second zone. **Verify before relying on it.** |
| Videos | Bunny Stream (`BUNNY_STREAM_*`) | Provider-managed | Bunny Stream library; **not covered by this runbook** |
| Rate-limit counters, caches, job queues | Redis `REDIS_URL` | No | Rebuilt automatically; losing Redis does not lose domain data |
| Secrets / environment variables | Deployment platform + `.env` (gitignored) | Separate | Secret manager / platform backups. Never store in Git. |

**Out of scope for this runbook:** Redis persistence, Bunny Stream video
libraries, deployment-platform rollbacks, and recovering an entire deleted Neon
project (see the provider's project-recovery documentation).

---

## 2. Recovery objectives (proposal)

These are target values for the production owner to approve. They are **not**
current guarantees because the production plan, history window, and snapshot
schedule have not been verified in this workspace.

| Objective | Target |
| --- | --- |
| RPO (maximum acceptable data loss) | 1 hour |
| RTO (time to restore service) | 4 hours |
| Restore rehearsal | Quarterly, into an isolated branch/database |

---

## 3. Verified provider capabilities vs assumptions

### Verified (Neon documentation, reviewed 2026-12-12)

Source: <https://neon.com/docs/guides/backup-restore> and
<https://neon.com/docs/postgres/backup-restore/history-window>.

- Neon provides **instant point-in-time restore (PITR)** for root and child
  branches, bounded by the project's history window.
- **Snapshots** can be created manually and restored. Manual snapshot limits:
  1 on Free, 100 on paid plans. Scheduled snapshots do not count toward that
  limit on paid plans. Snapshot storage is billed separately.
- **Backup schedules** (daily/weekly/monthly) are available on paid plans (and
  on the Agent plan on request), apply only to root branches, and retain
  scheduled snapshots for up to 35 days unless a shorter retention is set.
- Restoring a branch automatically preserves the previous state as a backup
  branch named `<branch_name>_old_<timestamp>` (Console instant restore) or
  `<branch_name> (old)` (snapshot restore).
- A **one-step restore** keeps the branch name and connection hostname,
  replacing the branch ID. A **multi-step restore** creates a separate branch
  for inspection before finalizing.
- History-window defaults/limits: Free 6 hours (1 GB cap), Launch 1 day default
  / 7 days maximum, Scale 1 day default / 30 days maximum.
- If a **protected** branch is restored/finalized, Postgres role passwords are
  regenerated and the connection string must be updated.

### Assumptions to verify in the dashboard before an incident

- [ ] The production branch is a **root** branch (snapshots/schedules only work
      on root branches).
- [ ] The project plan (Free/Launch/Scale/Agent) and therefore the available
      history window and snapshot limits.
- [ ] The configured history window actually matches the agreed RPO.
- [ ] A backup schedule is enabled with an approved retention period.
- [ ] At least one recent manual snapshot exists before every risky migration.
- [ ] The production branch is not the only copy of data if the provider
      account is compromised (off-provider logical dump exists).
- [ ] Bunny Storage versioning/copy behavior for the bucket in use.
- [ ] The deployment platform retains the previous environment variables
      (`DATABASE_URL`, `DIRECT_URL`, secrets) needed after a credential rotation.

---

## 4. Standing backup configuration (recommended)

Apply these in the Neon Console after owner approval. This runbook does **not**
change any dashboard setting automatically.

1. **History window:** set the longest window the plan allows that still fits
   the cost budget; 7 days for Launch, 30 days for Scale. Free is capped at
   6 hours and is not suitable for a production RPO of 1 hour with a multi-day
   investigation window.
2. **Backup schedule:** daily snapshot at a low-traffic hour (for example
   02:00 UTC) with 35-day retention. Add a weekly snapshot only if the plan
   supports multiple schedule entries.
3. **Pre-migration snapshot:** create a manual snapshot named
   `pre-migration-<yyyy-mm-dd>-<description>` before every production
   migration or bulk data operation.
4. **Off-provider logical backup:** run an encrypted `pg_dump` to a separate
   storage account on a schedule (daily or weekly based on data size), and test
   a restore quarterly. A logical dump is the fallback if the provider account
   or project is unavailable.

### Logical backup command (approved operator, read-only against production)

```bash
# Never paste a real connection string into a shell history or ticket.
# Prefer a secret manager that injects DATABASE_URL into the process.
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"

pg_dump \
  --format=custom \
  --no-owner \
  --no-privileges \
  --file="lnkademy-${STAMP}.dump" \
  "$DIRECT_URL"

# Encrypt before moving off the host/runner.
age -r "$BACKUP_AGE_RECIPIENT" \
  --output "lnkademy-${STAMP}.dump.age" \
  "lnkademy-${STAMP}.dump"
```

- Use the **direct** (non-pooled) connection string for dumps.
- Store the encryption identity in a separate secret manager from the backup.
- Record checksum, size, timestamp, and restore-test date in the evidence log
  (section 9).

---

## 5. Restore procedure A — Neon instant restore (preferred for recent mistakes)

Use when the incident happened inside the history window and the branch is a
root branch.

### 5.1 Pre-checks

1. Declare an incident and assign a single restore operator plus a verifier.
2. Identify the **earliest safe timestamp** (UTC) and the **latest known-good
   timestamp**, not just "when someone noticed".
3. Freeze writes:
   - Enable the platform maintenance/kill switch if available.
   - Stop background workers/jobs (email campaigns, certificate schedulers,
     payout processing) so they do not write during the restore.
4. Create a **manual snapshot now** (or confirm the automatic backup branch) so
   the pre-restore state is recoverable.
5. Record the current migration state:
   ```bash
   npx prisma migrate status
   ```
6. Capture the current connection strings and deployment revision outside Git.

### 5.2 Restore (Console)

1. Neon Console → project → **Backup & restore**.
2. Select the target branch and the UTC timestamp.
3. Use **Preview data** to inspect tables and run read-only SQL at that point.
4. Click **Restore**. Neon preserves the previous state as
   `<branch_name>_old_<timestamp>`.
5. If the branch is protected, retrieve the new connection string and update
   `DATABASE_URL` / `DIRECT_URL` in the deployment platform. Do **not** commit
   the new values.

### 5.3 Restore (CLI/API alternative)

```bash
# Restore the branch to its own history and preserve the old state.
neon branches restore <branch> ^self@<RFC3339-timestamp> \
  --preserve-under-name "<branch>_pre_restore"
```

API equivalent: `POST /projects/{project_id}/branches/{branch_id}/restore`
with `source_branch_id`, `source_timestamp`, and `preserve_under_name`.

### 5.4 Post-restore validation

Run the queries in section 8, then re-enable writes and workers. If the restore
went back before the latest migration, run `npx prisma migrate deploy` **after**
confirming the restored schema is the expected older version.

---

## 6. Restore procedure B — Neon snapshot (multi-step, safer for larger incidents)

Use when the restore point is a snapshot, when you need to inspect data before
switching production, or when instant restore is unavailable.

1. **Restore to a new branch** (multi-step):
   - Console: Snapshot → **Restore → Multi-step restore**.
   - CLI:
     ```bash
     neon snapshots restore <snapshot-id> \
       --target-branch <production-branch> \
       --name <branch>-restore-<yyyy-mm-dd>
     ```
2. Point a **staging** deployment at the restored branch's connection string.
3. Run section 8 validation plus the application smoke test.
4. If healthy, finalize:
   - Console: follow the restore banner to finalize/migrate connections.
   - CLI: `neon snapshots finalize <restored-branch-id>`.
5. Finalizing renames the old branch to `<branch_name> (old)`; keep it until
   the incident review is closed, then delete it deliberately.
6. Update the production connection string if the branch was protected and role
   passwords rotated.

**Do not** finalize a restore before previewing the data. A finalized snapshot
cannot be finalized again.

---

## 7. Restore procedure C — logical dump (provider-independent)

Use when the Neon project is unavailable, when restoring into a different
provider, or for a periodic restore rehearsal.

1. Provision a **new empty** PostgreSQL database (never restore over the
   production database).
2. Restore the encrypted dump:
   ```bash
   age --decrypt --identity "$BACKUP_AGE_IDENTITY" \
     --output restored.dump lnkademy-<timestamp>.dump.age

   pg_restore \
     --dbname="$RESTORE_DATABASE_URL" \
     --no-owner \
     --no-privileges \
     --clean --if-exists \
     --exit-on-error \
     restored.dump
   ```
3. Verify the Prisma migration table and apply any missing migrations with
   `npx prisma migrate deploy` against the **restore** database.
4. Run section 8 against the restore database.
5. Only after validation, switch the application connection string through the
   deployment platform and restart the app.

---

## 8. Post-restore validation queries

Run these against the restored database (replace nothing; they are read-only).

```sql
-- Row-count sanity. Compare against the pre-incident evidence log.
SELECT 'User' AS table_name, count(*) FROM "User"
UNION ALL SELECT 'Course', count(*) FROM "Course"
UNION ALL SELECT 'Enrollment', count(*) FROM "Enrollment"
UNION ALL SELECT 'Wallet', count(*) FROM "Wallet"
UNION ALL SELECT 'WalletLedgerEntry', count(*) FROM "WalletLedgerEntry";

-- Wallet invariant: every stored balance must equal the ledger sum.
SELECT w.id, w.balance, coalesce(sum(l.amount), 0) AS ledger_sum
FROM "Wallet" w
LEFT JOIN "WalletLedgerEntry" l ON l."walletId" = w.id
GROUP BY w.id, w.balance
HAVING w.balance <> coalesce(sum(l.amount), 0);

-- Migration state (run from the app checkout, not SQL).
-- npx prisma migrate status
```

Application smoke test:

- [ ] Sign in with a known test account (not a real customer).
- [ ] Load the course catalog and a course detail page.
- [ ] Open the wallet page and confirm the balance matches the ledger query.
- [ ] Verify a certificate/diploma PDF still resolves from storage.
- [ ] Confirm background workers start without duplicate-processing old jobs.
- [ ] Check error rates/logs for 15 minutes.

---

## 9. Rollback and evidence log

**Rolling back a restore:** restore the automatic backup branch
(`<branch_name>_old_<timestamp>` or `<branch_name> (old)`) to its own head, or
restore the pre-restore manual snapshot. Do not delete the backup branch until
the incident is closed.

Record for every drill or incident:

| Field | Value |
| --- | --- |
| Incident/drill ID | |
| Operator / verifier | |
| Backup artifact (snapshot ID or dump path) | |
| Backup checksum and size | |
| Restore target (branch/database) | |
| Start / end time (UTC) | |
| Data-loss window (RPO achieved) | |
| Validation results | |
| Follow-up actions | |

---

## 10. Things that are easy to get wrong

- Restoring to a timestamp **after** the bad write does not help. Identify the
  first bad transaction, not the detection time.
- Sessions are rows in the database. Restoring to an earlier point can resurrect
  sessions that were revoked later. If the incident involved account takeover,
  rotate `BETTER_AUTH_SECRET` (invalidates all sessions and storage signatures)
  and require users to sign in again.
- A database restore does **not** restore files in Bunny Storage. Check that the
  certificate/PDF objects referenced by restored rows still exist.
- A protected-branch restore rotates database role passwords. The application
  will fail until the deployment platform has the new connection string.
- `pg_restore --clean` deletes objects in the target database. Only use it
  against a disposable restore database.
- A Redis outage is not a data-loss incident. Rate limiting falls back to the
  bounded in-process limiter; see `src/lib/rate-limit.ts`.

---

## 11. Drill checklist (quarterly)

1. Pick a non-production branch or a fresh database.
2. Restore the latest scheduled snapshot **and** the latest logical dump
   separately (test both paths).
3. Run section 8 and the application smoke test against the restored copy.
4. Record the achieved RTO/RPO in the evidence log.
5. Update this runbook if any provider behavior differs from section 3.
