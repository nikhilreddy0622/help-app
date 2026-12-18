-- Where a person offers their work: around their area, across chosen states, or all of India.
DO $$ BEGIN
  CREATE TYPE "WorkScope" AS ENUM ('LOCAL', 'STATE', 'COUNTRY');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
ALTER TABLE "ProviderProfile" ADD COLUMN IF NOT EXISTS "workScope" "WorkScope" NOT NULL DEFAULT 'LOCAL';
ALTER TABLE "ProviderProfile" ADD COLUMN IF NOT EXISTS "workStates" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];
