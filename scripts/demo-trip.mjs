// Turns the real trip's export into the demo trip.
//
//   1. Run scripts/demo-export.sql in the Supabase SQL editor.
//   2. Save the cell it returns as private/demo-export.json (gitignored).
//   3. node scripts/demo-trip.mjs            (or: node scripts/demo-trip.mjs <in> <out>)
//
// Writes lib/demoTrip.json and prints every note and address in it, for the
// owner to read before it's committed. The query already leaves out documents,
// cash, booking references, seats, phones and names; this drops anything that
// slipped through anyway, renumbers every id, and drops hops orphaned by a
// deleted stay (CLAUDE.md, "Transit outlives its leg").

import { readFileSync, writeFileSync } from "node:fs";

const IN = process.argv[2] ?? new URL("../private/demo-export.json", import.meta.url);
const OUT = process.argv[3] ?? new URL("../lib/demoTrip.json", import.meta.url);

let raw = readFileSync(IN, "utf8").trim();
// The SQL editor may hand the cell back quoted, or as a one-row table.
if (raw.startsWith('"')) raw = JSON.parse(raw);
let data = JSON.parse(raw);
if (Array.isArray(data)) data = data[0];
if (data && data.demo) data = typeof data.demo === "string" ? JSON.parse(data.demo) : data.demo;

const t = data.trip;
const segs = data.segments ?? [];
const has = (v) => v !== null && v !== undefined && v !== "";
const pick = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => has(v)));

// Stays, by arrival, renumbered s1, s2 …
const rawStays = segs.filter((s) => s.kind === "stay")
  .sort((a, b) => String(a.arrive_date).localeCompare(String(b.arrive_date)));
const stayId = new Map(rawStays.map((s, i) => [s.id, `s${i + 1}`]));
const stays = rawStays.map((s) => pick({
  id: stayId.get(s.id), kind: "stay",
  placeName: s.place_name, arriveDate: s.arrive_date, departDate: s.depart_date,
  hotelName: s.hotel_name, hotelPlaceId: s.hotel_place_id, lat: s.lat, lng: s.lng,
  addressLatin: s.address_latin, addressLocal: s.address_local, notes: s.notes,
}));

// Hops, under re-keyed legs. A key naming a stay that's gone is an orphan: dropped.
const rekey = (key) => {
  const ends = String(key).split(">").map((e) => (e === "origin" ? e : stayId.get(e)));
  return ends.every(Boolean) ? ends.join(">") : null;
};
const legFills = {};
let n = 0, orphans = 0;
for (const s of segs.filter((s) => s.kind !== "stay" && s.leg_key)
  .sort((a, b) => (a.hop_order ?? 0) - (b.hop_order ?? 0))) {
  const key = rekey(s.leg_key);
  if (!key) { orphans++; continue; }
  (legFills[key] ||= []).push(pick({
    id: `h${++n}`, mode: s.mode, isBooked: s.is_booked === true,
    carrier: s.carrier, reference: s.reference,
    fromPoint: s.from_point, toPoint: s.to_point,
    departTime: s.depart_time, arriveTime: s.arrive_time,
    fromTerminal: s.from_terminal, toTerminal: s.to_terminal,
    baggage: s.baggage, notes: s.notes,
  }));
}

const saves = (data.saves ?? []).map((p) => pick({
  area: p.area, name: p.name, category: p.category, note: p.note,
  placeId: p.place_id, addressLatin: p.address_latin, lat: p.lat, lng: p.lng,
  hours: p.hours, visitedAt: p.visited_at,
}));

// Open on the second day of the longest stay: a full day somewhere, not a travel day.
const nights = (s) => Math.round((Date.parse(s.departDate) - Date.parse(s.arriveDate)) / 86_400_000);
const longest = stays.reduce((a, b) => (nights(b) > nights(a) ? b : a), stays[0]);
const next = new Date(`${longest.arriveDate}T12:00:00Z`);
next.setUTCDate(next.getUTCDate() + (nights(longest) > 1 ? 1 : 0));
const openOn = next.toISOString().slice(0, 10);   // a fixed noon-UTC date, not a local one

const demo = {
  source: `Exported from the real trip, ${new Date().toISOString().slice(0, 10)}`,
  openOn,
  trip: pick({
    name: t.name, countryCode: t.country_code, startDate: t.start_date, endDate: t.end_date,
    timezone: t.timezone, originCity: t.origin_city,
  }),
  travellers: typeof t.travellers === "number" ? t.travellers : 4,
  stays, legFills, saves,
};
writeFileSync(OUT, JSON.stringify(demo, null, 2) + "\n");

// What the owner has to read.
const lines = [];
for (const s of stays) {
  if (s.notes) lines.push(`stay  ${s.placeName} · ${s.hotelName ?? ""}: notes — ${s.notes}`);
  if (s.addressLatin || s.addressLocal) {
    lines.push(`stay  ${s.placeName} · ${s.hotelName ?? ""}: address — ${s.addressLatin ?? ""}${s.hotelPlaceId ? "" : "  (no Google place: a private rental?)"}`);
  }
}
for (const [k, hops] of Object.entries(legFills)) for (const h of hops) if (h.notes) lines.push(`hop   ${k} ${h.mode ?? ""}: notes — ${h.notes}`);
for (const p of saves) if (p.note) lines.push(`save  ${p.area} · ${p.name}: ${p.note}`);

console.log(`Wrote lib/demoTrip.json: ${stays.length} stays, ${n} hops, ${saves.length} saves; opens on ${openOn}.`);
if (orphans) console.log(`Dropped ${orphans} hop(s) left behind by a deleted stay.`);
console.log(`\nRead each of these before committing (${lines.length}):\n`);
for (const l of lines) console.log("  " + l);
