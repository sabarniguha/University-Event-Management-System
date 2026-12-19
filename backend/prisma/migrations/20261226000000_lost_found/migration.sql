-- Lost and found board for an event. New table only.
CREATE TABLE "LostFoundItem" (
    "id" SERIAL NOT NULL,
    "eventId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "kind" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "place" TEXT,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMP(3),
    CONSTRAINT "LostFoundItem_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "LostFoundItem_eventId_status_createdAt_idx" ON "LostFoundItem"("eventId", "status", "createdAt");
CREATE INDEX "LostFoundItem_userId_idx" ON "LostFoundItem"("userId");
ALTER TABLE "LostFoundItem" ADD CONSTRAINT "LostFoundItem_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "LostFoundItem" ADD CONSTRAINT "LostFoundItem_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
