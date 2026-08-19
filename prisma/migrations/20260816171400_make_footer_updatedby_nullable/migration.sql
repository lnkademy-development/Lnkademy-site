-- Make updatedByUserId nullable so the footer seed migration can insert rows without a User
ALTER TABLE "SiteFooterConfig" ALTER COLUMN "updatedByUserId" DROP NOT NULL;
