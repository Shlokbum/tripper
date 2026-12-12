-- The demo trip, exported from the real one. Read-only: it changes nothing.
--
-- Run it in the Supabase SQL editor, copy the one cell it returns, and save it
-- as private/demo-export.json (gitignored). Then:  node scripts/demo-trip.mjs
--
-- It selects only what the demo may show. Never here, by design: documents,
-- cash, booking references, confirmation codes, manage-booking links, seats,
-- phone numbers, gates, travellers' names (only how many), user ids.
-- Notes and addresses come out for the owner to read; the script lists them.

with t as (
  select * from trips order by created_at desc limit 1
)
select jsonb_pretty(jsonb_build_object(
  'trip', (
    select jsonb_build_object(
      'name', name, 'country_code', country_code,
      'start_date', start_date, 'end_date', end_date,
      'timezone', timezone, 'origin_city', origin_city,
      'travellers', cardinality(travellers)
    ) from t
  ),
  'segments', (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', s.id, 'kind', s.kind, 'sort_order', s.sort_order,
      -- a stay
      'place_name', s.place_name, 'hotel_name', s.hotel_name,
      'hotel_place_id', s.hotel_place_id, 'lat', s.lat, 'lng', s.lng,
      'address_latin', s.address_latin, 'address_local', s.address_local,
      'arrive_date', s.arrive_date, 'depart_date', s.depart_date,
      -- a hop
      'leg_key', s.leg_key, 'hop_order', s.hop_order, 'mode', s.mode,
      'is_booked', s.is_booked, 'carrier', s.carrier, 'reference', s.reference,
      'from_point', s.from_point, 'to_point', s.to_point,
      'depart_time', s.depart_time, 'arrive_time', s.arrive_time,
      'from_terminal', s.from_terminal, 'to_terminal', s.to_terminal,
      'baggage', s.baggage,
      -- either; read before publishing
      'notes', s.notes
    ) order by s.sort_order, s.hop_order), '[]'::jsonb)
    from segments s where s.trip_id = (select id from t)
  ),
  'saves', (
    select coalesce(jsonb_agg(jsonb_build_object(
      'area', p.area, 'name', p.name, 'category', p.category, 'note', p.note,
      'place_id', p.place_id, 'address_latin', p.address_latin,
      'lat', p.lat, 'lng', p.lng, 'hours', p.hours, 'visited_at', p.visited_at
    ) order by p.area, p.created_at), '[]'::jsonb)
    from saved_places p where p.trip_id = (select id from t)
  )
)) as demo;
