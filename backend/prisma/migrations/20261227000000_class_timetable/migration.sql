-- Class timetable: a student's weekly classes, used to warn about events that clash. New table only.
CREATE TABLE "ClassSlot" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "weekday" INTEGER NOT NULL,
    "startMin" INTEGER NOT NULL,
    "endMin" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ClassSlot_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ClassSlot_userId_idx" ON "ClassSlot"("userId");
ALTER TABLE "ClassSlot" ADD CONSTRAINT "ClassSlot_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
