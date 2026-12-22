-- Sustainability log: what an organiser did to keep an event green. New table only.
CREATE TABLE "EventGreen" (
    "id" SERIAL NOT NULL,
    "eventId" INTEGER NOT NULL,
    "wasteKg" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "recycledKg" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "foodDonatedKg" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "reusableCups" INTEGER NOT NULL DEFAULT 0,
    "practices" JSONB NOT NULL DEFAULT '[]',
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EventGreen_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "EventGreen_eventId_key" ON "EventGreen"("eventId");
ALTER TABLE "EventGreen" ADD CONSTRAINT "EventGreen_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;
