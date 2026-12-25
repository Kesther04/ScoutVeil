-- AlterTable
ALTER TABLE "threat_scores" ADD COLUMN     "contributions" JSONB NOT NULL DEFAULT '{"categories":[],"signals":[],"signalCount":0}';

