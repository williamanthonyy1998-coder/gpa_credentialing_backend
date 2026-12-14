-- Practice-as-root (Stage 1): additive + safe nullability.
-- NON-DESTRUCTIVE: does not drop Organization, does not delete rows,
-- does not invent Practice/Facility/Provider affiliations.
--
-- 1) Add Practice.tenantId (nullable FK → Tenant)
-- 2) Backfill tenantId from Organization.tenantId
-- 3) Make Practice.organizationId nullable with ON DELETE SET NULL

-- Additive ownership column
ALTER TABLE "Practice" ADD COLUMN IF NOT EXISTS "tenantId" TEXT;

-- Backfill from linked Organization (preserve existing ownership)
UPDATE "Practice" p
SET "tenantId" = o."tenantId"
FROM "Organization" o
WHERE p."organizationId" = o."id"
  AND p."tenantId" IS NULL
  AND o."tenantId" IS NOT NULL;

-- Index before FK for large tables
CREATE INDEX IF NOT EXISTS "Practice_tenantId_idx" ON "Practice"("tenantId");
CREATE INDEX IF NOT EXISTS "Practice_tenantId_status_idx" ON "Practice"("tenantId", "status");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'Practice_tenantId_fkey'
  ) THEN
    ALTER TABLE "Practice"
      ADD CONSTRAINT "Practice_tenantId_fkey"
      FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- Organization link becomes optional (Practice is product root)
ALTER TABLE "Practice" DROP CONSTRAINT IF EXISTS "Practice_organizationId_fkey";
ALTER TABLE "Practice" ALTER COLUMN "organizationId" DROP NOT NULL;
ALTER TABLE "Practice"
  ADD CONSTRAINT "Practice_organizationId_fkey"
  FOREIGN KEY ("organizationId") REFERENCES "Organization"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
