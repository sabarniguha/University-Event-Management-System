-- Catering and needs summary: which questions an event asks and each student's answers. New tables only.
CREATE TABLE "EventNeedsConfig" (
    "id" SERIAL NOT NULL,
    "eventId" INTEGER NOT NULL,
    "askFood" BOOLEAN NOT NULL DEFAULT false,
    "askShirt" BOOLEAN NOT NULL DEFAULT false,
    "askAccess" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EventNeedsConfig_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "RegistrationNeeds" (
    "id" SERIAL NOT NULL,
    "eventId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "food" TEXT,
    "allergies" TEXT,
    "shirtSize" TEXT,
    "accessNeeds" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "RegistrationNeeds_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "EventNeedsConfig_eventId_key" ON "EventNeedsConfig"("eventId");
CREATE UNIQUE INDEX "RegistrationNeeds_eventId_userId_key" ON "RegistrationNeeds"("eventId", "userId");
CREATE INDEX "RegistrationNeeds_userId_idx" ON "RegistrationNeeds"("userId");
ALTER TABLE "EventNeedsConfig" ADD CONSTRAINT "EventNeedsConfig_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RegistrationNeeds" ADD CONSTRAINT "RegistrationNeeds_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "RegistrationNeeds" ADD CONSTRAINT "RegistrationNeeds_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
