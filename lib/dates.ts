// Calendar-date helpers. Dates here are "YYYY-MM-DD" strings representing a day
// on a wall calendar, not instants in time.
//
// Never use Date.prototype.toISOString() in this file. It converts to UTC, so
// anywhere east of Greenwich — IST (+5:30), ICT (+7) — local midnight falls on
// the previous UTC day and every date silently shifts back one.

export type IsoDate = string;

function parse(iso: IsoDate): Date {
  return new Date(`${iso}T00:00:00`);
}

export function toIso(d: Date): IsoDate {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

export function addDays(iso: IsoDate, n: number): IsoDate {
  const d = parse(iso);
  d.setDate(d.getDate() + n);
  return toIso(d);
}

/** Whole days from `a` to `b`. Negative when b precedes a. */
export function daysBetween(a: IsoDate, b: IsoDate): number {
  return Math.round((parse(b).getTime() - parse(a).getTime()) / 86_400_000);
}

const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const DAYS = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];

export function dayName(iso: IsoDate): string {
  return iso ? DAYS[parse(iso).getDay()] : "";
}

/** Day names for a stay: "Fri" for one night, "Sat–Sun" for several. */
export function dayLabel(from: IsoDate, to: IsoDate): string {
  const nights = Math.max(1, daysBetween(from, to));
  if (nights <= 1) return dayName(from);
  return `${dayName(from)}–${dayName(addDays(to, -1))}`;
}

export function formatShort(iso: IsoDate): string {
  if (!iso) return "";
  const d = parse(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

const DAYS_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS_LONG = ["January", "February", "March", "April", "May", "June",
                     "July", "August", "September", "October", "November", "December"];

/** "Tuesday 29 September" — the line above a day's place name. */
export function formatLong(iso: IsoDate): string {
  if (!iso) return "";
  const d = parse(iso);
  return `${DAYS_LONG[d.getDay()]} ${d.getDate()} ${MONTHS_LONG[d.getMonth()]}`;
}

export function formatRange(from: IsoDate, to: IsoDate): string {
  const nights = Math.max(1, daysBetween(from, to));
  return nights > 1 ? `${formatShort(from)}–${formatShort(addDays(to, -1))}` : formatShort(from);
}

export function nightsIn(from: IsoDate, to: IsoDate): number {
  return Math.max(0, daysBetween(from, to));
}
