-- DropIndex
DROP INDEX "wayback_snapshots_competitorId_idx";

-- DropIndex
DROP INDEX "whois_records_competitorId_idx";

-- AlterTable
ALTER TABLE "dns_records" ADD COLUMN     "removedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "tech_stack_entries" ADD COLUMN     "missedScans" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "source" TEXT NOT NULL DEFAULT 'Website scripts';

-- AlterTable
ALTER TABLE "wayback_snapshots" ADD COLUMN     "pageType" TEXT NOT NULL DEFAULT 'homepage',
ADD COLUMN     "rawContent" TEXT,
ADD COLUMN     "readAt" TIMESTAMP(3),
ADD COLUMN     "structure" JSONB;

-- AlterTable
ALTER TABLE "website_snapshots" ADD COLUMN     "resources" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "whois_records" ADD COLUMN     "recordedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreateIndex
CREATE INDEX "wayback_snapshots_competitorId_pageType_capturedAt_idx" ON "wayback_snapshots"("competitorId", "pageType", "capturedAt");

-- CreateIndex
CREATE UNIQUE INDEX "wayback_snapshots_competitorId_snapshotUrl_key" ON "wayback_snapshots"("competitorId", "snapshotUrl");

-- CreateIndex
CREATE INDEX "whois_records_competitorId_recordedAt_idx" ON "whois_records"("competitorId", "recordedAt");

