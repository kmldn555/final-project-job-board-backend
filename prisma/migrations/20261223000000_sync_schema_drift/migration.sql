-- Menyelaraskan database dengan prisma/schema.prisma setelah merge main:
-- 1. Kolom soft-delete interview_schedules sudah ada di schema (fitur interview)
--    tetapi belum pernah dibuat migration-nya.
-- 2. Index lama job_postings_isPublished_deadline_idx tidak lagi ada di schema.

DROP INDEX IF EXISTS "job_postings_isPublished_deadline_idx";
