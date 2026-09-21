import { describe, expect, it } from "vitest";
import { legDeparture, localToday, resolveNow, whenLabel } from "../lib/now";
import type { LegFills } from "../lib/chain";
import type { Stay, Trip } from "../lib/types";

const trip: Trip = {
  id: "t1", name: "Thailand", countryCode: "TH",
  startDate: "2026-09-25", endDate: "2026-10-04",
  timezone: "Asia/Bangkok", originCity: "Bangalore",
};

const stay = (id: string, place: string, from: string, to: string): Stay =>
  ({ id, kind: "stay", placeName: place, arriveDate: from, departDate: to });

const stays: Stay[] = [
  stay("s1", "Surat Thani", "2026-09-25", "2026-09-26"),
  stay("s2", "Koh Phangan", "2026-09-26", "2026-09-28"),
  stay("s3", "Phuket",      "2026-09-28", "2026-09-29"),
  stay("s4", "Koh Phi Phi", "2026-09-29", "2026-09-30"),
  stay("s5", "Pattaya",     "2026-09-30", "2026-10-01"),
  stay("s6", "Bangkok",     "2026-10-01", "2026-10-04"),
];
const fills: LegFills = {};

describe("today in the trip's timezone", () => {
  it("uses the trip timezone, not the device's", () => {
    // 21:00 UTC on the 24th is already the 25th in Bangkok (+7).
    const instant = new Date("2026-09-24T21:00:00Z");
    expect(localToday("Asia/Bangkok", instant)).toBe("2026-09-25");
    expect(localToday("UTC", instant)).toBe("2026-09-24");
    expect(localToday("America/Los_Angeles", instant)).toBe("2026-09-24");
  });

  it("returns a plain YYYY-MM-DD", () => {
    expect(localToday("Asia/Bangkok")).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("falls back to the device date for an unknown timezone", () => {
    expect(localToday("Not/AZone")).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe("resolving what is happening", () => {
  it("counts down before the trip", () => {
    const n = resolveNow(trip, stays, fills, "2026-09-22");
    expect(n.phase).toBe("before");
    expect(n.daysUntil).toBe(3);
    expect(n.nextStay?.placeName).toBe("Surat Thani");
    expect(n.nextLeg?.fromPlace).toBe("Bangalore");
  });

  it("knows where you sleep on a settled night", () => {
    const n = resolveNow(trip, stays, fills, "2026-09-27");
    expect(n.phase).toBe("during");
    expect(n.tonightStay?.placeName).toBe("Koh Phangan");
    expect(n.todayLeg).toBeUndefined();          // not moving today
    expect(n.nextLeg?.toPlace).toBe("Phuket");   // tomorrow's crossing
  });

  it("shows both the crossing and tonight's bed on a travel day", () => {
    const n = resolveNow(trip, stays, fills, "2026-09-28");
    expect(n.todayLeg?.fromPlace).toBe("Koh Phangan");
    expect(n.todayLeg?.toPlace).toBe("Phuket");
    expect(n.tonightStay?.placeName).toBe("Phuket");
  });

  it("treats arrival day as a travel day too", () => {
    const n = resolveNow(trip, stays, fills, "2026-09-25");
    expect(n.todayLeg?.fromPlace).toBe("Bangalore");
    expect(n.tonightStay?.placeName).toBe("Surat Thani");
  });

  it("has no bed on the last day, once you have flown", () => {
    const n = resolveNow(trip, stays, fills, "2026-10-04");
    expect(n.phase).toBe("during");
    expect(n.tonightStay).toBeUndefined();
    expect(n.todayLeg?.toPlace).toBe("Bangalore");
  });

  it("reports the trip as over afterwards", () => {
    expect(resolveNow(trip, stays, fills, "2026-10-05").phase).toBe("after");
  });

  it("handles having no trip at all", () => {
    expect(resolveNow(null, [], {}, "2026-09-22").phase).toBe("no-trip");
  });

  it("handles a trip with no stays yet", () => {
    const n = resolveNow(trip, [], {}, "2026-09-27");
    expect(n.phase).toBe("during");
    expect(n.tonightStay).toBeUndefined();
  });

  it("finds the next leg, never a past one", () => {
    const n = resolveNow(trip, stays, fills, "2026-09-30");
    expect(n.nextLeg?.travelDate).toBe("2026-10-01");
  });
});

describe("relative wording", () => {
  it("names near dates in words", () => {
    expect(whenLabel("2026-09-25", "2026-09-25")).toBe("today");
    expect(whenLabel("2026-09-25", "2026-09-26")).toBe("tomorrow");
    expect(whenLabel("2026-09-25", "2026-09-28")).toBe("in 3 days");
    expect(whenLabel("2026-09-25", "2026-09-24")).toBe("past");
  });
});

describe("departure time", () => {
  it("takes the first hop that has one", () => {
    const leg = { key: "k", fromPlace: "A", toPlace: "B", travelDate: "2026-09-28",
      hops: [{ id: "h1", isBooked: false }, { id: "h2", mode: "Ferry" as const, departTime: "09:00", isBooked: true }] };
    expect(legDeparture(leg)).toBe("09:00");
  });

  it("is undefined when no hop has a time", () => {
    expect(legDeparture({ key: "k", fromPlace: "A", toPlace: "B", travelDate: "x", hops: [] })).toBeUndefined();
    expect(legDeparture(undefined)).toBeUndefined();
  });
});
