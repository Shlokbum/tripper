// Who may spend the Places key. Server only.
//
// The API routes are public URLs; without a check, anyone who found one could
// run up the Places allowance. A signed-in user's access token is checked
// against Supabase, which is the only thing that can vouch for it.

/**
 * True when the request carries a live Supabase session. With no accounts —
 * local storage, or Supabase not configured — there is nothing to check
 * against, and the route is open as it always was.
 */
export async function signedIn(request: Request): Promise<boolean> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (process.env.NEXT_PUBLIC_STORAGE === "local" || process.env.NEXT_PUBLIC_DEMO === "1" || !url || !anon) return true;

  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "").trim();
  if (!token || token === anon) return false;
  try {
    const res = await fetch(`${url}/auth/v1/user`, {
      headers: { apikey: anon, Authorization: `Bearer ${token}` },
    });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * The Places key, or nothing. The demo build never spends it: its routes are
 * open to anyone (there are no accounts to check), so it answers as if no key
 * were set, even when one has been set there by mistake.
 */
export function placesKey(): string | undefined {
  if (process.env.NEXT_PUBLIC_DEMO === "1") return undefined;
  return process.env.GOOGLE_PLACES_API_KEY || undefined;
}
