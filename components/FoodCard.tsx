"use client";

// The food card, full screen — design/system FoodCard. Turned round and shown
// to the cook, like a document at a desk: large, and the screen stays on.

import { useEffect } from "react";
import type { FoodLine } from "@/lib/foodCard";
import { Icon } from "./Icons";

export default function FoodCard({ lines, onClose }: { lines: FoodLine[]; onClose: () => void }) {
  // Kept awake while it's out: a cook reads at their own pace.
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } };
    nav.wakeLock?.request("screen").then((l) => { lock = l; }).catch(() => {});
    return () => { lock?.release().catch(() => {}); };
  }, []);

  return (
    <div className="tp-viewer tp-root" role="dialog" aria-label="Food: no meat">
      <div className="tp-head">
        <button type="button" className="tp-back" aria-label="Back" onClick={onClose}><Icon name="prev" size={20} /></button>
        <span className="tp-lines">
          <span className="tp-head-title">Food: no meat</span>
          <span className="tp-meta">Turn the phone round for the cook</span>
        </span>
      </div>
      <div className="tp-food">
        {lines.map((l, i) => (
          <div key={l.local} className={`tp-food-line${i === 0 ? " lead" : ""}`}>
            <b lang="th">{l.local}</b>
            <span>{l.english}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
