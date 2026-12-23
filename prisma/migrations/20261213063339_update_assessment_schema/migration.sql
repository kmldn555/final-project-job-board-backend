/*
  Warnings:

  - A unique constraint covering the columns `[questionId,label]` on the table `assessment_options` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `label` to the `assessment_options` table without a default value. This is not possible if the table is not empty.
  - Made the column `description` on table `assessments` required. This step will fail if there are existing NULL values in that column.

*/
-- CreateEnum
CREATE TYPE "AssessmentOptionLabel" AS ENUM ('A', 'B', 'C');

-- AlterTable
ALTER TABLE "assessment_options" ADD COLUMN     "label" "AssessmentOptionLabel" NOT NULL;

-- AlterTable
ALTER TABLE "assessments" ALTER COLUMN "description" SET NOT NULL,
ALTER COLUMN "badgeName" DROP NOT NULL,
ALTER COLUMN "badgeIconUrl" DROP NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "assessment_options_questionId_label_key" ON "assessment_options"("questionId", "label");
