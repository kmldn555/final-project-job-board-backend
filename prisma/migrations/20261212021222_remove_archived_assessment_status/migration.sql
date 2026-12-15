/*
  Warnings:

  - The values [ARCHIVED] on the enum `AssessmentStatus` will be removed. If these variants are still used in the database, this will fail.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "AssessmentStatus_new" AS ENUM ('DRAFT', 'PUBLISHED');
ALTER TABLE "public"."assessments" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "assessments" ALTER COLUMN "status" TYPE "AssessmentStatus_new" USING ("status"::text::"AssessmentStatus_new");
ALTER TYPE "AssessmentStatus" RENAME TO "AssessmentStatus_old";
ALTER TYPE "AssessmentStatus_new" RENAME TO "AssessmentStatus";
DROP TYPE "public"."AssessmentStatus_old";
ALTER TABLE "assessments" ALTER COLUMN "status" SET DEFAULT 'DRAFT';
COMMIT;
