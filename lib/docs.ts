// The trip's documents, as the Documents screen needs them. Pure functions.
//
// A document belongs to one thing: a hop (an e-ticket, a boarding pass), a
// stay (its booking confirmation) or the trip (a passport, the arrival card).
// The screen is organised by when you'll need each one, so its first group —
// at immigration — stores nothing: it points at documents that belong
// elsewhere, and the onward ticket you attached to the flight home shows there
// without being uploaded twice.

import { sortStays, type Leg } from "./chain";
import { hopEnds } from "./days";
import type { IsoDate } from "./dates";
import type { DocKind, Hop, Stay, Trip, TripDoc } from "./types";

/** Where an upload from a slot lands. */
export interface Target {
  kind: DocKind;
  hopId?: string;
  stayId?: string;
  traveller?: string;
  label?: string;
}

export interface Slot {
  key: string;
  kind: DocKind;
  title: string;
  /** Under the title while it's empty: what it is and where to get it. */
  hint: string;
  /** Under the title once filled, in place of the file name. */
  detail?: string;
  doc?: TripDoc;
  /** Where an upload goes. Null when there's nothing to attach it to yet. */
  target: Target | null;
  /** With no target: the leg to fill in first, so the row still leads somewhere. */
  leg?: string;
}

/** Neither a hop's nor a stay's: the trip's own. */
export const isTripDoc = (d: TripDoc) => !d.hopId && !d.stayId;

/**
 * The people on the trip. With nobody named, one unnamed traveller — you —
 * so a solo trip gets "Passport", not "Passport · undefined".
 */
export function travellerNames(trip: Trip | null): (string | undefined)[] {
  const names = (trip?.travellers ?? []).map((t) => t.trim()).filter(Boolean);
  return names.length ? names : [undefined];
}

const same = (a: string | undefined, b: string | undefined) =>
  b === undefined || a?.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * One slot per traveller for a personal document, filled where a file carries
 * their name, then any that match nobody — nothing uploaded is ever hidden.
 * The same rule boarding passes follow.
 */
export function perTraveller(docs: TripDoc[], kind: DocKind, names: (string | undefined)[],
                             title: string, hint: string): Slot[] {
  const mine = docs.filter((d) => isTripDoc(d) && d.kind === kind);
  const used = new Set<string>();
  const slots: Slot[] = names.map((name) => {
    const doc = mine.find((d) => !used.has(d.id) && same(d.traveller, name));
    if (doc) used.add(doc.id);
    return {
      key: `${kind}:${name ?? ""}`, kind, hint, doc,
      title: name ? `${title} · ${name}` : title,
      target: { kind, traveller: name },
    };
  });
  for (const d of mine) {
    if (used.has(d.id)) continue;
    slots.push({
      key: d.id, kind, hint, doc: d,
      title: d.traveller ? `${title} · ${d.traveller}` : title,
      target: null,
    });
  }
  return slots;
}

/**
 * What a country calls its arrival card and where you file it. Somewhere we
 * don't know gets a plain name and no instructions we can't stand behind.
 */
const ARRIVAL: Record<string, { title: string; hint: string }> = {
  TH: {
    title: "Arrival card (TDAC)",
    hint: "Filed online within 3 days of landing, at tdac.immigration.go.th",
  },
};

export function arrivalCard(countryCode?: string) {
  return ARRIVAL[(countryCode ?? "").trim().toUpperCase()]
    ?? { title: "Arrival card", hint: "If the country asks for one before you land" };
}

const outboundLeg = (legs: Leg[]) => legs.find((l) => l.key.startsWith("origin>"));
const returnLeg = (legs: Leg[]) => legs.find((l) => l.key.endsWith(">origin"));

/** "IndiGo · Bangkok → Bangalore" — a hop, named the way the Tickets tab names it. */
export function hopLine(leg: Leg, hop: Hop): string {
  const i = leg.hops.findIndex((h) => h.id === hop.id);
  const { from, to } = hopEnds(leg, i < 0 ? 0 : i);
  const route = from && to ? `${from} → ${to}` : to ?? from ?? "";
  return [hop.carrier?.trim() || hop.mode, route].filter(Boolean).join(" · ");
}

/**
 * Proof you're leaving: the ticket for the way home. A flight if there is one
 * on the return leg, since that's what an immigration officer means.
 */
export function onwardSlot(legs: Leg[], docs: TripDoc[]): Slot {
  const base = { key: "onward", kind: "eticket" as const, title: "Onward ticket" };
  const leg = returnLeg(legs);
  if (!leg) {
    return { ...base, hint: "Add where you fly home from in the trip's details", target: null };
  }
  const hop = leg.hops.find((h) => h.mode === "Flight") ?? leg.hops[0];
  if (!hop) {
    return { ...base, hint: `Add how you're getting home from ${leg.fromPlace} first`,
             target: null, leg: leg.key };
  }
  const doc = docs.find((d) => d.hopId === hop.id && d.kind === "eticket")
    ?? docs.find((d) => d.hopId === hop.id && d.kind === "ticket");
  return {
    ...base, doc, detail: hopLine(leg, hop),
    hint: `The e-ticket for ${hopLine(leg, hop) || "the way home"}`,
    target: { kind: "eticket", hopId: hop.id },
  };
}

