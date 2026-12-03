-- "What to bring": a checklist the organiser sets for an event, which registered students can tick off. New tables only.
CREATE TABLE "EventChecklistItem" (
    "id" SERIAL NOT NULL,
    "eventId" INTEGER NOT NULL,
    "text" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "EventChecklistItem_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "EventChecklistItem_eventId_position_idx" ON "EventChecklistItem"("eventId", "position");
ALTER TABLE "EventChecklistItem" ADD CONSTRAINT "EventChecklistItem_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "EventChecklistTick" (
    "id" SERIAL NOT NULL,
    "itemId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EventChecklistTick_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "EventChecklistTick_itemId_userId_key" ON "EventChecklistTick"("itemId", "userId");
ALTER TABLE "EventChecklistTick" ADD CONSTRAINT "EventChecklistTick_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "EventChecklistItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
