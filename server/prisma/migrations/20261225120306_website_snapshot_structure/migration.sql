-- AlterTable
ALTER TABLE "website_snapshots" ADD COLUMN     "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "structure" JSONB;
