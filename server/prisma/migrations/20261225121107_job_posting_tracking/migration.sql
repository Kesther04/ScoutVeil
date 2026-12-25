-- AlterTable
ALTER TABLE "job_postings" ADD COLUMN     "externalId" TEXT,
ADD COLUMN     "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "removedAt" TIMESTAMP(3),
ADD COLUMN     "source" TEXT;

-- Rows from before openings were tracked
UPDATE "job_postings" SET "externalId" = 'page:' || "id", "source" = 'careers_page', "lastSeenAt" = "scannedAt";

ALTER TABLE "job_postings" ALTER COLUMN "externalId" SET NOT NULL,
ALTER COLUMN "source" SET NOT NULL;

-- CreateIndex
CREATE INDEX "job_postings_competitorId_removedAt_idx" ON "job_postings"("competitorId", "removedAt");

-- CreateIndex
CREATE UNIQUE INDEX "job_postings_competitorId_externalId_key" ON "job_postings"("competitorId", "externalId");

