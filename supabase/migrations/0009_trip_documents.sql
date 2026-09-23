-- Documents that belong to the trip or a stay, not only to a hop.
--
-- Until now every document hung off a transit hop: an e-ticket, a boarding
-- pass. A passport, the Thailand arrival card, travel insurance and a hotel's
-- booking confirmation had nowhere to live. Now a document belongs to one of:
--
--   a hop   — hop_id set, as before
--   a stay  — stay_id set: the booking confirmation
--   the trip — neither set: passport, arrival card, insurance, licence
--
-- `traveller`, which already labels boarding passes, is what makes a passport
-- or a licence someone's.
--
-- Additive: existing documents are not touched.
--
-- Run this in the Supabase SQL editor. Uploading a passport, arrival card,
-- insurance, licence or booking fails until it's run.

alter table documents alter column hop_id drop not null;

-- Text, like hop_id, so a document can point at a stay before it's saved.
alter table documents add column if not exists stay_id text;

-- A name for what the file is, when the kind alone doesn't say it:
-- "Scooter rental agreement", not IMG_2031.jpg.
alter table documents add column if not exists label text;

-- The whole list at once: every new kind would otherwise cost a migration.
--
-- Drop the old kind check by what it checks, not by its name: if Postgres
-- named it anything but documents_kind_check, a by-name drop would miss it
-- silently and the old rule would go on rejecting every passport.
do $$
declare c text;
begin
  for c in
    select conname from pg_constraint
    where conrelid = 'documents'::regclass and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%kind%'
  loop
    execute format('alter table documents drop constraint %I', c);
  end loop;
end $$;

alter table documents add constraint documents_kind_check check (kind in (
  'eticket', 'boarding', 'ticket',
  'passport', 'visa', 'arrival', 'insurance', 'licence', 'booking', 'other'
));
