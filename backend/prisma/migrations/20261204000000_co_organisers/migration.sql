-- Extra organisers who can manage one event alongside its owner. New table only.
CREATE TABLE "EventCoOrganizer" (
    "id" SERIAL NOT NULL,
    "eventId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "addedById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EventCoOrganizer_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "EventCoOrganizer_eventId_userId_key" ON "EventCoOrganizer"("eventId", "userId");
CREATE INDEX "EventCoOrganizer_userId_idx" ON "EventCoOrganizer"("userId");
ALTER TABLE "EventCoOrganizer" ADD CONSTRAINT "EventCoOrganizer_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EventCoOrganizer" ADD CONSTRAINT "EventCoOrganizer_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
