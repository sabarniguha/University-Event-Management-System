-- Kudos: a short thank-you from one attendee to another person at an event. New table only.
CREATE TABLE "Kudos" (
    "id" SERIAL NOT NULL,
    "eventId" INTEGER NOT NULL,
    "fromId" INTEGER NOT NULL,
    "toId" INTEGER NOT NULL,
    "message" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Kudos_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Kudos_eventId_fromId_toId_key" ON "Kudos"("eventId", "fromId", "toId");
CREATE INDEX "Kudos_toId_createdAt_idx" ON "Kudos"("toId", "createdAt");
ALTER TABLE "Kudos" ADD CONSTRAINT "Kudos_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Kudos" ADD CONSTRAINT "Kudos_fromId_fkey" FOREIGN KEY ("fromId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Kudos" ADD CONSTRAINT "Kudos_toId_fkey" FOREIGN KEY ("toId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
