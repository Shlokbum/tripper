"use client";

// Copying a reference: the same behaviour wherever a PNR or booking ref shows.
// Clipboard access can be refused — the code is on screen to read out, so a
// refusal changes nothing and is never reported as an error.

import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icons";

export function useCopy(value: string) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 1800);
    } catch { /* clipboard blocked */ }
  };
  return { copied, copy };
}

/** Icon only, for a reference in a tight row. Turns to a tick for a moment. */
export function CopyIcon({ value, what, onDone }: { value: string; what: string; onDone?: () => void }) {
  const { copied, copy } = useCopy(value);
  return (
    <button type="button" className="tp-copy icon" aria-live="polite"
            aria-label={copied ? `${what} copied` : `Copy ${what}`}
            onClick={(e) => { e.stopPropagation(); copy(); onDone?.(); }}>
      <Icon name={copied ? "tick" : "copy"} size={17} />
    </button>
  );
}

/** Labelled, for the reference on a hop's own screen. */
export function CopyCode({ label, value }: { label: string; value: string }) {
  const { copied, copy } = useCopy(value);
  return (
    <div className="tp-code">
      <span className="tp-lines">
        <span className="tp-label">{label}</span>
        <span className="tp-code-value">{value}</span>
      </span>
      <button type="button" className="tp-copy wide" onClick={copy} aria-live="polite">
        <Icon name={copied ? "tick" : "copy"} size={16} />{copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}
