-- Optional certificates, medals/awards and achievements on professional profiles.
CREATE TYPE "CredentialKind" AS ENUM ('CERTIFICATE', 'MEDAL', 'ACHIEVEMENT');

CREATE TABLE "ProviderCredential" (
    "id" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "kind" "CredentialKind" NOT NULL,
    "title" TEXT NOT NULL,
    "issuer" TEXT,
    "issuedOn" DATE,
    "expiresOn" DATE,
    "credentialId" TEXT,
    "credentialUrl" TEXT,
    "description" TEXT,
    "mediaUrl" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    CONSTRAINT "ProviderCredential_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ProviderCredential_providerId_deletedAt_idx" ON "ProviderCredential"("providerId", "deletedAt");

ALTER TABLE "ProviderCredential" ADD CONSTRAINT "ProviderCredential_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "ProviderProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
