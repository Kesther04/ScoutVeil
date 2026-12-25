-- DropIndex
DROP INDEX "company_signals_competitorId_type_idx";

-- DropIndex
DROP INDEX "social_posts_competitorId_platform_idx";

-- AlterTable
ALTER TABLE "company_signals" DROP COLUMN "detail",
ADD COLUMN     "externalId" TEXT NOT NULL,
ADD COLUMN     "publisher" TEXT,
ADD COLUMN     "source" TEXT NOT NULL,
ALTER COLUMN "sourceUrl" SET NOT NULL;

-- AlterTable
ALTER TABLE "social_posts" DROP COLUMN "narrativeShift",
ADD COLUMN     "externalId" TEXT NOT NULL,
ADD COLUMN     "likes" INTEGER,
ADD COLUMN     "reposts" INTEGER,
ADD COLUMN     "url" TEXT NOT NULL;

-- CreateIndex
CREATE INDEX "company_signals_competitorId_type_occurredAt_idx" ON "company_signals"("competitorId", "type", "occurredAt");

-- CreateIndex
CREATE UNIQUE INDEX "company_signals_competitorId_externalId_key" ON "company_signals"("competitorId", "externalId");

-- CreateIndex
CREATE INDEX "social_posts_competitorId_postedAt_idx" ON "social_posts"("competitorId", "postedAt");

-- CreateIndex
CREATE UNIQUE INDEX "social_posts_competitorId_platform_externalId_key" ON "social_posts"("competitorId", "platform", "externalId");

