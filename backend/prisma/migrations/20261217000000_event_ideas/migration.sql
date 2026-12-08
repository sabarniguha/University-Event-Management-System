-- Event ideas board: students suggest events and vote; organisers pick them up. New tables only.
CREATE TABLE "EventIdea" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "category" TEXT,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "responseNote" TEXT,
    "respondedById" INTEGER,
    "eventId" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EventIdea_pkey" PRIMARY KEY ("id")
);
CREATE TABLE "EventIdeaVote" (
    "id" SERIAL NOT NULL,
    "ideaId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EventIdeaVote_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "EventIdea_status_createdAt_idx" ON "EventIdea"("status", "createdAt");
CREATE INDEX "EventIdea_userId_idx" ON "EventIdea"("userId");
CREATE UNIQUE INDEX "EventIdeaVote_ideaId_userId_key" ON "EventIdeaVote"("ideaId", "userId");
ALTER TABLE "EventIdea" ADD CONSTRAINT "EventIdea_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EventIdea" ADD CONSTRAINT "EventIdea_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "EventIdeaVote" ADD CONSTRAINT "EventIdeaVote_ideaId_fkey" FOREIGN KEY ("ideaId") REFERENCES "EventIdea"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EventIdeaVote" ADD CONSTRAINT "EventIdeaVote_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
