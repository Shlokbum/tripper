// Storage behind one interface, with two implementations.
//
// Supabase is the real one. The local implementation exists so the app is fully
// usable before any keys are configured. The copy kept on the phone for when
// there's no signal is lib/offline.ts.
//
// A read that fails throws; it never comes back empty. An empty answer means
// "you have no trip", and the app acts on that — it shows the welcome screen,
// and a trip saved on top of an empty load prunes every stay.

import { getSupabase, isSupabaseConfigured } from "./supabase";
import type { LegFills } from "./chain";
import { docCache } from "./docCache";
import { normalizeCash } from "./cash";
import { normalizeSave } from "./saves";
import type { CashSpend, DocKind, Hop, SavedPlace, Stay, Trip, TripDoc } from "./types";

export interface TripState {
  trip: Trip | null;
  stays: Stay[];
  legFills: LegFills;
}

export interface NewDoc {
  tripId: string;
  /** Set for a hop's document; set neither for the trip's own. */
  hopId?: string;
  /** Set for a stay's booking confirmation. */
  stayId?: string;
  kind: DocKind;
  traveller?: string;
  label?: string;
  file: File;
}

export interface Store {
  readonly backend: "supabase" | "local";
  load(): Promise<TripState>;
  save(state: TripState): Promise<void>;
  clear(): Promise<void>;
  /** Set when the database is behind the app: the named migration hasn't been run. */
  pendingMigration: string | null;

  listDocs(tripId: string): Promise<TripDoc[]>;
  addDoc(d: NewDoc): Promise<TripDoc>;
  removeDoc(doc: TripDoc): Promise<void>;
  /** The file, from the phone if it's there, otherwise fetched and kept. */
  docBlob(doc: TripDoc): Promise<Blob>;

  listSaves(tripId: string): Promise<SavedPlace[]>;
  /** Insert or update — the add form and the edit form are the same screen. */
  putSave(save: SavedPlace): Promise<SavedPlace>;
  /** Every one at once: what the phone holds, sent when signal comes back. */
  putSaves(saves: SavedPlace[]): Promise<void>;
  removeSave(save: SavedPlace): Promise<void>;
  /** A stay's place was renamed; its saves follow it. Returns how many moved. */
  renameArea(tripId: string, from: string, to: string): Promise<number>;

  listCash(tripId: string): Promise<CashSpend[]>;
  /** Every spend given, inserted or updated. One, or what the phone held without signal. */
  putCash(spends: CashSpend[]): Promise<void>;
  removeCash(spend: CashSpend): Promise<void>;
}

/** Big enough for any e-ticket PDF or screenshot; the bucket enforces it too. */
export const MAX_DOC_BYTES = 10 * 1024 * 1024;

function checkFile(file: File) {
  if (file.size > MAX_DOC_BYTES) throw new Error("That file is over 10 MB");
  const ok = file.type.startsWith("image/") || file.type === "application/pdf";
  if (!ok) throw new Error("Use a PDF or an image — a screenshot works");
}

const EMPTY: TripState = { trip: null, stays: [], legFills: {} };
const LOCAL_KEY = "tripper.state.v1";

/**
 * Bring stored legs up to the current shape.
 *
 * Before multi-hop transit, a leg held one object — { mode, isBooked }. It now
 * holds a list of hops. Anything already saved is in the old shape, and calling
 * a list method on it throws at render time, so normalise on the way in.
 */
export function normalizeLegFills(raw: unknown): LegFills {
  if (!raw || typeof raw !== "object") return {};
  const out: LegFills = {};

  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (Array.isArray(value)) {
      const hops = value
        .filter((h): h is Record<string, unknown> => Boolean(h) && typeof h === "object")
        .map((h) => ({
          ...(h as unknown as Hop),
          id: typeof h.id === "string" ? h.id : newId(),
          isBooked: h.isBooked === true,
        }));
      if (hops.length) out[key] = hops;
      continue;
    }

    // The old single-object shape.
    if (value && typeof value === "object") {
      const legacy = value as { mode?: unknown; isBooked?: unknown };
      if (typeof legacy.mode === "string") {
        out[key] = [{ id: newId(), mode: legacy.mode as Hop["mode"], isBooked: legacy.isBooked === true }];
      }
    }
  }

  return out;
}

