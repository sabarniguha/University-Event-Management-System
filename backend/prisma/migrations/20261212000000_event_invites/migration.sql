-- "Going with friends": a student invites another student to an event they are attending. New table only.
CREATE TABLE "EventInvite" (
    "id" SERIAL NOT NULL,
    "eventId" INTEGER NOT NULL,
    "inviterId" INTEGER NOT NULL,
    "inviteeId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EventInvite_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "EventInvite_eventId_inviterId_inviteeId_key" ON "EventInvite"("eventId", "inviterId", "inviteeId");
CREATE INDEX "EventInvite_eventId_inviteeId_idx" ON "EventInvite"("eventId", "inviteeId");
ALTER TABLE "EventInvite" ADD CONSTRAINT "EventInvite_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;
