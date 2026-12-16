-- Ride share: students going to the same event offer or ask for lifts. New tables only.
CREATE TABLE "EventRide" (
    "id" SERIAL NOT NULL,
    "eventId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'OFFER',
    "fromPlace" TEXT NOT NULL,
    "departAt" TIMESTAMP(3) NOT NULL,
    "seats" INTEGER NOT NULL DEFAULT 1,
    "note" TEXT,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EventRide_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "EventRideRequest" (
    "id" SERIAL NOT NULL,
    "rideId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "message" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "respondedAt" TIMESTAMP(3),
    CONSTRAINT "EventRideRequest_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "EventRide_eventId_status_departAt_idx" ON "EventRide"("eventId", "status", "departAt");
CREATE INDEX "EventRide_userId_idx" ON "EventRide"("userId");
CREATE UNIQUE INDEX "EventRideRequest_rideId_userId_key" ON "EventRideRequest"("rideId", "userId");
CREATE INDEX "EventRideRequest_userId_idx" ON "EventRideRequest"("userId");
ALTER TABLE "EventRide" ADD CONSTRAINT "EventRide_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EventRide" ADD CONSTRAINT "EventRide_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EventRideRequest" ADD CONSTRAINT "EventRideRequest_rideId_fkey" FOREIGN KEY ("rideId") REFERENCES "EventRide"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EventRideRequest" ADD CONSTRAINT "EventRideRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
