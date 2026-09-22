-- The ticket screen: more about each hop, who's travelling, and the files that
-- prove it — e-tickets and boarding passes.
--
-- Run this in the Supabase SQL editor. The app fails to save until it's run.

-- Who is on the trip, so each boarding pass can be labelled with a name.
alter table trips add column if not exists travellers text[] not null default '{}';

-- What you need at the airport or pier, beyond the flight number and PNR.
alter table segments add column if not exists from_terminal  text;
alter table segments add column if not exists to_terminal    text;
alter table segments add column if not exists gate           text;
alter table segments add column if not exists seat           text;
alter table segments add column if not exists baggage        text;
alter table segments add column if not exists manage_url     text;
alter table segments add column if not exists operator_phone text;

-- One row per uploaded file. The file itself lives in the private `documents`
-- storage bucket at `<user id>/<document id>`; this row says what it is.
--
-- hop_id is the id of the transit hop (a segments row), kept as text so a
-- document can be attached before its hop has been saved.
create table if not exists documents (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  trip_id     uuid not null references trips(id) on delete cascade,
  hop_id      text not null,
  kind        text not null check (kind in ('eticket', 'boarding', 'ticket')),
  traveller   text,
  path        text not null,
  file_name   text not null,
  mime        text not null,
  size        int  not null,
  created_at  timestamptz not null default now()
);

create index if not exists documents_trip_idx on documents (trip_id, hop_id);

alter table documents enable row level security;

drop policy if exists "own documents" on documents;
create policy "own documents" on documents
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- The bucket is private: files are fetched with the signed-in user's session,
-- never through a public URL. E-tickets carry names and PNRs.
insert into storage.buckets (id, name, public, file_size_limit)
values ('documents', 'documents', false, 10485760)
on conflict (id) do update set public = false, file_size_limit = 10485760;

-- Each user reads and writes only the folder named after their own id.
drop policy if exists "own document files: read" on storage.objects;
create policy "own document files: read" on storage.objects
  for select using (bucket_id = 'documents' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "own document files: write" on storage.objects;
create policy "own document files: write" on storage.objects
  for insert with check (bucket_id = 'documents' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "own document files: delete" on storage.objects;
create policy "own document files: delete" on storage.objects
  for delete using (bucket_id = 'documents' and (storage.foldername(name))[1] = auth.uid()::text);
