import { NextResponse } from "next/server";
import { fromGoogle } from "@/lib/hours";
import { signedIn } from "@/lib/serverAuth";

// A place's details, in two shapes.
//
// A hotel is fetched twice — once in Latin script, once in the local script —
// so a stay carries both addresses. The local-script one is what you show a
// driver, and it is the single most-used field in the app.
//
// A saved place is fetched once, in English, with its opening hours: nobody
// shows a driver the address of a temple, and when it's open is what decides
// whether you go.
//
// Phone numbers and opening hours are Place Details Enterprise fields, which
// Google allows 1,000 of a month for free. A trip's hotels and saves, each
// fetched once, stay far inside that. Signed in only, like every Places route.

const HOTEL_FIELDS = "id,displayName,formattedAddress,location,internationalPhoneNumber";
const SAVE_FIELDS = "id,displayName,formattedAddress,location,regularOpeningHours";

interface GooglePlace {
  displayName?: { text?: string };
  formattedAddress?: string;
  location?: { latitude?: number; longitude?: number };
  internationalPhoneNumber?: string;
  regularOpeningHours?: unknown;
}

/** The place, or Google's status code when it refused. */
async function fetchPlace(placeId: string, key: string, languageCode: string, fields: string):
    Promise<GooglePlace | number> {
  const res = await fetch(
    `https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}?languageCode=${languageCode}`,
    { headers: { "X-Goog-Api-Key": key, "X-Goog-FieldMask": fields } }
  );
  if (!res.ok) return res.status;
  return (await res.json()) as GooglePlace;
}

export async function POST(request: Request) {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) return NextResponse.json({ configured: false });
  if (!(await signedIn(request))) return NextResponse.json({ error: "sign in first" }, { status: 401 });

  const { placeId, localLanguage, for: purpose } = (await request.json()) as {
    placeId?: string;
    localLanguage?: string;
    for?: "save";
  };
  if (!placeId) return NextResponse.json({ configured: true, error: "missing placeId" }, { status: 400 });

  if (purpose === "save") {
    const got = await fetchPlace(placeId, key, "en", SAVE_FIELDS);
    // The status goes back so the app can tell a place Google no longer knows
    // (don't ask again) from a bad moment (ask next time).
    if (typeof got === "number") return NextResponse.json({ configured: true, error: "lookup failed", status: got });
    return NextResponse.json({
      configured: true,
      place: {
        placeId,
        name: got.displayName?.text ?? "",
        addressLatin: got.formattedAddress ?? "",
        lat: got.location?.latitude,
        lng: got.location?.longitude,
        hours: fromGoogle(got.regularOpeningHours),
      },
    });
  }

  const [latin, local] = await Promise.all([
    fetchPlace(placeId, key, "en", HOTEL_FIELDS),
    fetchPlace(placeId, key, localLanguage || "th", HOTEL_FIELDS),
  ]);

  if (typeof latin === "number") {
    return NextResponse.json({ configured: true, error: "lookup failed", status: latin });
  }
  const localAddress = typeof local === "number" ? "" : local.formattedAddress ?? "";

  return NextResponse.json({
    configured: true,
    place: {
      placeId,
      name: latin.displayName?.text ?? "",
      addressLatin: latin.formattedAddress ?? "",
      addressLocal: localAddress,
      lat: latin.location?.latitude,
      lng: latin.location?.longitude,
      phone: latin.internationalPhoneNumber ?? "",
    },
  });
}
