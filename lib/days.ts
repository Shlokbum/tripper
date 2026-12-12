// The trip as a list of days: what the Now tab pages through.
//
// A day belongs to where you sleep that night. Its poster is tonight's place;
// the places you pass through on the way are named in the "via" line and in the
// legs, never given a screen of their own.

import { addDays, daysBetween, type IsoDate } from "./dates";
import { deriveLegs, sortStays, type Leg, type LegFills } from "./chain";
import { SUGGESTED_PLACES, type Hop, type Stay, type Trip } from "./types";

export interface DayPlan {
  date: IsoDate;
  /** 0-based position in the trip. */
  index: number;
  total: number;
  /** travel: you move today. rest: you don't. last: the journey home, no bed. */
  kind: "travel" | "rest" | "last";
  /** The poster's place: tonight's, or home on the last day. */
  place: string;
  /** "from Koh Phi Phi, via Phuket and Bangkok" — travel days only. */
  via?: string;
  legs: Leg[];
  stay?: Stay;
  /** Which night of the stay this is. */
  night?: { n: number; of: number };
  /** On a rest day, the legs of tomorrow, if tomorrow moves. */
  tomorrow: Leg[];
  /** A night inside the trip with no stay added. */
  missingStay: boolean;
}

function joinAnd(xs: string[]): string {
  if (xs.length <= 1) return xs.join("");
  return `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`;
}

/**
 * Where a leg's hops run out short of its destination: a flight that lands in
 * Bangkok when you sleep in Pattaya. Only a known place counts — "DMK" or
 * "Rassada Pier" says nothing about whether you've arrived, and a wrong prompt
 * is worse than none.
 */
export function gapAfter(leg: Leg, known: string[] = []): string | undefined {
  const hops = leg.hops.filter((h) => h.mode);
  const end = hops[hops.length - 1]?.toPoint?.trim();
  if (!end) return undefined;
  const lower = end.toLowerCase();
  if (lower.includes(leg.toPlace.toLowerCase())) return undefined;
  const places = [...SUGGESTED_PLACES.map((p) => p.name), ...known].map((p) => p.toLowerCase());
  return places.includes(lower) ? end : undefined;
}

export function buildDays(trip: Trip | null, stays: Stay[], fills: LegFills): DayPlan[] {
  if (!trip || !trip.startDate || !trip.endDate || trip.endDate < trip.startDate) return [];
  const sorted = sortStays(stays);
  const legs = deriveLegs(sorted, fills, trip.originCity);
  const total = daysBetween(trip.startDate, trip.endDate) + 1;
  const days: DayPlan[] = [];

  for (let index = 0; index < total; index++) {
    const date = addDays(trip.startDate, index);
    const stay = sorted.find((s) => s.arriveDate <= date && date < s.departDate);
    const today = legs.filter((l) => l.travelDate === date);
    const last = date === trip.endDate && !stay;

    const of = stay ? daysBetween(stay.arriveDate, stay.departDate) : 0;
    const n = stay ? daysBetween(stay.arriveDate, date) + 1 : 0;

    const place = stay
      ? stay.placeName
      : last
        ? trip.originCity || "Home"
        : today[today.length - 1]?.toPlace || trip.name;

    // Where the day changes: every leg's start after the first, and wherever a
    // hop ends short of its leg's destination (a ferry to Phuket, then a flight).
    const stops: string[] = [];
    const known = [...sorted.map((st) => st.placeName), trip.originCity ?? ""].filter(Boolean);
    today.forEach((l, i) => {
      if (i > 0) stops.push(l.fromPlace);
      const hops = l.hops.filter((h) => h.mode);
      hops.slice(0, -1).forEach((h) => { if (h.toPoint?.trim()) stops.push(h.toPoint.trim()); });
      const gap = gapAfter(l, known);
      if (gap) stops.push(gap);
    });
    const via = today.length
      ? `from ${today[0].fromPlace}` +
        (stops.length ? `, via ${joinAnd([...new Set(stops)])}` : "")
      : undefined;

    const kind: DayPlan["kind"] = last ? "last" : today.length ? "travel" : "rest";

    days.push({
      date, index, total, kind, place, via,
      legs: today,
      stay,
      night: stay ? { n, of } : undefined,
      tomorrow: kind === "rest" ? legs.filter((l) => l.travelDate === addDays(date, 1)) : [],
      missingStay: !last && !stay,
    });
  }
  return days;
}

/** Which day Now opens on: today, or the nearest end of the trip. */
export function openingIndex(days: DayPlan[], today: IsoDate): number {
  if (!days.length) return 0;
  if (today <= days[0].date) return 0;
  if (today >= days[days.length - 1].date) return days.length - 1;
  return Math.max(0, days.findIndex((d) => d.date === today));
}

/** A hop is a ticket once it carries anything beyond its mode. */
export function hasDetails(h: Hop): boolean {
  return Boolean(h.carrier || h.reference || h.bookingRef || h.departTime || h.arriveTime);
}

/**
 * The two ends of one hop. A hop that doesn't say where it starts starts where
 * the one before it ended; the first and last fall back to the leg's places.
 */
export function hopEnds(leg: Leg, i: number): { from?: string; to?: string } {
  const h = leg.hops[i];
  const prev = leg.hops[i - 1];
  const next = leg.hops[i + 1];
  const clean = (v?: string) => v?.trim() || undefined;
  return {
    from: clean(h.fromPoint) || clean(prev?.toPoint) || (i === 0 ? leg.fromPlace : undefined),
    to: clean(h.toPoint) || clean(next?.fromPoint) || (next ? undefined : leg.toPlace),
  };
}

/**
 * A leg in words, for a heading over its tickets. One hop that ends where the
 * leg does reads as the places: "Bangalore → Surat Thani". Otherwise the
 * heading says how, because the tickets under it may show only part of the
 * way: "Flight to Phuket, then taxi to Surat Thani", or "Ferry to Phuket,
 * flight to Bangkok, then on to Pattaya" when the last hop stops short.
 */
export function legHeading(leg: Leg): string {
  const hops = leg.hops.filter((h) => h.mode);
  const gap = gapAfter(leg);
  if (hops.length <= 1 && !gap) return `${leg.fromPlace} → ${leg.toPlace}`;
  const shaped = { ...leg, hops };
  const parts = hops.map((h, i) => {
    const to = hopEnds(shaped, i).to;
    const mode = h.mode!.toLowerCase();
    return to ? `${mode} to ${to}` : mode;
  });
  if (gap) parts.push(`on to ${leg.toPlace}`);
  const text = parts.length > 1
    ? `${parts.slice(0, -1).join(", ")}, then ${parts[parts.length - 1]}`
    : parts[0];
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Whether a ticket's two ends must stack rather than share a line. Place names
 * never shrink or break mid-word, so past 14 characters together — Bangkok and
 * Bangalore — they go one above the other. Mirrors STACK_AT in the design system.
 */
export function stackEnds(from?: string, to?: string): boolean {
  return (from?.length ?? 0) + (to?.length ?? 0) > 14;
}

/** "second", for "Your second night in Koh Phangan". */
export function ordinal(n: number): string {
  return ["first", "second", "third", "fourth", "fifth", "sixth", "seventh"][n - 1] ?? `${n}th`;
}
