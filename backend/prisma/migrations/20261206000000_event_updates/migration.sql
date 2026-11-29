-- Event updates timeline: a saved copy of every message an organiser or admin sends about an event. New table only.
CREATE TABLE "EventUpdate" (
    "id" SERIAL NOT NULL,
    "eventId" INTEGER NOT NULL,
    "authorName" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EventUpdate_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "EventUpdate_eventId_createdAt_idx" ON "EventUpdate"("eventId", "createdAt");
ALTER TABLE "EventUpdate" ADD CONSTRAINT "EventUpdate_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;
