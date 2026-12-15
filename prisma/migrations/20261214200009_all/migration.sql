/*
  Warnings:

  - You are about to drop the column `notes` on the `Practice` table. All the data in the column will be lost.
  - You are about to drop the column `website` on the `Practice` table. All the data in the column will be lost.
  - You are about to drop the column `locationId` on the `Provider` table. All the data in the column will be lost.
  - You are about to drop the column `notes` on the `Provider` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[code]` on the table `Specialty` will be added. If there are existing duplicate values, this will fail.
  - A unique constraint covering the columns `[fipsCode]` on the table `UsState` will be added. If there are existing duplicate values, this will fail.

*/
-- DropForeignKey
ALTER TABLE "Provider" DROP CONSTRAINT IF EXISTS "Provider_locationId_fkey";

-- DropIndex
DROP INDEX IF EXISTS "Facility_name_idx";

-- DropIndex
DROP INDEX IF EXISTS "Facility_npi_idx";

-- DropIndex
DROP INDEX IF EXISTS "Facility_status_idx";

-- DropIndex
DROP INDEX IF EXISTS "Practice_name_idx";

-- DropIndex
DROP INDEX IF EXISTS "Practice_status_idx";

-- DropIndex
DROP INDEX IF EXISTS "Provider_locationId_idx";

-- DropIndex
DROP INDEX IF EXISTS "Provider_npi_idx";

-- AlterTable
ALTER TABLE "AttendanceRecord" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "AutomationAlert" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "AutomationJobLock" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "AutomationPolicy" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "BillingEntity" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "BoardCertificationCategory" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "CertificationType" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "CredentialCategory" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "DegreeType" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "EducationType" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "EnrollmentActivity" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "EnrollmentApprovalDetails" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "EnrollmentCommunication" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "EnrollmentPacket" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "EnrollmentPacketItem" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "EnrollmentRevalidation" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "EnrollmentSubmission" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "EscalationRecord" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "ExternalIntegration" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "ExternalIntegrationOperation" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "FacilityContact" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "FellowshipType" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "IntakeRequest" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "LeaveRequest" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "LeaveType" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "LicenseType" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "NotificationDelivery" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "NotificationPreference" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "PayerContact" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "PayerRequirement" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "Practice" DROP COLUMN IF EXISTS "notes",
DROP COLUMN IF EXISTS "website";

-- AlterTable
ALTER TABLE "PracticeOwner" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "Provider" DROP COLUMN IF EXISTS "locationId",
DROP COLUMN IF EXISTS "notes";

