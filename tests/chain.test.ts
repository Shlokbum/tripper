import { describe, expect, it } from "vitest";
import {
  chainIssues, deriveLegs, ensureDeparture, legKey, legSummary,
  nextArrival, sortStays, totalNightsPlaced, toTransitSegments, unsetLegCount,
  type LegFills,
} from "../lib/chain";
import type { Hop, Stay, Trip } from "../lib/types";

const trip: Trip = {
  id: "t1", name: "Thailand", countryCode: "TH",
  startDate: "2026-09-25", endDate: "2026-10-04", timezone: "Asia/Bangkok",
};

const stay = (id: string, place: string, from: string, to: string): Stay =>
  ({ id, kind: "stay", placeName: place, arriveDate: from, departDate: to });

const hop = (mode: Hop["mode"], isBooked = false): Hop =>
  ({ id: `h-${mode}-${isBooked}`, mode, isBooked });

/** The real itinerary — the case that actually has to work. */
const realTrip: Stay[] = [
  stay("s1", "Surat Thani", "2026-09-25", "2026-09-26"),
  stay("s2", "Koh Phangan", "2026-09-26", "2026-09-28"),
  stay("s3", "Phuket",      "2026-09-28", "2026-09-29"),
  stay("s4", "Koh Phi Phi", "2026-09-29", "2026-09-30"),
  stay("s5", "Pattaya",     "2026-09-30", "2026-10-01"),
  stay("s6", "Bangkok",     "2026-10-01", "2026-10-04"),
];

describe("sorting", () => {
  it("orders by arrival date regardless of input order", () => {
    const shuffled = [realTrip[3], realTrip[0], realTrip[5], realTrip[1]];
    expect(sortStays(shuffled).map((s) => s.placeName))
      .toEqual(["Surat Thani", "Koh Phangan", "Koh Phi Phi", "Bangkok"]);
  });

  it("does not mutate the input", () => {
    const input = [realTrip[2], realTrip[0]];
    const before = input.map((s) => s.id);
    sortStays(input);
    expect(input.map((s) => s.id)).toEqual(before);
  });
});

describe("leg derivation", () => {
  it("creates a leg between consecutive stays in different places", () => {
    const legs = deriveLegs(realTrip);
    expect(legs).toHaveLength(5);
    expect(legs[0]).toMatchObject({ fromPlace: "Surat Thani", toPlace: "Koh Phangan", travelDate: "2026-09-26" });
    expect(legs[4]).toMatchObject({ fromPlace: "Pattaya", toPlace: "Bangkok" });
  });

  it("creates no leg when consecutive stays are the same place", () => {
    const split = [
      stay("a", "Phuket", "2026-09-25", "2026-09-27"),
      stay("b", "Phuket", "2026-09-27", "2026-09-29"),
    ];
    expect(deriveLegs(split)).toHaveLength(0);
  });

  it("returns no legs for zero or one stay", () => {
    expect(deriveLegs([])).toHaveLength(0);
    expect(deriveLegs([realTrip[0]])).toHaveLength(0);
  });

  it("derives from sorted order even when input is shuffled", () => {
    const shuffled = [realTrip[2], realTrip[0], realTrip[1]];
    expect(deriveLegs(shuffled).map((l) => `${l.fromPlace}>${l.toPlace}`))
      .toEqual(["Surat Thani>Koh Phangan", "Koh Phangan>Phuket"]);
  });

  it("keys legs stably by the two stay ids", () => {
    expect(legKey(realTrip[0], realTrip[1])).toBe("s1>s2");
    expect(deriveLegs(realTrip)[0].key).toBe("s1>s2");
  });

  it("attaches hops to the right leg", () => {
    const fills: LegFills = { "s1>s2": [hop("Ferry", true)] };
    const legs = deriveLegs(realTrip, fills);
    expect(legs[0].hops).toHaveLength(1);
    expect(legs[1].hops).toHaveLength(0);
  });
});

describe("unset leg counting", () => {
  it("counts every leg when nothing is filled in", () => {
    expect(unsetLegCount(realTrip, {})).toBe(5);
  });

  it("does not count a leg whose hop has a mode", () => {
    expect(unsetLegCount(realTrip, { "s1>s2": [hop("Ferry")] })).toBe(4);
  });

  it("still counts a leg whose hop has no mode chosen", () => {
    expect(unsetLegCount(realTrip, { "s1>s2": [{ id: "x", isBooked: false }] })).toBe(5);
  });
});

