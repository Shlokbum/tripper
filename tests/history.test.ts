import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

// Migration 0010 against a real Postgres (PGlite, in-process). Every migration
// runs in order on top of stand-ins for what Supabase provides — auth.users,
// auth.uid(), the storage schema, the anon and authenticated roles — so this
// is the schema the live database has, not a copy of it.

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

const USER = "00000000-0000-0000-0000-000000000001";
const TRIP = "10000000-0000-0000-0000-000000000001";
const PHUKET = "665ea60c-3fea-4d75-b7cb-276615f9e6d2";
const FERRY = "20000000-0000-0000-0000-000000000001";

let db: PGlite;

const one = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) =>
  (await db.query<T>(sql, params)).rows[0];
const all = async <T = Record<string, unknown>>(sql: string, params: unknown[] = []) =>
  (await db.query<T>(sql, params)).rows;
/** Transactions a moment apart, so their now() differ. */
const tick = () => new Promise((r) => setTimeout(r, 5));
const now = async () => (await one<{ t: string }>("select clock_timestamp()::text as t")).t;
const lastHistory = async () => (await one<{ id: number }>("select max(id)::int as id from history")).id;

async function seed() {
  await db.exec(`
    insert into auth.users values ('${USER}') on conflict do nothing;
    insert into trips (id, user_id, name, start_date, end_date)
      values ('${TRIP}', '${USER}', 'Thailand', '2026-09-25', '2026-10-04');
    insert into segments (id, trip_id, kind, sort_order, place_name, hotel_name, address_latin,
                          confirmation_code, phone, arrive_date, depart_date)
      values ('${PHUKET}', '${TRIP}', 'stay', 2, 'Phuket', 'Sea Breeze Hotel', '12 Beach Road, Patong',
              'AGD-1234', '+66 76 000 000', '2026-09-28', '2026-09-29');
    insert into segments (id, trip_id, kind, sort_order, leg_key, hop_order, mode, carrier, booking_ref, is_booked)
      values ('${FERRY}', '${TRIP}', 'transit', 1000, '9bb4ef6d>${PHUKET}', 0, 'Ferry', 'Lomprayah', 'LP-77', true);
    insert into documents (id, user_id, trip_id, stay_id, kind, path, file_name, mime, size)
      values ('30000000-0000-0000-0000-000000000001', '${USER}', '${TRIP}', '${PHUKET}', 'booking',
              '${USER}/booking', 'agoda.pdf', 'application/pdf', 1000);
    insert into saved_places (id, user_id, trip_id, area, name)
      values ('40000000-0000-0000-0000-000000000001', '${USER}', '${TRIP}', 'Phuket', 'Big Buddha');
  `);
}

const stay = () => one("select * from segments where id = $1", [PHUKET]);

beforeAll(async () => {
  db = new PGlite();
  await db.exec(SUPABASE_STANDINS);
  const dir = join(__dirname, "..", "supabase", "migrations");
  for (const f of readdirSync(dir).filter((n) => n.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(join(dir, f), "utf8"));
  }
  await seed();
});

describe("what the database records", () => {
  it("records each row created, and only that it was", async () => {
    const rows = await all<{ table_name: string; op: string; old: unknown }>(
      "select table_name, op, old from history where trip_id = $1 order by id", [TRIP]);
    expect(rows.map((r) => r.table_name)).toEqual(["trips", "segments", "segments", "documents", "saved_places"]);
    expect(rows.every((r) => r.op === "insert" && r.old === null)).toBe(true);
  });

  // Every save sends the whole trip. Unchanged rows must leave no trace, or
  // the history fills with copies of the same stay.
  it("records nothing when a save sends a row that hasn't changed", async () => {
    const before = await lastHistory();
    await db.exec(`insert into segments (id, trip_id, kind, sort_order, place_name, hotel_name, address_latin,
                                         confirmation_code, phone, arrive_date, depart_date)
                   select id, trip_id, kind, sort_order, place_name, hotel_name, address_latin,
                          confirmation_code, phone, arrive_date, depart_date from segments where id = '${PHUKET}'
                   on conflict (id) do update set place_name = excluded.place_name, hotel_name = excluded.hotel_name`);
    expect(await lastHistory()).toBe(before);
  });

  it("keeps the whole row as it was before a change", async () => {
    await db.exec(`update segments set hotel_name = 'Wrong Hotel' where id = '${PHUKET}'`);
    const h = await one<{ op: string; old: Record<string, unknown> }>(
      "select op, old from history where row_id = $1 order by id desc limit 1", [PHUKET]);
    expect(h.op).toBe("update");
    expect(h.old.hotel_name).toBe("Sea Breeze Hotel");
    expect(h.old.confirmation_code).toBe("AGD-1234");
  });
});

describe("bringing one thing back", () => {
  // The Phuket stay, deleted by the Delete button that sat where Cancel did.
  // Recovered by hand, it lost its hotel, address and booking reference.
  it("brings a deleted stay back with every field", async () => {
    await db.exec(`update segments set hotel_name = 'Sea Breeze Hotel' where id = '${PHUKET}'`);
    const whole = await stay();
    await db.exec(`delete from segments where id = '${PHUKET}'`);
    expect(await stay()).toBeUndefined();

    const entry = await lastHistory();
    await db.query("select restore_row($1)", [entry]);
    expect(await stay()).toEqual(whole);
  });

  it("puts a changed row back as it was", async () => {
    await db.exec(`update segments set confirmation_code = null, phone = null where id = '${PHUKET}'`);
    await db.query("select restore_row($1)", [await lastHistory()]);
    expect(await stay()).toMatchObject({ confirmation_code: "AGD-1234", phone: "+66 76 000 000" });
  });

  it("records the restore too, so it can be undone", async () => {
    await db.exec(`delete from saved_places where name = 'Big Buddha'`);
    await db.query("select restore_row($1)", [await lastHistory()]);
    const h = await one<{ op: string; table_name: string }>("select op, table_name from history order by id desc limit 1");
    expect(h).toEqual({ op: "insert", table_name: "saved_places" });
  });

  it("refuses an entry that records a creation, and says what to do instead", async () => {
    const created = await one<{ id: number }>("select id::int from history where op = 'insert' order by id limit 1");
    await expect(db.query("select restore_row($1)", [created.id])).rejects.toThrow(/being created/);
  });
});

