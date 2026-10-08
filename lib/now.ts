// What is happening right now.
//
// "Now" is resolved in the trip's own timezone, not the device's. You plan this
// from India and use it in Thailand, and a trip that thinks it is still
// yesterday is worse than no trip at all.

import { daysBetween, type IsoDate } from "./dates";
import { deriveLegs, sortStays, type Leg, type LegFills } from "./chain";
import type { Stay, Trip } from "./types";

/**
 * Today's calendar date in a given timezone.
 *
 * en-CA formats as YYYY-MM-DD, which is the shape used everywhere else here.
 * Deliberately not toISOString(), which ignores the timezone and answers in UTC.
 */
export function localToday(timezone: string, now: Date = new Date()): IsoDate {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit",
    }).format(now);
  } catch {
    // An unknown timezone should degrade to the device's date, not throw.
    return new Intl.DateTimeFormat("en-CA", {
      year: "numeric", month: "2-digit", day: "2-digit",
    }).format(now);
  }
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/**
 * The day of the week (0 is Sunday) and minutes past midnight, in a given
 * timezone — what opening hours are read against. Unknown timezones fall back
 * to the device's clock, as localToday does.
 */
export function localWeekMoment(timezone: string, now: Date = new Date()): { day: number; minute: number } {
  const parts = (timeZone?: string) => new Intl.DateTimeFormat("en-US", {
    timeZone, weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(now);
  let p: Intl.DateTimeFormatPart[];
  try { p = parts(timezone); } catch { p = parts(); }
  const get = (t: string) => p.find((x) => x.type === t)?.value ?? "";
  const day = Math.max(0, WEEKDAYS.indexOf(get("weekday")));
  return { day, minute: (Number(get("hour")) % 24) * 60 + Number(get("minute")) };
}

export interface NowState {
  today: IsoDate;
  phase: "no-trip" | "before" | "during" | "after";
  /** Days until the trip starts, when it hasn't yet. */
  daysUntil: number;
  /** Set when today is a travel day. */
  todayLeg?: Leg;
  /** Where you sleep tonight. Absent on the last day, once you have left. */
  tonightStay?: Stay;
  /** The next movement after today. */
  nextLeg?: Leg;
  /** Where you sleep after tonight, when it differs. */
  nextStay?: Stay;
}

/**
 * On a travel day both a leg and a stay match: you move, and you arrive
 * somewhere to sleep. Both are returned, because both are what you want on
 * screen — "today you cross to Phuket" above "tonight you are at this hotel".
 */
export function resolveNow(
  trip: Trip | null,
  stays: Stay[],
  legFills: LegFills,
  today: IsoDate
): NowState {
  if (!trip) return { today, phase: "no-trip", daysUntil: 0 };

  const sorted = sortStays(stays);
  const legs = deriveLegs(stays, legFills, trip.originCity);

  if (today < trip.startDate) {
    return {
      today, phase: "before",
      daysUntil: daysBetween(today, trip.startDate),
      nextLeg: legs[0],
      nextStay: sorted[0],
    };
  }

  if (today > trip.endDate) return { today, phase: "after", daysUntil: 0 };

  const tonightStay = sorted.find((s) => s.arriveDate <= today && today < s.departDate);
  const todayLeg = legs.find((l) => l.travelDate === today);
  const laterLegs = legs.filter((l) => l.travelDate > today);
  const nextLeg = laterLegs[0];
  const nextStay = tonightStay
    ? sorted.find((s) => s.arriveDate >= tonightStay.departDate)
    : sorted.find((s) => s.arriveDate > today);

  return { today, phase: "during", daysUntil: 0, todayLeg, tonightStay, nextLeg, nextStay };
}

/** "in 2 days", "tomorrow", "today" — relative to the trip's own today. */
export function whenLabel(today: IsoDate, date: IsoDate): string {
  const d = daysBetween(today, date);
  if (d < 0) return "past";
  if (d === 0) return "today";
  if (d === 1) return "tomorrow";
  return `in ${d} days`;
}

/** The first departure time on a leg, if any hop carries one. */
export function legDeparture(leg: Leg | undefined): string | undefined {
  return leg?.hops.find((h) => h.departTime)?.departTime;
}
