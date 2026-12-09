-- Time capsules: a private note a student writes at an event, delivered to them about a month after it ends. New table only.
CREATE TABLE "EventCapsule" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "eventId" INTEGER NOT NULL,
    "message" TEXT NOT NULL,
    "deliverAt" TIMESTAMP(3) NOT NULL,
    "deliveredAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EventCapsule_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "EventCapsule_userId_eventId_key" ON "EventCapsule"("userId", "eventId");
CREATE INDEX "EventCapsule_deliveredAt_deliverAt_idx" ON "EventCapsule"("deliveredAt", "deliverAt");
ALTER TABLE "EventCapsule" ADD CONSTRAINT "EventCapsule_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EventCapsule" ADD CONSTRAINT "EventCapsule_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;
