-- Recurring events: a series groups the individual dated events. New table and one optional column.
CREATE TABLE "EventSeries" (
    "id" SERIAL NOT NULL,
    "ownerId" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "frequency" TEXT NOT NULL,
    "count" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EventSeries_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "EventSeries" ADD CONSTRAINT "EventSeries_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "Event" ADD COLUMN "seriesId" INTEGER;
CREATE INDEX "Event_seriesId_idx" ON "Event"("seriesId");
ALTER TABLE "Event" ADD CONSTRAINT "Event_seriesId_fkey" FOREIGN KEY ("seriesId") REFERENCES "EventSeries"("id") ON DELETE SET NULL ON UPDATE CASCADE;
