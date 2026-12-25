/*
  Warnings:

  - Added the required column `assessmentName` to the `certificates` table without a default value. This is not possible if the table is not empty.

*/
-- DropIndex
DROP INDEX "certificates_userId_assessmentId_key";

-- AlterTable
ALTER TABLE "certificates" ADD COLUMN     "assessmentName" TEXT NOT NULL,
ALTER COLUMN "certificateUrl" DROP NOT NULL;
