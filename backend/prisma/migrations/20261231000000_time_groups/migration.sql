-- Free-time groups: friends who agree to find events that suit everyone's class timetable. New tables only.
CREATE TABLE "TimeGroup" (
    "id" SERIAL NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "ownerId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TimeGroup_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "TimeGroup_code_key" ON "TimeGroup"("code");
CREATE TABLE "TimeGroupMember" (
    "id" SERIAL NOT NULL,
    "groupId" INTEGER NOT NULL,
    "userId" INTEGER NOT NULL,
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TimeGroupMember_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "TimeGroupMember_groupId_userId_key" ON "TimeGroupMember"("groupId", "userId");
CREATE INDEX "TimeGroupMember_userId_idx" ON "TimeGroupMember"("userId");
ALTER TABLE "TimeGroup" ADD CONSTRAINT "TimeGroup_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TimeGroupMember" ADD CONSTRAINT "TimeGroupMember_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "TimeGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TimeGroupMember" ADD CONSTRAINT "TimeGroupMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