describe("leg summary", () => {
  const leg = (hops: Hop[]) => ({ key: "k", fromPlace: "A", toPlace: "B", travelDate: "2026-09-26", hops });

  it("asks when empty", () => {
    expect(legSummary(leg([]))).toBe("How are you getting there?");
  });

  it("calls a mode-only hop 'on the day', never 'not booked'", () => {
    expect(legSummary(leg([hop("Ferry", false)]))).toBe("Ferry · on the day");
    expect(legSummary(leg([hop("Ferry", true)]))).toBe("Ferry · on the day");
  });

  it("chains multiple modes", () => {
    expect(legSummary(leg([hop("Ferry"), hop("Van")]))).toBe("Ferry → Van · on the day");
  });

  it("shows the flight number or booking reference once there is one", () => {
    const flight: Hop = { id: "f", mode: "Flight", isBooked: true, reference: "6E1049" };
    const ferry: Hop = { id: "b", mode: "Ferry", isBooked: false, departTime: "09:00" };
    expect(legSummary(leg([ferry, flight]))).toBe("Ferry → Flight · 6E1049");
    expect(legSummary(leg([ferry]))).toBe("Ferry");
  });

  it("ignores hops with no mode chosen", () => {
    expect(legSummary(leg([hop("Ferry"), { id: "blank", isBooked: false }])))
      .toBe("Ferry · on the day");
  });

  it("never says 'booked' in any form", () => {
    for (const hops of [[hop("Ferry", true)], [hop("Ferry", false), hop("Van", true)], []]) {
      expect(legSummary(leg(hops))).not.toMatch(/booked/i);
    }
  });
});

describe("chain validation", () => {
  it("reports nothing for a complete, contiguous chain", () => {
    expect(chainIssues(trip, realTrip)).toHaveLength(0);
  });

  it("reports nothing when there are no stays", () => {
    expect(chainIssues(trip, [])).toHaveLength(0);
  });

  it("reports nothing without a trip", () => {
    expect(chainIssues(null, realTrip)).toHaveLength(0);
  });

  it("flags unplaced nights at the start", () => {
    const late = realTrip.slice(1);
    const issues = chainIssues(trip, late);
    expect(issues[0].kind).toBe("gap-start");
    expect(issues[0].message).toContain("1 night unplaced at the start");
  });

  it("flags unplaced nights at the end", () => {
    const short = realTrip.slice(0, 2);
    const issues = chainIssues(trip, short);
    expect(issues.some((i) => i.kind === "gap-end")).toBe(true);
    expect(issues.find((i) => i.kind === "gap-end")!.message).toContain("6 nights");
  });

  it("flags overlapping stays", () => {
    const overlap = [
      stay("a", "Phuket", "2026-09-25", "2026-09-29"),
      stay("b", "Krabi",  "2026-09-27", "2026-10-04"),
    ];
    const issues = chainIssues(trip, overlap);
    expect(issues.some((i) => i.kind === "overlap")).toBe(true);
    expect(issues.find((i) => i.kind === "overlap")!.message).toContain("Phuket and Krabi overlap");
  });

  it("flags a night with nowhere to sleep in the middle", () => {
    const gap = [
      stay("a", "Phuket", "2026-09-25", "2026-09-27"),
      stay("b", "Krabi",  "2026-09-29", "2026-10-04"),
    ];
    const issues = chainIssues(trip, gap);
    const mid = issues.find((i) => i.kind === "gap-mid");
    expect(mid).toBeDefined();
    expect(mid!.message).toContain("2 nights with nowhere to sleep after Phuket");
  });

  it("flags a stay running past the return date", () => {
    const over = [stay("a", "Bangkok", "2026-09-25", "2026-10-09")];
    expect(chainIssues(trip, over).some((i) => i.kind === "past-end")).toBe(true);
  });

  it("uses singular and plural correctly", () => {
    const one = chainIssues(trip, [stay("a", "Bangkok", "2026-09-25", "2026-10-03")]);
    expect(one.find((i) => i.kind === "gap-end")!.message).toContain("1 night unplaced");
    const many = chainIssues(trip, [stay("a", "Bangkok", "2026-09-25", "2026-09-27")]);
    expect(many.find((i) => i.kind === "gap-end")!.message).toContain("7 nights unplaced");
  });
});

