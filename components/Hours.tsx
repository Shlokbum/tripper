"use client";

// Opening hours on screen — design/system MapCard and SavedPlace.
//
// The times are the place's own, so they're read in the trip's timezone, never
// the phone's (lib/hours.ts). No hours from Google means nothing is drawn:
// missing isn't wrong.

import { Fragment, useEffect, useState } from "react";
import { hoursLine, isOpenLine, weekLines } from "@/lib/hours";
import { localWeekMoment } from "@/lib/now";
import type { OpeningHours } from "@/lib/types";
import { Icon } from "./Icons";

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** The time, renewed every minute, so "Open" turns to "Closed" while you look. One per screen. */
export function useMinute(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(t);
  }, []);
  return now;
}

/** "Open · closes 15:30", in brand while open. */
export function HoursLine({ hours, timezone, now }: {
  hours?: OpeningHours; timezone: string; now: Date;
}) {
  const line = hoursLine(hours, localWeekMoment(timezone, now));
  if (!line) return null;
  return (
    <span className={`tp-hours${isOpenLine(line) ? " open" : ""}`}>
      <Icon name="clock" size={13} />{line}
    </span>
  );
}

/** All seven days, Monday first, today picked out. */
export function WeekHours({ hours, timezone, now }: {
  hours?: OpeningHours; timezone: string; now: Date;
}) {
  const week = weekLines(hours);
  if (!week) return null;
  const today = DAY_NAMES[localWeekMoment(timezone, now).day];
  return (
    <dl className="tp-week">
      {week.map((w) => {
        const cls = w.day === today ? "today" : undefined;
        return (
          <Fragment key={w.day}>
            <dt className={cls}>{w.day}</dt>
            <dd className={cls}>{w.hours}</dd>
          </Fragment>
        );
      })}
    </dl>
  );
}
