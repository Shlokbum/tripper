-- Tripper — the database keeps its own history
-- Run this in the Supabase SQL editor.
--
-- Every row of a trip that's created, changed or deleted is recorded here,
-- with the whole row as it was before. A trigger does it, inside Postgres, so
-- it catches every change whatever made it: a wrong tap, a bug in the app,
-- a slip in this editor, deleting the whole trip.
--
-- The Phuket stay was recovered by hand from ids that happened to survive, and
-- its hotel, address and booking reference were lost. With this, it comes
-- back whole:
--
--   restore_row(history_id)          one row, as it was before that entry
--   rewind_trip(trip_id, timestamp)  the whole trip, as it was at that moment
--
-- Both run from this editor only. To see what changed, most recent first:
--
--   select id, at, table_name, op,
--          coalesce(old->>'place_name', old->>'name', old->>'label',
--                   old->>'carrier', old->>'mode', old->>'kind') as what
--   from history order by id desc limit 50;
--
-- Don't wrap history in a view: a view runs as its owner and would hand it to
-- the app's API, row security and all.

create table if not exists history (
  id         bigint generated always as identity primary key,
  at         timestamptz not null default now(),
  table_name text not null,
  op         text not null check (op in ('insert', 'update', 'delete')),
  row_id     text not null,
  -- Deliberately no foreign key. Trips cascade to everything under them; a
  -- history that cascaded too would vanish with the trip it's meant to restore.
  trip_id    uuid,
  -- The row before the change. Null for an insert: only that it happened,
  -- which is what lets a rewind remove what didn't exist yet.
  old        jsonb
);

create index if not exists history_trip_idx on history (trip_id, at, id);
create index if not exists history_row_idx on history (table_name, row_id, id);

-- Sealed from the app. Row security on and no policies, and no grants: the
-- app's connection can't read it, write it or empty it, so even a badly broken
-- app can't damage the backup. Only the trigger writes and only this editor reads.
alter table history enable row level security;
revoke all on history from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on history from anon';
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'revoke all on history from authenticated';
  end if;
end $$;

-- Runs as the table's owner, so it can write where the app can't.
create or replace function keep_history() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  r jsonb;
begin
  if tg_op = 'INSERT' then
    r := to_jsonb(new);
    insert into history (table_name, op, row_id, trip_id)
    values (tg_table_name, 'insert', r->>'id',
            (case when tg_table_name = 'trips' then r->>'id' else r->>'trip_id' end)::uuid);
    return new;
  end if;

  r := to_jsonb(old);
  insert into history (table_name, op, row_id, trip_id, old)
  values (tg_table_name, lower(tg_op), r->>'id',
          (case when tg_table_name = 'trips' then r->>'id' else r->>'trip_id' end)::uuid, r);
  return coalesce(new, old);
end $$;

-- Every save sends the whole trip, unchanged rows included. Only a row that
-- actually changed is recorded, or history fills with copies of the same stay.
do $$
declare t text;
begin
  foreach t in array array['trips', 'segments', 'documents', 'saved_places'] loop
    execute format('drop trigger if exists keep_history on %I', t);
    execute format('drop trigger if exists keep_history_update on %I', t);
    execute format('create trigger keep_history after insert or delete on %I
                    for each row execute function keep_history()', t);
    execute format('create trigger keep_history_update after update on %I
                    for each row when (old is distinct from new) execute function keep_history()', t);
  end loop;
end $$;

-- One row back as it was before a history entry: brought back if it's gone,
-- put back if it's changed. Not a delete-then-insert — deleting a trip would
-- cascade to everything under it. The restore is recorded too, so it can be
-- undone the same way.
create or replace function restore_row(history_id bigint) returns text
language plpgsql set search_path = public as $$
declare
  h    history;
  cols text;
  vals text;
begin
  select * into h from history where id = history_id;
  if not found then
    raise exception 'No history entry %', history_id;
  end if;
  if h.old is null then
    raise exception 'Entry % records a row being created: there is no earlier version. To undo it, delete row % from %.',
      history_id, h.row_id, h.table_name;
  end if;

  select string_agg(format('%I', attname), ', ' order by attnum),
         string_agg(format('excluded.%I', attname), ', ' order by attnum)
    into cols, vals
  from pg_attribute
  where attrelid = h.table_name::regclass and attnum > 0 and not attisdropped and attname <> 'id';

  execute format(
    'insert into %1$I select * from jsonb_populate_record(null::%1$I, $1)
     on conflict (id) do update set (%2$s) = row(%3$s)',
    h.table_name, cols, vals) using h.old;

  return format('%s %s restored as it was before %s', h.table_name, h.row_id, h.at);
end $$;

-- The whole trip as it was at a moment. For each row touched since, the
-- first thing that happened to it says what it was then: created since, so
-- remove it; changed or deleted since, so put its earlier version back.
-- Parents are restored before their children and removed after them.
create or replace function rewind_trip(p_trip uuid, p_to timestamptz)
returns table (table_name text, row_id text, action text)
language plpgsql set search_path = public as $$
declare
  f record;
begin
  -- Settled before anything changes: the rewind writes history of its own.
  create temp table if not exists rewind_firsts (id bigint, table_name text, row_id text, op text) on commit drop;
  truncate rewind_firsts;
  insert into rewind_firsts
  select distinct on (h.table_name, h.row_id) h.id, h.table_name, h.row_id, h.op
  from history h
  where h.trip_id = p_trip and h.at > p_to
  order by h.table_name, h.row_id, h.at, h.id;

  for f in select * from rewind_firsts where op <> 'insert'
           order by (rewind_firsts.table_name <> 'trips'), id loop
    perform restore_row(f.id);
    table_name := f.table_name; row_id := f.row_id; action := 'restored';
    return next;
  end loop;

  for f in select * from rewind_firsts where op = 'insert'
           order by (rewind_firsts.table_name = 'trips'), id loop
    execute format('delete from %I where id::text = $1', f.table_name) using f.row_id;
    table_name := f.table_name; row_id := f.row_id; action := 'removed';
    return next;
  end loop;
end $$;

-- Editor only. Supabase would otherwise offer both to the app as RPC calls.
revoke all on function restore_row(bigint) from public;
revoke all on function rewind_trip(uuid, timestamptz) from public;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on function restore_row(bigint) from anon';
    execute 'revoke all on function rewind_trip(uuid, timestamptz) from anon';
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'revoke all on function restore_row(bigint) from authenticated';
    execute 'revoke all on function rewind_trip(uuid, timestamptz) from authenticated';
  end if;
end $$;
