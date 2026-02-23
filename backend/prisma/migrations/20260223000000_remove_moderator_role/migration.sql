-- Downgrade any existing MODERATOR users to STUDENT
UPDATE "User" SET role = 'STUDENT' WHERE role = 'MODERATOR';

-- Recreate the UserRole enum without MODERATOR
-- PostgreSQL doesn't support DROP VALUE so we rename, create new, alter column, drop old
ALTER TYPE "UserRole" RENAME TO "UserRole_old";
CREATE TYPE "UserRole" AS ENUM ('STUDENT', 'CLASS_REP', 'ADMIN');

-- Drop default before altering column type
ALTER TABLE "User" ALTER COLUMN role DROP DEFAULT;
ALTER TABLE "User" ALTER COLUMN role TYPE "UserRole" USING (role::text::"UserRole");
-- Restore default
ALTER TABLE "User" ALTER COLUMN role SET DEFAULT 'STUDENT'::"UserRole";

DROP TYPE "UserRole_old";
