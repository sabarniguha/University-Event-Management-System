-- Guest passes: a registered student brings one outside guest, if the organiser allows it. Guests do not use seats. New tables only.
CREATE TABLE "EventGuestConfig" (
    "id" SERIAL NOT NULL,
    "eventId" INTEGER NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "perStudent" INTEGER NOT NULL DEFAULT 1,
    "totalLimit" INTEGER,
    CONSTRAINT "EventGuestConfig_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "EventGuestConfig_eventId_key" ON "EventGuestConfig"("eventId");
CREATE TABLE "GuestPass" (
    "id" SERIAL NOT NULL,
    "eventId" INTEGER NOT NULL,
    "hostId" INTEGER NOT NULL,
    "guestName" TEXT NOT NULL,
    "guestContact" TEXT,
    "code" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ISSUED',
    "checkedInAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "GuestPass_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "GuestPass_code_key" ON "GuestPass"("code");
CREATE INDEX "GuestPass_eventId_status_idx" ON "GuestPass"("eventId", "status");
CREATE INDEX "GuestPass_hostId_idx" ON "GuestPass"("hostId");
ALTER TABLE "EventGuestConfig" ADD CONSTRAINT "EventGuestConfig_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GuestPass" ADD CONSTRAINT "GuestPass_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "GuestPass" ADD CONSTRAINT "GuestPass_hostId_fkey" FOREIGN KEY ("hostId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
