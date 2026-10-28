import { describe, expect, it } from "vitest";
import { fromGoogle, hoursLine, isOpenLine, normalizeHours, weekLines } from "../lib/hours";
import { localWeekMoment } from "../lib/now";
import { needs0012 } from "../lib/store";
import type { OpeningHours, OpenPeriod } from "../lib/types";
import { migrated } from "./pg";

const t = (day: number, hour: number, minute = 0) => ({ day, hour, minute });
const at = (day: number, hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return { day, minute: h * 60 + m };
};
const SUN = 0, MON = 1, WED = 3, THU = 4, FRI = 5, SAT = 6;

/** The same hours every day of the week. */
function daily(open: [number, number], close: [number, number]): OpeningHours {
  return { periods: [0, 1, 2, 3, 4, 5, 6].map((d) => ({ open: t(d, ...open), close: t(d, ...close) })) };
}

const GRAND_PALACE = daily([8, 30], [15, 30]);
const CHATUCHAK: OpeningHours = { periods: [
  { open: t(SAT, 9), close: t(SAT, 18) },
  { open: t(SUN, 9), close: t(SUN, 18) },
] };
/** A bar open Friday and Saturday nights, past midnight. */
const BAR: OpeningHours = { periods: [
  { open: t(FRI, 18), close: t(SAT, 2) },
  { open: t(SAT, 18), close: t(SUN, 2) },
] };
const LUNCH_AND_DINNER: OpeningHours = { periods: [
  { open: t(THU, 11), close: t(THU, 14, 30) },
  { open: t(THU, 17), close: t(THU, 22) },
] };

describe("today's line", () => {
  it("says when an open place closes", () => {
    expect(hoursLine(GRAND_PALACE, at(THU, "10:00"))).toBe("Open · closes 15:30");
  });

  it("says when it opens, later today", () => {
    expect(hoursLine(GRAND_PALACE, at(THU, "07:00"))).toBe("Closed · opens 08:30");
    expect(hoursLine(LUNCH_AND_DINNER, at(THU, "15:00"))).toBe("Closed · opens 17:00");
  });

  it("says tomorrow once today's hours are over", () => {
    expect(hoursLine(GRAND_PALACE, at(THU, "15:30"))).toBe("Opens tomorrow 08:30");
    expect(hoursLine(GRAND_PALACE, at(SAT, "23:59"))).toBe("Opens tomorrow 08:30");
  });

  it("names the day when it's further off", () => {
    expect(hoursLine(CHATUCHAK, at(WED, "12:00"))).toBe("Opens Sat 09:00");
    expect(hoursLine(CHATUCHAK, at(SUN, "19:00"))).toBe("Opens Sat 09:00");
    expect(hoursLine(CHATUCHAK, at(FRI, "20:00"))).toBe("Opens tomorrow 09:00");
  });

  it("keeps a bar open past midnight, including Saturday night into Sunday", () => {
    expect(hoursLine(BAR, at(FRI, "23:00"))).toBe("Open · closes 02:00");
    expect(hoursLine(BAR, at(SAT, "01:30"))).toBe("Open · closes 02:00");
    expect(hoursLine(BAR, at(SUN, "01:00"))).toBe("Open · closes 02:00");
    expect(hoursLine(BAR, at(SAT, "03:00"))).toBe("Closed · opens 18:00");
  });

  it("joins an evening Google splits at midnight into one", () => {
    const split: OpeningHours = { periods: [
      { open: t(WED, 18), close: t(WED, 24) },
      { open: t(THU, 0), close: t(THU, 2) },
    ] };
    expect(hoursLine(split, at(WED, "23:00"))).toBe("Open · closes 02:00");
    const asNextDay: OpeningHours = { periods: [
      { open: t(WED, 18), close: t(THU, 0) },
      { open: t(THU, 0), close: t(THU, 2) },
    ] };
    expect(hoursLine(asNextDay, at(WED, "23:00"))).toBe("Open · closes 02:00");
  });

  it("names the day a long stretch ends", () => {
    const weekdays: OpeningHours = { periods: [{ open: t(MON, 0), close: t(SAT, 23) }] };
    expect(hoursLine(weekdays, at(2, "10:00"))).toBe("Open · closes Sat 23:00");
  });

  it("says open 24 hours for Google's around-the-clock", () => {
    const always = fromGoogle({ periods: [{ open: {} }] });
    expect(hoursLine(always, at(WED, "03:00"))).toBe("Open 24 hours");
    expect(weekLines(always)?.every((d) => d.hours === "Open 24 hours")).toBe(true);
  });

  it("says nothing when Google had no hours — missing isn't wrong", () => {
    expect(hoursLine(undefined, at(THU, "10:00"))).toBeUndefined();
    expect(hoursLine({ periods: [] }, at(THU, "10:00"))).toBeUndefined();
  });

  it("knows which lines mean open now", () => {
    expect(isOpenLine("Open · closes 15:30")).toBe(true);
    expect(isOpenLine("Open 24 hours")).toBe(true);
    expect(isOpenLine("Opens tomorrow 08:30")).toBe(false);
    expect(isOpenLine("Closed · opens 18:00")).toBe(false);
    expect(isOpenLine(undefined)).toBe(false);
  });
});

