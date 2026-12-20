-- Equipment and resource booking: the campus inventory and each event's requests for it. New tables only.
CREATE TABLE "Equipment" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "total" INTEGER NOT NULL DEFAULT 1,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Equipment_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "EquipmentBooking" (
    "id" SERIAL NOT NULL,
    "eventId" INTEGER NOT NULL,
    "equipmentId" INTEGER NOT NULL,
    "qty" INTEGER NOT NULL DEFAULT 1,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "requestedById" INTEGER,
    "note" TEXT,
    "adminNote" TEXT,
    "decidedById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decidedAt" TIMESTAMP(3),
    CONSTRAINT "EquipmentBooking_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "EquipmentBooking_eventId_equipmentId_key" ON "EquipmentBooking"("eventId", "equipmentId");
CREATE INDEX "EquipmentBooking_equipmentId_status_idx" ON "EquipmentBooking"("equipmentId", "status");
ALTER TABLE "EquipmentBooking" ADD CONSTRAINT "EquipmentBooking_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EquipmentBooking" ADD CONSTRAINT "EquipmentBooking_equipmentId_fkey" FOREIGN KEY ("equipmentId") REFERENCES "Equipment"("id") ON DELETE CASCADE ON UPDATE CASCADE;
