-- Live polls during an event. New tables only.
CREATE TABLE "EventPoll" (
    "id" SERIAL NOT NULL,
    "eventId" INTEGER NOT NULL,
    "question" TEXT NOT NULL,
    "options" TEXT[],
    "open" BOOLEAN NOT NULL DEFAULT true,
    "authorName" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedAt" TIMESTAMP(3),
    CONSTRAINT "EventPoll_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "EventPoll_eventId_createdAt_idx" ON "EventPoll"("eventId", "createdAt");
ALTER TABLE "EventPoll" ADD CONSTRAINT "EventPoll_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "EventPollVote" (
    "id" SERIAL NOT NULL,
    "pollId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "choice" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EventPollVote_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "EventPollVote_pollId_userId_key" ON "EventPollVote"("pollId", "userId");
ALTER TABLE "EventPollVote" ADD CONSTRAINT "EventPollVote_pollId_fkey" FOREIGN KEY ("pollId") REFERENCES "EventPoll"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "EventPollVote" ADD CONSTRAINT "EventPollVote_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
