-- Wallet integrity: idempotent ledger entries and a real payout record.

-- At most one ledger entry per source record for the money paths that must never
-- double-write (top-up approval, payout, enrollment refund). Nullable, so entries
-- that do not set a key are unaffected.
ALTER TABLE "WalletLedgerEntry" ADD COLUMN "idempotencyKey" TEXT;
CREATE UNIQUE INDEX "WalletLedgerEntry_idempotencyKey_key" ON "WalletLedgerEntry"("idempotencyKey");

-- What the transfer actually carried, when the money left, and why it failed.
ALTER TABLE "PayoutRequest" ADD COLUMN "transferReference" TEXT;
ALTER TABLE "PayoutRequest" ADD COLUMN "failureReason" TEXT;
