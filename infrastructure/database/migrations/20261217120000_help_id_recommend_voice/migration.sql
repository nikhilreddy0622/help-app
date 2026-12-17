-- help ID number, voice intro, neighbour recommendations (owner 2026-12-17).
ALTER TABLE "ProviderProfile" ADD COLUMN "helpId" TEXT;
ALTER TABLE "ProviderProfile" ADD COLUMN "voiceIntroUrl" TEXT;
CREATE UNIQUE INDEX "ProviderProfile_helpId_key" ON "ProviderProfile"("helpId");

-- Give every existing profile a unique 8-digit help ID (first digit 1-9).
DO $$
DECLARE r RECORD; candidate TEXT;
BEGIN
  FOR r IN SELECT id FROM "ProviderProfile" WHERE "helpId" IS NULL LOOP
    LOOP
      candidate := (10000000 + floor(random() * 90000000))::bigint::text;
      EXIT WHEN NOT EXISTS (SELECT 1 FROM "ProviderProfile" WHERE "helpId" = candidate);
    END LOOP;
    UPDATE "ProviderProfile" SET "helpId" = candidate WHERE id = r.id;
  END LOOP;
END $$;

CREATE TABLE "Recommendation" (
  "id" TEXT NOT NULL,
  "providerId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Recommendation_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Recommendation_providerId_userId_key" ON "Recommendation"("providerId", "userId");
CREATE INDEX "Recommendation_userId_createdAt_idx" ON "Recommendation"("userId", "createdAt");
ALTER TABLE "Recommendation" ADD CONSTRAINT "Recommendation_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "ProviderProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Recommendation" ADD CONSTRAINT "Recommendation_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
