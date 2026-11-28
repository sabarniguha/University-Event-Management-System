-- Organiser budget lines (sponsor income, other income, expenses) per event. New table only.
CREATE TABLE "EventBudgetItem" (
    "id" SERIAL NOT NULL,
    "eventId" INTEGER NOT NULL,
    "kind" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "note" TEXT,
    "createdById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "EventBudgetItem_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "EventBudgetItem_eventId_idx" ON "EventBudgetItem"("eventId");
ALTER TABLE "EventBudgetItem" ADD CONSTRAINT "EventBudgetItem_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;
