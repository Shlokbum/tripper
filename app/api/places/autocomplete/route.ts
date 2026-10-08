import { NextResponse } from "next/server";
import { signedIn } from "@/lib/serverAuth";

// Proxies Places Autocomplete so GOOGLE_PLACES_API_KEY never reaches the browser.
// Returns an empty list when no key is configured, which makes the hotel field
// fall back to plain text entry rather than break. Signed in only, like every
// Places route: the URL is public, the allowance is yours.

export async function POST(request: Request) {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) return NextResponse.json({ configured: false, suggestions: [] });
  if (!(await signedIn(request))) return NextResponse.json({ error: "sign in first" }, { status: 401 });

  const { query, bias, biasLat, biasLng, sessionToken } = (await request.json()) as {
    query?: string;
    bias?: string;
    biasLat?: number;
    biasLng?: number;
    sessionToken?: string;
  };
  if (!query || query.trim().length < 2) {
    return NextResponse.json({ configured: true, suggestions: [] });
  }

  // No includedPrimaryTypes filter.
  //
  // Restricting to "lodging" looked sensible and quietly broke real searches:
  // plenty of guesthouses and villas are not classified as lodging, so they were
  // filtered out and Google returned loose name matches instead. Missing the
  // hotel you are actually staying in is far worse than showing a café.
  //
  // Bias by coordinates where we have them. Appending the town to the search
  // text — the previous approach — pollutes the query and matches neighbours.
  const hasCoords = typeof biasLat === "number" && typeof biasLng === "number";
  const res = await fetch("https://places.googleapis.com/v1/places:autocomplete", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key },
    body: JSON.stringify({
      input: hasCoords ? query : bias ? `${query} ${bias}` : query,
      includedRegionCodes: ["th"],
      ...(hasCoords
        ? { locationBias: { circle: { center: { latitude: biasLat, longitude: biasLng }, radius: 25000 } } }
        : {}),
      sessionToken,
    }),
  });

  if (!res.ok) {
    return NextResponse.json({ configured: true, suggestions: [], error: res.status }, { status: 200 });
  }

  const data = (await res.json()) as {
    suggestions?: { placePrediction?: { placeId: string; text?: { text?: string }; structuredFormat?: { mainText?: { text?: string }; secondaryText?: { text?: string } } } }[];
  };

  const suggestions = (data.suggestions ?? [])
    .map((s) => s.placePrediction)
    .filter(Boolean)
    .slice(0, 5)
    .map((p) => ({
      placeId: p!.placeId,
      name: p!.structuredFormat?.mainText?.text ?? p!.text?.text ?? "",
      secondary: p!.structuredFormat?.secondaryText?.text ?? "",
    }));

  return NextResponse.json({ configured: true, suggestions });
}
