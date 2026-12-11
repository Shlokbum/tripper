import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/**
 * Set NEXT_PUBLIC_STORAGE=local to run entirely on browser storage even when
 * Supabase credentials are present — useful for development, for demoing
 * without an account, and for end-to-end tests that shouldn't need a sign-in.
 * The demo build (NEXT_PUBLIC_DEMO=1, lib/demo.ts) always runs this way.
 */
const forceLocal = process.env.NEXT_PUBLIC_STORAGE === "local" || process.env.NEXT_PUBLIC_DEMO === "1";

/** True once both env vars are set. Until then the app runs on local storage. */
export const isSupabaseConfigured = !forceLocal && Boolean(url && anonKey);

let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null;
  if (!client) {
    client = createClient(url as string, anonKey as string, {
      auth: { persistSession: true, autoRefreshToken: true },
    });
  }
  return client;
}
