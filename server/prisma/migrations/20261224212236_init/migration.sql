-- CreateEnum
CREATE TYPE "Role" AS ENUM ('OWNER', 'ADMIN', 'MEMBER');

-- CreateEnum
CREATE TYPE "Plan" AS ENUM ('FREE', 'PAID');

-- CreateEnum
CREATE TYPE "CompetitorStatus" AS ENUM ('ACTIVE', 'PAUSED');

-- CreateEnum
CREATE TYPE "AuthProvider" AS ENUM ('PASSWORD', 'GOOGLE');

-- CreateEnum
CREATE TYPE "ThreatLevel" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL');

-- CreateEnum
CREATE TYPE "SignalType" AS ENUM ('WEBSITE', 'JOB_POSTING', 'REVIEW', 'SOCIAL', 'COMPANY', 'SUBDOMAIN', 'DNS', 'TECHSTACK', 'WHOIS', 'WAYBACK', 'SSL');

-- CreateEnum
CREATE TYPE "AlertChannel" AS ENUM ('EMAIL', 'PUSH', 'IN_APP');

-- CreateEnum
CREATE TYPE "ScanStatus" AS ENUM ('PENDING', 'RUNNING', 'SUCCESS', 'FAILED');

-- CreateTable
CREATE TABLE "organizations" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "plan" "Plan" NOT NULL DEFAULT 'FREE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "organizations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT,
    "fullName" TEXT NOT NULL,
    "companyName" TEXT,
    "avatarUrl" TEXT,
    "authProvider" "AuthProvider" NOT NULL DEFAULT 'PASSWORD',
    "googleId" TEXT,
    "profileIncomplete" BOOLEAN NOT NULL DEFAULT false,
    "role" "Role" NOT NULL DEFAULT 'OWNER',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "refresh_tokens" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "rotatedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "password_resets" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "password_resets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "competitors" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "userId" TEXT,
    "name" TEXT NOT NULL,
    "domain" TEXT NOT NULL,
    "status" "CompetitorStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "competitors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "website_snapshots" (
    "id" TEXT NOT NULL,
    "competitorId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "pageType" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "contentHash" TEXT NOT NULL,
    "rawContent" TEXT NOT NULL,
    "diffSummary" TEXT,
    "scannedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "website_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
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

-- CreateTable
CREATE TABLE "job_postings" (
    "id" TEXT NOT NULL,
    "competitorId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "department" TEXT,
    "location" TEXT,
    "url" TEXT NOT NULL,
    "postedAt" TIMESTAMP(3),
    "scannedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "job_postings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reviews" (
    "id" TEXT NOT NULL,
    "competitorId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "rating" DOUBLE PRECISION,
    "sentimentScore" DOUBLE PRECISION,
    "content" TEXT NOT NULL,
    "reviewedAt" TIMESTAMP(3),
    "scannedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "social_posts" (
    "id" TEXT NOT NULL,
    "competitorId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "narrativeShift" TEXT,
    "postedAt" TIMESTAMP(3),
    "scannedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "social_posts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "company_signals" (
    "id" TEXT NOT NULL,
    "competitorId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "detail" TEXT,
    "sourceUrl" TEXT,
    "occurredAt" TIMESTAMP(3),
    "scannedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "company_signals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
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

-- CreateTable
CREATE TABLE "subdomains" (
    "id" TEXT NOT NULL,
    "competitorId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "hostname" TEXT NOT NULL,
    "firstSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "subdomains_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dns_records" (
    "id" TEXT NOT NULL,
    "competitorId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "recordType" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "changedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dns_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tech_stack_entries" (
    "id" TEXT NOT NULL,
    "competitorId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "technology" TEXT NOT NULL,
    "category" TEXT,
    "detectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "removedAt" TIMESTAMP(3),

    CONSTRAINT "tech_stack_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "whois_records" (
    "id" TEXT NOT NULL,
    "competitorId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "registrar" TEXT,
    "registrantOrg" TEXT,
    "expiresAt" TIMESTAMP(3),
    "rawData" JSONB,
    "checkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "whois_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wayback_snapshots" (
    "id" TEXT NOT NULL,
    "competitorId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "snapshotUrl" TEXT NOT NULL,
    "capturedAt" TIMESTAMP(3) NOT NULL,
    "diffSummary" TEXT,
    "scannedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "wayback_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ssl_certificates" (
    "id" TEXT NOT NULL,
    "competitorId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "issuer" TEXT,
    "subject" TEXT,
    "issuedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "fingerprint" TEXT,
    "detectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ssl_certificates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "digests" (
    "id" TEXT NOT NULL,
    "competitorId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "rawAiOutput" JSONB,
    "periodStart" TIMESTAMP(3) NOT NULL,
    "periodEnd" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "digests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "threat_scores" (
    "id" TEXT NOT NULL,
    "competitorId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "score" DOUBLE PRECISION NOT NULL,
    "level" "ThreatLevel" NOT NULL,
    "velocity" DOUBLE PRECISION,
    "category" TEXT,
    "recency" DOUBLE PRECISION,
    "reasoning" TEXT,
    "computedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "threat_scores_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "narratives" (
    "id" TEXT NOT NULL,
    "competitorId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "linkedSignalIds" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "narratives_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recommendations" (
    "id" TEXT NOT NULL,
    "competitorId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "detail" TEXT NOT NULL,
    "actioned" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recommendations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "alerts" (
    "id" TEXT NOT NULL,
    "competitorId" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "channel" "AlertChannel" NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "read" BOOLEAN NOT NULL DEFAULT false,
    "sentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "alerts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "scan_runs" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT,
    "competitorId" TEXT,
    "jobName" TEXT NOT NULL,
    "status" "ScanStatus" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    "errorMessage" TEXT,
    "details" JSONB,

    CONSTRAINT "scan_runs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "users_googleId_key" ON "users"("googleId");

-- CreateIndex
CREATE INDEX "users_organizationId_idx" ON "users"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "refresh_tokens_tokenHash_key" ON "refresh_tokens"("tokenHash");

-- CreateIndex
CREATE INDEX "refresh_tokens_userId_idx" ON "refresh_tokens"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "password_resets_tokenHash_key" ON "password_resets"("tokenHash");

-- CreateIndex
CREATE INDEX "password_resets_userId_idx" ON "password_resets"("userId");

-- CreateIndex
CREATE INDEX "competitors_userId_idx" ON "competitors"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "competitors_organizationId_domain_key" ON "competitors"("organizationId", "domain");

-- CreateIndex
CREATE UNIQUE INDEX "competitors_id_organizationId_key" ON "competitors"("id", "organizationId");

-- CreateIndex
CREATE INDEX "website_snapshots_competitorId_pageType_scannedAt_idx" ON "website_snapshots"("competitorId", "pageType", "scannedAt");

-- CreateIndex
CREATE INDEX "website_snapshots_organizationId_idx" ON "website_snapshots"("organizationId");

-- CreateIndex
CREATE INDEX "website_diffs_competitorId_createdAt_idx" ON "website_diffs"("competitorId", "createdAt");

-- CreateIndex
CREATE INDEX "website_diffs_organizationId_idx" ON "website_diffs"("organizationId");

-- CreateIndex
CREATE INDEX "job_postings_competitorId_department_idx" ON "job_postings"("competitorId", "department");

-- CreateIndex
CREATE INDEX "job_postings_organizationId_idx" ON "job_postings"("organizationId");

-- CreateIndex
CREATE INDEX "reviews_competitorId_source_idx" ON "reviews"("competitorId", "source");

-- CreateIndex
CREATE INDEX "reviews_organizationId_idx" ON "reviews"("organizationId");

-- CreateIndex
CREATE INDEX "social_posts_competitorId_platform_idx" ON "social_posts"("competitorId", "platform");

-- CreateIndex
CREATE INDEX "social_posts_organizationId_idx" ON "social_posts"("organizationId");

-- CreateIndex
CREATE INDEX "company_signals_competitorId_type_idx" ON "company_signals"("competitorId", "type");

-- CreateIndex
CREATE INDEX "company_signals_organizationId_idx" ON "company_signals"("organizationId");

-- CreateIndex
CREATE INDEX "signals_organizationId_detectedAt_idx" ON "signals"("organizationId", "detectedAt");

-- CreateIndex
CREATE INDEX "signals_competitorId_detectedAt_idx" ON "signals"("competitorId", "detectedAt");

-- CreateIndex
CREATE INDEX "signals_competitorId_signalType_detectedAt_idx" ON "signals"("competitorId", "signalType", "detectedAt");

-- CreateIndex
CREATE UNIQUE INDEX "signals_competitorId_dedupeKey_key" ON "signals"("competitorId", "dedupeKey");

-- CreateIndex
CREATE INDEX "subdomains_organizationId_idx" ON "subdomains"("organizationId");

-- CreateIndex
CREATE UNIQUE INDEX "subdomains_competitorId_hostname_key" ON "subdomains"("competitorId", "hostname");

-- CreateIndex
CREATE INDEX "dns_records_competitorId_recordType_idx" ON "dns_records"("competitorId", "recordType");

-- CreateIndex
CREATE INDEX "dns_records_organizationId_idx" ON "dns_records"("organizationId");

-- CreateIndex
CREATE INDEX "tech_stack_entries_competitorId_category_idx" ON "tech_stack_entries"("competitorId", "category");

-- CreateIndex
CREATE INDEX "tech_stack_entries_organizationId_idx" ON "tech_stack_entries"("organizationId");

-- CreateIndex
CREATE INDEX "whois_records_competitorId_idx" ON "whois_records"("competitorId");

-- CreateIndex
CREATE INDEX "whois_records_organizationId_idx" ON "whois_records"("organizationId");

-- CreateIndex
CREATE INDEX "wayback_snapshots_competitorId_idx" ON "wayback_snapshots"("competitorId");

-- CreateIndex
CREATE INDEX "wayback_snapshots_organizationId_idx" ON "wayback_snapshots"("organizationId");

-- CreateIndex
CREATE INDEX "ssl_certificates_competitorId_idx" ON "ssl_certificates"("competitorId");

-- CreateIndex
CREATE INDEX "ssl_certificates_organizationId_idx" ON "ssl_certificates"("organizationId");

-- CreateIndex
CREATE INDEX "digests_competitorId_idx" ON "digests"("competitorId");

-- CreateIndex
CREATE INDEX "digests_organizationId_idx" ON "digests"("organizationId");

-- CreateIndex
CREATE INDEX "threat_scores_competitorId_computedAt_idx" ON "threat_scores"("competitorId", "computedAt");

-- CreateIndex
CREATE INDEX "threat_scores_organizationId_idx" ON "threat_scores"("organizationId");

-- CreateIndex
CREATE INDEX "narratives_competitorId_idx" ON "narratives"("competitorId");

-- CreateIndex
CREATE INDEX "narratives_organizationId_idx" ON "narratives"("organizationId");

-- CreateIndex
CREATE INDEX "recommendations_competitorId_idx" ON "recommendations"("competitorId");

-- CreateIndex
CREATE INDEX "recommendations_organizationId_idx" ON "recommendations"("organizationId");

-- CreateIndex
CREATE INDEX "alerts_competitorId_idx" ON "alerts"("competitorId");

-- CreateIndex
CREATE INDEX "alerts_userId_idx" ON "alerts"("userId");

-- CreateIndex
CREATE INDEX "alerts_organizationId_idx" ON "alerts"("organizationId");

-- CreateIndex
CREATE INDEX "scan_runs_jobName_status_idx" ON "scan_runs"("jobName", "status");

-- CreateIndex
CREATE INDEX "scan_runs_competitorId_jobName_startedAt_idx" ON "scan_runs"("competitorId", "jobName", "startedAt");

-- CreateIndex
CREATE INDEX "scan_runs_organizationId_idx" ON "scan_runs"("organizationId");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "password_resets" ADD CONSTRAINT "password_resets_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "competitors" ADD CONSTRAINT "competitors_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "organizations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "competitors" ADD CONSTRAINT "competitors_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "website_snapshots" ADD CONSTRAINT "website_snapshots_competitorId_organizationId_fkey" FOREIGN KEY ("competitorId", "organizationId") REFERENCES "competitors"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "website_diffs" ADD CONSTRAINT "website_diffs_competitorId_organizationId_fkey" FOREIGN KEY ("competitorId", "organizationId") REFERENCES "competitors"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "website_diffs" ADD CONSTRAINT "website_diffs_beforeSnapshotId_fkey" FOREIGN KEY ("beforeSnapshotId") REFERENCES "website_snapshots"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "website_diffs" ADD CONSTRAINT "website_diffs_afterSnapshotId_fkey" FOREIGN KEY ("afterSnapshotId") REFERENCES "website_snapshots"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_postings" ADD CONSTRAINT "job_postings_competitorId_organizationId_fkey" FOREIGN KEY ("competitorId", "organizationId") REFERENCES "competitors"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_competitorId_organizationId_fkey" FOREIGN KEY ("competitorId", "organizationId") REFERENCES "competitors"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "social_posts" ADD CONSTRAINT "social_posts_competitorId_organizationId_fkey" FOREIGN KEY ("competitorId", "organizationId") REFERENCES "competitors"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_signals" ADD CONSTRAINT "company_signals_competitorId_organizationId_fkey" FOREIGN KEY ("competitorId", "organizationId") REFERENCES "competitors"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "signals" ADD CONSTRAINT "signals_competitorId_organizationId_fkey" FOREIGN KEY ("competitorId", "organizationId") REFERENCES "competitors"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subdomains" ADD CONSTRAINT "subdomains_competitorId_organizationId_fkey" FOREIGN KEY ("competitorId", "organizationId") REFERENCES "competitors"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dns_records" ADD CONSTRAINT "dns_records_competitorId_organizationId_fkey" FOREIGN KEY ("competitorId", "organizationId") REFERENCES "competitors"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tech_stack_entries" ADD CONSTRAINT "tech_stack_entries_competitorId_organizationId_fkey" FOREIGN KEY ("competitorId", "organizationId") REFERENCES "competitors"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "whois_records" ADD CONSTRAINT "whois_records_competitorId_organizationId_fkey" FOREIGN KEY ("competitorId", "organizationId") REFERENCES "competitors"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wayback_snapshots" ADD CONSTRAINT "wayback_snapshots_competitorId_organizationId_fkey" FOREIGN KEY ("competitorId", "organizationId") REFERENCES "competitors"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ssl_certificates" ADD CONSTRAINT "ssl_certificates_competitorId_organizationId_fkey" FOREIGN KEY ("competitorId", "organizationId") REFERENCES "competitors"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "digests" ADD CONSTRAINT "digests_competitorId_organizationId_fkey" FOREIGN KEY ("competitorId", "organizationId") REFERENCES "competitors"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "threat_scores" ADD CONSTRAINT "threat_scores_competitorId_organizationId_fkey" FOREIGN KEY ("competitorId", "organizationId") REFERENCES "competitors"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "narratives" ADD CONSTRAINT "narratives_competitorId_organizationId_fkey" FOREIGN KEY ("competitorId", "organizationId") REFERENCES "competitors"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recommendations" ADD CONSTRAINT "recommendations_competitorId_organizationId_fkey" FOREIGN KEY ("competitorId", "organizationId") REFERENCES "competitors"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alerts" ADD CONSTRAINT "alerts_competitorId_organizationId_fkey" FOREIGN KEY ("competitorId", "organizationId") REFERENCES "competitors"("id", "organizationId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alerts" ADD CONSTRAINT "alerts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
