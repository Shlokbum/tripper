import { describe, expect, it } from "vitest";
import { buildDays, gapAfter, hasDetails, hopEnds, legHeading, openingIndex, stackEnds } from "../lib/days";
import { placeSize, sceneFor } from "../lib/scenes";
import type { Hop, Stay, Trip } from "../lib/types";

const trip: Trip = {
  id: "t1", name: "Thailand", countryCode: "TH",
  startDate: "2026-09-25", endDate: "2026-10-04", timezone: "Asia/Bangkok",
  originCity: "Bangalore",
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

const days = buildDays(trip, stays, {});

describe("the trip as days", () => {
  it("has one day per calendar date, first to last inclusive", () => {
    expect(days).toHaveLength(10);
    expect(days[0].date).toBe("2026-09-25");
    expect(days[9].date).toBe("2026-10-04");
    expect(days.map((d) => d.index)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  });

  it("names each day after where you sleep", () => {
    expect(days.map((d) => d.place)).toEqual([
      "Surat Thani", "Koh Phangan", "Koh Phangan", "Phuket", "Koh Phi Phi",
      "Pattaya", "Bangkok", "Bangkok", "Bangkok", "Bangalore",
    ]);
  });

  it("tells travel days from rest days, and the last day from both", () => {
    expect(days.map((d) => d.kind)).toEqual([
      "travel", "travel", "rest", "travel", "travel", "travel", "travel", "rest", "rest", "last",
    ]);
  });

  it("says where a travel day came from", () => {
    expect(days[0].via).toBe("from Bangalore");
    expect(days[1].via).toBe("from Surat Thani");
    expect(days[2].via).toBeUndefined();
    expect(days[9].via).toBe("from Bangkok");
  });

  it("counts which night of a stay each day is", () => {
    expect(days[0].night).toEqual({ n: 1, of: 1 });
    expect(days[1].night).toEqual({ n: 1, of: 2 });
    expect(days[2].night).toEqual({ n: 2, of: 2 });
    expect(days[8].night).toEqual({ n: 3, of: 3 });
    expect(days[9].night).toBeUndefined();
  });

  it("shows tomorrow's move on a rest day, and only then", () => {
    expect(days[2].tomorrow.map((l) => l.toPlace)).toEqual(["Phuket"]);
    expect(days[7].tomorrow).toEqual([]);
    expect(days[8].tomorrow.map((l) => l.toPlace)).toEqual(["Bangalore"]);
    expect(days[1].tomorrow).toEqual([]);
  });

  it("flags a night with nowhere to sleep, but not the last day", () => {
    const gappy = buildDays(trip, stays.filter((s) => s.id !== "s3"), {});
    expect(gappy[3].missingStay).toBe(true);
    expect(gappy[3].stay).toBeUndefined();
    expect(gappy[9].missingStay).toBe(false);
  });

  it("leaves a middle end blank when nothing names it", () => {
    const leg = {
      key: "k", fromPlace: "A", toPlace: "C", travelDate: "2026-09-30",
      hops: [{ id: "1", mode: "Ferry", isBooked: false }, { id: "2", mode: "Taxi", isBooked: false }] as Hop[],
    };
    expect(hopEnds(leg, 0)).toEqual({ from: "A", to: undefined });
    expect(hopEnds(leg, 1)).toEqual({ from: undefined, to: "C" });
  });

  it("names the places a multi-hop day changes at", () => {
    const fills = {
      "s4>s5": [
        { id: "1", mode: "Ferry", isBooked: false, toPoint: "Phuket" },
        { id: "2", mode: "Flight", isBooked: true, fromPoint: "Phuket", toPoint: "Bangkok" },
        { id: "3", mode: "Taxi", isBooked: false },
      ] as Hop[],
    };
    expect(buildDays(trip, stays, fills)[5].via).toBe("from Koh Phi Phi, via Phuket and Bangkok");
  });

  it("counts where the hops run out as a stop, and asks about the rest", () => {
    const fills = {
      "s4>s5": [
        { id: "1", mode: "Ferry", isBooked: false, toPoint: "Phuket" },
        { id: "2", mode: "Flight", isBooked: true, fromPoint: "Phuket", toPoint: "Bangkok" },
      ] as Hop[],
    };
    const day = buildDays(trip, stays, fills)[5];
    expect(day.via).toBe("from Koh Phi Phi, via Phuket and Bangkok");
    expect(gapAfter(day.legs[0])).toBe("Bangkok");
  });

  it("sees no gap at an airport, a pier, or the destination itself", () => {
    const leg = (toPoint: string) => ({
      key: "k", fromPlace: "Phuket", toPlace: "Bangkok", travelDate: "2026-10-01",
      hops: [{ id: "1", mode: "Flight", isBooked: true, toPoint }] as Hop[],
    });
    expect(gapAfter(leg("DMK"))).toBeUndefined();
    expect(gapAfter(leg("Bangkok"))).toBeUndefined();
    expect(gapAfter(leg("Bangkok Suvarnabhumi"))).toBeUndefined();
    expect(gapAfter(leg("Pattaya"))).toBe("Pattaya");
  });

  it("leaves out via when a leg is one hop, or the hops name no stops", () => {
    const fills = { "s4>s5": [{ id: "1", mode: "Ferry", isBooked: false }, { id: "2", mode: "Taxi", isBooked: false }] as Hop[] };
    expect(buildDays(trip, stays, fills)[5].via).toBe("from Koh Phi Phi");
  });

  it("falls back to home when there is no origin city", () => {
    const d = buildDays({ ...trip, originCity: undefined }, stays, {});
    expect(d[9].place).toBe("Home");
    expect(d[9].legs).toEqual([]);
  });

  it("is empty without a trip or with nonsense dates", () => {
    expect(buildDays(null, stays, {})).toEqual([]);
    expect(buildDays({ ...trip, endDate: "2026-09-01" }, stays, {})).toEqual([]);
  });

  it("reads legacy leg data without crashing", () => {
    const legacy = { "s1>s2": { mode: "Ferry" } } as unknown as Record<string, Hop[]>;
    expect(buildDays(trip, stays, legacy)[1].legs[0].hops).toEqual([]);
  });
});

describe("opening day", () => {
  it("opens on today during the trip", () => {
    expect(openingIndex(days, "2026-09-26")).toBe(1);
  });
  it("opens on day 1 before the trip, the last day after it", () => {
    expect(openingIndex(days, "2026-09-22")).toBe(0);
    expect(openingIndex(days, "2026-11-01")).toBe(9);
  });
});

describe("hops", () => {
  it("is a ticket only with more than a mode", () => {
    expect(hasDetails({ id: "a", mode: "Ferry", isBooked: false })).toBe(false);
    expect(hasDetails({ id: "a", mode: "Flight", isBooked: false, bookingRef: "ABC123" })).toBe(true);
    expect(hasDetails({ id: "a", mode: "Ferry", isBooked: true, departTime: "09:00" })).toBe(true);
  });

  it("fills a hop's missing ends from its neighbours, then the leg", () => {
    const leg = {
      key: "k", fromPlace: "Koh Phi Phi", toPlace: "Pattaya", travelDate: "2026-09-30",
      hops: [
        { id: "1", mode: "Ferry", isBooked: false },
        { id: "2", mode: "Flight", isBooked: true, fromPoint: "Phuket", toPoint: "Bangkok" },
        { id: "3", mode: "Taxi", isBooked: false },
      ] as Hop[],
    };
    expect(hopEnds(leg, 0)).toEqual({ from: "Koh Phi Phi", to: "Phuket" });
    expect(hopEnds(leg, 1)).toEqual({ from: "Phuket", to: "Bangkok" });
    expect(hopEnds(leg, 2)).toEqual({ from: "Bangkok", to: "Pattaya" });
  });
});

describe("ticket ends", () => {
  it("share a line while short, stack once they'd collide", () => {
    expect(stackEnds("Phuket", "Bangkok")).toBe(false);
    expect(stackEnds("Bangkok", "Bangalore")).toBe(true);
    expect(stackEnds("Koh Phi Phi", "Phuket")).toBe(true);
    expect(stackEnds(undefined, "Pattaya")).toBe(false);
  });
});

describe("scenes", () => {
  it("gives each trip place its own scene", () => {
    expect(sceneFor("Koh Phangan")).toMatchObject({ terrain: "island", palette: "dawn" });
    expect(sceneFor("Bangkok")).toMatchObject({ terrain: "city", palette: "night" });
    expect(sceneFor("Koh Phi Phi")).toMatchObject({ terrain: "karst", palette: "lagoon" });
    expect(sceneFor("Surat Thani")).toMatchObject({ terrain: "river", palette: "twilight" });
  });

  it("matches names loosely and knows aliases", () => {
    expect(sceneFor(" bangkok ").terrain).toBe("city");
    expect(sceneFor("Bengaluru").terrain).toBe("garden");
  });

  it("gives an unlisted place the same scene every time", () => {
    expect(sceneFor("Koh Chang").terrain).toBe("island");
    expect(sceneFor("Hanoi").terrain).toBe("city");
    expect(sceneFor("Hanoi")).toEqual(sceneFor("Hanoi"));
  });

  it("has shapes for every scene it can return", () => {
    for (const p of ["Pattaya", "Phuket", "Bangalore", "Nowhere", "Koh Nowhere"]) {
      expect(sceneFor(p).shapes.length).toBeGreaterThan(3);
    }
  });

  it("shrinks long single words rather than breaking them", () => {
    expect(placeSize("Koh Phangan")).toBe(54);
    expect(placeSize("Bangalore")).toBe(54);
    expect(placeSize("Chiang Rai")).toBe(54);
    expect(placeSize("Kanchanaburi")).toBe(40);
    expect(placeSize("Ayutthaya1")).toBe(46);
  });
});

describe("legHeading", () => {
  const leg = (from: string, to: string, hops: Partial<Hop>[]) => ({
    key: "k", fromPlace: from, toPlace: to, travelDate: "2026-09-25",
    hops: hops.map((h, i) => ({ id: String(i), isBooked: true, ...h })) as Hop[],
  });

  it("names the places when one hop goes all the way", () => {
    expect(legHeading(leg("Bangkok", "Bengaluru", [{ mode: "Flight", fromPoint: "Bangkok", toPoint: "Bengaluru" }])))
      .toBe("Bangkok → Bengaluru");
    expect(legHeading(leg("Pattaya", "Bangkok", [{ mode: "Bus" }]))).toBe("Pattaya → Bangkok");
    expect(legHeading(leg("A", "B", []))).toBe("A → B");
  });

  it("says how, when a flight lands short and a taxi does the rest", () => {
    expect(legHeading(leg("Bengaluru", "Surat Thani", [
      { mode: "Flight", fromPoint: "Bengaluru", toPoint: "Phuket" }, { mode: "Taxi" },
    ]))).toBe("Flight to Phuket, then taxi to Surat Thani");
  });

  it("says the rest is still to come when the last hop stops short", () => {
    expect(legHeading(leg("Koh Phi Phi", "Pattaya", [
      { mode: "Ferry" }, { mode: "Flight", fromPoint: "Phuket", toPoint: "Bangkok" },
    ]))).toBe("Ferry to Phuket, flight to Bangkok, then on to Pattaya");
    expect(legHeading(leg("Phuket", "Surat Thani", [{ mode: "Flight", toPoint: "Bangkok" }])))
      .toBe("Flight to Bangkok, then on to Surat Thani");
  });

  it("leaves out an end nothing names, and skips hops with no mode", () => {
    expect(legHeading(leg("Koh Phangan", "Phuket", [{ mode: "Ferry" }, {}, { mode: "Taxi" }])))
      .toBe("Ferry, then taxi to Phuket");
  });
});
