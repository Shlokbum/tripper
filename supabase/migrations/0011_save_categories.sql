-- Tripper — six categories for saved places, not eight
-- Run this in the Supabase SQL editor.
--
--   Café    → Food & drink   (key: food)
--   Museum  → Sights         (key: sights)
--   Bar     → Entertainment  (key: entertainment, new)
--
-- Food, Sights, Activity, Outdoors and Shopping keep their keys. Every row
-- moved is recorded in history (migration 0010), so this can be undone.
--
-- The app reads the old names as the new ones anyway (lib/saves.ts,
-- normalizeCategory), so nothing shows wrong before or after this runs. What
-- needs it is saving: the old check refuses "entertainment".

alter table saved_places drop constraint if exists saved_places_category_check;

update saved_places set category = case category
    when 'cafe'   then 'food'
    when 'museum' then 'sights'
    when 'bar'    then 'entertainment'
  end
where category in ('cafe', 'museum', 'bar');

alter table saved_places add constraint saved_places_category_check check (
  category in ('food', 'sights', 'entertainment', 'activity', 'outdoors', 'shopping'));
