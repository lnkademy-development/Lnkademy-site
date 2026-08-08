-- AlterTable
ALTER TABLE "ResourceLibraryItem" ADD COLUMN     "downloadCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "fileKey" TEXT;
