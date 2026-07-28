-- CreateIndex
CREATE INDEX "Committee_headUserId_idx" ON "Committee"("headUserId");

-- CreateIndex
CREATE INDEX "Committee_viceHeadUserId_idx" ON "Committee"("viceHeadUserId");

-- AddForeignKey
ALTER TABLE "Committee" ADD CONSTRAINT "Committee_headUserId_fkey" FOREIGN KEY ("headUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Committee" ADD CONSTRAINT "Committee_viceHeadUserId_fkey" FOREIGN KEY ("viceHeadUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
