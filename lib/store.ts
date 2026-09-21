// Storage behind one interface, with two implementations.
//
// Supabase is the real one. The local implementation exists so the app is fully
// usable before any keys are configured, and it is also the shape the offline
// mirror will take when the Now screen needs it.

import { getSupabase, isSupabaseConfigured } from "./supabase";
import type { LegFills } from "./chain";
import type { Stay, Trip } from "./types";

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

class LocalStore implements Store {
  readonly backend = "local" as const;

  async load(): Promise<TripState> {
    if (typeof window === "undefined") return EMPTY;
    try {
      const raw = window.localStorage.getItem(LOCAL_KEY);
      if (!raw) return EMPTY;
      const parsed = JSON.parse(raw) as Partial<TripState>;
      return { trip: parsed.trip ?? null, stays: parsed.stays ?? [], legFills: parsed.legFills ?? {} };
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
  notes: string | null;
  arrive_date: string | null;
  depart_date: string | null;
  from_place: string | null;
  to_place: string | null;
  travel_date: string | null;
  mode: string | null;
  is_booked: boolean | null;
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
          notes: row.notes ?? undefined,
        });
      } else if (row.mode) {
        // Transit rows are re-derived from the chain on load; we only need the
        // user's answers, keyed the same way deriveLegs keys them.
        legFills[row.id] = { mode: row.mode as never, isBooked: row.is_booked ?? false };
      }
    }

    return { trip, stays, legFills };
  }

  async save(state: TripState): Promise<void> {
    const sb = getSupabase();
    if (!sb || !state.trip) return;

    const { data: auth } = await sb.auth.getUser();
    const userId = auth.user?.id;
    if (!userId) throw new Error("Not signed in");

    await sb.from("trips").upsert({
      id: state.trip.id,
      user_id: userId,
      name: state.trip.name,
      country_code: state.trip.countryCode,
      start_date: state.trip.startDate,
      end_date: state.trip.endDate,
      timezone: state.trip.timezone,
    });

    await sb.from("segments").delete().eq("trip_id", state.trip.id);

    const rows = state.stays.map((s, i) => ({
      id: s.id,
      trip_id: state.trip!.id,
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
      notes: s.notes ?? null,
      arrive_date: s.arriveDate,
      depart_date: s.departDate,
      is_booked: false,
    }));

    if (rows.length) await sb.from("segments").insert(rows);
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
