// The trip, kept on the phone, for the moments there's no signal.
//
// Every load and every change is copied here, and the app opens from it at
// once, then takes the server's trip when it arrives. When Supabase can't be
// reached — no signal, or airport Wi-Fi that hangs — the copy is what you get,
// instead of an empty trip or a spinner.
//
// A change made without signal is marked unsaved and pushed when signal comes
// back. Until then this copy, not the server, is the truth: reopening the app
// must never swap an edit made on a ferry for the older trip on the server.
//
// The files themselves are kept by docCache.ts, and the app's own code by the
// service worker (public/sw.js). This is the part in between: what's in the trip.

import { normalizeLegFills, type TripState } from "./store";
import { formatShort, toIso } from "./dates";
import { normalizeCash } from "./cash";
import { normalizeSave } from "./saves";
import type { CashSpend, SavedPlace, TripDoc } from "./types";

const KEY = "tripper.mirror.v1";

export interface Mirror extends TripState {
  docs: TripDoc[];
  saves: SavedPlace[];
  /** When this copy last matched the server. Null if it never has. */
  syncedAt: string | null;
  /** The trip changed here and the server hasn't got it yet. */
  tripUnsaved: boolean;
  /** A saved place was added or changed here and not sent. */
  savesUnsaved: boolean;
  /** Saved places removed here, still on the server. */
  dropped: SavedPlace[];
  cash: CashSpend[];
  /** Cash logged or changed here and not sent — the islands are where you'd log it. */
  cashUnsaved: boolean;
  /** Spends removed here, still on the server. */
  droppedCash: CashSpend[];
}

/** Everything a load brings back from the server. */
export interface Loaded {
  state: TripState;
  docs: TripDoc[];
  saves: SavedPlace[];
  cash: CashSpend[];
}

const BLANK: Mirror = {
  trip: null, stays: [], legFills: {}, docs: [], saves: [], cash: [],
  syncedAt: null, tripUnsaved: false, savesUnsaved: false, dropped: [],
  cashUnsaved: false, droppedCash: [],
};

const list = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
const spends = (v: unknown): CashSpend[] =>
  list(v).map(normalizeCash).filter((c): c is CashSpend => c !== null);

/** The copy on this phone, or null. Never trusts the stored shape. */
export function readMirror(): Mirror | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const m = JSON.parse(raw) as Partial<Mirror> | null;
    if (!m || typeof m !== "object") return null;
    return {
      trip: m.trip && typeof m.trip === "object" ? m.trip : null,
      stays: list(m.stays),
      legFills: normalizeLegFills(m.legFills),
      docs: list(m.docs),
      saves: list<SavedPlace>(m.saves).map(normalizeSave),
      syncedAt: typeof m.syncedAt === "string" ? m.syncedAt : null,
      tripUnsaved: m.tripUnsaved === true,
      savesUnsaved: m.savesUnsaved === true,
      dropped: list(m.dropped),
      cash: spends(m.cash),
      cashUnsaved: m.cashUnsaved === true,
      droppedCash: spends(m.droppedCash),
    };
  } catch {
    return null;
  }
}

/** Merge into the copy. Fails soft: a full or blocked store just means no copy. */
export function writeMirror(patch: Partial<Mirror>): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ ...(readMirror() ?? BLANK), ...patch }));
  } catch {
    /* private mode or quota */
  }
}

export function clearMirror(): void {
  if (typeof window === "undefined") return;
  try { window.localStorage.removeItem(KEY); } catch { /* ignore */ }
}

export const hasUnsaved = (m: Mirror | null) =>
  Boolean(m && (m.tripUnsaved || m.savesUnsaved || m.dropped.length || m.cashUnsaved || m.droppedCash.length));

export class TimeoutError extends Error {
  constructor() { super("The network took too long"); this.name = "TimeoutError"; }
}

/** The promise, or a TimeoutError after `ms`. The promise itself keeps going. */
export function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new TimeoutError()), ms);
    p.then((v) => { clearTimeout(t); resolve(v); }, (e) => { clearTimeout(t); reject(e); });
  });
}

/**
 * The server couldn't be reached, as opposed to refusing what we sent.
 * Browsers word a failed fetch differently: Chrome "Failed to fetch", Safari
 * "Load failed", Firefox "NetworkError…". Supabase passes those words on.
 */
export function isNetworkError(e: unknown): boolean {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return true;
  if (e instanceof TimeoutError) return true;
  const err = e as { name?: string; message?: string } | null;
  if (err?.name === "AuthRetryableFetchError") return true;
  return /failed to fetch|load failed|networkerror|network request failed|fetch failed|timed? ?out/i
    .test(err?.message ?? "");
}

export type Opened =
  | { from: "server"; data: Loaded }
  | {
      from: "phone";
      data: Loaded;
      syncedAt: string | null;
      /** Changes on the phone the server hasn't got: push them, don't fetch over them. */
      unsaved: boolean;
      /** The server's answer, still coming. Null when it mustn't be asked. */
      late: Promise<Loaded> | null;
    };

const fromMirror = (m: Mirror): Loaded => ({
  state: { trip: m.trip, stays: m.stays, legFills: m.legFills },
  docs: m.docs,
  saves: m.saves,
  cash: m.cash,
});

/**
 * Where the app opens from. The phone's copy whenever there is one, at once —
 * at an immigration desk the wait is the failure — with the server's answer
 * handed over to replace it when it comes. If the copy holds changes the server
 * hasn't got, the server isn't asked: its older trip mustn't replace them.
 * With no copy there's nothing to show but the server's answer, so wait for it,
 * and if it never comes, say so rather than open an empty trip.
 */
export async function openTrip(fetchAll: () => Promise<Loaded>, mirror: Mirror | null): Promise<Opened> {
  const kept = mirror?.trip ? mirror : null;
  if (!kept) return { from: "server", data: await fetchAll() };
  const unsaved = hasUnsaved(kept);
  const late = unsaved ? null : fetchAll();
  late?.catch(() => { /* the caller listens; this only stops an unhandled rejection */ });
  return { from: "phone", data: fromMirror(kept), syncedAt: kept.syncedAt, unsaved, late };
}

/** "as of 2:14 pm", or "as of 23 Sep" for an older copy. The phone's own clock. */
export function asOf(iso: string | null, now = new Date()): string {
  if (!iso) return "";
  const t = new Date(iso);
  if (Number.isNaN(t.getTime())) return "";
  const sameDay = t.toDateString() === now.toDateString();
  return sameDay
    ? t.toLocaleTimeString("en-GB", { hour: "numeric", minute: "2-digit", hour12: true })
    : formatShort(toIso(t));
}