describe("the week", () => {
  it("starts on Monday and says closed for a closed day", () => {
    expect(weekLines(CHATUCHAK)).toEqual([
      { day: "Mon", hours: "Closed" }, { day: "Tue", hours: "Closed" }, { day: "Wed", hours: "Closed" },
      { day: "Thu", hours: "Closed" }, { day: "Fri", hours: "Closed" },
      { day: "Sat", hours: "09:00–18:00" }, { day: "Sun", hours: "09:00–18:00" },
    ]);
  });

  it("joins two stretches in a day, and puts a late night on the day it starts", () => {
    expect(weekLines(LUNCH_AND_DINNER)?.find((d) => d.day === "Thu")?.hours).toBe("11:00–14:30, 17:00–22:00");
    expect(weekLines(BAR)?.find((d) => d.day === "Sat")?.hours).toBe("18:00–02:00");
    expect(weekLines(BAR)?.find((d) => d.day === "Sun")?.hours).toBe("Closed");
  });
});

describe("reading Google's hours", () => {
  it("treats the zeros Google leaves out as zeros: Sunday, midnight, on the hour", () => {
    expect(fromGoogle({ periods: [{ open: { hour: 9 }, close: { hour: 18, minute: 30 } }] }))
      .toEqual({ periods: [{ open: t(SUN, 9), close: t(SUN, 18, 30) }] });
  });

  it("keeps only what it needs from each time", () => {
    const got = fromGoogle({ openNow: true, weekdayDescriptions: ["Monday: 8:30 AM – 3:30 PM"], periods: [
      { open: { day: 1, hour: 8, minute: 30, date: { year: 2026 }, truncated: true }, close: { day: 1, hour: 15, minute: 30 } },
    ] });
    expect(got).toEqual({ periods: [{ open: t(MON, 8, 30), close: t(MON, 15, 30) }] });
  });

  it("answers no hours as an empty list, so it isn't asked again", () => {
    expect(fromGoogle(undefined)).toEqual({ periods: [] });
    expect(fromGoogle({})).toEqual({ periods: [] });
    expect(fromGoogle("closed")).toEqual({ periods: [] });
  });

  it("drops a period it can't read, keeping the rest", () => {
    expect(fromGoogle({ periods: [null, { open: { day: 9, hour: 8 } }, { open: { day: 2, hour: 8 }, close: { day: 2, hour: 17 } }] }))
      .toEqual({ periods: [{ open: t(2, 8), close: t(2, 17) }] });
  });
});

