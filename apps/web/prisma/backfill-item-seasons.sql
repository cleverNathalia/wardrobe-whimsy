-- Copies each clothing item's old single `season` into the `seasons` list.
-- "All seasons" becomes all four. Items that already have seasons are left
-- alone, so this is safe to run more than once.
--
-- Run from apps/web, after `npx prisma db push` has added the column:
--   npx prisma db execute --file prisma/backfill-item-seasons.sql --schema prisma/schema.prisma

UPDATE "clothing_items"
SET "seasons" = CASE
  WHEN "season" = 'All seasons' THEN ARRAY['Spring', 'Summer', 'Autumn', 'Winter']
  ELSE ARRAY["season"]
END
WHERE "season" IN ('Spring', 'Summer', 'Autumn', 'Winter', 'All seasons')
  AND cardinality("seasons") = 0;
