import { NextResponse } from "next/server";

// Proxies Places Autocomplete so GOOGLE_PLACES_API_KEY never reaches the browser.
// Returns an empty list when no key is configured, which makes the hotel field
// fall back to plain text entry rather than break.

export async function POST(request: Request) {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) return NextResponse.json({ configured: false, suggestions: [] });

  const { query, bias, sessionToken } = (await request.json()) as {
    query?: string;
    bias?: string;
    sessionToken?: string;
  };
  if (!query || query.trim().length < 2) {
    return NextResponse.json({ configured: true, suggestions: [] });
  }

  const res = await fetch("https://places.googleapis.com/v1/places:autocomplete", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Goog-Api-Key": key },
    body: JSON.stringify({
      input: bias ? `${query} ${bias}` : query,
      includedPrimaryTypes: ["lodging"],
      includedRegionCodes: ["th"],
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
