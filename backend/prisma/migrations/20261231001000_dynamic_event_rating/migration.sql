BEGIN;

-- На время перерасчёта предыдущий бекенд должен быть остановлен.
-- Существующие начисления считаются уже включёнными
-- в общий рейтинг активиста.

LOCK TABLE
    "Event",
    "EventParticipant",
    "Activist"
IN SHARE ROW EXCLUSIVE MODE;

WITH calculated AS (
    SELECT
        p."eventId",
        p."activistId",

        COALESCE(
            p."awardedPoints",
            0
        ) AS previous_points,

        ROUND(
            e."points"::numeric *
            CASE
                WHEN p."isAuthor"
                    THEN e."authorPercent"

                WHEN p."isDistinguished"
                    THEN e."activeOrgPercent"

                ELSE e."orgPercent"
            END / 100
        )::integer AS next_points

    FROM "EventParticipant" p

    JOIN "Event" e
        ON e."id" = p."eventId"

    WHERE e."status" <> 'CANCELLED'
),

changed AS (
    UPDATE "EventParticipant" p

    SET "awardedPoints" = c.next_points

    FROM calculated c

    WHERE
        p."eventId" = c."eventId"

        AND p."activistId" = c."activistId"

        AND p."awardedPoints"
            IS DISTINCT FROM c.next_points

    RETURNING
        p."activistId",

        c.next_points::bigint -
        c.previous_points::bigint AS delta
),

totals AS (
    SELECT
        "activistId",
        SUM(delta) AS delta

    FROM changed

    GROUP BY "activistId"
)

UPDATE "Activist" a

SET
    "rating" = (a."rating" + t.delta)::integer,

    "updatedAt" = CURRENT_TIMESTAMP

FROM totals t

WHERE
    a."id" = t."activistId"

    AND t.delta <> 0;

COMMIT;