describe("hours as stored", () => {
  it("comes back as the same object when it's sound", () => {
    expect(normalizeHours(GRAND_PALACE)).toBe(GRAND_PALACE);
    const always = { periods: [{ open: t(SUN, 0) }] };
    expect(normalizeHours(always)).toBe(always);
  });

  it("drops a period that makes no sense", () => {
    const bad = { periods: [{ open: t(MON, 9), close: t(MON, 17) }, { open: { day: 8, hour: 9, minute: 0 } },
                            { open: t(MON, 9), close: "17:00" }] } as unknown as OpeningHours;
    expect(normalizeHours(bad)).toEqual({ periods: [{ open: t(MON, 9), close: t(MON, 17) }] });
  });

  it("is no hours when the shape is wrong, never a crash", () => {
    expect(normalizeHours(undefined)).toBeUndefined();
    expect(normalizeHours(null)).toBeUndefined();
    expect(normalizeHours("08:30–15:30")).toBeUndefined();
    expect(normalizeHours({ periods: "daily" })).toBeUndefined();
  });

  it("keeps an empty answer, which is still an answer", () => {
    const none = { periods: [] as OpenPeriod[] };
    expect(normalizeHours(none)).toBe(none);
  });
});

describe("on the place's clock, not the phone's", () => {
  // 10:00 in Bangkok is 08:30 in Bangalore. A phone still on Indian time must
  // not call the Grand Palace closed while it's open.
  const tenInBangkok = new Date("2026-10-01T03:00:00Z");

  it("reads the moment in the trip's timezone", () => {
    expect(localWeekMoment("Asia/Bangkok", tenInBangkok)).toEqual({ day: THU, minute: 600 });
    expect(localWeekMoment("Asia/Kolkata", tenInBangkok)).toEqual({ day: THU, minute: 510 });
  });

  it("so the line follows the trip, whatever the phone says", () => {
    expect(hoursLine(GRAND_PALACE, localWeekMoment("Asia/Bangkok", tenInBangkok))).toBe("Open · closes 15:30");
  });

  it("gets midnight right", () => {
    expect(localWeekMoment("Asia/Bangkok", new Date("2026-10-01T17:00:00Z"))).toEqual({ day: FRI, minute: 0 });
  });

  it("falls back to the phone's clock for a timezone it doesn't know", () => {
    expect(() => localWeekMoment("Not/AZone", tenInBangkok)).not.toThrow();
    expect(() => localWeekMoment("", tenInBangkok)).not.toThrow();
  });
});

describe("the hours column (migration 0012), in Postgres", () => {
  const USER = "00000000-0000-0000-0000-000000000001";
  const TRIP = "10000000-0000-0000-0000-000000000001";
  const SAVE = "40000000-0000-0000-0000-000000000009";

  it("keeps a save's hours exactly, and history can put back the row before them", async () => {
    const db = await migrated();
    await db.exec(`
      insert into auth.users values ('${USER}') on conflict do nothing;
      insert into trips (id, user_id, name, start_date, end_date) values ('${TRIP}', '${USER}', 'Thailand', '2026-09-25', '2026-10-04');
      insert into saved_places (id, user_id, trip_id, area, name, place_id) values ('${SAVE}', '${USER}', '${TRIP}', 'Bangkok', 'Grand Palace', 'ChIJgp');
    `);
    await db.query("update saved_places set hours = $1 where id = $2", [JSON.stringify(GRAND_PALACE), SAVE]);
    const row = (await db.query<{ hours: unknown }>("select hours from saved_places where id = $1", [SAVE])).rows[0];
    expect(row.hours).toEqual(GRAND_PALACE);

    const entry = (await db.query<{ id: number }>("select max(id)::int as id from history")).rows[0].id;
    await db.query("select restore_row($1)", [entry]);
    const back = (await db.query<{ hours: unknown }>("select hours from saved_places where id = $1", [SAVE])).rows[0];
    expect(back.hours).toBeNull();
  }, 30_000);

  it("is missing before 0012, and the app knows the error when it sees it", async () => {
    const db = await migrated("0012");
    const cols = (await db.query<{ column_name: string }>(
      "select column_name from information_schema.columns where table_name = 'saved_places'")).rows.map((r) => r.column_name);
    expect(cols).not.toContain("hours");
    const err = await db.query("update saved_places set hours = '{}'::jsonb").catch((e: Error) => e.message);
    expect(needs0012(String(err))).toBe(true);
    // What Supabase's REST layer says instead of Postgres.
    expect(needs0012("Could not find the 'hours' column of 'saved_places' in the schema cache")).toBe(true);
    expect(needs0012("Could not find the 'label' column of 'documents' in the schema cache")).toBe(false);
  }, 30_000);
});
