-- CreateEnum
CREATE TYPE "ReportReason" AS ENUM ('WRONG_COURSE', 'SPAM', 'COPYRIGHT', 'OTHER');

-- CreateEnum
CREATE TYPE "ReportStatus" AS ENUM ('PENDING', 'APPROVED', 'DISMISSED');

-- AlterEnum
ALTER TYPE "LogAction" ADD VALUE 'REPORT_CREATE';
ALTER TYPE "LogAction" ADD VALUE 'REPORT_REVIEW';

-- CreateTable
CREATE TABLE "Report" (
    "id"           TEXT NOT NULL,
    "materialId"   TEXT NOT NULL,
    "reporterId"   TEXT NOT NULL,
    "reason"       "ReportReason" NOT NULL,
    "description"  TEXT,
    "status"       "ReportStatus" NOT NULL DEFAULT 'PENDING',
    "reviewedById" TEXT,
    "reviewedAt"   TIMESTAMP(3),
    "reviewNote"   TEXT,
    "createdAt"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"    TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Report_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Report_materialId_reporterId_key" ON "Report"("materialId", "reporterId");

-- CreateIndex
CREATE INDEX "Report_status_createdAt_idx" ON "Report"("status", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "Report_materialId_idx" ON "Report"("materialId");

-- CreateIndex
CREATE INDEX "Report_reporterId_idx" ON "Report"("reporterId");

-- AddForeignKey
ALTER TABLE "Report" ADD CONSTRAINT "Report_materialId_fkey"
    FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Report" ADD CONSTRAINT "Report_reporterId_fkey"
    FOREIGN KEY ("reporterId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Report" ADD CONSTRAINT "Report_reviewedById_fkey"
    FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
