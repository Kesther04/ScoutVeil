-- DropIndex
DROP INDEX "reviews_competitorId_source_idx";

-- AlterTable
ALTER TABLE "competitors" ADD COLUMN     "profiles" JSONB NOT NULL DEFAULT '{}';

-- AlterTable
ALTER TABLE "reviews" ADD COLUMN     "externalId" TEXT NOT NULL,
ADD COLUMN     "themes" JSONB,
ADD COLUMN     "title" TEXT,
ADD COLUMN     "url" TEXT;

-- CreateIndex
CREATE INDEX "reviews_competitorId_reviewedAt_idx" ON "reviews"("competitorId", "reviewedAt");

-- CreateIndex
CREATE UNIQUE INDEX "reviews_competitorId_source_externalId_key" ON "reviews"("competitorId", "source", "externalId");

