-- CreateTable
CREATE TABLE "AdminPageGrant" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "page" TEXT NOT NULL,
    "grantedByUserId" TEXT,
    "grantedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdminPageGrant_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AdminPageGrant_userId_idx" ON "AdminPageGrant"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "AdminPageGrant_userId_page_key" ON "AdminPageGrant"("userId", "page");

-- AddForeignKey
ALTER TABLE "AdminPageGrant" ADD CONSTRAINT "AdminPageGrant_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdminPageGrant" ADD CONSTRAINT "AdminPageGrant_grantedByUserId_fkey" FOREIGN KEY ("grantedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
