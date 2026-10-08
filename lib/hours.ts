// Opening hours: Google's weekly periods, read on the place's own clock.
//
// A Bangkok temple's 08:30 is 08:30 in Bangkok, so "now" is taken in the trip's
// timezone (lib/now.ts, localWeekMoment) and never the phone's. A phone still
// on Indian time would otherwise call the Grand Palace open an hour and a half
// after it shut. Pure functions; the times are minutes into a week, Sunday
// 00:00 being 0, the way Google numbers its days.

import type { OpenPeriod, OpeningHours, WeekTime } from "./types";

const DAY = 24 * 60;
const WEEK = 7 * DAY;
const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Where a moment falls in the week: day 0 is Sunday, minute 0 is midnight. */
export interface WeekMoment {
  day: number;
  minute: number;
}

const whole = (n: unknown, lo: number, hi: number): n is number =>
  typeof n === "number" && Number.isInteger(n) && n >= lo && n <= hi;

/** A stored time, exactly as this app writes it. Google writes 24:00 for midnight at a day's end. */
function storedTime(x: unknown): WeekTime | undefined {
  if (!x || typeof x !== "object") return undefined;
  const { day, hour, minute } = x as Record<string, unknown>;
  if (!whole(day, 0, 6) || !whole(hour, 0, 24) || !whole(minute, 0, 59)) return undefined;
  return { day, hour, minute };
}

/**
 * Hours as stored, or nothing. Older versions never wrote any and something
 * else may have written them wrong: a period that doesn't make sense is
 * dropped, and a shape that doesn't is no hours at all. The same object comes
 * back when it was already sound.
 */
export function normalizeHours(raw: unknown): OpeningHours | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const periods = (raw as { periods?: unknown }).periods;
  if (!Array.isArray(periods)) return undefined;
  const kept: OpenPeriod[] = [];
  for (const p of periods) {
    const open = storedTime((p as { open?: unknown } | null)?.open);
    if (!open) continue;
    const c = (p as { close?: unknown }).close;
    if (c === undefined || c === null) { kept.push({ open }); continue; }
    const close = storedTime(c);
    if (close) kept.push({ open, close });
  }
  return kept.length === periods.length ? (raw as OpeningHours) : { periods: kept };
}

/**
 * Google's `regularOpeningHours`, as a save keeps it. Its JSON leaves out
 * fields that are zero — Sunday, midnight, on the hour — so a missing one is
 * zero. No hours is still an answer: an empty list, so it isn't asked again.
 */
export function fromGoogle(raw: unknown): OpeningHours {
  const periods = (raw as { periods?: unknown } | null | undefined)?.periods;
  if (!Array.isArray(periods)) return { periods: [] };
  const time = (x: unknown): WeekTime | undefined => {
    if (!x || typeof x !== "object") return undefined;
    const r = x as Record<string, unknown>;
    return storedTime({ day: r.day ?? 0, hour: r.hour ?? 0, minute: r.minute ?? 0 });
  };
  const out: OpenPeriod[] = [];
  for (const p of periods) {
    const open = time((p as { open?: unknown } | null)?.open);
    if (!open) continue;
    const c = (p as { close?: unknown }).close;
    const close = c ? time(c) : undefined;
    if (c && !close) continue;
    out.push(close ? { open, close } : { open });
  }
  return { periods: out };
}

interface Span { start: number; end: number }

const minuteOf = (t: WeekTime) => t.day * DAY + t.hour * 60 + t.minute;

/**
 * The week as stretches of open time, joined where one runs into the next —
 * a bar open 18:00–24:00 and 00:00–02:00 is one evening. An end can pass the
 * week's end when a stretch runs from Saturday night into Sunday.
 */
function spans(h: OpeningHours): Span[] | "always" {
  // Google's around-the-clock: one period, opening Sunday at midnight, no close.
  if (h.periods.some((p) => !p.close)) return "always";
  const raw = h.periods.map((p) => {
    const start = minuteOf(p.open);
    let end = minuteOf(p.close!);
    if (end <= start) end += WEEK;
    return { start, end };
  }).sort((a, b) => a.start - b.start);
  const out: Span[] = [];
  for (const s of raw) {
    const last = out[out.length - 1];
    if (last && s.start <= last.end) last.end = Math.max(last.end, s.end);
    else out.push({ ...s });
  }
  if (out.length > 1) {
    const first = out[0];
    const last = out[out.length - 1];
    if (last.end >= first.start + WEEK) { last.end = Math.max(last.end, first.end + WEEK); out.shift(); }
  }
  if (out.length === 1 && out[0].end - out[0].start >= WEEK) return "always";
  return out;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** "15:30" — a minute of the week as a wall clock. */
function clock(m: number): string {
  const t = ((m % DAY) + DAY) % DAY;
  return `${pad(Math.floor(t / 60))}:${pad(t % 60)}`;
}

const dayOf = (m: number) => DAY_NAMES[Math.floor(m / DAY) % 7];

/**
 * Today's line, said the way you'd say it: "Open · closes 15:30", "Closed ·
 * opens 18:00", "Opens tomorrow 09:00", "Opens Sat 09:00", "Open 24 hours".
 * Nothing when Google had no hours — missing isn't wrong, so it isn't shown.
 */
export function hoursLine(h: OpeningHours | undefined, now: WeekMoment): string | undefined {
  if (!h?.periods.length) return undefined;
  const sp = spans(h);
  if (sp === "always") return "Open 24 hours";
  const m = now.day * DAY + now.minute;

  for (const s of sp) {
    for (const x of [m, m + WEEK]) {
      if (x >= s.start && x < s.end) {
        const farOff = s.end - x > DAY;
        return `Open · closes ${farOff ? `${dayOf(s.end)} ` : ""}${clock(s.end)}`;
      }
    }
  }

  let wait = Infinity;
  for (const s of sp) {
    let d = s.start - m;
    if (d <= 0) d += WEEK;
    wait = Math.min(wait, d);
  }
  const opens = m + wait;
  const daysAhead = Math.floor(opens / DAY) - now.day;
  if (daysAhead === 0) return `Closed · opens ${clock(opens)}`;
  if (daysAhead === 1) return `Opens tomorrow ${clock(opens)}`;
  return `Opens ${dayOf(opens)} ${clock(opens)}`;
}

/** True when the line says it's open right now, for the line's colour. */
export function isOpenLine(line: string | undefined): boolean {
  return Boolean(line?.startsWith("Open ·") || line === "Open 24 hours");
}

/** The whole week, Monday first: "08:30–15:30", two stretches joined, or "Closed". */
export function weekLines(h: OpeningHours | undefined): { day: string; hours: string }[] | undefined {
  if (!h?.periods.length) return undefined;
  const sp = spans(h);
  const order = [1, 2, 3, 4, 5, 6, 0];
  if (sp === "always") return order.map((d) => ({ day: DAY_NAMES[d], hours: "Open 24 hours" }));
  return order.map((d) => {
    const that = sp.filter((s) => Math.floor(s.start / DAY) % 7 === d)
      .map((s) => `${clock(s.start)}–${clock(s.end)}`);
    return { day: DAY_NAMES[d], hours: that.length ? that.join(", ") : "Closed" };
  });
}
