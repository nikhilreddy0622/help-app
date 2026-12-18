-- Email a professional chooses to show (revealed only to signed-in users).
ALTER TABLE "ProviderProfile" ADD COLUMN IF NOT EXISTS "contactEmail" TEXT;
