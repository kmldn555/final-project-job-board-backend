-- AlterTable
ALTER TABLE "preselection_tests" ADD COLUMN     "deletedAt" TIMESTAMP(3),
ADD COLUMN     "durationMinutes" INTEGER NOT NULL DEFAULT 30,
ADD COLUMN     "isPublished" BOOLEAN NOT NULL DEFAULT false;
