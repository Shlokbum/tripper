// Storage behind one interface, with two implementations.
//
// Supabase is the real one. The local implementation exists so the app is fully
// usable before any keys are configured, and it is also the shape the offline
// mirror will take when the Now screen needs it.

import { getSupabase, isSupabaseConfigured } from "./supabase";
import type { LegFills } from "./chain";
import type { Hop, Stay, Trip } from "./types";

export interface TripState {
  trip: Trip | null;
  stays: Stay[];
  legFills: LegFills;
}

export interface Store {
  readonly backend: "supabase" | "local";
  load(): Promise<TripState>;
  save(state: TripState): Promise<void>;
  clear(): Promise<void>;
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

class LocalStore implements Store {
  readonly backend = "local" as const;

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
}

class SupabaseStore implements Store {
  readonly backend = "supabase" as const;

  async load(): Promise<TripState> {
    const sb = getSupabase();
    if (!sb) return EMPTY;

    const { data: trips, error } = await sb
      .from("trips")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(1);
    if (error || !trips?.length) return EMPTY;

    const t = trips[0];
    const trip: Trip = {
      id: t.id,
      name: t.name,
      countryCode: t.country_code,
      startDate: t.start_date,
      endDate: t.end_date,
      timezone: t.timezone,
      originCity: t.origin_city ?? undefined,
    };

    const { data: rows } = await sb
      .from("segments")
      .select("*")
      .eq("trip_id", trip.id)
      .order("sort_order", { ascending: true });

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
        };
        (legFills[row.leg_key] ||= []).push(hop);
      }
    }

    return { trip, stays, legFills: normalizeLegFills(legFills) };
  }

  async save(state: TripState): Promise<void> {
    const sb = getSupabase();
    if (!sb || !state.trip) return;

    const { data: auth } = await sb.auth.getUser();
    const userId = auth.user?.id;
    if (!userId) throw new Error("Not signed in");

    const tripId = state.trip.id;

    const { error: tripErr } = await sb.from("trips").upsert({
      id: tripId,
      user_id: userId,
      name: state.trip.name,
      country_code: state.trip.countryCode,
      start_date: state.trip.startDate,
      end_date: state.trip.endDate,
      timezone: state.trip.timezone,
      origin_city: state.trip.originCity ?? null,
    });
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
      }))
    );

    const rows = [...stayRows, ...hopRows];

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
      const { error: upErr } = await sb.from("segments").upsert(rows);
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
