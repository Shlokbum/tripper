// The map of a place's saves: what it shows and what it costs. Pure functions,
// apart from the Google style, which is data.
//
// Google charges per map load past 10,000 a month, and the quota console won't
// let this project cap it (every limit reads "Adjustable: No"). So the app caps
// itself: one map per app session, reused (components/SavedMap.tsx), and no more
// than MAX_LOADS_A_DAY a day on a phone. A bug that loops can't get past that.

export const MAX_LOADS_A_DAY = 50;

export interface Point {
  lat: number;
  lng: number;
}

/** Has somewhere a pin can go. A save with only a Google id has no coordinates. */
export function hasPoint<T extends { lat?: number; lng?: number }>(x: T): x is T & Point {
  return typeof x.lat === "number" && typeof x.lng === "number"
    && Number.isFinite(x.lat) && Number.isFinite(x.lng);
}

/** Metres between two points, as the crow flies. */
export function metresBetween(a: Point, b: Point): number {
  const R = 6371000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** "450 m", "1.1 km", "12 km" — rounded the way you'd say it. */
export function formatDistance(m: number): string {
  if (m < 950) return `${Math.max(50, Math.round(m / 50) * 50)} m`;
  if (m < 9950) return `${(m / 1000).toFixed(1)} km`;
  return `${Math.round(m / 1000)} km`;
}

/** How far a walk is worth offering: the owner's own "2 km walking is fine". */
export const WALKABLE_M = 2000;

/**
 * Minutes on foot, from a straight line: streets add about a third, at 80 m a
 * minute, rounded to 5 and never under 5. Beyond walking distance, nothing —
 * that's a ride, and the card's Map button has the ride apps. An estimate,
 * which is why the card says "about".
 */
export function walkMinutes(m: number): number | null {
  if (!Number.isFinite(m) || m < 0 || m > WALKABLE_M) return null;
  return Math.max(5, Math.round((m * 1.3) / 80 / 5) * 5);
}

/**
 * The nearest other save still to go, among those that can be pinned. Places
 * you've been aren't next; the one you're looking at isn't its own neighbour.
 */
export function closestOther<T extends { id: string; lat?: number; lng?: number; visitedAt?: string }>(
  from: T & Point, saves: T[],
): { save: T & Point; metres: number } | null {
  let best: { save: T & Point; metres: number } | null = null;
  for (const s of saves) {
    if (s.id === from.id || s.visitedAt || !hasPoint(s)) continue;
    const metres = metresBetween(from, s);
    if (!best || metres < best.metres) best = { save: s, metres };
  }
  return best;
}

/** Storage the counter can live in: localStorage, or a stand-in in tests. */
export interface KeyValue {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}

const LOADS_KEY = "tripper.maploads.v1";

/**
 * Count one map load against today's allowance. False when today's is spent,
 * and then nothing is counted. Storage that fails (a private window) allows
 * the load: the cap guards against a loop, not against the person.
 */
export function takeMapLoad(store: KeyValue | null, today: string, max = MAX_LOADS_A_DAY): boolean {
  if (!store) return true;
  try {
    const raw = JSON.parse(store.getItem(LOADS_KEY) ?? "null") as { day?: string; n?: number } | null;
    const n = raw?.day === today && typeof raw.n === "number" ? raw.n : 0;
    if (n >= max) return false;
    store.setItem(LOADS_KEY, JSON.stringify({ day: today, n: n + 1 }));
    return true;
  } catch {
    return true;
  }
}

/**
 * Google Maps, searching near wherever you are. The app doesn't search the
 * world; Maps does that better, and it's free to hand over.
 */
export function nearbySearchUrl(what: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${what} near me`)}`;
}

/** What the "find nearby" row offers. Things you need at short notice. */
export const NEARBY = ["7-Eleven", "ATM", "Pharmacy"] as const;

/** The nearest station to a point, as the server found it. */
export interface Station {
  name: string;
  lat: number;
  lng: number;
}

/**
 * Google's map, quietened to Tripper's colours. Shops, restaurants and hotels
 * are off — the only places worth marking are the ones you saved. Temples,
 * parks and sights stay as landmarks, and so does transit, which the
 * TransitLayer then draws in each operator's colours.
 */
export const MAP_STYLE: google.maps.MapTypeStyle[] = [
  // Land only. A colour on every geometry also paints the metro lines the
  // land colour, and they vanish.
  { featureType: "landscape", elementType: "geometry", stylers: [{ color: "#F3F4F1" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#6B7B7E" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#FFFFFF" }, { weight: 3 }] },
  { featureType: "administrative.land_parcel", stylers: [{ visibility: "off" }] },
  // District names come in two scripts in Thailand and say nothing a pin needs.
  { featureType: "administrative.neighborhood", elementType: "labels", stylers: [{ visibility: "off" }] },
  { featureType: "landscape.man_made", elementType: "geometry", stylers: [{ color: "#EEEFEB" }] },

  // No icons but yours and the stations'. Landmarks keep their names.
  { featureType: "poi", elementType: "labels.icon", stylers: [{ visibility: "off" }] },
  { featureType: "poi.business", stylers: [{ visibility: "off" }] },
  { featureType: "poi.government", stylers: [{ visibility: "off" }] },
  { featureType: "poi.medical", stylers: [{ visibility: "off" }] },
  { featureType: "poi.school", stylers: [{ visibility: "off" }] },
  { featureType: "poi.sports_complex", stylers: [{ visibility: "off" }] },
  { featureType: "poi.park", elementType: "geometry", stylers: [{ color: "#DDE9D8" }] },
  { featureType: "poi.park", elementType: "labels.text.fill", stylers: [{ color: "#6E8A6A" }] },

  { featureType: "road", elementType: "geometry.fill", stylers: [{ color: "#FFFFFF" }] },
  { featureType: "road", elementType: "geometry.stroke", stylers: [{ color: "#E2E0DA" }] },
  { featureType: "road", elementType: "labels.icon", stylers: [{ visibility: "off" }] },
  { featureType: "road", elementType: "labels.text.fill", stylers: [{ color: "#8C9193" }] },
  { featureType: "road.highway", elementType: "geometry.fill", stylers: [{ color: "#FFFFFF" }] },
  { featureType: "road.highway", elementType: "geometry.stroke", stylers: [{ color: "#D9D6CE" }] },
  { featureType: "road.local", elementType: "labels", stylers: [{ visibility: "off" }] },

  { featureType: "transit.station.bus", stylers: [{ visibility: "off" }] },
  { featureType: "transit.station.rail", elementType: "labels.text.fill", stylers: [{ color: "#3F5256" }] },

  { featureType: "water", elementType: "geometry", stylers: [{ color: "#CBDCE3" }] },
  { featureType: "water", elementType: "labels.text.fill", stylers: [{ color: "#6E8C97" }] },
];
