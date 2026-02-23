-- AlterTable: add storageLimitBytes to University (default 1 GB = 1073741824 bytes)
ALTER TABLE "University" ADD COLUMN "storageLimitBytes" BIGINT NOT NULL DEFAULT 1073741824;
