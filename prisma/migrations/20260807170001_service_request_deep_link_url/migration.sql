-- Persist the full (expiring) deep-link URL so the admin queue can show a
-- copyable link after dispatch. The token itself is still never stored — only
-- its one-time hash (deepLinkTokenHash) plus this shareable URL.

ALTER TABLE "ServiceRequest" ADD COLUMN "deepLinkUrl" TEXT;
