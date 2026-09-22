// Derivations over the segment chain. Pure functions — no storage, no React.
//
// The chain is the ordered sequence of stays. Transit segments between them are
// *derived*, not entered: wherever two consecutive stays are in different
// places, a leg exists. The user fills in how they get there, or doesn't.

import { addDays, daysBetween, nightsIn, type IsoDate } from "./dates";
import type { Hop, Stay, Transit, Trip } from "./types";

export interface Leg {
  key: string;
  fromPlace: string;
  toPlace: string;
  travelDate: IsoDate;
  hops: Hop[];
}

/** Hops the user has filled in, keyed by leg. */
export type LegFills = Record<string, Hop[]>;

export function sortStays(stays: Stay[]): Stay[] {
  return [...stays].sort((a, b) =>
    a.arriveDate < b.arriveDate ? -1 : a.arriveDate > b.arriveDate ? 1 : 0
  );
}

export function legKey(a: Stay, b: Stay): string {
  return `${a.id}>${b.id}`;
}

/** Keys for the two legs that connect home to the trip. */
export const OUTBOUND_KEY = (first: Stay) => `origin>${first.id}`;
export const RETURN_KEY = (last: Stay) => `${last.id}>origin`;

/**
 * Every leg of the trip, including the flights at either end.
 *
 * Inter-stay legs come from consecutive stays in different places. The outbound
 * and return legs need an origin, because there is no stay at the home end.
 */
export function deriveLegs(stays: Stay[], fills: LegFills = {}, originCity?: string): Leg[] {
  const sorted = sortStays(stays);
  const legs: Leg[] = [];
  const hopsFor = (key: string) => {
    const stored = fills[key];
    return Array.isArray(stored) ? stored : [];
  };

  if (originCity && sorted.length) {
    const first = sorted[0];
    legs.push({
      key: OUTBOUND_KEY(first),
      fromPlace: originCity,
      toPlace: first.placeName,
      travelDate: first.arriveDate,
      hops: hopsFor(OUTBOUND_KEY(first)),
    });
  }

  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (a.placeName === b.placeName) continue;
    const key = legKey(a, b);
    // Array.isArray rather than a null check: stored data from before hops
    // existed holds a single object here, not a list.
    const stored = fills[key];
    legs.push({
      key,
      fromPlace: a.placeName,
      toPlace: b.placeName,
      travelDate: a.departDate,
      hops: Array.isArray(stored) ? stored : [],
    });
  }

  if (originCity && sorted.length) {
    const last = sorted[sorted.length - 1];
    legs.push({
      key: RETURN_KEY(last),
      fromPlace: last.placeName,
      toPlace: originCity,
      travelDate: last.departDate,
      hops: hopsFor(RETURN_KEY(last)),
    });
  }

  return legs;
}

/** A leg counts as unset until at least one hop has a mode chosen. */
export function unsetLegCount(stays: Stay[], fills: LegFills, originCity?: string): number {
  return deriveLegs(stays, fills, originCity).filter((l) => !l.hops.some((h) => h.mode)).length;
}

/**
 * One-line summary of a leg: "Ferry → Van · on the day" or "Flight · 6E1049".
 *
 * Never "not booked": ferries and taxis are sorted on the day, and that's the
 * normal case, not a problem (design system, idea 4).
 */
export function legSummary(leg: Leg): string {
  const set = leg.hops.filter((h) => h.mode);
  if (set.length === 0) return "How are you getting there?";
  const modes = set.map((h) => h.mode).join(" → ");
  const refs = set.map((h) => h.reference || h.bookingRef).filter(Boolean);
  const detailed = set.some((h) => h.carrier || h.reference || h.bookingRef || h.departTime || h.arriveTime);
  if (refs.length) return `${modes} · ${refs.join(", ")}`;
  return detailed ? modes : `${modes} · on the day`;
}

export interface ChainIssue {
  kind: "gap-start" | "gap-mid" | "overlap" | "gap-end" | "past-end";
  message: string;
}

/**
 * Explicit dates mean the chain can be inconsistent. We report rather than
 * silently repair — the app never overrides what the user entered.
 */
export function chainIssues(trip: Trip | null, stays: Stay[]): ChainIssue[] {
  const sorted = sortStays(stays);
  if (!trip || sorted.length === 0) return [];
  const out: ChainIssue[] = [];
  const plural = (n: number) => (n === 1 ? "night" : "nights");

  const first = sorted[0];
  if (first.arriveDate > trip.startDate) {
    const n = daysBetween(trip.startDate, first.arriveDate);
    out.push({ kind: "gap-start", message: `${n} ${plural(n)} unplaced at the start` });
  }

  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (b.arriveDate < a.departDate) {
      out.push({ kind: "overlap", message: `${a.placeName} and ${b.placeName} overlap` });
    } else if (b.arriveDate > a.departDate) {
      const n = daysBetween(a.departDate, b.arriveDate);
      out.push({ kind: "gap-mid", message: `${n} ${plural(n)} with nowhere to sleep after ${a.placeName}` });
    }
  }

  const last = sorted[sorted.length - 1];
  if (last.departDate < trip.endDate) {
    const n = daysBetween(last.departDate, trip.endDate);
    out.push({ kind: "gap-end", message: `${n} ${plural(n)} unplaced at the end` });
  } else if (last.departDate > trip.endDate) {
    out.push({ kind: "past-end", message: "Last stay runs past your return date" });
  }

  return out;
}

/** Where the next stay should default to arriving: when the last one ends. */
export function nextArrival(trip: Trip | null, stays: Stay[]): IsoDate {
  const sorted = sortStays(stays);
  if (sorted.length) return sorted[sorted.length - 1].departDate;
  return trip?.startDate ?? "";
}

/** Leave is always at least one night after arrive. */
export function ensureDeparture(arrive: IsoDate, depart: IsoDate): IsoDate {
  if (!arrive) return depart;
  if (!depart || depart <= arrive) return addDays(arrive, 1);
  return depart;
}

export function totalNightsPlaced(stays: Stay[]): number {
  return stays.reduce((sum, s) => sum + nightsIn(s.arriveDate, s.departDate), 0);
}

export function toTransitSegments(stays: Stay[], fills: LegFills, originCity?: string): Transit[] {
  return deriveLegs(stays, fills, originCity).map((l) => ({
    id: l.key,
    kind: "transit" as const,
    fromPlace: l.fromPlace,
    toPlace: l.toPlace,
    travelDate: l.travelDate,
    hops: l.hops,
  }));
}