describe("date defaults", () => {
  it("suggests the trip start for the first stay", () => {
    expect(nextArrival(trip, [])).toBe("2026-09-25");
  });

  it("suggests the last departure for a subsequent stay", () => {
    expect(nextArrival(trip, realTrip)).toBe("2026-10-04");
  });

  it("returns empty with no trip and no stays", () => {
    expect(nextArrival(null, [])).toBe("");
  });

  it("forces departure to be after arrival", () => {
    expect(ensureDeparture("2026-09-25", "")).toBe("2026-09-26");
    expect(ensureDeparture("2026-09-25", "2026-09-25")).toBe("2026-09-26");
    expect(ensureDeparture("2026-09-25", "2026-09-24")).toBe("2026-09-26");
  });

  it("leaves a valid departure alone", () => {
    expect(ensureDeparture("2026-09-25", "2026-09-30")).toBe("2026-09-30");
  });
});

describe("totals", () => {
  it("counts every night in the real trip", () => {
    expect(totalNightsPlaced(realTrip)).toBe(9);
  });
});

describe("transit segments", () => {
  it("converts legs, carrying hops through", () => {
    const fills: LegFills = { "s1>s2": [hop("Ferry", true), hop("Van")] };
    const segs = toTransitSegments(realTrip, fills);
    expect(segs).toHaveLength(5);
    expect(segs[0].kind).toBe("transit");
    expect(segs[0].hops).toHaveLength(2);
    expect(segs[0].travelDate).toBe("2026-09-26");
  });
});

describe("legs to and from home", () => {
  it("adds no origin legs when no origin is set", () => {
    expect(deriveLegs(realTrip, {})).toHaveLength(5);
  });

  it("adds an outbound and a return leg when an origin is set", () => {
    const legs = deriveLegs(realTrip, {}, "Bangalore");
    expect(legs).toHaveLength(7);
    expect(legs[0]).toMatchObject({ fromPlace: "Bangalore", toPlace: "Surat Thani", travelDate: "2026-09-25" });
    expect(legs[6]).toMatchObject({ fromPlace: "Bangkok", toPlace: "Bangalore", travelDate: "2026-10-04" });
  });

  it("dates the outbound leg to the first arrival and the return to the last departure", () => {
    const legs = deriveLegs(realTrip, {}, "Bangalore");
    expect(legs[0].travelDate).toBe(realTrip[0].arriveDate);
    expect(legs[6].travelDate).toBe(realTrip[5].departDate);
  });

  it("adds no origin legs when there are no stays", () => {
    expect(deriveLegs([], {}, "Bangalore")).toHaveLength(0);
  });

  it("uses a single stay for both ends of the trip", () => {
    const one = [stay("only", "Bangkok", "2026-09-25", "2026-10-04")];
    const legs = deriveLegs(one, {}, "Bangalore");
    expect(legs).toHaveLength(2);
    expect(legs[0].toPlace).toBe("Bangkok");
    expect(legs[1].toPlace).toBe("Bangalore");
  });

  it("carries hops on the outbound flight", () => {
    const fills: LegFills = { "origin>s1": [hop("Flight", true)] };
    const legs = deriveLegs(realTrip, fills, "Bangalore");
    expect(legSummary(legs[0])).toBe("Flight · on the day");
  });

  it("counts origin legs as unset until filled", () => {
    expect(unsetLegCount(realTrip, {}, "Bangalore")).toBe(7);
    expect(unsetLegCount(realTrip, { "origin>s1": [hop("Flight")] }, "Bangalore")).toBe(6);
  });

  it("keeps origin legs out of the count when no origin is set", () => {
    expect(unsetLegCount(realTrip, {})).toBe(5);
  });

  it("includes both flights in the transit segments", () => {
    const segs = toTransitSegments(realTrip, {}, "Bangalore");
    expect(segs).toHaveLength(7);
    expect(segs[0].fromPlace).toBe("Bangalore");
    expect(segs[6].toPlace).toBe("Bangalore");
  });
});
