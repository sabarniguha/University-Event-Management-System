-- Event materials: links to slides, notes, recordings and forms shared with the people who registered. New table only.
CREATE TABLE "EventMaterial" (
    "id" SERIAL NOT NULL,
    "eventId" INTEGER NOT NULL,
    "addedById" INTEGER,
    "title" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'LINK',
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EventMaterial_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "EventMaterial_eventId_createdAt_idx" ON "EventMaterial"("eventId", "createdAt");
ALTER TABLE "EventMaterial" ADD CONSTRAINT "EventMaterial_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;
