-- Tripper — opening hours on saved places
-- Run this in the Supabase SQL editor.
--
-- Google's regular weekly hours for a save, as {"periods": [{"open": {"day",
-- "hour", "minute"}, "close": {...}}]}, day 0 being Sunday, on the place's
-- own clock. Null means never asked; an empty list means Google had none, so
-- the app doesn't ask again.
--
-- The app keeps working before this runs: a save that can't write hours is
-- saved without them, and the top bar asks for this migration. History
-- (migration 0010) already watches this table, so nothing else is needed.

alter table saved_places add column if not exists hours jsonb;
