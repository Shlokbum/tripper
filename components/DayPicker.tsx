"use client";

// Going to a day without swiping to it — design/system DayPicker.
//
// Ten days is nine swipes to the far end of a trip, and the far end is where
// the long stay usually is. The pager caption opens this instead.
//
// A row answers the only question you have while looking: where will I be,
// and when is that. The place leads; you know Bangkok, not day seven.

import { useEffect, useRef } from "react";
import { formatLong, formatShort } from "@/lib/dates";
import type { DayPlan } from "@/lib/days";
import { sceneFor } from "@/lib/scenes";

export default function DayPicker({ days, index, todayIndex, tripName, onPick, onClose }: {
  days: DayPlan[];
  /** The day you're on, filled in so the list opens saying where you are. */
  index: number;
  /** The day that is actually today, when today falls inside the trip. */
  todayIndex: number | null;
  tripName?: string;
  onPick: (i: number) => void;
  onClose: () => void;
}) {
  const here = useRef<HTMLButtonElement>(null);

  // The span comes from the days on screen, not from the trip's own dates:
  // formatRange counts nights and would stop a day short of the last row.
  const span = days.length
    ? `${formatShort(days[0].date)} – ${formatShort(days[days.length - 1].date)}`
    : "";
  const title = [tripName, span].filter(Boolean).join(" · ");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Ten days fit; thirty don't. Open on the day you're already on either way.
  useEffect(() => {
    here.current?.scrollIntoView({ block: "center" });
  }, []);

  return (
    <div className="tp-scrim" role="dialog" aria-modal="true" aria-label="Go to a day"
         onClick={onClose}>
      <div className="tp-days" onClick={(e) => e.stopPropagation()}>
        <div className="tp-grab" aria-hidden="true" />
        <div className="tp-days-head">
          <span className="tp-go-name">Go to a day</span>
          {title && <span className="tp-meta">{title}</span>}
        </div>
        <div className="tp-days-list">
          {days.map((d, i) => (
            <button key={d.date} type="button" className="tp-day"
                    ref={i === index ? here : undefined}
                    aria-current={i === index ? "true" : "false"}
                    onClick={() => onPick(i)}>
              <Swatch place={d.place} />
              <span className="tp-lines">
                <span className="tp-day-place">{d.place}</span>
                <span className="tp-meta">
                  {i === todayIndex ? "Today · " : ""}{formatLong(d.date)}
                </span>
              </span>
              <span className="tp-day-n">Day {i + 1}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * The place's scene as a tile: sky, land, water, no detail. Consecutive days
 * in one place share a colour, so Bangkok reads as a block without counting
 * rows — the same cue you've been swiping past.
 */
function Swatch({ place }: { place: string }) {
  const scene = sceneFor(place);
  return (
    <span className={`tp-swatch ${scene.palette}`} aria-hidden="true">
      <b /><i />
    </span>
  );
}
