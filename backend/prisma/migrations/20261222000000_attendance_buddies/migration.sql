-- Attendance buddy: students going to the same event opt in and are paired. New table only.
CREATE TABLE "EventBuddy" (
    "id" SERIAL NOT NULL,
    "eventId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'LOOKING',
    "partnerId" INTEGER,
    "intro" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "matchedAt" TIMESTAMP(3),
    CONSTRAINT "EventBuddy_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "EventBuddy_eventId_userId_key" ON "EventBuddy"("eventId", "userId");
CREATE INDEX "EventBuddy_eventId_status_idx" ON "EventBuddy"("eventId", "status");
ALTER TABLE "EventBuddy" ADD CONSTRAINT "EventBuddy_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EventBuddy" ADD CONSTRAINT "EventBuddy_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
