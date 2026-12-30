-- Добавляем новую связь с активистом.
ALTER TABLE "Department"
ADD COLUMN "leaderActivistId" UUID;

-- Переносим существующих руководителей.
UPDATE "Department" AS d
SET "leaderActivistId" = a."id"
FROM "Activist" AS a
WHERE a."userId" = d."leaderUserId";

-- Удаляем старую связь с User.
ALTER TABLE "Department"
DROP CONSTRAINT "Department_leaderUserId_fkey";

ALTER TABLE "Department"
DROP COLUMN "leaderUserId";

-- Создаём новую связь.
ALTER TABLE "Department"
ADD CONSTRAINT "Department_leaderActivistId_fkey"
FOREIGN KEY ("leaderActivistId")
REFERENCES "Activist"("id")
ON DELETE SET NULL
ON UPDATE CASCADE;

-- Переводим старые значения цветов в CSS-переменные.
UPDATE "Department"
SET "color" = '--' || "color" || '-500'
WHERE "color" IN (
  'blue',
  'red',
  'yellow',
  'orange',
  'coral',
  'scarlet',
  'pink',
  'magenta',
  'purple',
  'cyan',
  'turquoise',
  'mint',
  'green',
  'lime',
  'gray'
);

ALTER TABLE "Department"
ALTER COLUMN "color" SET DEFAULT '--blue-500';