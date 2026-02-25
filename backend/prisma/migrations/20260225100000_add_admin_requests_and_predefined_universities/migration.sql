-- AlterEnum: Add UNI_ADMIN to UserRole
ALTER TYPE "UserRole" ADD VALUE 'UNI_ADMIN';

-- AlterEnum: Add ADMIN_REQUEST to NotificationType
ALTER TYPE "NotificationType" ADD VALUE 'ADMIN_REQUEST';

-- CreateEnum: AdminRequestStatus
CREATE TYPE "AdminRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateTable: AdminRequest
CREATE TABLE "AdminRequest" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "universityId" TEXT NOT NULL,
    "majorId" TEXT NOT NULL,
    "status" "AdminRequestStatus" NOT NULL DEFAULT 'PENDING',
    "message" TEXT,
    "reviewNote" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AdminRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable: PredefinedUniversity
CREATE TABLE "PredefinedUniversity" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "emailDomain" TEXT NOT NULL,
    "country" TEXT DEFAULT 'Bangladesh',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PredefinedUniversity_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AdminRequest_status_createdAt_idx" ON "AdminRequest"("status", "createdAt" DESC);
CREATE INDEX "AdminRequest_universityId_idx" ON "AdminRequest"("universityId");
CREATE UNIQUE INDEX "AdminRequest_userId_majorId_key" ON "AdminRequest"("userId", "majorId");

CREATE UNIQUE INDEX "PredefinedUniversity_name_key" ON "PredefinedUniversity"("name");
CREATE UNIQUE INDEX "PredefinedUniversity_emailDomain_key" ON "PredefinedUniversity"("emailDomain");
CREATE INDEX "PredefinedUniversity_name_idx" ON "PredefinedUniversity"("name");
CREATE INDEX "PredefinedUniversity_emailDomain_idx" ON "PredefinedUniversity"("emailDomain");

-- AddForeignKey
ALTER TABLE "AdminRequest" ADD CONSTRAINT "AdminRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AdminRequest" ADD CONSTRAINT "AdminRequest_universityId_fkey" FOREIGN KEY ("universityId") REFERENCES "University"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "AdminRequest" ADD CONSTRAINT "AdminRequest_majorId_fkey" FOREIGN KEY ("majorId") REFERENCES "Major"("id") ON DELETE CASCADE ON UPDATE CASCADE;
