import { NextResponse } from "next/server";
import { signedIn } from "@/lib/serverAuth";

// The nearest rail station to a saved place: metro, monorail, light rail or
// train. One Nearby Search per place, ever — the phone keeps the answer — so
// a trip's worth of saves stays far inside the 5,000 free a month.
//
// Nothing within 2 km means no station line on the card, which is the honest
// answer for most of an island.

const TYPES = ["subway_station", "light_rail_station", "train_station"];
const RADIUS_M = 2000;

export async function POST(request: Request) {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) return NextResponse.json({ configured: false });
  if (!(await signedIn(request))) return NextResponse.json({ error: "sign in first" }, { status: 401 });

  const { lat, lng } = (await request.json()) as { lat?: number; lng?: number };
  if (typeof lat !== "number" || typeof lng !== "number") {
    return NextResponse.json({ configured: true, error: "missing lat/lng" }, { status: 400 });
  }

  const res = await fetch("https://places.googleapis.com/v1/places:searchNearby", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": key,
      "X-Goog-FieldMask": "places.displayName,places.location",
    },
    body: JSON.stringify({
      includedTypes: TYPES,
      maxResultCount: 1,
      rankPreference: "DISTANCE",
      languageCode: "en",
      locationRestriction: { circle: { center: { latitude: lat, longitude: lng }, radius: RADIUS_M } },
    }),
  });
  if (!res.ok) return NextResponse.json({ configured: true, error: "lookup failed" });

  const data = (await res.json()) as {
    places?: { displayName?: { text?: string }; location?: { latitude?: number; longitude?: number } }[];
  };
  const p = data.places?.[0];
  const station = p?.displayName?.text && typeof p.location?.latitude === "number"
    ? { name: p.displayName.text, lat: p.location.latitude, lng: p.location.longitude }
    : null;
  return NextResponse.json({ configured: true, station });
}
