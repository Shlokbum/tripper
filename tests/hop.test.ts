import { describe, expect, it } from "vitest";
import { boardingSlots, docsFor, findHop, flightStatusUrl, nextStep, parseTravellers } from "../lib/hop";
import { isMissingColumn } from "../lib/store";
import type { Leg } from "../lib/chain";
import type { Hop, Stay, TripDoc } from "../lib/types";

const ferry: Hop = { id: "f", mode: "Ferry", isBooked: false, toPoint: "Phuket" };
const flight: Hop = { id: "a", mode: "Flight", isBooked: true, carrier: "Thai AirAsia", reference: "FD3024", fromPoint: "Phuket", toPoint: "Bangkok" };
const blank: Hop = { id: "b", isBooked: false };
const leg: Leg = { key: "s4>s5", fromPlace: "Koh Phi Phi", toPlace: "Pattaya", travelDate: "2026-09-30", hops: [ferry, blank, flight] };
const pattaya: Stay = { id: "s5", kind: "stay", placeName: "Pattaya", arriveDate: "2026-09-30", departDate: "2026-10-01" };

const doc = (id: string, kind: TripDoc["kind"], traveller?: string, hopId = "a"): TripDoc => ({
  id, tripId: "t", hopId, kind, traveller, path: `u/${id}`, fileName: `${id}.pdf`, mime: "application/pdf", size: 1, createdAt: "",
});

describe("finding a hop", () => {
  it("finds it by id and skips hops with no mode", () => {
    const ref = findHop([leg], "a")!;
    expect(ref.hop.reference).toBe("FD3024");
    expect(ref.index).toBe(1);
    expect(ref.shaped.hops.map((h) => h.id)).toEqual(["f", "a"]);
  });
  it("returns nothing for a hop that's gone", () => {
    expect(findHop([leg], "zzz")).toBeUndefined();
  });
});

describe("what comes next", () => {
  it("is the next hop of the day", () => {
    const next = nextStep(findHop([leg], "f")!, [pattaya]);
    expect(next).toMatchObject({ kind: "hop", from: "Phuket", to: "Bangkok" });
  });
  it("is the gap when a flight lands short of tonight's place", () => {
    expect(nextStep(findHop([leg], "a")!, [pattaya])).toEqual({ kind: "gap", from: "Bangkok", to: "Pattaya" });
  });
  it("is tonight's stay when the last hop gets you there", () => {
    const direct: Leg = { ...leg, hops: [{ ...flight, toPoint: "Pattaya" }] };
    expect(nextStep(findHop([direct], "a")!, [pattaya])).toEqual({ kind: "stay", stay: pattaya });
  });
});

describe("flight status", () => {
  it("searches the flight number", () => {
    expect(flightStatusUrl(flight)).toBe("https://www.google.com/search?q=FD3024%20flight%20status");
  });
  it("is only for flights with a number", () => {
    expect(flightStatusUrl(ferry)).toBeUndefined();
    expect(flightStatusUrl({ ...flight, reference: " " })).toBeUndefined();
  });
});

describe("travellers", () => {
  it("splits, trims and drops duplicates and blanks", () => {
    expect(parseTravellers("Shlok, Rishabh ,, Rohan, shlok")).toEqual(["Shlok", "Rishabh", "Rohan"]);
    expect(parseTravellers("")).toEqual([]);
  });
});

describe("boarding passes", () => {
  it("gives every traveller a slot, filled where a pass carries their name", () => {
    const slots = boardingSlots([doc("1", "boarding", "rishabh")], ["Shlok", "Rishabh"]);
    expect(slots).toEqual([{ traveller: "Shlok", doc: undefined }, { traveller: "Rishabh", doc: doc("1", "boarding", "rishabh") }]);
  });
  it("never hides a pass that matches no one", () => {
    const slots = boardingSlots([doc("1", "boarding", "Someone"), doc("2", "boarding")], ["Shlok"]);
    expect(slots.map((s) => s.doc?.id)).toEqual([undefined, "1", "2"]);
  });
  it("works with no travellers at all", () => {
    expect(boardingSlots([doc("1", "boarding")], []).map((s) => s.doc?.id)).toEqual(["1"]);
  });
  it("sorts a hop's files by kind, and ignores other hops'", () => {
    const d = docsFor([doc("1", "eticket"), doc("2", "boarding", "S"), doc("3", "ticket", undefined, "other")], "a");
    expect(d.etickets.map((x) => x.id)).toEqual(["1"]);
    expect(d.boarding.map((x) => x.id)).toEqual(["2"]);
    expect(d.all).toHaveLength(2);
  });
});

describe("a database behind the app", () => {
  it("recognises both ways of saying a column is missing", () => {
    expect(isMissingColumn('column "gate" of relation "segments" does not exist')).toBe(true);
    expect(isMissingColumn("Could not find the 'travellers' column of 'trips' in the schema cache")).toBe(true);
    expect(isMissingColumn("duplicate key value violates unique constraint")).toBe(false);
  });
});
