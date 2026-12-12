-- Partial unique index guarding the top-up and payout approval flows.
--
-- A TOP_UP or PAYOUT ledger entry is keyed by its request (referenceType +
-- referenceId). Exactly one entry may exist per request per ledger type. The
-- predicate keeps the constraint scoped to these two flows so legitimate
-- multi-entry references for other ledger types (course purchases, enrollment
-- refund reversals, bulk admin credits) remain unaffected. Rows with null
-- references are excluded because PostgreSQL treats NULLs as distinct.
CREATE UNIQUE INDEX "WalletLedgerEntry_topup_payout_reference_key"
  ON "WalletLedgerEntry" ("referenceType", "referenceId", "type")
  WHERE "type" IN ('TOP_UP', 'PAYOUT')
    AND "referenceType" IS NOT NULL
    AND "referenceId" IS NOT NULL;
