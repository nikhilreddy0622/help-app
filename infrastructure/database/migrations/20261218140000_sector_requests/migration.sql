-- People ask for a sector/category that is not listed; reviewed on the admin page.
DO $$ BEGIN
  CREATE TYPE "SectorRequestStatus" AS ENUM ('OPEN', 'ADDED', 'DECLINED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE TABLE IF NOT EXISTS "SectorRequest" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "parentId" TEXT,
  "note" TEXT,
  "city" TEXT,
  "status" "SectorRequestStatus" NOT NULL DEFAULT 'OPEN',
  "adminNote" TEXT,
  "categoryId" TEXT,
  "resolvedBy" TEXT,
  "resolvedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SectorRequest_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "SectorRequest_status_createdAt_idx" ON "SectorRequest"("status", "createdAt");
CREATE INDEX IF NOT EXISTS "SectorRequest_userId_createdAt_idx" ON "SectorRequest"("userId", "createdAt");
DO $$ BEGIN
  ALTER TABLE "SectorRequest" ADD CONSTRAINT "SectorRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
