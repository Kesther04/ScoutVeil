-- DropIndex
DROP INDEX "alerts_userId_idx";

-- DropIndex
DROP INDEX "recommendations_organizationId_idx";

-- AlterTable
ALTER TABLE "alerts" ADD COLUMN     "signalId" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "recommendations" ADD COLUMN     "signalId" TEXT NOT NULL;

-- CreateTable
CREATE TABLE "alert_preferences" (
    "userId" TEXT NOT NULL,
    "email" BOOLEAN NOT NULL DEFAULT true,
    "inApp" BOOLEAN NOT NULL DEFAULT true,
    "weeklyDigest" BOOLEAN NOT NULL DEFAULT true,
    "mutedCategories" TEXT[],
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "alert_preferences_pkey" PRIMARY KEY ("userId")
);

-- CreateIndex
CREATE INDEX "alerts_userId_channel_createdAt_idx" ON "alerts"("userId", "channel", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "alerts_userId_signalId_channel_key" ON "alerts"("userId", "signalId", "channel");

-- CreateIndex
CREATE UNIQUE INDEX "recommendations_signalId_key" ON "recommendations"("signalId");

-- CreateIndex
CREATE INDEX "recommendations_organizationId_actioned_createdAt_idx" ON "recommendations"("organizationId", "actioned", "createdAt");

-- AddForeignKey
ALTER TABLE "recommendations" ADD CONSTRAINT "recommendations_signalId_fkey" FOREIGN KEY ("signalId") REFERENCES "signals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alerts" ADD CONSTRAINT "alerts_signalId_fkey" FOREIGN KEY ("signalId") REFERENCES "signals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alert_preferences" ADD CONSTRAINT "alert_preferences_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