const LOCAL_DOCS_KEY = "tripper.docs.v1";
const LOCAL_SAVES_KEY = "tripper.saves.v1";
const LOCAL_CASH_KEY = "tripper.cash.v1";

class LocalStore implements Store {
  readonly backend = "local" as const;
  pendingMigration: string | null = null;

  private readDocs(): TripDoc[] {
    try {
      const raw = window.localStorage.getItem(LOCAL_DOCS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  private writeDocs(docs: TripDoc[]) {
    window.localStorage.setItem(LOCAL_DOCS_KEY, JSON.stringify(docs));
  }

  async listDocs(tripId: string): Promise<TripDoc[]> {
    if (typeof window === "undefined") return [];
    return this.readDocs().filter((d) => d.tripId === tripId);
  }

  async addDoc(d: NewDoc): Promise<TripDoc> {
    checkFile(d.file);
    const id = newId();
    const doc: TripDoc = {
      id, tripId: d.tripId, hopId: d.hopId, stayId: d.stayId, label: d.label,
      kind: d.kind, traveller: d.traveller,
      path: `local/${id}`, fileName: d.file.name, mime: d.file.type, size: d.file.size,
      createdAt: new Date().toISOString(),
    };
    // On this device only, the file lives in the cache — there's nowhere else.
    const stored = await docCache.put(id, d.file);
    if (stored === undefined) throw new Error("This browser won't store files");
    this.writeDocs([...this.readDocs(), doc]);
    return doc;
  }

  async removeDoc(doc: TripDoc): Promise<void> {
    this.writeDocs(this.readDocs().filter((d) => d.id !== doc.id));
    await docCache.del(doc.id);
  }

  async docBlob(doc: TripDoc): Promise<Blob> {
    const blob = await docCache.get(doc.id);
    if (!blob) throw new Error("File not found on this device");
    return blob;
  }

  private readSaves(): SavedPlace[] {
    try {
      const raw = window.localStorage.getItem(LOCAL_SAVES_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.map(normalizeSave) : [];
    } catch {
      return [];
    }
  }

  private writeSaves(saves: SavedPlace[]) {
    try {
      window.localStorage.setItem(LOCAL_SAVES_KEY, JSON.stringify(saves));
    } catch {
      /* private mode or quota */
    }
  }

  async listSaves(tripId: string): Promise<SavedPlace[]> {
    if (typeof window === "undefined") return [];
    return this.readSaves().filter((s) => s.tripId === tripId);
  }

  async putSave(save: SavedPlace): Promise<SavedPlace> {
    if (typeof window === "undefined") return save;
    const all = this.readSaves();
    const i = all.findIndex((s) => s.id === save.id);
    if (i >= 0) all[i] = save; else all.push(save);
    this.writeSaves(all);
    return save;
  }

  async putSaves(saves: SavedPlace[]): Promise<void> {
    for (const s of saves) await this.putSave(s);
  }

  async removeSave(save: SavedPlace): Promise<void> {
    if (typeof window === "undefined") return;
    this.writeSaves(this.readSaves().filter((s) => s.id !== save.id));
  }

  async renameArea(tripId: string, from: string, to: string): Promise<number> {
    if (typeof window === "undefined") return 0;
    const want = from.trim().toLowerCase();
    let moved = 0;
    const all = this.readSaves().map((s) => {
      if (s.tripId !== tripId || s.area.trim().toLowerCase() !== want) return s;
      moved++;
      return { ...s, area: to };
    });
    if (moved) this.writeSaves(all);
    return moved;
  }

  private readCash(): CashSpend[] {
    try {
      const raw = window.localStorage.getItem(LOCAL_CASH_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.map(normalizeCash).filter((c): c is CashSpend => c !== null) : [];
    } catch {
      return [];
    }
  }

  private writeCash(spends: CashSpend[]) {
    try {
      window.localStorage.setItem(LOCAL_CASH_KEY, JSON.stringify(spends));
    } catch {
      /* private mode or quota */
    }
  }

  async listCash(tripId: string): Promise<CashSpend[]> {
    if (typeof window === "undefined") return [];
    return this.readCash().filter((c) => c.tripId === tripId);
  }

  async putCash(spends: CashSpend[]): Promise<void> {
    if (typeof window === "undefined" || !spends.length) return;
    const all = this.readCash();
    for (const c of spends) {
      const i = all.findIndex((x) => x.id === c.id);
      if (i >= 0) all[i] = c; else all.push(c);
    }
    this.writeCash(all);
  }

  async removeCash(spend: CashSpend): Promise<void> {
    if (typeof window === "undefined") return;
    this.writeCash(this.readCash().filter((c) => c.id !== spend.id));
  }

  async load(): Promise<TripState> {
    if (typeof window === "undefined") return EMPTY;
    try {
      const raw = window.localStorage.getItem(LOCAL_KEY);
      if (!raw) return EMPTY;
      const parsed = JSON.parse(raw) as Partial<TripState>;
      return {
        trip: parsed.trip ?? null,
        stays: Array.isArray(parsed.stays) ? parsed.stays : [],
        legFills: normalizeLegFills(parsed.legFills),
      };
    } catch {
      return EMPTY;
    }
  }

  async save(state: TripState): Promise<void> {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(LOCAL_KEY, JSON.stringify(state));
    } catch {
      /* private mode or quota — the UI keeps working, it just won't persist */
    }
  }

  async clear(): Promise<void> {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.removeItem(LOCAL_KEY);
    } catch {
      /* ignore */
    }
  }
}

interface SegmentRow {
  id: string;
  trip_id: string;
  kind: string;
  sort_order: number;
  place_name: string | null;
  hotel_name: string | null;
  hotel_place_id: string | null;
  lat: number | null;
  lng: number | null;
  address_latin: string | null;
  address_local: string | null;
  confirmation_code: string | null;
  phone: string | null;
  notes: string | null;
  arrive_date: string | null;
  depart_date: string | null;
  from_place: string | null;
  to_place: string | null;
  travel_date: string | null;
  mode: string | null;
  is_booked: boolean | null;
  leg_key: string | null;
  hop_order: number | null;
  carrier: string | null;
  reference: string | null;
  booking_ref: string | null;
  from_point: string | null;
  to_point: string | null;
  depart_time: string | null;
  arrive_time: string | null;
  from_terminal?: string | null;
  to_terminal?: string | null;
  gate?: string | null;
  seat?: string | null;
  baggage?: string | null;
  manage_url?: string | null;
  operator_phone?: string | null;
}

interface DocRow {
  id: string;
  trip_id: string;
  hop_id: string | null;
  /** Migration 0009 — absent on a database that hasn't run it. */
  stay_id?: string | null;
  label?: string | null;
  kind: DocKind;
  traveller: string | null;
  path: string;
  file_name: string;
  mime: string;
  size: number;
  created_at: string;
}

const toDoc = (r: DocRow): TripDoc => ({
  id: r.id, tripId: r.trip_id, hopId: r.hop_id ?? undefined,
  stayId: r.stay_id ?? undefined, label: r.label ?? undefined, kind: r.kind,
  traveller: r.traveller ?? undefined, path: r.path, fileName: r.file_name,
  mime: r.mime, size: r.size, createdAt: r.created_at,
});

/** Columns added by migration 0007. Left out of a save when the database doesn't have them yet. */
const COLUMNS_0007 = ["from_terminal", "to_terminal", "gate", "seat", "baggage", "manage_url", "operator_phone"];

/**
 * The three ways a database without migration 0009 refuses a trip document:
 * the old kind check, the old not-null on hop_id, or a column it doesn't have.
 */
export function needs0009(message: string): boolean {
  return /documents_kind_check|violates check constraint/i.test(message)
    || /null value in column "hop_id"/i.test(message)
    || /(stay_id|label).*(does not exist|could not find)|could not find the '(stay_id|label)' column/i.test(message);
}

/** Postgres and PostgREST name a missing column in two different ways. */
export function isMissingTable(message: string): boolean {
  return /relation .* does not exist|could not find the table/i.test(message);
}

interface SaveRow {
  id: string; trip_id: string; area: string; name: string;
  category: string | null; note: string | null; place_id: string | null;
  address_latin: string | null; lat: number | null; lng: number | null;
  visited_at: string | null; created_at: string;
  /** From migration 0012; absent before it runs. */
  hours?: unknown;
}

function toSave(r: SaveRow): SavedPlace {
  return normalizeSave({
    id: r.id, tripId: r.trip_id, area: r.area, name: r.name,
    category: (r.category ?? undefined) as SavedPlace["category"],
    note: r.note ?? undefined,
    placeId: r.place_id ?? undefined,
    addressLatin: r.address_latin ?? undefined,
    lat: r.lat ?? undefined, lng: r.lng ?? undefined,
    hours: (r.hours ?? undefined) as SavedPlace["hours"],
    visitedAt: r.visited_at ?? undefined,
    createdAt: r.created_at,
  });
}

/**
 * A database without migration 0011 still has the eight old categories, and
 * refuses a save filed under one of the new ones.
 */
export function needs0011(message: string): boolean {
  return /saved_places_category_check/i.test(message);
}

function fromSave(s: SavedPlace, userId: string) {
  return {
    id: s.id, user_id: userId, trip_id: s.tripId, area: s.area, name: s.name,
    category: s.category ?? null, note: s.note ?? null, place_id: s.placeId ?? null,
    address_latin: s.addressLatin ?? null, lat: s.lat ?? null, lng: s.lng ?? null,
    hours: s.hours ?? null,
    visited_at: s.visitedAt ?? null, created_at: s.createdAt,
  };
}

/** A save row without the hours column, for a database before migration 0012. */
function withoutHours<T extends { hours?: unknown }>(row: T): Omit<T, "hours"> {
  const { hours: _, ...rest } = row;
  return rest;
}

/** The missing column is the hours one: migration 0012 hasn't run. */
export function needs0012(message: string): boolean {
  return isMissingColumn(message) && /hours/i.test(message);
}

interface CashRow {
  id: string; trip_id: string; amount: number | string; currency: string;
  what: string | null; paid_by: string; for_whom: string[] | null;
  at: string; entered_at: string | null; created_at: string;
}

function toCash(r: CashRow): CashSpend | null {
  return normalizeCash({
    id: r.id, tripId: r.trip_id, amount: r.amount, currency: r.currency,
    what: r.what ?? undefined, paidBy: r.paid_by, forWhom: r.for_whom ?? undefined,
    at: r.at, enteredAt: r.entered_at ?? undefined, createdAt: r.created_at,
  });
}

function fromCash(c: CashSpend, userId: string) {
  return {
    id: c.id, user_id: userId, trip_id: c.tripId, amount: c.amount, currency: c.currency,
    what: c.what ?? null, paid_by: c.paidBy, for_whom: c.forWhom?.length ? c.forWhom : null,
    at: c.at, entered_at: c.enteredAt ?? null, created_at: c.createdAt,
  };
}

export function isMissingColumn(message: string): boolean {
  return /column .* does not exist|could not find the '.*' column/i.test(message);
}

class SupabaseStore implements Store {
  readonly backend = "supabase" as const;
  pendingMigration: string | null = null;

  async listDocs(tripId: string): Promise<TripDoc[]> {
    const sb = getSupabase();
    if (!sb) return [];
    const { data, error } = await sb.from("documents").select("*").eq("trip_id", tripId)
      .order("created_at", { ascending: true });
    if (error) {
      if (isMissingTable(error.message)) return []; // before migration 0007
      throw new Error(error.message);
    }
    return (data as DocRow[]).map(toDoc);
  }

  async addDoc(d: NewDoc): Promise<TripDoc> {
    checkFile(d.file);
    const sb = getSupabase();
    if (!sb) throw new Error("Not connected");
    const { data: auth, error: authErr } = await sb.auth.getUser();
    const userId = auth.user?.id;
    if (!userId) throw new Error(authErr?.message || "Not signed in");

    const id = newId();
    // The folder is the user's id: the storage policy only lets you touch your own.
    const path = `${userId}/${id}`;
    const { error: upErr } = await sb.storage.from("documents").upload(path, d.file, {
      contentType: d.file.type, upsert: false,
    });
    if (upErr) {
      if (/bucket not found/i.test(upErr.message)) {
        this.pendingMigration = "0007_hop_details_and_documents.sql";
        throw new Error("File storage isn't set up yet — run migration 0007 in Supabase");
      }
      throw new Error(upErr.message);
    }

    const row: Record<string, unknown> = {
      id, user_id: userId, trip_id: d.tripId, hop_id: d.hopId ?? null, kind: d.kind,
      traveller: d.traveller ?? null, path, file_name: d.file.name, mime: d.file.type, size: d.file.size,
    };
    // Only send the 0009 columns when they carry something, so a hop's
    // e-ticket still saves on a database that hasn't run 0009.
    if (d.stayId) row.stay_id = d.stayId;
    if (d.label) row.label = d.label;
    const { data, error } = await sb.from("documents").insert(row).select().single();
    if (error) {
      // Don't leave an orphaned file behind a row that never landed.
      await sb.storage.from("documents").remove([path]);
      if (needs0009(error.message)) {
        this.pendingMigration = "0009_trip_documents.sql";
        throw new Error("Trip documents aren't set up yet — run migration 0009 in Supabase");
      }
      throw new Error(error.message);
    }
    await docCache.put(id, d.file);
    return toDoc(data as DocRow);
  }

  async removeDoc(doc: TripDoc): Promise<void> {
    const sb = getSupabase();
    if (!sb) return;
    const { error } = await sb.from("documents").delete().eq("id", doc.id);
    if (error) throw new Error(error.message);
    // The file stays in storage. The row goes, and the database's history
    // (migration 0010) keeps it, so a document removed by mistake comes back
    // whole: restoring the row finds its file still there. Deleting the file
    // here would make that restore a row pointing at nothing.
    await docCache.del(doc.id);
  }

  async docBlob(doc: TripDoc): Promise<Blob> {
    const cached = await docCache.get(doc.id);
    if (cached) return cached;
    const sb = getSupabase();
    if (!sb) throw new Error("Not connected");
    const { data, error } = await sb.storage.from("documents").download(doc.path);
    if (error || !data) throw new Error(error?.message ?? "Couldn't fetch the file — are you online?");
    await docCache.put(doc.id, data);
    return data;
  }

  async listSaves(tripId: string): Promise<SavedPlace[]> {
    const sb = getSupabase();
    if (!sb) return [];
    const { data, error } = await sb.from("saved_places").select("*").eq("trip_id", tripId)
      .order("created_at", { ascending: true });
    if (error) {
      if (isMissingTable(error.message)) return []; // before migration 0008
      throw new Error(error.message);
    }
    const rows = data as SaveRow[];
    // Rows without the column: 0012 hasn't run, so hours can't be kept yet —
    // say so now, before anything goes to Google for them.
    if (rows.length && !("hours" in rows[0])) this.pendingMigration = "0012_save_hours.sql";
    return rows.map(toSave);
  }

  async putSave(save: SavedPlace): Promise<SavedPlace> {
    const sb = getSupabase();
    if (!sb) throw new Error("Not connected");
    const { data: auth, error: authErr } = await sb.auth.getUser();
    const userId = auth.user?.id;
    if (!userId) throw new Error(authErr?.message || "Not signed in");

    let { data, error } = await sb.from("saved_places")
      .upsert(fromSave(save, userId)).select().single();
    // Before 0012 the save still goes, without its hours, and the top bar asks
    // for the migration. Hours come back from Google once it's run.
    if (error && needs0012(error.message)) {
      this.pendingMigration = "0012_save_hours.sql";
      ({ data, error } = await sb.from("saved_places")
        .upsert(withoutHours(fromSave(save, userId))).select().single());
    }
    if (error) {
      if (isMissingTable(error.message)) {
        this.pendingMigration = "0008_saved_places.sql";
        throw new Error("Saved places aren't set up yet — run migration 0008 in Supabase");
      }
      if (needs0011(error.message)) {
        this.pendingMigration = "0011_save_categories.sql";
        throw new Error("The new categories aren't set up yet — run migration 0011 in Supabase");
      }
      throw new Error(error.message);
    }
    return toSave(data as SaveRow);
  }

  async putSaves(saves: SavedPlace[]): Promise<void> {
    if (!saves.length) return;
    const sb = getSupabase();
    if (!sb) throw new Error("Not connected");
    const { data: auth, error: authErr } = await sb.auth.getUser();
    const userId = auth.user?.id;
    if (!userId) throw new Error(authErr?.message || "Not signed in");
    let { error } = await sb.from("saved_places").upsert(saves.map((s) => fromSave(s, userId)));
    if (error && needs0012(error.message)) {
      this.pendingMigration = "0012_save_hours.sql";
      ({ error } = await sb.from("saved_places").upsert(saves.map((s) => withoutHours(fromSave(s, userId)))));
    }
    if (error) {
      if (needs0011(error.message)) {
        this.pendingMigration = "0011_save_categories.sql";
        throw new Error("The new categories aren't set up yet — run migration 0011 in Supabase");
      }
      throw new Error(error.message);
    }
  }

  async removeSave(save: SavedPlace): Promise<void> {
    const sb = getSupabase();
    if (!sb) return;
    const { error } = await sb.from("saved_places").delete().eq("id", save.id);
    if (error) throw new Error(error.message);
  }

  async renameArea(tripId: string, from: string, to: string): Promise<number> {
    const sb = getSupabase();
    if (!sb) return 0;
    const { data, error } = await sb.from("saved_places").update({ area: to })
      .eq("trip_id", tripId).ilike("area", from.trim()).select("id");
    if (error) {
      if (isMissingTable(error.message)) return 0;
      throw new Error(error.message);
    }
    return (data as { id: string }[]).length;
  }

  async listCash(tripId: string): Promise<CashSpend[]> {
    const sb = getSupabase();
    if (!sb) return [];
    const { data, error } = await sb.from("cash").select("*").eq("trip_id", tripId)
      .order("at", { ascending: true });
    if (error) {
      // Before migration 0013 there's no cash table: nothing logged yet, and
      // the top bar says what to run before anything can be.
      if (isMissingTable(error.message)) { this.pendingMigration = "0013_cash.sql"; return []; }
      throw new Error(error.message);
    }
    return (data as CashRow[]).map(toCash).filter((c): c is CashSpend => c !== null);
  }

  async putCash(spends: CashSpend[]): Promise<void> {
    if (!spends.length) return;
    const sb = getSupabase();
    if (!sb) throw new Error("Not connected");
    const { data: auth, error: authErr } = await sb.auth.getUser();
    const userId = auth.user?.id;
    if (!userId) throw new Error(authErr?.message || "Not signed in");
    const { error } = await sb.from("cash").upsert(spends.map((c) => fromCash(c, userId)));
    if (error) {
      if (isMissingTable(error.message)) {
        this.pendingMigration = "0013_cash.sql";
        throw new Error("Cash isn't set up yet — run migration 0013 in Supabase");
      }
      throw new Error(error.message);
    }
  }

  async removeCash(spend: CashSpend): Promise<void> {
    const sb = getSupabase();
    if (!sb) return;
    const { error } = await sb.from("cash").delete().eq("id", spend.id);
    if (error) throw new Error(error.message);
  }

  async load(): Promise<TripState> {
    const sb = getSupabase();
    if (!sb) return EMPTY;

    // Without a session a query goes out as anonymous, and row security answers
    // it with no trips — which reads as "you have no trip". On a flaky line a
    // failed sign-in renewal can be followed by a query that gets through, so
    // check first, and fail the way the network failed.
    const { data: auth, error: authErr } = await sb.auth.getSession();
    if (!auth.session) throw new Error(authErr?.message || "Not signed in");

    const { data: trips, error } = await sb
      .from("trips")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(1);
    if (error) throw new Error(error.message);
    if (!trips?.length) return EMPTY;

    const t = trips[0];
    const trip: Trip = {
      id: t.id,
      name: t.name,
      countryCode: t.country_code,
      startDate: t.start_date,
      endDate: t.end_date,
      timezone: t.timezone,
      originCity: t.origin_city ?? undefined,
      travellers: Array.isArray(t.travellers) ? t.travellers : undefined,
    };

    // A trip whose stays didn't arrive is not a trip with no stays. Loaded as
    // one, the next save would prune every stay and hop on the server.
    const { data: rows, error: rowsErr } = await sb
      .from("segments")
      .select("*")
      .eq("trip_id", trip.id)
      .order("sort_order", { ascending: true });
    if (rowsErr) throw new Error(rowsErr.message);

    const stays: Stay[] = [];
    const legFills: LegFills = {};

    for (const row of (rows ?? []) as SegmentRow[]) {
      if (row.kind === "stay") {
        stays.push({
          id: row.id,
          kind: "stay",
          placeName: row.place_name ?? "",
          arriveDate: row.arrive_date ?? "",
          departDate: row.depart_date ?? "",
          hotelName: row.hotel_name ?? undefined,
          hotelPlaceId: row.hotel_place_id ?? undefined,
          lat: row.lat ?? undefined,
          lng: row.lng ?? undefined,
          addressLatin: row.address_latin ?? undefined,
          addressLocal: row.address_local ?? undefined,
          confirmationCode: row.confirmation_code ?? undefined,
          phone: row.phone ?? undefined,
          notes: row.notes ?? undefined,
        });
      } else if (row.leg_key) {
        // Legs themselves are derived from the chain; these rows carry only the
        // hops the user filled in, keyed the same way deriveLegs keys them.
        const hop: Hop = {
          id: row.id,
          mode: (row.mode as Hop["mode"]) ?? undefined,
          carrier: row.carrier ?? undefined,
          reference: row.reference ?? undefined,
          bookingRef: row.booking_ref ?? undefined,
          fromPoint: row.from_point ?? undefined,
          toPoint: row.to_point ?? undefined,
          departTime: row.depart_time ?? undefined,
          arriveTime: row.arrive_time ?? undefined,
          isBooked: row.is_booked ?? false,
          notes: row.notes ?? undefined,
          fromTerminal: row.from_terminal ?? undefined,
          toTerminal: row.to_terminal ?? undefined,
          gate: row.gate ?? undefined,
          seat: row.seat ?? undefined,
          baggage: row.baggage ?? undefined,
          manageUrl: row.manage_url ?? undefined,
          operatorPhone: row.operator_phone ?? undefined,
        };
        (legFills[row.leg_key] ||= []).push(hop);
      }
    }

    return { trip, stays, legFills: normalizeLegFills(legFills) };
  }

  async save(state: TripState): Promise<void> {
    const sb = getSupabase();
    if (!sb || !state.trip) return;

    // Without signal this fails too; say that, not "Not signed in".
    const { data: auth, error: authErr } = await sb.auth.getUser();
    const userId = auth.user?.id;
    if (!userId) throw new Error(authErr?.message || "Not signed in");

    const tripId = state.trip.id;

    const tripRow: Record<string, unknown> = {
      id: tripId,
      user_id: userId,
      name: state.trip.name,
      country_code: state.trip.countryCode,
      start_date: state.trip.startDate,
      end_date: state.trip.endDate,
      timezone: state.trip.timezone,
      origin_city: state.trip.originCity ?? null,
      travellers: state.trip.travellers ?? [],
    };
    let { error: tripErr } = await sb.from("trips").upsert(tripRow);
    // Before migration 0007 there's no travellers column. Save everything else,
    // and say so, rather than refusing to save the trip at all.
    if (tripErr && isMissingColumn(tripErr.message)) {
      this.pendingMigration = "0007_hop_details_and_documents.sql";
      delete tripRow.travellers;
      ({ error: tripErr } = await sb.from("trips").upsert(tripRow));
    }
    if (tripErr) throw new Error(tripErr.message);

    const stayRows = state.stays.map((s, i) => ({
      id: s.id,
      trip_id: tripId,
      kind: "stay",
      sort_order: i,
      place_name: s.placeName,
      hotel_name: s.hotelName ?? null,
      hotel_place_id: s.hotelPlaceId ?? null,
      lat: s.lat ?? null,
      lng: s.lng ?? null,
      address_latin: s.addressLatin ?? null,
      address_local: s.addressLocal ?? null,
      confirmation_code: s.confirmationCode ?? null,
      phone: s.phone ?? null,
      notes: s.notes ?? null,
      arrive_date: s.arriveDate,
      depart_date: s.departDate,
      is_booked: false,
    }));

    const hopRows = Object.entries(state.legFills).flatMap(([key, hops]) =>
      hops.map((h, i) => ({
        id: h.id,
        trip_id: tripId,
        kind: "transit",
        sort_order: 1000 + i,
        leg_key: key,
        hop_order: i,
        mode: h.mode ?? null,
        carrier: h.carrier ?? null,
        reference: h.reference ?? null,
        booking_ref: h.bookingRef ?? null,
        from_point: h.fromPoint ?? null,
        to_point: h.toPoint ?? null,
        depart_time: h.departTime ?? null,
        arrive_time: h.arriveTime ?? null,
        notes: h.notes ?? null,
        is_booked: h.isBooked,
        from_terminal: h.fromTerminal ?? null,
        to_terminal: h.toTerminal ?? null,
        gate: h.gate ?? null,
        seat: h.seat ?? null,
        baggage: h.baggage ?? null,
        manage_url: h.manageUrl ?? null,
        operator_phone: h.operatorPhone ?? null,
      }))
    );

    let rows: Record<string, unknown>[] = [...stayRows, ...hopRows];

    // Write first, prune second.
    //
    // The previous order — delete every segment, then insert — meant any failure
    // in the insert (a missing column, a dropped connection) left the trip with
    // nothing at all. Upserting first means a failure changes nothing, and a
    // failed prune only leaves a stale row behind, which is recoverable.
    const { data: existing, error: readErr } = await sb
      .from("segments").select("id").eq("trip_id", tripId);
    if (readErr) throw new Error(readErr.message);

    if (rows.length) {
      let { error: upErr } = await sb.from("segments").upsert(rows);
      if (upErr && isMissingColumn(upErr.message)) {
        this.pendingMigration = "0007_hop_details_and_documents.sql";
        rows = rows.map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => !COLUMNS_0007.includes(k))));
        ({ error: upErr } = await sb.from("segments").upsert(rows));
      }
      if (upErr) throw new Error(upErr.message);
    }

    const keep = new Set(rows.map((r) => r.id));
    const stale = (existing ?? []).map((r) => r.id as string).filter((id) => !keep.has(id));
    if (stale.length) {
      const { error: delErr } = await sb.from("segments").delete().in("id", stale);
      if (delErr) throw new Error(delErr.message);
    }
  }

  async clear(): Promise<void> {
    const sb = getSupabase();
    if (!sb) return;
    const { data: auth } = await sb.auth.getUser();
    if (auth.user?.id) await sb.from("trips").delete().eq("user_id", auth.user.id);
  }
}

let store: Store | null = null;

export function getStore(): Store {
  if (!store) store = isSupabaseConfigured ? new SupabaseStore() : new LocalStore();
  return store;
}

export function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `id-${Math.random().toString(36).slice(2)}-${Date.now()}`;
}
