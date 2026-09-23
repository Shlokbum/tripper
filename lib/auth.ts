"use client";

import { useEffect, useState } from "react";
import { getSupabase, isSupabaseConfigured } from "./supabase";
import { clearMirror, isNetworkError } from "./offline";

export type SessionState =
  | { status: "loading" }
  | { status: "no-auth-needed" }   // running on local storage
  | { status: "signed-out" }
  | { status: "signed-in"; email: string };

// Who was last signed in on this phone. A session lasts an hour and renews
// itself online; with no signal the renewal fails and Supabase reports no
// session. That isn't a sign-out — the trip is still on the phone — so the
// last person signed in stays signed in until signal says otherwise.
const LAST = "tripper.lastuser";

function remember(email: string) {
  try { window.localStorage.setItem(LAST, email); } catch { /* ignore */ }
}

function lastUser(): string | null {
  try { return window.localStorage.getItem(LAST); } catch { return null; }
}

/** Signed out for real: forget who it was, and the trip kept for them. */
function forget() {
  try { window.localStorage.removeItem(LAST); } catch { /* ignore */ }
  clearMirror();
}

export function useSession(): SessionState {
  const [state, setState] = useState<SessionState>({ status: "loading" });

  useEffect(() => {
    if (!isSupabaseConfigured) { setState({ status: "no-auth-needed" }); return; }
    const sb = getSupabase();
    if (!sb) { setState({ status: "no-auth-needed" }); return; }

    let alive = true;
    // Whoever was signed in here still is, until Supabase says otherwise. Its
    // renewal retries for up to 30 seconds without signal; the trip on the
    // phone shouldn't wait for that.
    const last = lastUser();
    if (last) setState({ status: "signed-in", email: last });

    sb.auth.getSession().then(({ data, error }) => {
      if (!alive) return;
      const email = data.session?.user?.email;
      if (email) { remember(email); setState({ status: "signed-in", email }); return; }
      if (error && isNetworkError(error) && last) return;   // no signal: stay signed in
      if (last) forget();
      setState({ status: "signed-out" });
    });

    const { data: sub } = sb.auth.onAuthStateChange((event, session) => {
      const email = session?.user?.email;
      if (email) { remember(email); setState({ status: "signed-in", email }); return; }
      if (event === "SIGNED_OUT") { forget(); setState({ status: "signed-out" }); }
      // No session without a sign-out is a renewal that couldn't reach the
      // server. getSession above has already decided what that means.
    });

    return () => { alive = false; sub.subscription.unsubscribe(); };
  }, []);

  return state;
}

/**
 * Password sign-in. Preferred over the email link: it needs no inbox, has no
 * rate limit, and works from an airport on bad wifi.
 */
export async function signInWithPassword(email: string, password: string): Promise<{ ok: boolean; message: string }> {
  const sb = getSupabase();
  if (!sb) return { ok: false, message: "No database connected." };
  const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
  if (error) return { ok: false, message: error.message };
  return { ok: true, message: "" };
}

/** Sets a password on the signed-in account, so email is never needed again. */
export async function setPassword(password: string): Promise<{ ok: boolean; message: string }> {
  const sb = getSupabase();
  if (!sb) return { ok: false, message: "No database connected." };
  const { error } = await sb.auth.updateUser({ password });
  if (error) return { ok: false, message: error.message };
  try { window.localStorage.setItem("tripper.haspassword", "1"); } catch { /* ignore */ }
  return { ok: true, message: "Password set." };
}

export function passwordProbablySet(): boolean {
  try { return window.localStorage.getItem("tripper.haspassword") === "1"; } catch { return false; }
}

/** Sends a sign-in link. Supabase's JS client picks up the session on return. */
export async function sendMagicLink(email: string): Promise<{ ok: boolean; message: string }> {
  const sb = getSupabase();
  if (!sb) return { ok: false, message: "No database connected." };

  const { error } = await sb.auth.signInWithOtp({
    email: email.trim(),
    options: { emailRedirectTo: window.location.origin },
  });

  if (error) return { ok: false, message: error.message };
  return { ok: true, message: "Check your email for the link." };
}

export async function signOut(): Promise<void> {
  await getSupabase()?.auth.signOut();
}
