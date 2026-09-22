-- Saved places: somewhere you want to go, or something you want to do.
--
-- A save belongs to a place — `area`, which matches a stay's place name — and
-- never to a date. That is what lets the same list show on every day you are
-- there without being duplicated or pinned to one of them.
--
-- Run this in the Supabase SQL editor. Saving a place fails until it's run.

create table if not exists saved_places (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  trip_id       uuid not null references trips(id) on delete cascade,
  area          text not null,
  name          text not null,
  -- One of the eight, or null. The row's icon comes from this.
  category      text check (category in
                  ('food','cafe','bar','sights','museum','shopping','outdoors','activity')),
  -- Why you saved it. The field that still means something six weeks later.
  note          text,
  -- What Google knows, when it knows anything. A save with no location is
  -- still a save: an idea, an experience, a friend's tip with no address.
  place_id      text,
  address_latin text,
  lat           double precision,
  lng           double precision,
  -- When you went. Null means still to go.
  visited_at    timestamptz,
  created_at    timestamptz not null default now()
);

create index if not exists saved_places_trip_area_idx on saved_places (trip_id, area);

alter table saved_places enable row level security;

drop policy if exists "own saved places" on saved_places;
create policy "own saved places" on saved_places
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
