-- Introduces organizations (tenants), the unified "signals" log and
-- "website_diffs". Safe on a database with data: every existing user becomes
-- the owner of their own organization, their competitors and all related rows
-- move into it, and "change_logs" is copied into "signals" before it is dropped.

-- 1. New types and the organizations table
CREATE TYPE "Plan" AS ENUM ('FREE', 'PAID');
CREATE TYPE "CompetitorStatus" AS ENUM ('ACTIVE', 'PAUSED');

CREATE TABLE "organizations" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "plan" "Plan" NOT NULL DEFAULT 'FREE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "organizations_pkey" PRIMARY KEY ("id")
);

-- 2. Constraints and indexes that are replaced below
ALTER TABLE "alerts" DROP CONSTRAINT "alerts_competitorId_fkey";
ALTER TABLE "change_logs" DROP CONSTRAINT "change_logs_competitorId_fkey";
ALTER TABLE "company_signals" DROP CONSTRAINT "company_signals_competitorId_fkey";
ALTER TABLE "competitors" DROP CONSTRAINT "competitors_userId_fkey";
ALTER TABLE "digests" DROP CONSTRAINT "digests_competitorId_fkey";
ALTER TABLE "dns_records" DROP CONSTRAINT "dns_records_competitorId_fkey";
ALTER TABLE "job_postings" DROP CONSTRAINT "job_postings_competitorId_fkey";
ALTER TABLE "narratives" DROP CONSTRAINT "narratives_competitorId_fkey";
ALTER TABLE "recommendations" DROP CONSTRAINT "recommendations_competitorId_fkey";
ALTER TABLE "reviews" DROP CONSTRAINT "reviews_competitorId_fkey";
ALTER TABLE "social_posts" DROP CONSTRAINT "social_posts_competitorId_fkey";
ALTER TABLE "ssl_certificates" DROP CONSTRAINT "ssl_certificates_competitorId_fkey";
ALTER TABLE "subdomains" DROP CONSTRAINT "subdomains_competitorId_fkey";
ALTER TABLE "tech_stack_entries" DROP CONSTRAINT "tech_stack_entries_competitorId_fkey";
ALTER TABLE "threat_scores" DROP CONSTRAINT "threat_scores_competitorId_fkey";
ALTER TABLE "wayback_snapshots" DROP CONSTRAINT "wayback_snapshots_competitorId_fkey";
ALTER TABLE "website_snapshots" DROP CONSTRAINT "website_snapshots_competitorId_fkey";
ALTER TABLE "whois_records" DROP CONSTRAINT "whois_records_competitorId_fkey";
DROP INDEX "competitors_userId_domain_key";
DROP INDEX "website_snapshots_competitorId_pageType_idx";

-- 3. New columns. organizationId starts nullable so it can be backfilled.
ALTER TABLE "alerts" ADD COLUMN     "organizationId" TEXT;
ALTER TABLE "company_signals" ADD COLUMN     "organizationId" TEXT;
ALTER TABLE "competitors" ADD COLUMN     "organizationId" TEXT,
ADD COLUMN     "status" "CompetitorStatus" NOT NULL DEFAULT 'ACTIVE',
ALTER COLUMN "userId" DROP NOT NULL;
ALTER TABLE "digests" ADD COLUMN     "organizationId" TEXT;
ALTER TABLE "dns_records" ADD COLUMN     "organizationId" TEXT;
ALTER TABLE "job_postings" ADD COLUMN     "organizationId" TEXT;
ALTER TABLE "narratives" ADD COLUMN     "organizationId" TEXT;
ALTER TABLE "recommendations" ADD COLUMN     "organizationId" TEXT;
ALTER TABLE "refresh_tokens" ADD COLUMN     "rotatedAt" TIMESTAMP(3);
ALTER TABLE "reviews" ADD COLUMN     "organizationId" TEXT;
ALTER TABLE "scan_runs" ADD COLUMN     "attempts" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "details" JSONB,
ADD COLUMN     "organizationId" TEXT;
ALTER TABLE "social_posts" ADD COLUMN     "organizationId" TEXT;
ALTER TABLE "ssl_certificates" ADD COLUMN     "organizationId" TEXT;
ALTER TABLE "subdomains" ADD COLUMN     "organizationId" TEXT;
ALTER TABLE "tech_stack_entries" ADD COLUMN     "organizationId" TEXT;
ALTER TABLE "threat_scores" ADD COLUMN     "organizationId" TEXT,
ADD COLUMN     "reasoning" TEXT,
ADD COLUMN     "recency" DOUBLE PRECISION;
ALTER TABLE "users" ADD COLUMN     "organizationId" TEXT;
ALTER TABLE "wayback_snapshots" ADD COLUMN     "organizationId" TEXT;
ALTER TABLE "website_snapshots" ADD COLUMN     "organizationId" TEXT;
ALTER TABLE "whois_records" ADD COLUMN     "organizationId" TEXT;

