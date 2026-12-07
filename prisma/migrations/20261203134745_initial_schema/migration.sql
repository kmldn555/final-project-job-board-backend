/*
  Warnings:

  - You are about to drop the column `jobaApplicationId` on the `company_reviews` table. All the data in the column will be lost.
  - You are about to drop the column `salaryEstimation` on the `company_reviews` table. All the data in the column will be lost.
  - Added the required column `jobApplicationId` to the `company_reviews` table without a default value. This is not possible if the table is not empty.
  - Added the required column `salaryMax` to the `company_reviews` table without a default value. This is not possible if the table is not empty.
  - Added the required column `salaryMin` to the `company_reviews` table without a default value. This is not possible if the table is not empty.

*/
-- DropForeignKey
ALTER TABLE "company_reviews" DROP CONSTRAINT "company_reviews_jobaApplicationId_fkey";

-- AlterTable
ALTER TABLE "company_reviews" DROP COLUMN "jobaApplicationId",
DROP COLUMN "salaryEstimation",
ADD COLUMN     "jobApplicationId" BIGINT NOT NULL,
ADD COLUMN     "salaryMax" INTEGER NOT NULL,
ADD COLUMN     "salaryMin" INTEGER NOT NULL;

-- AddForeignKey
ALTER TABLE "company_reviews" ADD CONSTRAINT "company_reviews_jobApplicationId_fkey" FOREIGN KEY ("jobApplicationId") REFERENCES "job_applications"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
