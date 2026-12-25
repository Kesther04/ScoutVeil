-- DropIndex
DROP INDEX "digests_competitorId_idx";

-- DropIndex
DROP INDEX "digests_organizationId_idx";

-- DropIndex
DROP INDEX "narratives_competitorId_idx";

-- AlterTable
ALTER TABLE "digests" ADD COLUMN     "content" JSONB NOT NULL,
ADD COLUMN     "emailedAt" TIMESTAMP(3),
ADD COLUMN     "level" "ThreatLevel" NOT NULL,
ADD COLUMN     "score" DOUBLE PRECISION NOT NULL,
ADD COLUMN     "scoreChange" DOUBLE PRECISION,
ADD COLUMN     "signalCount" INTEGER NOT NULL;

-- AlterTable
ALTER TABLE "narratives" ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateIndex
CREATE INDEX "digests_organizationId_periodEnd_idx" ON "digests"("organizationId", "periodEnd");

-- CreateIndex
CREATE UNIQUE INDEX "digests_competitorId_periodEnd_key" ON "digests"("competitorId", "periodEnd");

-- CreateIndex
CREATE INDEX "narratives_competitorId_updatedAt_idx" ON "narratives"("competitorId", "updatedAt");

