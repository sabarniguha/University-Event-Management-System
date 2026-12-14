-- Seat transfer: a student hands a confirmed seat to a friend, who accepts or declines. New table only.
CREATE TABLE "SeatTransfer" (
    "id" SERIAL NOT NULL,
    "registrationId" INTEGER NOT NULL,
    "eventId" INTEGER NOT NULL,
    "fromUserId" INTEGER NOT NULL,
    "toUserId" INTEGER NOT NULL,
    "note" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "respondedAt" TIMESTAMP(3),
    CONSTRAINT "SeatTransfer_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "SeatTransfer_toUserId_status_idx" ON "SeatTransfer"("toUserId", "status");
CREATE INDEX "SeatTransfer_fromUserId_idx" ON "SeatTransfer"("fromUserId");
CREATE INDEX "SeatTransfer_registrationId_status_idx" ON "SeatTransfer"("registrationId", "status");
ALTER TABLE "SeatTransfer" ADD CONSTRAINT "SeatTransfer_registrationId_fkey" FOREIGN KEY ("registrationId") REFERENCES "Registration"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SeatTransfer" ADD CONSTRAINT "SeatTransfer_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SeatTransfer" ADD CONSTRAINT "SeatTransfer_fromUserId_fkey" FOREIGN KEY ("fromUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SeatTransfer" ADD CONSTRAINT "SeatTransfer_toUserId_fkey" FOREIGN KEY ("toUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
