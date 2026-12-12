// The demo: the real Thailand trip, cleaned, for anyone to try without an account.
//
// Built with NEXT_PUBLIC_DEMO=1 as its own deployment. That build runs on
// browser storage only (lib/supabase.ts) and never spends the Places key
// (lib/serverAuth.ts), so nothing a visitor does reaches the real trip.
//
// lib/demoTrip.json is the trip itself: made by scripts/demo-trip.mjs from an
// export that never held documents, cash, booking references, seats, phones or
// names. This file adds what the demo needs and the export must not carry:
// made-up travellers, sample cash, placeholder documents, and dates that move
// so a visitor always lands in the middle of the trip.
// See docs/discussions/2026-12-11-guest-demo-plan.md.

import raw from "./demoTrip.json";
import { addDays, daysBetween, type IsoDate } from "./dates";
import { localToday } from "./now";
import type { LegFills } from "./chain";
import type { CashSpend, DocKind, SavedPlace, Stay, Trip } from "./types";

export const isDemo = process.env.NEXT_PUBLIC_DEMO === "1";

/** The owner, and three made-up friends: the same four as the launch video. */
export const DEMO_TRAVELLERS = ["Shlok", "Rishabh", "Rohan", "Kabir"];

/** Bump when the seed changes, so browsers holding the old one re-seed. */
const SEED_VERSION = 3;
const ANCHOR_KEY = "tripper.demo.v1";
const TRIP_ID = "demo";

interface DemoTrip {
  source: string;
  openOn: IsoDate;
  trip: Omit<Trip, "id" | "travellers">;
  travellers: number;
  stays: Stay[];
  legFills: LegFills;
  saves: Omit<SavedPlace, "id" | "tripId" | "createdAt">[];
  /** Each save's nearest station, looked up once by scripts/demo-stations.mjs. Keyed as SavedMap keys them. */
  stations?: Record<string, { name: string; lat: number; lng: number } | null>;
}

export const DEMO_TRIP = raw as unknown as DemoTrip;

/** A placeholder document: its row, and what to draw in its place. */
export interface DemoDoc {
  id: string;
  kind: DocKind;
  traveller?: string;
  hopId?: string;
  stayId?: string;
  /** Printed on the placeholder: never a real number. */
  title: string;
  label: string;
}

export interface DemoSeed {
  trip: Trip;
  stays: Stay[];
  legFills: LegFills;
  saves: SavedPlace[];
  cash: CashSpend[];
  docs: DemoDoc[];
}

/** An instant moved by whole days. An instant, not a calendar date, so toISOString is right here. */
function shiftInstant(at: string, days: number): string {
  return new Date(Date.parse(at) + days * 86_400_000).toISOString();
}

/** Thailand's clock. Every demo spend is a wall-clock time there. */
const OFFSET = "+07:00";

/**
 * Sample cash, never the real entries: amounts and who paid for whom are the
 * group's business. Each is pinned to a place and a day of the stay there
 * (0 is the day you arrive), so it lands right whatever the trip's dates; a
 * place the trip doesn't have is skipped. Before 6 am is still the night before.
 */
const SAMPLE_CASH: { place: string; day: number; time: string; amount: number; what: string; payer: number; for?: number[] }[] = [
  { place: "Koh Phangan", day: 0, time: "20:00", amount: 800, what: "Full Moon entry", payer: 0 },
  { place: "Koh Phangan", day: 0, time: "22:30", amount: 1200, what: "Buckets", payer: 1 },
  { place: "Koh Phangan", day: 0, time: "03:10", amount: 400, what: "Songthaew", payer: 0 },
  { place: "Koh Phangan", day: 1, time: "13:00", amount: 240, what: "Pad thai", payer: 2, for: [0, 2] },
  { place: "Bangkok", day: 0, time: "19:30", amount: 600, what: "Tuk-tuk", payer: 3 },
  { place: "Bangkok", day: 0, time: "21:00", amount: 950, what: "Street food", payer: 0 },
];

/**
 * The demo trip as it should be on `today` (the trip's own date): every date
 * moved so `today` is the trip's chosen opening day.
 */
export function buildDemo(today: IsoDate, src: DemoTrip = DEMO_TRIP): DemoSeed {
  const n = daysBetween(src.openOn, today);
  const day = (d: IsoDate) => addDays(d, n);
  const travellers = DEMO_TRAVELLERS.slice(0, Math.max(1, Math.min(src.travellers, DEMO_TRAVELLERS.length)));

  const trip: Trip = {
    ...src.trip, id: TRIP_ID, travellers,
    startDate: day(src.trip.startDate), endDate: day(src.trip.endDate),
  };
  const stays = src.stays.map((s) => ({ ...s, arriveDate: day(s.arriveDate), departDate: day(s.departDate) }));
  const createdAt = `${addDays(trip.startDate, -3)}T10:00:00${OFFSET}`;

  const saves: SavedPlace[] = src.saves.map((p, i) => ({
    ...p, id: `demo-save-${i + 1}`, tripId: TRIP_ID, createdAt,
    ...(p.visitedAt ? { visitedAt: shiftInstant(p.visitedAt, n) } : {}),
  }));

  const cash: CashSpend[] = [];
  SAMPLE_CASH.forEach((c, i) => {
    const stay = stays.find((s) => s.placeName === c.place);
    if (!stay || !travellers[c.payer]) return;
    const date = addDays(stay.arriveDate, c.day + (c.time < "06:00" ? 1 : 0));
    const at = `${date}T${c.time}:00${OFFSET}`;
    const forWhom = c.for?.map((k) => travellers[k]).filter(Boolean);
    cash.push({
      id: `demo-cash-${i + 1}`, tripId: TRIP_ID, amount: c.amount, currency: "THB",
      what: c.what, paidBy: travellers[c.payer], at, createdAt: at,
      ...(forWhom?.length ? { forWhom } : {}),
    });
  });

  // Placeholders: a passport and an arrival card each, the flight home's
  // e-ticket and the first stay's booking — enough for the desk and show mode.
  const docs: DemoDoc[] = [];
  travellers.forEach((t, i) => {
    docs.push({ id: `demo-passport-${i + 1}`, kind: "passport", traveller: t, title: "PASSPORT · DEMO", label: t });
    docs.push({ id: `demo-arrival-${i + 1}`, kind: "arrival", traveller: t, title: "ARRIVAL CARD · DEMO", label: t });
  });
  const home = Object.entries(src.legFills).find(([k]) => k.endsWith(">origin"))?.[1].find((h) => h.mode === "Flight");
  if (home) docs.push({ id: "demo-eticket", kind: "eticket", hopId: home.id, title: "E-TICKET · DEMO", label: home.reference ?? "Flight home" });
  if (stays[0]) docs.push({ id: "demo-booking", kind: "booking", stayId: stays[0].id, title: "BOOKING · DEMO", label: stays[0].hotelName ?? stays[0].placeName });

  return { trip, stays, legFills: src.legFills, saves, cash, docs };
}

