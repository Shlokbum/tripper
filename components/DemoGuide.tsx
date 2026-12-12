"use client";

// The demo's first-visit guide. Someone arriving from a CV lands mid-trip with
// no idea whose trip it is or where to look; this says what they're seeing and
// offers the three screens worth a tap, each one tap away.
//
// The demo build only (lib/demo.ts): the real app never renders it. It stays
// until closed, ticking what's been tried, and Reset brings it back.

import { useEffect, useRef, useState } from "react";
import type { GuideStep } from "@/lib/demo";
import { Icon, type IconName } from "./Icons";

const STEPS: { step: GuideStep; icon: IconName; item: (place: string) => string; meta: string }[] = [
  { step: "map", icon: "map", item: (place) => `Saved places in ${place}, on a map`, meta: "Hours, nearest station, what's walkable" },
  { step: "show", icon: "passport", item: () => "Show mode, in Tickets & docs", meta: "Everything for the check-in desk" },
  { step: "trip", icon: "list", item: () => "The whole trip", meta: "Every stay, and the legs between" },
];

export default function DemoGuide({ day, days, people, place, tried, onStep, onClose }: {
  /** 1-based: the day on screen. */
  day: number;
  days: number;
  people: number;
  /** Where the map step opens: the place with the most saves. */
  place: string;
  tried: GuideStep[];
  onStep: (step: GuideStep) => void;
  onClose: () => void;
}) {
  const nights = Math.max(1, days - 1);
  // The card floats over the day; a spacer its height keeps the end of the
  // day reachable by scrolling while it's open.
  const card = useRef<HTMLElement>(null);
  const [room, setRoom] = useState(0);
  useEffect(() => {
    const el = card.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setRoom(el.offsetHeight));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <>
    <div aria-hidden="true" style={{ height: room, flexShrink: 0 }} />
    <section ref={card} className="tp-root tp-demoguide" aria-label="About this demo">
      <div className="tp-demoguide-top">
        <p className="tp-demoguide-lead">
          You&rsquo;re on day {day} of a real {nights}&#8209;night Thailand trip by {people} friends.
        </p>
        <button type="button" className="tp-demoguide-close" aria-label="Close the guide" onClick={onClose}>
          <Icon name="close" size={18} />
        </button>
      </div>
      <p className="tp-meta">
        Dates are shifted so today is mid-trip. Friends&rsquo; names and documents are stand-ins.
      </p>
      <span className="tp-label">Try</span>
      <div className="tp-demoguide-steps">
        {STEPS.map((s) => {
          const done = tried.includes(s.step);
          return (
            <button key={s.step} type="button" className={done ? "tp-stub done" : "tp-stub"} onClick={() => onStep(s.step)}>
              <span className="tp-well"><Icon name={done ? "tick" : s.icon} size={18} /></span>
              <span className="tp-lines">
                <span className="tp-item">{s.item(place)}</span>
                <span className="tp-meta">{s.meta}</span>
              </span>
              <Icon name="next" size={18} />
            </button>
          );
        })}
      </div>
    </section>
    </>
  );
}
