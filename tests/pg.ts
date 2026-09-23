import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";

// A real Postgres (PGlite, in-process) with our migrations applied, on top of
// stand-ins for what Supabase provides: auth.users, auth.uid(), the storage
// schema, and the anon and authenticated roles with Supabase's default grants.

const SUPABASE_STANDINS = `
  create schema auth;
  create table auth.users (id uuid primary key);
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint,
                                allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
  create function storage.foldername(name text) returns text[] language sql immutable as
    $$ select string_to_array(name, '/') $$;
  create role anon;
  create role authenticated;
  grant usage on schema public to anon, authenticated;
  -- Supabase grants the app every new table and function by default.
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on functions to anon, authenticated;
`;

const DIR = join(__dirname, "..", "supabase", "migrations");

export const migrationFiles = () => readdirSync(DIR).filter((n) => n.endsWith(".sql")).sort();
export const migration = (file: string) => readFileSync(join(DIR, file), "utf8");

/** A database with every migration run, or only those before `upTo` (e.g. "0011"). */
export async function migrated(upTo?: string): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(SUPABASE_STANDINS);
  for (const f of migrationFiles()) {
    if (upTo && f >= upTo) break;
    await db.exec(migration(f));
  }
  return db;
}
