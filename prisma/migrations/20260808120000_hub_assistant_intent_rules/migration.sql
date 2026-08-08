-- CreateTable
CREATE TABLE "HubAssistantIntentRule" (
    "id" TEXT NOT NULL,
    "ruleKey" TEXT NOT NULL,
    "messageKey" TEXT NOT NULL,
    "keywords" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "actionSpec" JSONB NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HubAssistantIntentRule_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "HubAssistantIntentRule_ruleKey_key" ON "HubAssistantIntentRule"("ruleKey");

-- CreateIndex
CREATE INDEX "HubAssistantIntentRule_enabled_sortOrder_idx" ON "HubAssistantIntentRule"("enabled", "sortOrder");
