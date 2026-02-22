-- Migration: Add folder bookmarks support
-- Allows bookmarking universities, majors, semesters, and subjects (not just materials)

-- Step 1: Create BookmarkItemType enum
CREATE TYPE "BookmarkItemType" AS ENUM ('MATERIAL', 'UNIVERSITY', 'MAJOR', 'SEMESTER', 'SUBJECT');

-- Step 2: Add itemType column with default MATERIAL
ALTER TABLE "Bookmark" ADD COLUMN "itemType" "BookmarkItemType" NOT NULL DEFAULT 'MATERIAL';

-- Step 3: Make materialId nullable (existing rows already have it set)
ALTER TABLE "Bookmark" ALTER COLUMN "materialId" DROP NOT NULL;

-- Step 4: Add new optional FK columns for folder types
ALTER TABLE "Bookmark" ADD COLUMN "universityId" TEXT;
ALTER TABLE "Bookmark" ADD COLUMN "majorId"      TEXT;
ALTER TABLE "Bookmark" ADD COLUMN "semesterId"   TEXT;
ALTER TABLE "Bookmark" ADD COLUMN "subjectId"    TEXT;

-- Step 5: Add foreign key constraints for folder bookmarks
ALTER TABLE "Bookmark" ADD CONSTRAINT "Bookmark_universityId_fkey"
  FOREIGN KEY ("universityId") REFERENCES "University"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Bookmark" ADD CONSTRAINT "Bookmark_majorId_fkey"
  FOREIGN KEY ("majorId") REFERENCES "Major"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Bookmark" ADD CONSTRAINT "Bookmark_semesterId_fkey"
  FOREIGN KEY ("semesterId") REFERENCES "Semester"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Bookmark" ADD CONSTRAINT "Bookmark_subjectId_fkey"
  FOREIGN KEY ("subjectId") REFERENCES "Subject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Step 6: Add unique constraints to prevent duplicate folder bookmarks
CREATE UNIQUE INDEX "Bookmark_userId_universityId_collectionId_key"
  ON "Bookmark"("userId", "universityId", "collectionId");

CREATE UNIQUE INDEX "Bookmark_userId_majorId_collectionId_key"
  ON "Bookmark"("userId", "majorId", "collectionId");

CREATE UNIQUE INDEX "Bookmark_userId_semesterId_collectionId_key"
  ON "Bookmark"("userId", "semesterId", "collectionId");

CREATE UNIQUE INDEX "Bookmark_userId_subjectId_collectionId_key"
  ON "Bookmark"("userId", "subjectId", "collectionId");

-- Step 7: Add indexes for performance
CREATE INDEX "Bookmark_universityId_idx" ON "Bookmark"("universityId");
CREATE INDEX "Bookmark_majorId_idx"      ON "Bookmark"("majorId");
CREATE INDEX "Bookmark_semesterId_idx"   ON "Bookmark"("semesterId");
CREATE INDEX "Bookmark_subjectId_idx"    ON "Bookmark"("subjectId");
