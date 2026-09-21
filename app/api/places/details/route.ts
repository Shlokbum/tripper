import { NextResponse } from "next/server";

// Fetches a place twice — once in Latin script, once in the local script — so a
// stay carries both addresses. The local-script one is what you show a driver,
// and it is the single most-used field in the app.
//
// Field mask keeps this on the cheapest Places SKU.

// internationalPhoneNumber sits in a pricier Places tier than the address
// fields, but at a handful of hotels per trip it stays inside the free
// allowance — and a number you can tap at the door is worth it.
const FIELDS = "id,displayName,formattedAddress,location,internationalPhoneNumber";

async function fetchPlace(placeId: string, key: string, languageCode: string) {
  const res = await fetch(
    `https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}?languageCode=${languageCode}`,
    { headers: { "X-Goog-Api-Key": key, "X-Goog-FieldMask": FIELDS } }
  );
  if (!res.ok) return null;
  return (await res.json()) as {
    displayName?: { text?: string };
    formattedAddress?: string;
    location?: { latitude?: number; longitude?: number };
    internationalPhoneNumber?: string;
  };
}

export async function POST(request: Request) {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) return NextResponse.json({ configured: false });

  const { placeId, localLanguage } = (await request.json()) as {
    placeId?: string;
    localLanguage?: string;
  };
  if (!placeId) return NextResponse.json({ configured: true, error: "missing placeId" }, { status: 400 });

  const [latin, local] = await Promise.all([
    fetchPlace(placeId, key, "en"),
    fetchPlace(placeId, key, localLanguage || "th"),
  ]);

  if (!latin) return NextResponse.json({ configured: true, error: "lookup failed" }, { status: 200 });

  return NextResponse.json({
    configured: true,
    place: {
      placeId,
      name: latin.displayName?.text ?? "",
      addressLatin: latin.formattedAddress ?? "",
      addressLocal: local?.formattedAddress ?? "",
      lat: latin.location?.latitude,
      lng: latin.location?.longitude,
      phone: latin.internationalPhoneNumber ?? "",
    },
  });
}