/** Where you're sleeping the first night: the address an officer may ask for. */
export function firstNightSlot(stays: Stay[], docs: TripDoc[]): Slot | null {
  const first = sortStays(stays)[0];
  if (!first) return null;
  const where = first.hotelName?.trim() || first.placeName;
  return {
    key: "first-night", kind: "booking", title: "First night", detail: where,
    hint: `The booking confirmation for ${where}`,
    doc: docs.find((d) => d.stayId === first.id && d.kind === "booking"),
    target: { kind: "booking", stayId: first.id },
  };
}

export interface Immigration {
  /** Where you land: the first flight's destination, else the first place. */
  place: string;
  date?: IsoDate;
  slots: Slot[];
}

/**
 * The four things an immigration officer can ask for, in the order they ask:
 * passport, arrival card, onward ticket, where you're staying. One passport
 * and one arrival card per traveller — each person files their own card.
 */
export function immigration(trip: Trip | null, stays: Stay[], legs: Leg[], docs: TripDoc[]): Immigration {
  const names = travellerNames(trip);
  const out = outboundLeg(legs);
  const landing = out?.hops.find((h) => h.mode === "Flight")?.toPoint?.trim();
  const card = arrivalCard(trip?.countryCode);
  const night = firstNightSlot(stays, docs);
  return {
    place: landing || out?.toPlace || sortStays(stays)[0]?.placeName || "",
    date: out?.travelDate ?? sortStays(stays)[0]?.arriveDate,
    slots: [
      ...perTraveller(docs, "passport", names, "Passport", "The photo page, as a photo or a PDF"),
      ...perTraveller(docs, "arrival", names, card.title, card.hint),
      onwardSlot(legs, docs),
      ...(night ? [night] : []),
    ],
  };
}

/**
 * Everything else that's yours or the trip's: a licence each, the insurance,
 * and whatever else was added. A visa shows once uploaded — an empty visa slot
 * would suggest you need one, and for most trips you don't.
 */
export function tripSlots(trip: Trip | null, docs: TripDoc[]): Slot[] {
  const names = travellerNames(trip);
  const insurance = docs.filter((d) => isTripDoc(d) && d.kind === "insurance");
  const visas = docs.filter((d) => isTripDoc(d) && d.kind === "visa");
  const other = docs.filter((d) => isTripDoc(d) && d.kind === "other");

  const shown = (d: TripDoc, title: string): Slot => ({
    key: d.id, kind: d.kind, title: d.traveller ? `${title} · ${d.traveller}` : title,
    hint: "", doc: d, target: null,
  });

  return [
    ...perTraveller(docs, "licence", names, "Driving licence",
      "Your licence and International Driving Permit, if you'll drive or ride"),
    ...(insurance.length
      ? insurance.map((d) => shown(d, "Travel insurance"))
      : [{ key: "insurance", kind: "insurance" as const, title: "Travel insurance",
           hint: "The policy, with its 24-hour emergency number",
           target: { kind: "insurance" as const } }]),
    ...visas.map((d) => shown(d, "Visa")),
    ...other.map((d) => shown(d, d.label?.trim() || "Document")),
  ];
}

/** One booking confirmation per stay, in the order you'll sleep there. */
export function staySlots(stays: Stay[], docs: TripDoc[]): Slot[] {
  return sortStays(stays).flatMap((s): Slot[] => {
    const where = s.hotelName?.trim();
    const mine = docs.filter((d) => d.stayId === s.id);
    if (mine.length) {
      return mine.map((d) => ({
        key: d.id, kind: d.kind, title: s.placeName, detail: where || d.label || d.fileName,
        hint: "", doc: d, target: null,
      }));
    }
    return [{
      key: `stay:${s.id}`, kind: "booking", title: s.placeName,
      hint: where ? `The booking confirmation for ${where}` : "The booking confirmation",
      target: { kind: "booking", stayId: s.id },
    }];
  });
}

export interface TravelRow {
  hopId: string;
  mode: Hop["mode"];
  title: string;
  /** "E-ticket and 2 boarding passes", or nothing yet. */
  meta: string;
  count: number;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * Every hop, with what's attached to it. View only: a hop's documents are
 * added on its own ticket screen, where the boarding-pass slots are.
 */
export function travelRows(legs: Leg[], docs: TripDoc[]): TravelRow[] {
  return legs.flatMap((leg) => leg.hops.filter((h) => h.mode).map((hop) => {
    const mine = docs.filter((d) => d.hopId === hop.id);
    const e = mine.filter((d) => d.kind === "eticket").length;
    const b = mine.filter((d) => d.kind === "boarding").length;
    const t = mine.filter((d) => d.kind === "ticket").length;
    const parts = [
      e && plural(e, "e-ticket", "e-tickets"),
      b && plural(b, "boarding pass", "boarding passes"),
      t && plural(t, "ticket", "tickets"),
    ].filter(Boolean) as string[];
    const meta = parts.length
      ? parts.join(", ").replace(/^1 e-ticket/, "E-ticket").replace(/^1 ticket/, "Ticket")
      : "Nothing attached yet";
    return { hopId: hop.id, mode: hop.mode, title: hopLine(leg, hop), meta, count: mine.length };
  }));
}

/**
 * What the door on day one says. Names what's in there; says "All here" once
 * every slot is filled. Never counts what's missing — missing isn't wrong.
 */
export function immigrationLine(im: Immigration): string {
  const list = "Passport, arrival card, onward ticket and first night";
  const ready = im.slots.length > 0 && im.slots.every((s) => s.doc);
  return ready ? "All here — passport, arrival card, onward ticket, first night" : list;
}