/* ---------- in the browser ---------- */

/** A grey card with DEMO across it. Drawn here, so no file of any document ships. */
function drawPlaceholder(d: DemoDoc): Promise<Blob | null> {
  const c = document.createElement("canvas");
  c.width = 900; c.height = 620;
  const x = c.getContext("2d");
  if (!x) return Promise.resolve(null);
  const passport = d.kind === "passport";
  x.fillStyle = "#FFFFFF"; x.fillRect(0, 0, 900, 620);
  x.fillStyle = passport ? "#1E3A5F" : "#0F5961"; x.fillRect(0, 0, 900, 110);
  x.fillStyle = "#FFFFFF"; x.font = "bold 40px Helvetica, Arial, sans-serif";
  x.fillText(d.title, 40, 70);
  x.fillStyle = "#E3E8E9";
  if (passport) x.fillRect(40, 150, 220, 280);
  for (let i = 0; i < 6; i++) x.fillRect(passport ? 300 : 40, 160 + i * 52, i % 2 ? 380 : 520, 22);
  x.fillStyle = "#102529"; x.font = "bold 44px Helvetica, Arial, sans-serif";
  x.fillText(d.label, passport ? 300 : 40, 520);
  return new Promise((r) => c.toBlob(r, "image/png"));
}

/**
 * Puts the demo trip into this browser, unless it holds today's already. A
 * copy from another day is replaced, edits and all, so the trip never drifts
 * out from under a returning visitor.
 */
export async function prepareDemo(): Promise<void> {
  if (!isDemo || typeof window === "undefined") return;
  const today = localToday(DEMO_TRIP.trip.timezone);
  const anchor = `${SEED_VERSION}:${today}`;
  const ls = window.localStorage;
  try { if (ls.getItem(ANCHOR_KEY) === anchor) return; } catch { return; }

  const seed = buildDemo(today);
  const { docCache } = await import("./docCache");
  const rows = [];
  for (const d of seed.docs) {
    const blob = await drawPlaceholder(d);
    if (!blob || (await docCache.put(d.id, blob)) === undefined) continue;
    rows.push({
      id: d.id, tripId: TRIP_ID, kind: d.kind, traveller: d.traveller, hopId: d.hopId, stayId: d.stayId,
      path: `local/${d.id}`, fileName: `${d.id}.png`, mime: "image/png", size: blob.size,
      createdAt: `${seed.trip.startDate}T00:00:00${OFFSET}`,
    });
  }
  try {
    ls.setItem("tripper.state.v1", JSON.stringify({ trip: seed.trip, stays: seed.stays, legFills: seed.legFills }));
    ls.setItem("tripper.saves.v1", JSON.stringify(seed.saves));
    ls.setItem("tripper.cash.v1", JSON.stringify(seed.cash));
    ls.setItem("tripper.docs.v1", JSON.stringify(rows));
    // The demo never spends the Places key, so the map's stations come with it.
    if (DEMO_TRIP.stations) ls.setItem("tripper.stations.v1", JSON.stringify(DEMO_TRIP.stations));
    ls.setItem(ANCHOR_KEY, anchor);
  } catch { /* private mode: the app opens on setup, which still works */ }
}

/** Throws away the visitor's changes and starts again. */
export function resetDemo(): void {
  try {
    window.localStorage.removeItem(ANCHOR_KEY);
    window.localStorage.removeItem(GUIDE_KEY);   // Reset brings the guide back
  } catch { /* ignore */ }
  window.location.reload();
}

/* ---------- the first-visit guide ---------- */

/** What the guide offers to show. */
export type GuideStep = "map" | "show" | "trip";

/** Closed for good, or which steps have been tried. Absent: a first visit. */
export interface GuideState { closed?: boolean; tried?: GuideStep[] }

const GUIDE_KEY = "tripper.demo.guide.v1";

export function readGuide(): GuideState {
  if (!isDemo || typeof window === "undefined") return { closed: true };
  try { return JSON.parse(window.localStorage.getItem(GUIDE_KEY) ?? "{}") ?? {}; } catch { return {}; }
}

function writeGuide(g: GuideState): GuideState {
  try { window.localStorage.setItem(GUIDE_KEY, JSON.stringify(g)); } catch { /* the guide just comes back */ }
  return g;
}

export const closeGuide = (): GuideState => writeGuide({ ...readGuide(), closed: true });

export function triedGuide(step: GuideStep): GuideState {
  const g = readGuide();
  return writeGuide({ ...g, tried: [...new Set([...(g.tried ?? []), step])] });
}
