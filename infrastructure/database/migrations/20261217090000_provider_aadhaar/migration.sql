-- Aadhaar (owner 2026-12-17): last 4 digits + keyed hash only; full number never stored.
ALTER TABLE "ProviderProfile" ADD COLUMN "aadhaarLast4" TEXT;
ALTER TABLE "ProviderProfile" ADD COLUMN "aadhaarHash" TEXT;
CREATE UNIQUE INDEX "ProviderProfile_aadhaarHash_key" ON "ProviderProfile"("aadhaarHash");