describe("putting the whole trip back", () => {
  // The prune bug: a trip loaded without its stays, then saved, deletes every
  // stay and hop on the server. Rewind to before it.
  it("undoes a save that wiped every stay and hop", async () => {
    await tick();
    const before = await now();
    const snapshot = await all("select * from segments where trip_id = $1 order by id", [TRIP]);
    await tick();
    await db.exec(`delete from segments where trip_id = '${TRIP}'`);
    expect(await all("select id from segments where trip_id = $1", [TRIP])).toEqual([]);

    await db.query("select * from rewind_trip($1, $2)", [TRIP, before]);
    expect(await all("select * from segments where trip_id = $1 order by id", [TRIP])).toEqual(snapshot);
  });

  it("removes what was created after the moment it rewinds to", async () => {
    await tick();
    const before = await now();
    await tick();
    await db.exec(`insert into segments (id, trip_id, kind, place_name, arrive_date, depart_date)
                   values ('50000000-0000-0000-0000-000000000001', '${TRIP}', 'stay', 'Nowhere', '2026-10-01', '2026-10-02')`);
    await db.exec(`update segments set hotel_name = 'Changed' where id = '${PHUKET}'`);

    const done = await all<{ action: string; table_name: string }>(
      "select * from rewind_trip($1, $2)", [TRIP, before]);
    expect(done.map((d) => d.action).sort()).toEqual(["removed", "restored"]);
    expect(await one("select id from segments where place_name = 'Nowhere'")).toBeUndefined();
    expect((await stay())?.hotel_name).toBe("Sea Breeze Hotel");
  });

  // Trips cascade to everything under them. A history that cascaded too would
  // vanish with the very trip it's meant to bring back.
  it("brings back a deleted trip with everything under it", async () => {
    await tick();
    const before = await now();
    const counts = async () => one<Record<string, number>>(`select
      (select count(*)::int from trips where id = '${TRIP}') as trips,
      (select count(*)::int from segments where trip_id = '${TRIP}') as segments,
      (select count(*)::int from documents where trip_id = '${TRIP}') as documents,
      (select count(*)::int from saved_places where trip_id = '${TRIP}') as saved_places`);
    const was = await counts();
    await tick();
    await db.exec(`delete from trips where id = '${TRIP}'`);
    expect(await counts()).toEqual({ trips: 0, segments: 0, documents: 0, saved_places: 0 });
    expect((await one<{ n: number }>("select count(*)::int as n from history where trip_id = $1", [TRIP])).n)
      .toBeGreaterThan(0);

    await db.query("select * from rewind_trip($1, $2)", [TRIP, before]);
    expect(await counts()).toEqual(was);
    expect((await stay())?.confirmation_code).toBe("AGD-1234");
  });
});

describe("sealed from the app", () => {
  // The app's connection is the one a bug would use. It must not be able to
  // read the history, write it, empty it, or run a restore.
  it("won't let the app read, write or empty the history", async () => {
    await db.exec("set role authenticated");
    try {
      await expect(db.query("select * from history")).rejects.toThrow(/permission denied/);
      await expect(db.query("delete from history")).rejects.toThrow(/permission denied/);
      await expect(db.query(
        "insert into history (table_name, op, row_id) values ('trips', 'delete', 'x')")).rejects.toThrow(/permission denied/);
    } finally {
      await db.exec("reset role");
    }
  });

  it("won't let the app run a restore or a rewind", async () => {
    await db.exec("set role authenticated");
    try {
      await expect(db.query("select restore_row(1)")).rejects.toThrow(/permission denied/);
      await expect(db.query("select * from rewind_trip($1, now())", [TRIP])).rejects.toThrow(/permission denied/);
    } finally {
      await db.exec("reset role");
    }
  });

  // The app deletes through its own connection; the trigger still has to
  // record it, though that connection can't touch the history table.
  it("still records a deletion the app makes", async () => {
    await db.exec(`grant all on all tables in schema public to authenticated;
                   revoke all on history from authenticated;`);
    const before = await lastHistory();
    await db.exec(`set role authenticated; set request.uid = '${USER}';`);
    try {
      await db.exec(`delete from saved_places where name = 'Big Buddha'`);
    } finally {
      await db.exec("reset role; reset request.uid;");
    }
    const h = await one<{ op: string; old: Record<string, unknown> }>(
      "select op, old from history where id > $1 order by id desc limit 1", [before]);
    expect(h.op).toBe("delete");
    expect(h.old.name).toBe("Big Buddha");
  });

  it("can be run twice without harm", async () => {
    const f = readFileSync(join(__dirname, "..", "supabase", "migrations", "0010_history.sql"), "utf8");
    const n = await lastHistory();
    await db.exec(f);
    expect(await lastHistory()).toBe(n);
  });
});
