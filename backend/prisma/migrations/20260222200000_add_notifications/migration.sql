-- CreateEnum
CREATE TYPE "NotificationType" AS ENUM ('UPVOTE', 'COMMENT', 'REPLY', 'REQUEST_FULFILLED', 'ROLE_UPDATED');

-- CreateTable
CREATE TABLE "Notification" (
    "id"         TEXT         NOT NULL,
    "userId"     TEXT         NOT NULL,
    "type"       "NotificationType" NOT NULL,
    "title"      TEXT         NOT NULL,
    "body"       TEXT         NOT NULL,
    "link"       TEXT,
    "isRead"     BOOLEAN      NOT NULL DEFAULT false,
    "actorId"    TEXT,
    "materialId" TEXT,
    "createdAt"  TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_actorId_fkey"
  FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- CreateIndex
CREATE INDEX "Notification_userId_isRead_createdAt_idx" ON "Notification"("userId", "isRead", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "Notification_userId_createdAt_idx" ON "Notification"("userId", "createdAt" DESC);
