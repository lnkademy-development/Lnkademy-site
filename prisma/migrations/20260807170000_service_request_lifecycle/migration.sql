-- Full ServiceRequest lifecycle (H6): replace the legacy PENDING/SCHEDULED/…
-- statuses with the canonical chain
--   REQUESTED → UNDER_REVIEW → SENT_TO_PARTNER → ACCEPTED → IN_PROGRESS
--   → WAITING_FOR_CUSTOMER → COMPLETED → CLOSED
-- plus REJECTED / CANCELLED as explicit terminal states.
--
-- Mapping for any pre-existing rows (semantically correct; no rows in dev):
--   PENDING    → REQUESTED      (a request that was created and awaiting review)
--   SCHEDULED  → UNDER_REVIEW   (a request picked up for review / scheduled)
--   IN_PROGRESS/COMPLETED/CANCELLED/REJECTED keep their meaning.
--
-- NOTE: RENAME VALUE must run before ADD VALUE; the new names are appended to
-- the type's creation order, which Prisma only ever treats as a membership set.

ALTER TYPE "ServiceRequestStatus" RENAME VALUE 'PENDING' TO 'REQUESTED';
ALTER TYPE "ServiceRequestStatus" RENAME VALUE 'SCHEDULED' TO 'UNDER_REVIEW';

ALTER TYPE "ServiceRequestStatus" ADD VALUE 'SENT_TO_PARTNER';
ALTER TYPE "ServiceRequestStatus" ADD VALUE 'ACCEPTED';
ALTER TYPE "ServiceRequestStatus" ADD VALUE 'WAITING_FOR_CUSTOMER';
ALTER TYPE "ServiceRequestStatus" ADD VALUE 'CLOSED';
