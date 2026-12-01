-- Text message (SMS / WhatsApp) reminders: remembers what was sent so nobody gets the same reminder twice. New table only.
CREATE TABLE "MessageLog" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "channel" TEXT NOT NULL,
    "refKey" TEXT NOT NULL,
    "ok" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "MessageLog_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "MessageLog_userId_channel_refKey_key" ON "MessageLog"("userId", "channel", "refKey");
