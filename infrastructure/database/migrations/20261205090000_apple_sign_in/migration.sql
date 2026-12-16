-- Sign in with Apple
ALTER TYPE "IdentityProvider" ADD VALUE IF NOT EXISTS 'APPLE';
ALTER TABLE "AuthIdentity" ADD COLUMN "appleRefreshToken" TEXT;
