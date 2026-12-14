-- Phase 2: Healthcare Directory architecture (additive, non-destructive)
-- Practice becomes top-level (organizationId optional).
-- Facility remains the Location table (practiceId still nullable for legacy backfill).
-- Provider gains primary locationId (nullable until controlled backfill).
-- No legacy tables or data-bearing columns are dropped.

-- ---------------------------------------------------------------------------
-- Practice: top-level directory entity
-- ---------------------------------------------------------------------------
ALTER TABLE "Practice" ALTER COLUMN "organizationId" DROP NOT NULL;

ALTER TABLE "Practice" ADD COLUMN IF NOT EXISTS "website" TEXT;
ALTER TABLE "Practice" ADD COLUMN IF NOT EXISTS "notes" TEXT;

ALTER TABLE "Practice" DROP CONSTRAINT IF EXISTS "Practice_organizationId_fkey";
ALTER TABLE "Practice" ADD CONSTRAINT "Practice_organizationId_fkey"
  FOREIGN KEY ("organizationId") REFERENCES "Organization"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

CREATE INDEX IF NOT EXISTS "Practice_status_idx" ON "Practice"("status");
CREATE INDEX IF NOT EXISTS "Practice_name_idx" ON "Practice"("name");

-- ---------------------------------------------------------------------------
-- Facility (= Location): tighten practice FK; keep practiceId nullable for backfill
-- ---------------------------------------------------------------------------
ALTER TABLE "Facility" DROP CONSTRAINT IF EXISTS "Facility_practiceId_fkey";
ALTER TABLE "Facility" ADD CONSTRAINT "Facility_practiceId_fkey"
  FOREIGN KEY ("practiceId") REFERENCES "Practice"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX IF NOT EXISTS "Facility_npi_idx" ON "Facility"("npi");
CREATE INDEX IF NOT EXISTS "Facility_status_idx" ON "Facility"("status");
CREATE INDEX IF NOT EXISTS "Facility_name_idx" ON "Facility"("name");

-- ---------------------------------------------------------------------------
-- Provider: primary Location association (staged — nullable until backfill)
-- ---------------------------------------------------------------------------
ALTER TABLE "Provider" ADD COLUMN IF NOT EXISTS "locationId" TEXT;
ALTER TABLE "Provider" ADD COLUMN IF NOT EXISTS "notes" TEXT;

DO $$ BEGIN
  ALTER TABLE "Provider" ADD CONSTRAINT "Provider_locationId_fkey"
    FOREIGN KEY ("locationId") REFERENCES "Facility"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE INDEX IF NOT EXISTS "Provider_locationId_idx" ON "Provider"("locationId");
CREATE INDEX IF NOT EXISTS "Provider_npi_idx" ON "Provider"("npi");
