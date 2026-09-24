// Calling the app's own Places routes, signed in. Browser only.

import { getSupabase } from "./supabase";

/** POST to /api/places/<route> with the session's token, so the route knows it's you. */
export async function placesPost(route: string, body: unknown): Promise<Response> {
  const token = (await getSupabase()?.auth.getSession())?.data.session?.access_token;
  return fetch(`/api/places/${route}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  });
}
