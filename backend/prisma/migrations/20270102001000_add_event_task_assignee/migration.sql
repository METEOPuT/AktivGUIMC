-- Existing tasks keep their history and start without an assignee.
ALTER TABLE "EventTask" ADD COLUMN "assigneeActivistId" UUID;

CREATE INDEX "EventTask_assigneeActivistId_idx" ON "EventTask"("assigneeActivistId");

ALTER TABLE "EventTask" ADD CONSTRAINT "EventTask_assigneeActivistId_fkey"
FOREIGN KEY ("assigneeActivistId") REFERENCES "Activist"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
