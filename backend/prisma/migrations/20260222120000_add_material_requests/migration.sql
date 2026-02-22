-- CreateEnum
CREATE TYPE "RequestStatus" AS ENUM ('OPEN', 'FULFILLED', 'CLOSED');

-- AlterEnum
ALTER TYPE "LogAction" ADD VALUE 'REQUEST_CREATE';
ALTER TYPE "LogAction" ADD VALUE 'REQUEST_FULFILL';
ALTER TYPE "LogAction" ADD VALUE 'REQUEST_CLOSE';

-- CreateTable: MaterialRequest
CREATE TABLE "MaterialRequest" (
    "id"           TEXT         NOT NULL,
    "subjectId"    TEXT         NOT NULL,
    "requesterId"  TEXT         NOT NULL,
    "title"        TEXT         NOT NULL,
    "description"  TEXT,
    "materialType" "MaterialType",
    "examType"     "ExamType",
    "examYear"     INTEGER,
    "status"       "RequestStatus" NOT NULL DEFAULT 'OPEN',
    "closedAt"     TIMESTAMP(3),
    "closedById"   TEXT,
    "createdAt"    TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"    TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MaterialRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable: RequestFulfillment
CREATE TABLE "RequestFulfillment" (
    "id"          TEXT         NOT NULL,
    "requestId"   TEXT         NOT NULL,
    "materialId"  TEXT         NOT NULL,
    "fulfillerId" TEXT         NOT NULL,
    "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RequestFulfillment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MaterialRequest_subjectId_status_idx" ON "MaterialRequest"("subjectId", "status");
CREATE INDEX "MaterialRequest_requesterId_idx"      ON "MaterialRequest"("requesterId");

CREATE UNIQUE INDEX "RequestFulfillment_requestId_materialId_key" ON "RequestFulfillment"("requestId", "materialId");
CREATE INDEX "RequestFulfillment_requestId_idx"   ON "RequestFulfillment"("requestId");
CREATE INDEX "RequestFulfillment_materialId_idx"  ON "RequestFulfillment"("materialId");
CREATE INDEX "RequestFulfillment_fulfillerId_idx" ON "RequestFulfillment"("fulfillerId");

-- AddForeignKey
ALTER TABLE "MaterialRequest" ADD CONSTRAINT "MaterialRequest_subjectId_fkey"
    FOREIGN KEY ("subjectId") REFERENCES "Subject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "MaterialRequest" ADD CONSTRAINT "MaterialRequest_requesterId_fkey"
    FOREIGN KEY ("requesterId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "MaterialRequest" ADD CONSTRAINT "MaterialRequest_closedById_fkey"
    FOREIGN KEY ("closedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "RequestFulfillment" ADD CONSTRAINT "RequestFulfillment_requestId_fkey"
    FOREIGN KEY ("requestId") REFERENCES "MaterialRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "RequestFulfillment" ADD CONSTRAINT "RequestFulfillment_materialId_fkey"
    FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "RequestFulfillment" ADD CONSTRAINT "RequestFulfillment_fulfillerId_fkey"
    FOREIGN KEY ("fulfillerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
