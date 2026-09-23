import { describe, expect, it } from "vitest";
import {
  addDays, dayLabel, dayName, daysBetween, formatLong, formatRange, formatShort, nightsIn, toIso,
} from "../lib/dates";

// These run under several timezones via `npm run test:tz`. The original bug —
// toISOString() converting to UTC — only showed up east of Greenwich, so a
// suite that only runs in UTC would have passed while the app was broken.
const TZ = process.env.TZ ?? "(system)";

describe(`date maths [TZ=${TZ}]`, () => {
  it("advances a day without drifting", () => {
    expect(addDays("2026-09-25", 1)).toBe("2026-09-26");
  });

  it("never returns the same date it was given", () => {
    // The exact failure: in IST, local midnight is the previous day in UTC, so
    // addDays(d, 1) returned d.
    for (let i = 0; i < 400; i++) {
      const from = addDays("2026-01-01", i);
      expect(addDays(from, 1)).not.toBe(from);
    }
  });

  it("crosses month boundaries", () => {
    expect(addDays("2026-09-30", 1)).toBe("2026-10-01");
    expect(addDays("2026-01-31", 1)).toBe("2026-02-01");
  });

  it("crosses year boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-01-01", -1)).toBe("2026-12-31");
  });

  it("handles leap years", () => {
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2028-02-29", 1)).toBe("2028-03-01");
    expect(addDays("2026-02-28", 1)).toBe("2026-03-01");
  });

  it("goes backwards", () => {
    expect(addDays("2026-09-25", -1)).toBe("2026-09-24");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("round-trips: adding n then subtracting n returns the original", () => {
    for (const n of [1, 7, 30, 180, 365]) {
      expect(addDays(addDays("2026-06-15", n), -n)).toBe("2026-06-15");
    }
  });

  it("counts days between dates", () => {
    expect(daysBetween("2026-09-25", "2026-09-26")).toBe(1);
    expect(daysBetween("2026-09-25", "2026-10-04")).toBe(9);
    expect(daysBetween("2026-09-26", "2026-09-25")).toBe(-1);
    expect(daysBetween("2026-09-25", "2026-09-25")).toBe(0);
  });

  it("agrees with addDays over long spans", () => {
    for (const n of [1, 15, 100, 365]) {
      expect(daysBetween("2026-01-01", addDays("2026-01-01", n))).toBe(n);
    }
  });

  it("names weekdays correctly", () => {
    // 25 Sep 2026 is a Friday; verified against the calendar.
    expect(dayName("2026-09-25")).toBe("Fri");
    expect(dayName("2026-09-26")).toBe("Sat");
    expect(dayName("2026-09-28")).toBe("Mon");
    expect(dayName("2026-10-04")).toBe("Sun");
  });

  it("labels a single night with one day and a span with two", () => {
    expect(dayLabel("2026-09-25", "2026-09-26")).toBe("Fri");
    expect(dayLabel("2026-09-26", "2026-09-28")).toBe("Sat–Sun");
  });

  it("formats dates and ranges", () => {
    expect(formatShort("2026-09-25")).toBe("25 Sep");
    // The line above a day's place name. Spelled out, and never shifted by a
    // timezone: east of Greenwich a UTC conversion would name the day before.
    expect(formatLong("2026-09-25")).toBe("Friday 25 September");
    expect(formatLong("2026-09-29")).toBe("Tuesday 29 September");
    expect(formatLong("2026-10-01")).toBe("Thursday 1 October");
    expect(formatLong("")).toBe("");
    expect(formatRange("2026-09-25", "2026-09-26")).toBe("25 Sep");
    expect(formatRange("2026-09-26", "2026-09-28")).toBe("26 Sep–27 Sep");
  });

  it("counts nights, never negative", () => {
    expect(nightsIn("2026-09-25", "2026-09-26")).toBe(1);
    expect(nightsIn("2026-09-26", "2026-09-28")).toBe(2);
    expect(nightsIn("2026-09-28", "2026-09-26")).toBe(0);
  });

  it("toIso pads single digits", () => {
    expect(toIso(new Date(2026, 0, 5))).toBe("2026-01-05");
    expect(toIso(new Date(2026, 8, 25))).toBe("2026-09-25");
  });

  it("survives a DST transition", () => {
    // Most TZs shift clocks in late March / late October. Calendar arithmetic
    // must not care.
    expect(addDays("2026-03-28", 1)).toBe("2026-03-29");
    expect(addDays("2026-03-29", 1)).toBe("2026-03-30");
    expect(addDays("2026-10-24", 1)).toBe("2026-10-25");
    expect(addDays("2026-10-25", 1)).toBe("2026-10-26");
    expect(daysBetween("2026-03-28", "2026-03-30")).toBe(2);
    expect(daysBetween("2026-10-24", "2026-10-26")).toBe(2);
  });

  it("handles the whole Thailand trip", () => {
    expect(daysBetween("2026-09-25", "2026-10-04")).toBe(9);
    let d = "2026-09-25";
    const seen: string[] = [];
    for (let i = 0; i < 9; i++) { seen.push(d); d = addDays(d, 1); }
    expect(d).toBe("2026-10-04");
    expect(new Set(seen).size).toBe(9);  // no repeats
  });
});
