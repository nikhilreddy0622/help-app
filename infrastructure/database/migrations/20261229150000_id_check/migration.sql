-- CreateTable
CREATE TABLE "IdCheck" (
    "id" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "ref" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'STARTED',
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),

    CONSTRAINT "IdCheck_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "IdCheck_ref_key" ON "IdCheck"("ref");

-- CreateIndex
CREATE INDEX "IdCheck_providerId_createdAt_idx" ON "IdCheck"("providerId", "createdAt");

-- AddForeignKey
ALTER TABLE "IdCheck" ADD CONSTRAINT "IdCheck_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "ProviderProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
