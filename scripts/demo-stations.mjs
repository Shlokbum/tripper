// The nearest station to every save in the demo trip, looked up once here so
// the demo, which never spends the Places key, still shows them on its map.
//
//   node --env-file=.env.local scripts/demo-stations.mjs
//
// One Nearby Search per save with a location, the same search as
// app/api/places/station (keep the two alike). Written into lib/demoTrip.json
// as "stations", keyed the way components/SavedMap.tsx keys them.

import { readFileSync, writeFileSync } from "node:fs";

const FILE = new URL("../lib/demoTrip.json", import.meta.url);
const key = process.env.GOOGLE_PLACES_API_KEY;
if (!key) throw new Error("GOOGLE_PLACES_API_KEY isn't set: run with --env-file=.env.local");

const demo = JSON.parse(readFileSync(FILE, "utf8"));
const spot = (p) => `${p.lat.toFixed(4)},${p.lng.toFixed(4)}`;
const stations = {};

for (const s of demo.saves.filter((s) => typeof s.lat === "number" && typeof s.lng === "number")) {
  if (spot(s) in stations) continue;
  const res = await fetch("https://places.googleapis.com/v1/places:searchNearby", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key,
      "X-Goog-FieldMask": "places.displayName,places.location" },
    body: JSON.stringify({
      includedTypes: ["subway_station", "light_rail_station", "train_station"],
      maxResultCount: 1, rankPreference: "DISTANCE", languageCode: "en",
      locationRestriction: { circle: { center: { latitude: s.lat, longitude: s.lng }, radius: 2000 } },
    }),
  });
  if (!res.ok) throw new Error(`Places answered ${res.status} for ${s.name}`);
  const p = (await res.json()).places?.[0];
  stations[spot(s)] = p?.displayName?.text && typeof p.location?.latitude === "number"
    ? { name: p.displayName.text, lat: p.location.latitude, lng: p.location.longitude } : null;
  console.log(`${s.area} · ${s.name} → ${stations[spot(s)]?.name ?? "none within 2 km"}`);
}

writeFileSync(FILE, JSON.stringify({ ...demo, stations }, null, 2) + "\n");
console.log(`\n${Object.keys(stations).length} lookups written to lib/demoTrip.json`);
