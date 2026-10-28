-- Tripper — cash spent on a trip
-- Run this in the Supabase SQL editor. Logging cash fails until it's run; the
-- rest of the app is unaffected.
--
-- Cash is what nobody remembers: card spends go into the group's
-- bill-splitting app on their own. A spend is logged in seconds and handed to
-- that app later, one expense per payer (docs/decisions/0006-cash.md).
--
-- Names, not ids: who paid and who it was for are the trip's traveller names,
-- as typed in the trip's details. Renaming a traveller carries their spends
-- (the app does it, as it carries saves when a place is renamed).

create table if not exists cash (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  trip_id     uuid not null references trips(id) on delete cascade,
  -- In the currency's units: 800 is ฿800.
  amount      numeric(12, 2) not null check (amount > 0),
  currency    text not null default '',
  what        text,
  -- A traveller's name, or '' on a trip with nobody named.
  paid_by     text not null default '',
  -- Null means everyone on the trip.
  for_whom    text[],
  at          timestamptz not null default now(),
  -- When it went into the bill-splitting app. Null means not yet.
  entered_at  timestamptz,
  created_at  timestamptz not null default now()
);

create index if not exists cash_trip_idx on cash (trip_id, at);

alter table cash enable row level security;

drop policy if exists "own cash" on cash;
create policy "own cash" on cash
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Like every table holding trip data: every insert, and every change or delete
-- with the whole old row, goes into history (migration 0010).
drop trigger if exists keep_history on cash;
drop trigger if exists keep_history_update on cash;
create trigger keep_history after insert or delete on cash
  for each row execute function keep_history();
create trigger keep_history_update after update on cash
  for each row when (old is distinct from new) execute function keep_history();
