-- Professional registration details (owner PDF, 2026-12-16). All optional, private.
ALTER TABLE "ProviderProfile" ADD COLUMN "gender" TEXT;
ALTER TABLE "ProviderProfile" ADD COLUMN "currentlyWorking" BOOLEAN;
ALTER TABLE "ProviderProfile" ADD COLUMN "qualificationLevel" TEXT;
ALTER TABLE "ProviderProfile" ADD COLUMN "licenceStatus" TEXT;
ALTER TABLE "ProviderProfile" ADD COLUMN "licenceNumber" TEXT;
ALTER TABLE "ProviderProfile" ADD COLUMN "workSetup" TEXT;
ALTER TABLE "ProviderProfile" ADD COLUMN "serviceDelivery" TEXT;
