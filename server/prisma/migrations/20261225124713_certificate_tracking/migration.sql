-- DropIndex
DROP INDEX "ssl_certificates_competitorId_idx";

-- AlterTable
ALTER TABLE "ssl_certificates" ADD COLUMN     "dnsNames" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "serialNumber" TEXT;

-- AlterTable
ALTER TABLE "subdomains" ADD COLUMN     "certExpiresAt" TIMESTAMP(3),
ADD COLUMN     "firstCertAt" TIMESTAMP(3),
ADD COLUMN     "isBaseline" BOOLEAN NOT NULL DEFAULT false,
ALTER COLUMN "lastSeenAt" SET DEFAULT CURRENT_TIMESTAMP;

-- CreateIndex
CREATE INDEX "ssl_certificates_competitorId_expiresAt_idx" ON "ssl_certificates"("competitorId", "expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "ssl_certificates_competitorId_serialNumber_key" ON "ssl_certificates"("competitorId", "serialNumber");

