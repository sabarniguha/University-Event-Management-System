-- Judging and scoring for competitions. New tables only.
CREATE TABLE "JudgingCriterion" (
    "id" SERIAL NOT NULL,
    "eventId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "maxScore" INTEGER NOT NULL DEFAULT 10,
    "weight" INTEGER NOT NULL DEFAULT 1,
    "position" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "JudgingCriterion_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "EventJudge" (
    "id" SERIAL NOT NULL,
    "eventId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "addedById" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EventJudge_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "JudgeScore" (
    "id" SERIAL NOT NULL,
    "eventId" INTEGER NOT NULL,
    "judgeId" INTEGER NOT NULL,
    "entryKey" TEXT NOT NULL,
    "criterionId" INTEGER NOT NULL,
    "score" INTEGER NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "JudgeScore_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "EventJudging" (
    "id" SERIAL NOT NULL,
    "eventId" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'SETUP',
    "publishedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EventJudging_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "JudgingCriterion_eventId_idx" ON "JudgingCriterion"("eventId");
CREATE UNIQUE INDEX "EventJudge_eventId_userId_key" ON "EventJudge"("eventId", "userId");
CREATE INDEX "EventJudge_userId_idx" ON "EventJudge"("userId");
CREATE UNIQUE INDEX "JudgeScore_judgeId_entryKey_criterionId_key" ON "JudgeScore"("judgeId", "entryKey", "criterionId");
CREATE INDEX "JudgeScore_eventId_entryKey_idx" ON "JudgeScore"("eventId", "entryKey");
CREATE UNIQUE INDEX "EventJudging_eventId_key" ON "EventJudging"("eventId");
ALTER TABLE "JudgingCriterion" ADD CONSTRAINT "JudgingCriterion_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EventJudge" ADD CONSTRAINT "EventJudge_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EventJudge" ADD CONSTRAINT "EventJudge_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "JudgeScore" ADD CONSTRAINT "JudgeScore_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "JudgeScore" ADD CONSTRAINT "JudgeScore_judgeId_fkey" FOREIGN KEY ("judgeId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "JudgeScore" ADD CONSTRAINT "JudgeScore_criterionId_fkey" FOREIGN KEY ("criterionId") REFERENCES "JudgingCriterion"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EventJudging" ADD CONSTRAINT "EventJudging_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;
