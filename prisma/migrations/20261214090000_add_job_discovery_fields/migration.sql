-- Kolom ini sudah ditambahkan oleh migration lain di sebagian environment,
-- jadi seluruh statement dibuat idempoten agar aman dijalankan berulang.
ALTER TABLE "job_postings"
  ADD COLUMN IF NOT EXISTS "employmentType" TEXT NOT NULL DEFAULT 'Full-time',
  ADD COLUMN IF NOT EXISTS "workMode" TEXT NOT NULL DEFAULT 'On-site',
  ADD COLUMN IF NOT EXISTS "isFeatured" BOOLEAN NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS "job_postings_isPublished_createdAt_idx" ON "job_postings"("isPublished", "createdAt");
CREATE INDEX IF NOT EXISTS "job_postings_category_idx" ON "job_postings"("category");
CREATE INDEX IF NOT EXISTS "job_postings_city_idx" ON "job_postings"("city");