-- AlterTable
ALTER TABLE "ProviderBoardCertification" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "ProviderEducation" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "ProviderEmployment" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "ProviderFellowship" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "ProviderHospitalAffiliation" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "ProviderIntegrationAuthorization" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "ProviderMalpracticePolicy" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "ProviderProfessionalCertification" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "ProviderResidency" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "ProviderSpecialty" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "ResidencyType" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "Specialty" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "Tenant" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "TenantMembership" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "TenantProvider" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "UsState" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- AlterTable
ALTER TABLE "WorkflowSlaRecord" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Payer_status_idx" ON "Payer"("status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProfessionalHistoryDocument_documentId_idx" ON "ProfessionalHistoryDocument"("documentId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProfessionalHistoryDocument_section_recordId_idx" ON "ProfessionalHistoryDocument"("section", "recordId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProfessionalHistoryVerificationEvent_section_recordId_creat_idx" ON "ProfessionalHistoryVerificationEvent"("section", "recordId", "createdAt");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProviderBoardCertification_providerId_verificationStatus_idx" ON "ProviderBoardCertification"("providerId", "verificationStatus");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProviderBoardCertification_categoryId_idx" ON "ProviderBoardCertification"("categoryId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProviderEducation_degreeTypeId_idx" ON "ProviderEducation"("degreeTypeId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProviderEducation_graduationDate_idx" ON "ProviderEducation"("graduationDate");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProviderEmployment_providerId_isCurrent_idx" ON "ProviderEmployment"("providerId", "isCurrent");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProviderEmployment_providerId_verificationStatus_idx" ON "ProviderEmployment"("providerId", "verificationStatus");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProviderFellowship_providerId_verificationStatus_idx" ON "ProviderFellowship"("providerId", "verificationStatus");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProviderFellowship_specialtyId_idx" ON "ProviderFellowship"("specialtyId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProviderHospitalAffiliation_providerId_verificationStatus_idx" ON "ProviderHospitalAffiliation"("providerId", "verificationStatus");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProviderHospitalAffiliation_facilityId_idx" ON "ProviderHospitalAffiliation"("facilityId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProviderHospitalAffiliation_expirationDate_idx" ON "ProviderHospitalAffiliation"("expirationDate");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProviderMalpracticePolicy_providerId_isCurrent_idx" ON "ProviderMalpracticePolicy"("providerId", "isCurrent");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProviderMalpracticePolicy_providerId_verificationStatus_idx" ON "ProviderMalpracticePolicy"("providerId", "verificationStatus");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProviderProfessionalCertification_providerId_verificationSt_idx" ON "ProviderProfessionalCertification"("providerId", "verificationStatus");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProviderProfessionalCertification_expirationDate_idx" ON "ProviderProfessionalCertification"("expirationDate");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProviderProfessionalCertification_certificationTypeId_idx" ON "ProviderProfessionalCertification"("certificationTypeId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProviderResidency_providerId_verificationStatus_idx" ON "ProviderResidency"("providerId", "verificationStatus");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "ProviderResidency_specialtyId_idx" ON "ProviderResidency"("specialtyId");

-- Replace partial unique indexes from master_directories with Prisma @unique indexes.
DROP INDEX IF EXISTS "Specialty_code_key";
CREATE UNIQUE INDEX "Specialty_code_key" ON "Specialty"("code");

DROP INDEX IF EXISTS "UsState_fipsCode_key";
CREATE UNIQUE INDEX "UsState_fipsCode_key" ON "UsState"("fipsCode");

-- RenameIndex (63-char truncated names → Prisma expected names)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE c.relkind = 'i'
      AND n.nspname = 'public'
      AND c.relname = 'EnrollmentApplication_tenantId_providerId_payerPlanId_facilityI'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE c.relkind = 'i'
      AND n.nspname = 'public'
      AND c.relname = 'EnrollmentApplication_tenantId_providerId_payerPlanId_facil_idx'
  ) THEN
    ALTER INDEX "EnrollmentApplication_tenantId_providerId_payerPlanId_facilityI"
      RENAME TO "EnrollmentApplication_tenantId_providerId_payerPlanId_facil_idx";
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE c.relkind = 'i'
      AND n.nspname = 'public'
      AND c.relname = 'ProfessionalHistoryVerificationEvent_tenantId_providerId_create'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE c.relkind = 'i'
      AND n.nspname = 'public'
      AND c.relname = 'ProfessionalHistoryVerificationEvent_tenantId_providerId_cr_idx'
  ) THEN
    ALTER INDEX "ProfessionalHistoryVerificationEvent_tenantId_providerId_create"
      RENAME TO "ProfessionalHistoryVerificationEvent_tenantId_providerId_cr_idx";
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE c.relkind = 'i'
      AND n.nspname = 'public'
      AND c.relname = 'ProviderIntegrationAuthorizationEvent_authorizationId_createdAt'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE c.relkind = 'i'
      AND n.nspname = 'public'
      AND c.relname = 'ProviderIntegrationAuthorizationEvent_authorizationId_creat_idx'
  ) THEN
    ALTER INDEX "ProviderIntegrationAuthorizationEvent_authorizationId_createdAt"
      RENAME TO "ProviderIntegrationAuthorizationEvent_authorizationId_creat_idx";
  END IF;
END $$;
