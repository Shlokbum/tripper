"use client";

import { useState } from "react";
import { sendMagicLink, signInWithPassword } from "@/lib/auth";

type Mode = "password" | "link";

export default function SignIn() {
  const [mode, setMode] = useState<Mode>("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    setBusy(true); setError("");
    const res = mode === "password"
      ? await signInWithPassword(email, password)
      : await sendMagicLink(email);
    setBusy(false);
    if (!res.ok) { setError(res.message); return; }
    if (mode === "link") setSent(true);
  };

  const rateLimited = /rate limit/i.test(error);

  if (sent) {
    return (
      <Frame>
        <h1 className="ask">Check your email</h1>
        <p className="hint">
          A sign-in link is on its way to {email}. Open it on this device and you&rsquo;ll land
          back here, signed in.
        </p>
        <div className="btnrow stack">
          <button className="ghost" onClick={() => { setSent(false); setError(""); }}>Back</button>
        </div>
      </Frame>
    );
  }

  return (
    <Frame>
      <h1 className="ask">Sign in</h1>

      <div className="fld">
        <label className="fl" htmlFor="email">Email</label>
        <input id="email" type="email" inputMode="email" autoComplete="email"
               value={email} placeholder="you@example.com"
               onChange={(e) => setEmail(e.target.value)} />
      </div>

      {mode === "password" && (
        <div className="fld">
          <label className="fl" htmlFor="pw">Password</label>
          <input id="pw" type="password" autoComplete="current-password"
                 value={password}
                 onChange={(e) => setPassword(e.target.value)}
                 onKeyDown={(e) => { if (e.key === "Enter") void submit(); }} />
        </div>
      )}

      {error && <span className="flag warn">{error}</span>}
      {rateLimited && (
        <p className="hint">
          Supabase only sends a couple of these an hour on the free plan. Wait about an
          hour, or sign in with a password if you&rsquo;ve set one.
        </p>
      )}

      <div className="btnrow stack">
        <button className="fill"
                disabled={busy || !email.includes("@") || (mode === "password" && password.length < 6)}
                onClick={() => void submit()}>
          {busy ? "…" : mode === "password" ? "Sign in" : "Send me a link"}
        </button>
        <button className="ghost" onClick={() => { setMode(mode === "password" ? "link" : "password"); setError(""); }}>
          {mode === "password" ? "Email me a link instead" : "Use a password instead"}
        </button>
      </div>

      {mode === "password" && (
        <p className="hint">
          No password yet? Sign in with a link once, then set one — you won&rsquo;t need
          email again.
        </p>
      )}
    </Frame>
  );
}

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <main className="shell">
      <div className="topbar"><span>TRIPPER</span><span className="badge">◉ SYNCED</span></div>
      <div className="pane">{children}</div>
    </main>
  );
}
