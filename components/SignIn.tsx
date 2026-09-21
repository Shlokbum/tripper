"use client";

import { useState } from "react";
import { sendMagicLink } from "@/lib/auth";

export default function SignIn() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    if (!email.includes("@")) return;
    setBusy(true); setError("");
    const res = await sendMagicLink(email);
    setBusy(false);
    if (res.ok) setSent(true); else setError(res.message);
  };

  if (sent) {
    return (
      <main className="shell">
        <div className="topbar"><span>TRIPPER</span><span className="badge">◉ SYNCED</span></div>
        <div className="pane">
          <h1 className="ask">Check your email</h1>
          <p className="hint">
            A sign-in link is on its way to {email}. Open it on this device and you&rsquo;ll land
            back here, signed in.
          </p>
          <div className="btnrow stack">
            <button className="ghost" onClick={() => { setSent(false); setError(""); }}>
              Use a different address
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="shell">
      <div className="topbar"><span>TRIPPER</span><span className="badge">◉ SYNCED</span></div>
      <div className="pane">
        <h1 className="ask">Sign in</h1>
        <p className="hint">No password. We email you a link, you tap it, you&rsquo;re in.</p>

        <div className="fld">
          <label className="fl" htmlFor="email">Email</label>
          <input id="email" type="email" inputMode="email" autoComplete="email"
                 value={email} placeholder="you@example.com"
                 onChange={(e) => setEmail(e.target.value)}
                 onKeyDown={(e) => { if (e.key === "Enter") void submit(); }} />
        </div>

        {error && <span className="flag warn">{error}</span>}

        <div className="btnrow stack">
          <button className="fill" disabled={busy || !email.includes("@")} onClick={() => void submit()}>
            {busy ? "Sending…" : "Send me a link"}
          </button>
        </div>
      </div>
    </main>
  );
}