-- 4. Backfill: one organization per existing user
INSERT INTO "organizations" ("id", "name", "updatedAt")
SELECT 'org_' || "id", COALESCE(NULLIF(TRIM("companyName"), ''), "fullName" || '''s workspace'), CURRENT_TIMESTAMP
FROM "users";

UPDATE "users" SET "organizationId" = 'org_' || "id";
UPDATE "competitors" SET "organizationId" = 'org_' || "userId";
UPDATE "alerts" t SET "organizationId" = c."organizationId" FROM "competitors" c WHERE c."id" = t."competitorId";
UPDATE "company_signals" t SET "organizationId" = c."organizationId" FROM "competitors" c WHERE c."id" = t."competitorId";
UPDATE "digests" t SET "organizationId" = c."organizationId" FROM "competitors" c WHERE c."id" = t."competitorId";
UPDATE "dns_records" t SET "organizationId" = c."organizationId" FROM "competitors" c WHERE c."id" = t."competitorId";
UPDATE "job_postings" t SET "organizationId" = c."organizationId" FROM "competitors" c WHERE c."id" = t."competitorId";
UPDATE "narratives" t SET "organizationId" = c."organizationId" FROM "competitors" c WHERE c."id" = t."competitorId";
UPDATE "recommendations" t SET "organizationId" = c."organizationId" FROM "competitors" c WHERE c."id" = t."competitorId";
UPDATE "reviews" t SET "organizationId" = c."organizationId" FROM "competitors" c WHERE c."id" = t."competitorId";
UPDATE "social_posts" t SET "organizationId" = c."organizationId" FROM "competitors" c WHERE c."id" = t."competitorId";
UPDATE "ssl_certificates" t SET "organizationId" = c."organizationId" FROM "competitors" c WHERE c."id" = t."competitorId";
UPDATE "subdomains" t SET "organizationId" = c."organizationId" FROM "competitors" c WHERE c."id" = t."competitorId";
UPDATE "tech_stack_entries" t SET "organizationId" = c."organizationId" FROM "competitors" c WHERE c."id" = t."competitorId";
UPDATE "threat_scores" t SET "organizationId" = c."organizationId" FROM "competitors" c WHERE c."id" = t."competitorId";
UPDATE "wayback_snapshots" t SET "organizationId" = c."organizationId" FROM "competitors" c WHERE c."id" = t."competitorId";
UPDATE "website_snapshots" t SET "organizationId" = c."organizationId" FROM "competitors" c WHERE c."id" = t."competitorId";
UPDATE "whois_records" t SET "organizationId" = c."organizationId" FROM "competitors" c WHERE c."id" = t."competitorId";
UPDATE "scan_runs" t SET "organizationId" = c."organizationId" FROM "competitors" c WHERE c."id" = t."competitorId";

ALTER TABLE "alerts" ALTER COLUMN "organizationId" SET NOT NULL;
ALTER TABLE "company_signals" ALTER COLUMN "organizationId" SET NOT NULL;
ALTER TABLE "competitors" ALTER COLUMN "organizationId" SET NOT NULL;
ALTER TABLE "digests" ALTER COLUMN "organizationId" SET NOT NULL;
ALTER TABLE "dns_records" ALTER COLUMN "organizationId" SET NOT NULL;
ALTER TABLE "job_postings" ALTER COLUMN "organizationId" SET NOT NULL;
ALTER TABLE "narratives" ALTER COLUMN "organizationId" SET NOT NULL;
ALTER TABLE "recommendations" ALTER COLUMN "organizationId" SET NOT NULL;
ALTER TABLE "reviews" ALTER COLUMN "organizationId" SET NOT NULL;
ALTER TABLE "social_posts" ALTER COLUMN "organizationId" SET NOT NULL;
ALTER TABLE "ssl_certificates" ALTER COLUMN "organizationId" SET NOT NULL;
ALTER TABLE "subdomains" ALTER COLUMN "organizationId" SET NOT NULL;
ALTER TABLE "tech_stack_entries" ALTER COLUMN "organizationId" SET NOT NULL;
ALTER TABLE "threat_scores" ALTER COLUMN "organizationId" SET NOT NULL;
ALTER TABLE "users" ALTER COLUMN "organizationId" SET NOT NULL;
ALTER TABLE "wayback_snapshots" ALTER COLUMN "organizationId" SET NOT NULL;
ALTER TABLE "website_snapshots" ALTER COLUMN "organizationId" SET NOT NULL;
ALTER TABLE "whois_records" ALTER COLUMN "organizationId" SET NOT NULL;

-- 5. New tables
CREATE TABLE "website_diffs" (
    "id" TEXT NOT NULL,
    "competitorId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "pageType" TEXT NOT NULL,
    "beforeSnapshotId" TEXT,
    "afterSnapshotId" TEXT NOT NULL,
    "addedCount" INTEGER NOT NULL,
    "removedCount" INTEGER NOT NULL,
    "lines" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "website_diffs_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "signals" (
    "id" TEXT NOT NULL,
    "competitorId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "signalType" "SignalType" NOT NULL,
    "severity" "ThreatLevel" NOT NULL DEFAULT 'LOW',
    "summary" TEXT NOT NULL,
    "evidence" JSONB,
    "sourceUrl" TEXT,
    "sourceTable" TEXT,
    "sourceRef" TEXT,
    "dedupeKey" TEXT,
    "detectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "signals_pkey" PRIMARY KEY ("id")
);

-- 6. Move stored diffs out of website_snapshots."diffSummary". The new row
--    reuses the snapshot id, so existing change log references keep resolving.
--    Only rows holding the JSON diff format are converted.
INSERT INTO "website_diffs" ("id", "competitorId", "organizationId", "pageType", "beforeSnapshotId", "afterSnapshotId", "addedCount", "removedCount", "lines", "createdAt")
SELECT d."id", d."competitorId", d."organizationId", d."pageType",
       (SELECT p."id" FROM "website_snapshots" p
         WHERE p."competitorId" = d."competitorId" AND p."pageType" = d."pageType" AND p."scannedAt" < d."scannedAt"
         ORDER BY p."scannedAt" DESC LIMIT 1),
       d."id", (d.diff->>'addedCount')::int, (d.diff->>'removedCount')::int, d.diff->'lines', d."scannedAt"
FROM (
  SELECT s.*, CASE WHEN s."diffSummary" LIKE '{"lines":[%' AND s."diffSummary" NOT LIKE '%\u0000%'
                   THEN s."diffSummary"::jsonb END AS diff
  FROM "website_snapshots" s
) d
WHERE d.diff IS NOT NULL;

-- 7. Copy the old change log into signals
INSERT INTO "signals" ("id", "competitorId", "organizationId", "signalType", "severity", "summary", "evidence", "sourceUrl", "sourceTable", "sourceRef", "detectedAt", "createdAt")
SELECT l."id", l."competitorId", c."organizationId", l."signalType",
       (CASE WHEN s."pageType" = 'pricing' THEN 'MEDIUM' ELSE 'LOW' END)::"ThreatLevel",
       l."summary",
       CASE WHEN s."id" IS NOT NULL THEN jsonb_build_object('pageType', s."pageType") END,
       s."url",
       CASE WHEN d."id" IS NOT NULL THEN 'website_diffs' WHEN s."id" IS NOT NULL THEN 'website_snapshots' END,
       l."sourceRef", l."createdAt", l."createdAt"
FROM "change_logs" l
JOIN "competitors" c ON c."id" = l."competitorId"
LEFT JOIN "website_snapshots" s ON s."id" = l."sourceRef"
LEFT JOIN "website_diffs" d ON d."id" = l."sourceRef";

DROP TABLE "change_logs";

-- 8. Indexes
CREATE INDEX "website_diffs_competitorId_createdAt_idx" ON "website_diffs"("competitorId", "createdAt");
CREATE INDEX "website_diffs_organizationId_idx" ON "website_diffs"("organizationId");
CREATE INDEX "signals_organizationId_detectedAt_idx" ON "signals"("organizationId", "detectedAt");
CREATE INDEX "signals_competitorId_detectedAt_idx" ON "signals"("competitorId", "detectedAt");
CREATE INDEX "signals_competitorId_signalType_detectedAt_idx" ON "signals"("competitorId", "signalType", "detectedAt");
CREATE UNIQUE INDEX "signals_competitorId_dedupeKey_key" ON "signals"("competitorId", "dedupeKey");
CREATE INDEX "alerts_organizationId_idx" ON "alerts"("organizationId");
CREATE INDEX "company_signals_organizationId_idx" ON "company_signals"("organizationId");
CREATE UNIQUE INDEX "competitors_organizationId_domain_key" ON "competitors"("organizationId", "domain");
CREATE UNIQUE INDEX "competitors_id_organizationId_key" ON "competitors"("id", "organizationId");
CREATE INDEX "digests_organizationId_idx" ON "digests"("organizationId");
CREATE INDEX "dns_records_organizationId_idx" ON "dns_records"("organizationId");
CREATE INDEX "job_postings_organizationId_idx" ON "job_postings"("organizationId");
CREATE INDEX "narratives_organizationId_idx" ON "narratives"("organizationId");
CREATE INDEX "recommendations_organizationId_idx" ON "recommendations"("organizationId");
CREATE INDEX "reviews_organizationId_idx" ON "reviews"("organizationId");
CREATE INDEX "scan_runs_competitorId_jobName_startedAt_idx" ON "scan_runs"("competitorId", "jobName", "startedAt");
CREATE INDEX "scan_runs_organizationId_idx" ON "scan_runs"("organizationId");
CREATE INDEX "social_posts_organizationId_idx" ON "social_posts"("organizationId");
CREATE INDEX "ssl_certificates_organizationId_idx" ON "ssl_certificates"("organizationId");
CREATE INDEX "subdomains_organizationId_idx" ON "subdomains"("organizationId");
CREATE INDEX "tech_stack_entries_organizationId_idx" ON "tech_stack_entries"("organizationId");
CREATE INDEX "threat_scores_organizationId_idx" ON "threat_scores"("organizationId");
CREATE INDEX "users_organizationId_idx" ON "users"("organizationId");
CREATE INDEX "wayback_snapshots_organizationId_idx" ON "wayback_snapshots"("organizationId");
CREATE INDEX "website_snapshots_competitorId_pageType_scannedAt_idx" ON "website_snapshots"("competitorId", "pageType", "scannedAt");
CREATE INDEX "website_snapshots_organizationId_idx" ON "website_snapshots"("organizationId");
CREATE INDEX "whois_records_organizationId_idx" ON "whois_records"("organizationId");

-- 9. Foreign keys. Child rows reference (competitorId, organizationId) together,
--    so the database itself rejects a row filed under the wrong organization.
ALTER TABLE "users" ADD CONSTRAINT "users_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "competitors" ADD CONSTRAINT "competitors_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "competitors" ADD CONSTRAINT "competitors_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "website_snapshots" ADD CONSTRAINT "website_snapshots_competitorId_organizationId_fkey" FOREIGN KEY ("competitorId", "organizationId") REFERENCES "competitors"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "website_diffs" ADD CONSTRAINT "website_diffs_competitorId_organizationId_fkey" FOREIGN KEY ("competitorId", "organizationId") REFERENCES "competitors"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "website_diffs" ADD CONSTRAINT "website_diffs_beforeSnapshotId_fkey" FOREIGN KEY ("beforeSnapshotId") REFERENCES "website_snapshots"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "website_diffs" ADD CONSTRAINT "website_diffs_afterSnapshotId_fkey" FOREIGN KEY ("afterSnapshotId") REFERENCES "website_snapshots"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "job_postings" ADD CONSTRAINT "job_postings_competitorId_organizationId_fkey" FOREIGN KEY ("competitorId", "organizationId") REFERENCES "competitors"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_competitorId_organizationId_fkey" FOREIGN KEY ("competitorId", "organizationId") REFERENCES "competitors"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "social_posts" ADD CONSTRAINT "social_posts_competitorId_organizationId_fkey" FOREIGN KEY ("competitorId", "organizationId") REFERENCES "competitors"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "company_signals" ADD CONSTRAINT "company_signals_competitorId_organizationId_fkey" FOREIGN KEY ("competitorId", "organizationId") REFERENCES "competitors"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "signals" ADD CONSTRAINT "signals_competitorId_organizationId_fkey" FOREIGN KEY ("competitorId", "organizationId") REFERENCES "competitors"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "subdomains" ADD CONSTRAINT "subdomains_competitorId_organizationId_fkey" FOREIGN KEY ("competitorId", "organizationId") REFERENCES "competitors"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "dns_records" ADD CONSTRAINT "dns_records_competitorId_organizationId_fkey" FOREIGN KEY ("competitorId", "organizationId") REFERENCES "competitors"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "tech_stack_entries" ADD CONSTRAINT "tech_stack_entries_competitorId_organizationId_fkey" FOREIGN KEY ("competitorId", "organizationId") REFERENCES "competitors"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "whois_records" ADD CONSTRAINT "whois_records_competitorId_organizationId_fkey" FOREIGN KEY ("competitorId", "organizationId") REFERENCES "competitors"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "wayback_snapshots" ADD CONSTRAINT "wayback_snapshots_competitorId_organizationId_fkey" FOREIGN KEY ("competitorId", "organizationId") REFERENCES "competitors"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ssl_certificates" ADD CONSTRAINT "ssl_certificates_competitorId_organizationId_fkey" FOREIGN KEY ("competitorId", "organizationId") REFERENCES "competitors"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "digests" ADD CONSTRAINT "digests_competitorId_organizationId_fkey" FOREIGN KEY ("competitorId", "organizationId") REFERENCES "competitors"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "threat_scores" ADD CONSTRAINT "threat_scores_competitorId_organizationId_fkey" FOREIGN KEY ("competitorId", "organizationId") REFERENCES "competitors"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "narratives" ADD CONSTRAINT "narratives_competitorId_organizationId_fkey" FOREIGN KEY ("competitorId", "organizationId") REFERENCES "competitors"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "recommendations" ADD CONSTRAINT "recommendations_competitorId_organizationId_fkey" FOREIGN KEY ("competitorId", "organizationId") REFERENCES "competitors"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "alerts" ADD CONSTRAINT "alerts_competitorId_organizationId_fkey" FOREIGN KEY ("competitorId", "organizationId") REFERENCES "competitors"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;
