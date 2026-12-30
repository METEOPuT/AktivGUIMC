ALTER TABLE "EventType" ADD COLUMN "defaultPoints" INTEGER NOT NULL DEFAULT 100,
ADD COLUMN "orgPercent" INTEGER NOT NULL DEFAULT 100,
ADD COLUMN "activeOrgPercent" INTEGER NOT NULL DEFAULT 100,
ADD COLUMN "authorPercent" INTEGER NOT NULL DEFAULT 100;

ALTER TABLE "Event" ADD COLUMN "orgPercent" INTEGER NOT NULL DEFAULT 100,
ADD COLUMN "activeOrgPercent" INTEGER NOT NULL DEFAULT 100,
ADD COLUMN "authorPercent" INTEGER NOT NULL DEFAULT 100,
ADD COLUMN "ratingFinalizedAt" TIMESTAMP(3);

-- Existing scores and participant flags are deliberately preserved.
INSERT INTO "Privilege" ("id", "key", "name")
VALUES (gen_random_uuid(), 'events.manage', 'Управление мероприятиями и рейтингом')
ON CONFLICT ("key") DO NOTHING;
