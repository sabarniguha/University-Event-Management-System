-- Lucky draw: prizes drawn at random from the students who were present at an event. New table only.
CREATE TABLE "EventDraw" (
    "id" SERIAL NOT NULL,
    "eventId" INTEGER NOT NULL,
    "prize" TEXT NOT NULL,
    "winnerId" INTEGER NOT NULL,
    "winnerName" TEXT NOT NULL,
    "drawnByName" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EventDraw_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "EventDraw_eventId_createdAt_idx" ON "EventDraw"("eventId", "createdAt");
ALTER TABLE "EventDraw" ADD CONSTRAINT "EventDraw_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;
