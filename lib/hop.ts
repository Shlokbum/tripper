// What the ticket screen needs to know about one hop. Pure functions.

import type { Leg } from "./chain";
import { gapAfter, hopEnds } from "./days";
import type { Hop, Stay, TripDoc } from "./types";

export interface HopRef {
  leg: Leg;
  hop: Hop;
  /** Position among the leg's hops that have a mode. */
  index: number;
  /** The leg with only those hops — what the day screen shows. */
  shaped: Leg;
}

/** Find a hop by id across every leg. */
export function findHop(legs: Leg[], hopId: string): HopRef | undefined {
  for (const leg of legs) {
    const hops = leg.hops.filter((h) => h.mode);
    const index = hops.findIndex((h) => h.id === hopId);
    if (index >= 0) return { leg, hop: hops[index], index, shaped: { ...leg, hops } };
  }
  return undefined;
}

export type NextStep =
  | { kind: "hop"; hop: Hop; from?: string; to?: string }
  | { kind: "gap"; from: string; to: string }
  | { kind: "stay"; stay: Stay };

/**
 * What comes after this hop: the next hop of the day, the gap the app can see
 * (landing in Bangkok, sleeping in Pattaya), or where you sleep tonight.
 */
export function nextStep(ref: HopRef, stays: Stay[]): NextStep | undefined {
  const { shaped, index } = ref;
  const next = shaped.hops[index + 1];
  if (next) return { kind: "hop", hop: next, ...hopEnds(shaped, index + 1) };
  const gap = gapAfter(shaped);
  if (gap) return { kind: "gap", from: gap, to: shaped.toPlace };
  const stay = stays.find((s) => s.arriveDate === shaped.travelDate && s.placeName === shaped.toPlace);
  return stay ? { kind: "stay", stay } : undefined;
}

/** Google's live flight status: a search for the flight number shows it on top. */
export function flightStatusUrl(hop: Hop): string | undefined {
  if (hop.mode !== "Flight" || !hop.reference?.trim()) return undefined;
  const q = `${hop.reference.trim()} flight status`;
  return `https://www.google.com/search?q=${encodeURIComponent(q)}`;
}

/** A place on Google Maps by name — the airport, pier or pick-up point. */
export function placeSearchUrl(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

/** "Shlok, Rishabh ,, Rohan" → ["Shlok", "Rishabh", "Rohan"]. */
export function parseTravellers(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of text.split(",")) {
    const name = raw.trim();
    const key = name.toLowerCase();
    if (name && !seen.has(key)) { seen.add(key); out.push(name); }
  }
  return out;
}

export interface BoardingSlot {
  traveller?: string;
  doc?: TripDoc;
}

/**
 * One boarding-pass slot per traveller, filled where a pass has their name,
 * then any passes that don't match a traveller — nothing uploaded is hidden.
 */
export function boardingSlots(docs: TripDoc[], travellers: string[]): BoardingSlot[] {
  const passes = docs.filter((d) => d.kind === "boarding");
  const used = new Set<string>();
  const slots: BoardingSlot[] = travellers.map((t) => {
    const doc = passes.find((d) => !used.has(d.id) && d.traveller?.toLowerCase() === t.toLowerCase());
    if (doc) used.add(doc.id);
    return { traveller: t, doc };
  });
  for (const d of passes) if (!used.has(d.id)) slots.push({ traveller: d.traveller, doc: d });
  return slots;
}

/** The documents that belong to one hop, by kind. */
export function docsFor(docs: TripDoc[], hopId: string) {
  const mine = docs.filter((d) => d.hopId === hopId);
  return {
    etickets: mine.filter((d) => d.kind === "eticket"),
    boarding: mine.filter((d) => d.kind === "boarding"),
    tickets: mine.filter((d) => d.kind === "ticket"),
    all: mine,
  };
}
