-- Tripper — initial schema
-- Run this in the Supabase SQL editor.
--
-- Note on types: arrive_date, depart_date, travel_date, start_date and end_date
-- are `date`, not `timestamptz`. These are calendar dates, not instants — a stay
-- starting "26 September" means that date locally regardless of where the phone
-- is. Storing them as timestamps reintroduces the UTC-rollback class of bug.

create table if not exists trips (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  name         text not null,
  country_code text not null default 'TH',
  start_date   date not null,
  end_date     date not null,
  timezone     text not null default 'Asia/Bangkok',
  created_at   timestamptz not null default now()
);

create table if not exists segments (
  id           uuid primary key default gen_random_uuid(),
  trip_id      uuid not null references trips(id) on delete cascade,
  kind         text not null check (kind in ('stay', 'transit')),
  sort_order   int  not null default 0,

  -- stay
  place_name        text,
  hotel_name        text,
  hotel_place_id    text,
  lat               double precision,
  lng               double precision,
  address_latin     text,
  address_local     text,
  confirmation_code text,
  arrive_date       date,
  depart_date       date,

  -- transit
  from_place   text,
  to_place     text,
  travel_date  date,
  mode         text check (mode is null or mode in ('Flight','Ferry','Van','Train','Bus','Taxi')),
  is_booked    boolean not null default false,

  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists segments_trip_idx on segments (trip_id, sort_order);

alter table trips    enable row level security;
alter table segments enable row level security;

drop policy if exists "own trips" on trips;
create policy "own trips" on trips
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "own segments" on segments;
create policy "own segments" on segments
  for all using (exists (select 1 from trips t where t.id = segments.trip_id and t.user_id = auth.uid()))
  with check   (exists (select 1 from trips t where t.id = segments.trip_id and t.user_id = auth.uid()));
