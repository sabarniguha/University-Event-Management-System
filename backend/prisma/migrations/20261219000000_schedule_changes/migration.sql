-- Schedule change protection: remembers each published event's schedule and records when it moves. New tables only.
CREATE TABLE "EventScheduleSnapshot" (
    "eventId" INTEGER NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "venue" TEXT NOT NULL,
    CONSTRAINT "EventScheduleSnapshot_pkey" PRIMARY KEY ("eventId")
);
CREATE TABLE "EventScheduleChange" (
    "id" SERIAL NOT NULL,
    "eventId" INTEGER NOT NULL,
    "oldStartsAt" TIMESTAMP(3) NOT NULL,
    "oldEndsAt" TIMESTAMP(3) NOT NULL,
    "oldVenue" TEXT NOT NULL,
    "newStartsAt" TIMESTAMP(3) NOT NULL,
    "newEndsAt" TIMESTAMP(3) NOT NULL,
    "newVenue" TEXT NOT NULL,
    "changedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "freeUntil" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "EventScheduleChange_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "EventScheduleChange_eventId_changedAt_idx" ON "EventScheduleChange"("eventId", "changedAt");
ALTER TABLE "EventScheduleSnapshot" ADD CONSTRAINT "EventScheduleSnapshot_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EventScheduleChange" ADD CONSTRAINT "EventScheduleChange_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;
