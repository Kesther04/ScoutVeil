/*
  Warnings:

  - A unique constraint covering the columns `[userId,domain]` on the table `competitors` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `userId` to the `competitors` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "competitors" ADD COLUMN     "userId" TEXT NOT NULL;

-- CreateIndex
CREATE INDEX "competitors_userId_idx" ON "competitors"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "competitors_userId_domain_key" ON "competitors"("userId", "domain");
