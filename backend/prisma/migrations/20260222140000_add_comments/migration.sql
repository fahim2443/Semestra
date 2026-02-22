-- AlterEnum
ALTER TYPE "LogAction" ADD VALUE 'COMMENT_CREATE';
ALTER TYPE "LogAction" ADD VALUE 'COMMENT_DELETE';

-- CreateTable: Comment
CREATE TABLE "Comment" (
    "id"          TEXT         NOT NULL,
    "materialId"  TEXT         NOT NULL,
    "authorId"    TEXT         NOT NULL,
    "content"     TEXT         NOT NULL,
    "parentId"    TEXT,
    "upvoteCount" INTEGER      NOT NULL DEFAULT 0,
    "isDeleted"   BOOLEAN      NOT NULL DEFAULT false,
    "deletedAt"   TIMESTAMP(3),
    "deletedById" TEXT,
    "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt"   TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Comment_pkey" PRIMARY KEY ("id")
);

-- CreateTable: CommentUpvote
CREATE TABLE "CommentUpvote" (
    "id"        TEXT         NOT NULL,
    "commentId" TEXT         NOT NULL,
    "userId"    TEXT         NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CommentUpvote_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Comment_materialId_createdAt_idx" ON "Comment"("materialId", "createdAt" DESC);
CREATE INDEX "Comment_authorId_idx"              ON "Comment"("authorId");
CREATE INDEX "Comment_parentId_idx"              ON "Comment"("parentId");

CREATE UNIQUE INDEX "CommentUpvote_commentId_userId_key" ON "CommentUpvote"("commentId", "userId");
CREATE INDEX "CommentUpvote_commentId_idx" ON "CommentUpvote"("commentId");
CREATE INDEX "CommentUpvote_userId_idx"    ON "CommentUpvote"("userId");

-- AddForeignKey
ALTER TABLE "Comment" ADD CONSTRAINT "Comment_materialId_fkey"
    FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Comment" ADD CONSTRAINT "Comment_authorId_fkey"
    FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Comment" ADD CONSTRAINT "Comment_parentId_fkey"
    FOREIGN KEY ("parentId") REFERENCES "Comment"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Comment" ADD CONSTRAINT "Comment_deletedById_fkey"
    FOREIGN KEY ("deletedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "CommentUpvote" ADD CONSTRAINT "CommentUpvote_commentId_fkey"
    FOREIGN KEY ("commentId") REFERENCES "Comment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "CommentUpvote" ADD CONSTRAINT "CommentUpvote_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
