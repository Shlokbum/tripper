import { NextResponse } from "next/server";

// Keeps the Supabase project awake between trips.
//
// Supabase pauses a free project after a week with no requests, and Tripper
// sits unused for weeks between trips. Vercel calls this once a day
// (vercel.json, "crons"): one real query against the database, as the app's
// own public key would make. Row security answers it with nothing, which is
// fine — the request is the point, not the answer. Free on both sides: one
// cron job is within Vercel's Hobby plan, one request a day within Supabase's.
//
// With CRON_SECRET set in Vercel, only Vercel's scheduler gets through: it
// sends the secret as a bearer token. Without one the route is open, and all
// it can do is the same harmless query.

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "not the scheduler" }, { status: 401 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return NextResponse.json({ configured: false });

  try {
    const res = await fetch(`${url}/rest/v1/trips?select=id&limit=1`, {
      headers: { apikey: anon, Authorization: `Bearer ${anon}` },
      cache: "no-store",
    });
    // A failure shows in Vercel's Cron Jobs log. Vercel doesn't retry, but it
    // runs again tomorrow — seven chances before a pause.
    if (!res.ok) return NextResponse.json({ ok: false, status: res.status }, { status: 502 });
    return NextResponse.json({ ok: true, at: new Date().toISOString() });
  } catch (e) {
    return NextResponse.json({ ok: false, error: e instanceof Error ? e.message : "unreachable" }, { status: 502 });
  }
}
