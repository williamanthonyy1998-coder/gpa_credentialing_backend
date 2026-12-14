-- Recovery: safely reverse Phase 2 directory FK/nullability changes.
-- NON-DESTRUCTIVE: does not drop tables, does not delete rows,
-- does not drop additive columns (Provider.locationId, Practice.website/notes, etc.).
-- Safe because Practice.organizationId currently has zero NULL rows.

-- Practice.organizationId: restore required + original cascade behavior
ALTER TABLE "Practice" DROP CONSTRAINT IF EXISTS "Practice_organizationId_fkey";
ALTER TABLE "Practice" ALTER COLUMN "organizationId" SET NOT NULL;
ALTER TABLE "Practice" ADD CONSTRAINT "Practice_organizationId_fkey"
  FOREIGN KEY ("organizationId") REFERENCES "Organization"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

-- Facility.practiceId: restore ON DELETE SET NULL (original schema)
ALTER TABLE "Facility" DROP CONSTRAINT IF EXISTS "Facility_practiceId_fkey";
ALTER TABLE "Facility" ADD CONSTRAINT "Facility_practiceId_fkey"
  FOREIGN KEY ("practiceId") REFERENCES "Practice"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

-- NOTE: Provider.locationId / notes and Practice.website / notes columns are retained.
-- They are unused by the restored application schema and remain for data safety.
