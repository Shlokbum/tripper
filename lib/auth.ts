"use client";

import { useEffect, useState } from "react";
import { getSupabase, isSupabaseConfigured } from "./supabase";

export type SessionState =
  | { status: "loading" }
  | { status: "no-auth-needed" }   // running on local storage
  | { status: "signed-out" }
  | { status: "signed-in"; email: string };

export function useSession(): SessionState {
  const [state, setState] = useState<SessionState>({ status: "loading" });

  useEffect(() => {
    if (!isSupabaseConfigured) { setState({ status: "no-auth-needed" }); return; }
    const sb = getSupabase();
    if (!sb) { setState({ status: "no-auth-needed" }); return; }

    let alive = true;
    sb.auth.getSession().then(({ data }) => {
      if (!alive) return;
      const email = data.session?.user?.email;
      setState(email ? { status: "signed-in", email } : { status: "signed-out" });
    });

    const { data: sub } = sb.auth.onAuthStateChange((_event, session) => {
      const email = session?.user?.email;
      setState(email ? { status: "signed-in", email } : { status: "signed-out" });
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
