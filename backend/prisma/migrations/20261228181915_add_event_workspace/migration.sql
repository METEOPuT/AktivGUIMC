-- CreateEnum
CREATE TYPE "EventTaskStatus" AS ENUM ('TODO', 'DONE', 'NOT_DONE');

-- AlterTable
ALTER TABLE "EventParticipant" ADD COLUMN     "eventRole" TEXT;

-- CreateTable
CREATE TABLE "EventTask" (
    "id" UUID NOT NULL,
    "eventId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "dueAt" TIMESTAMP(3),
    "status" "EventTaskStatus" NOT NULL DEFAULT 'TODO',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EventTask_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "EventTask_eventId_sortOrder_idx" ON "EventTask"("eventId", "sortOrder");

-- AddForeignKey
ALTER TABLE "EventTask" ADD CONSTRAINT "EventTask_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "Event"("id") ON DELETE CASCADE ON UPDATE CASCADE;
