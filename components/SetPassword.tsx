"use client";

import { useState } from "react";
import { passwordProbablySet, setPassword } from "@/lib/auth";

/**
 * Offered once after an email-link sign-in. Supabase's free email sender allows
 * only a couple of messages an hour, so depending on an inbox to reach your own
 * itinerary is a poor bet from an airport.
 */
export default function SetPassword() {
  const [dismissed, setDismissed] = useState(() => {
    if (passwordProbablySet()) return true;
    try { return window.localStorage.getItem("tripper.pwprompt") === "dismissed"; } catch { return false; }
  });
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  if (dismissed || done) return null;

  const dismiss = () => {
    try { window.localStorage.setItem("tripper.pwprompt", "dismissed"); } catch { /* ignore */ }
    setDismissed(true);
  };

  const save = async () => {
    setBusy(true); setError("");
    const res = await setPassword(value);
    setBusy(false);
    if (res.ok) setDone(true); else setError(res.message);
  };

  if (!open) {
    return (
      <div className="prompt">
        <span>Set a password so you don&rsquo;t need email to sign in.</span>
        <div className="prompt-row">
          <button className="tiny fill" onClick={() => setOpen(true)}>Set one</button>
          <button className="tiny ghost" onClick={dismiss}>Not now</button>
        </div>
      </div>
    );
  }

  return (
    <div className="prompt">
      <div className="fld">
        <label className="fl" htmlFor="newpw">New password</label>
        <input id="newpw" type="password" autoComplete="new-password" value={value}
               placeholder="at least 8 characters"
               onChange={(e) => setValue(e.target.value)}
               onKeyDown={(e) => { if (e.key === "Enter" && value.length >= 8) void save(); }} />
      </div>
      {error && <span className="flag warn">{error}</span>}
      <div className="prompt-row">
        <button className="tiny fill" disabled={busy || value.length < 8} onClick={() => void save()}>
          {busy ? "Saving…" : "Save"}
        </button>
        <button className="tiny ghost" onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </div>
  );
}
