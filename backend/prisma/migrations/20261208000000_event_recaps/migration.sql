-- Event recaps: a short write-up and highlights an organiser adds after an event. New table only.
CREATE TABLE "EventRecap" (
    "id" SERIAL NOT NULL,
    "eventId" INTEGER NOT NULL,
    "summary" TEXT NOT NULL,
    "highlights" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "authorName" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "EventRecap_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "EventRecap_eventId_key" ON "EventRecap"("eventId");
ALTER TABLE "EventRecap" ADD CONSTRAINT "EventRecap_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;
