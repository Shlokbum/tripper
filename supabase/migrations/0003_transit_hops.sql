-- Transit legs, stored as one row per hop.
--
-- A single crossing often takes several: a ferry to the mainland, then a van
-- onward. Each hop carries its own operator, reference and times.
--
-- leg_key identifies which pair of stays the hop belongs to; hop_order is its
-- position within that leg.
--
-- depart_time / arrive_time are text "HH:MM" — local wall-clock times, not
-- instants. Same reasoning as the date columns: no timezone conversion, ever.

alter table segments add column if not exists leg_key     text;
alter table segments add column if not exists hop_order   int;
alter table segments add column if not exists carrier     text;
alter table segments add column if not exists reference   text;
alter table segments add column if not exists from_point  text;
alter table segments add column if not exists to_point    text;
alter table segments add column if not exists depart_time text;
alter table segments add column if not exists arrive_time text;

create index if not exists segments_leg_idx on segments (trip_id, leg_key, hop_order);
