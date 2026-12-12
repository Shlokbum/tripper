import { describe, expect, it } from "vitest";
import type { Leg } from "../lib/chain";
import {
  arrivalCard, immigration, immigrationLine, isTripDoc, onwardSlot, perTraveller,
  showSequence, staySlots, travellerNames, tripSlots,
} from "../lib/docs";
import { docsFor } from "../lib/hop";
import type { Stay, Trip, TripDoc } from "../lib/types";

const trip = (travellers?: string[]): Trip => ({
  id: "t", name: "Thailand", countryCode: "TH", startDate: "2026-09-25", endDate: "2026-10-04",
  timezone: "Asia/Bangkok", originCity: "Bangalore", travellers,
});

const stay = (id: string, place: string, arrive: string, depart: string, hotel?: string): Stay => ({
  id, kind: "stay", placeName: place, arriveDate: arrive, departDate: depart, hotelName: hotel,
});

// Out of order on purpose: the first night is the earliest, not the first listed.
const stays = [
  stay("bkk", "Bangkok", "2026-10-01", "2026-10-04", "Riva Surya"),
  stay("sur", "Surat Thani", "2026-09-25", "2026-09-26", "Blu Monkey Hub"),
];

const legs: Leg[] = [
  { key: "origin>sur", fromPlace: "Bangalore", toPlace: "Surat Thani", travelDate: "2026-09-25", hops: [
    { id: "out1", mode: "Flight", carrier: "IndiGo", fromPoint: "Bangalore", toPoint: "Phuket", isBooked: true },
    { id: "out2", mode: "Bus", isBooked: true },
  ] },
  { key: "sur>bkk", fromPlace: "Surat Thani", toPlace: "Bangkok", travelDate: "2026-09-26", hops: [
    { id: "mid", mode: "Train", isBooked: false },
  ] },
  { key: "bkk>origin", fromPlace: "Bangkok", toPlace: "Bangalore", travelDate: "2026-10-04", hops: [
    { id: "taxi", mode: "Taxi", isBooked: false },
    { id: "home", mode: "Flight", carrier: "IndiGo", fromPoint: "Bangkok", toPoint: "Bangalore", isBooked: true },
  ] },
];

let n = 0;
const doc = (p: Partial<TripDoc> & Pick<TripDoc, "kind">): TripDoc => ({
  id: `d${++n}`, tripId: "t", path: "p", fileName: "f.pdf", mime: "application/pdf", size: 1,
  createdAt: "", ...p,
});

describe("who a document belongs to", () => {
  it("is the trip's when it's neither a hop's nor a stay's", () => {
    expect(isTripDoc(doc({ kind: "passport" }))).toBe(true);
    expect(isTripDoc(doc({ kind: "eticket", hopId: "h" }))).toBe(false);
    expect(isTripDoc(doc({ kind: "booking", stayId: "s" }))).toBe(false);
  });

  // The seam. Every hop screen filters documents by hopId; a passport has none,
  // and must never turn up on a flight's ticket screen.
  it("never puts a trip's document on a hop", () => {
    const docs = [doc({ kind: "passport" }), doc({ kind: "arrival" }), doc({ kind: "booking", stayId: "sur" }),
                  doc({ kind: "eticket", hopId: "home" })];
    const mine = docsFor(docs, "home");
    expect(mine.all.map((d) => d.kind)).toEqual(["eticket"]);
    expect(docsFor(docs, "undefined").all).toEqual([]);
  });
});

describe("travellers", () => {
  it("is one unnamed traveller on a solo trip, so nothing reads 'undefined'", () => {
    expect(travellerNames(trip())).toEqual([undefined]);
    expect(travellerNames(trip(["", "  "]))).toEqual([undefined]);
    expect(travellerNames(trip([" Shlok ", "Rishabh"]))).toEqual(["Shlok", "Rishabh"]);
  });

  it("gives each person their own slot, filled by the name on the file", () => {
    const docs = [doc({ kind: "passport", traveller: "rishabh" })];
    const slots = perTraveller(docs, "passport", ["Shlok", "Rishabh"], "Passport", "hint");
    expect(slots.map((s) => [s.title, Boolean(s.doc)])).toEqual([
      ["Passport · Shlok", false], ["Passport · Rishabh", true],
    ]);
    expect(slots[0].target).toEqual({ kind: "passport", traveller: "Shlok" });
  });

  it("never hides a file whose name matches nobody", () => {
    const docs = [doc({ kind: "passport", traveller: "Rahul" })];
    const slots = perTraveller(docs, "passport", ["Shlok"], "Passport", "hint");
    expect(slots.map((s) => s.title)).toEqual(["Passport · Shlok", "Passport · Rahul"]);
  });

  it("fills a solo traveller's slot whatever name the file carries", () => {
    const slots = perTraveller([doc({ kind: "passport", traveller: "Shlok" })], "passport", [undefined], "Passport", "h");
    expect(slots).toHaveLength(1);
    expect(slots[0].title).toBe("Passport");
    expect(slots[0].doc).toBeDefined();
  });
});

describe("at immigration", () => {
  it("lands where the first flight lands, not where you sleep", () => {
    const im = immigration(trip(), stays, legs, []);
    expect(im.place).toBe("Phuket");
    expect(im.date).toBe("2026-09-25");
  });

  it("asks for a passport and an arrival card each, then the onward ticket and first night", () => {
    const im = immigration(trip(["Shlok", "Rishabh"]), stays, legs, []);
    expect(im.slots.map((s) => s.title)).toEqual([
      "Passport · Shlok", "Passport · Rishabh",
      "Arrival card (TDAC) · Shlok", "Arrival card (TDAC) · Rishabh",
      "Onward ticket", "First night",
    ]);
  });

  it("takes the onward ticket from the flight home, skipping the taxi to the airport", () => {
    const eticket = doc({ kind: "eticket", hopId: "home" });
    const slot = onwardSlot(legs, [doc({ kind: "eticket", hopId: "out1" }), eticket]);
    expect(slot.doc).toBe(eticket);
    expect(slot.detail).toBe("IndiGo · Bangkok → Bangalore");
    expect(slot.target).toEqual({ kind: "eticket", hopId: "home" });
  });

  it("uploads the onward ticket onto the flight home, so it isn't stored twice", () => {
    expect(onwardSlot(legs, []).target).toEqual({ kind: "eticket", hopId: "home" });
  });

  it("points at the leg to fill in when there's no way home yet", () => {
    const bare: Leg[] = [{ ...legs[2], hops: [] }];
    const slot = onwardSlot(bare, []);
    expect(slot.target).toBeNull();
    expect(slot.leg).toBe("bkk>origin");
  });

  it("uses the earliest stay as the first night, whatever order they're stored in", () => {
    const booking = doc({ kind: "booking", stayId: "sur" });
    const im = immigration(trip(), stays, legs, [booking]);
    const night = im.slots.find((s) => s.key === "first-night")!;
    expect(night.detail).toBe("Blu Monkey Hub");
    expect(night.doc).toBe(booking);
    expect(night.target).toEqual({ kind: "booking", stayId: "sur" });
  });

  it("names the arrival card only where we know it", () => {
    expect(arrivalCard("TH").title).toBe("Arrival card (TDAC)");
    expect(arrivalCard("th").hint).toMatch(/tdac\.immigration\.go\.th/);
    expect(arrivalCard("FR")).toEqual({ title: "Arrival card", hint: "If the country asks for one before you land" });
  });

  it("says all here once everything is, and never counts what's missing", () => {
    const empty = immigration(trip(), stays, legs, []);
    expect(immigrationLine(empty)).not.toMatch(/\d|missing|need/i);
    const full = immigration(trip(), stays, legs, [
      doc({ kind: "passport" }), doc({ kind: "arrival" }),
      doc({ kind: "eticket", hopId: "home" }), doc({ kind: "booking", stayId: "sur" }),
    ]);
    expect(immigrationLine(full)).toMatch(/^All here/);
  });
});

describe("the rest of the trip", () => {
  it("offers a licence each and the insurance, and shows a visa only once there is one", () => {
    const slots = tripSlots(trip(["Shlok"]), []);
    expect(slots.map((s) => s.title)).toEqual(["Driving licence · Shlok", "Travel insurance"]);
    const withVisa = tripSlots(trip(["Shlok"]), [doc({ kind: "visa", traveller: "Shlok" })]);
    expect(withVisa.map((s) => s.title)).toContain("Visa · Shlok");
  });

  it("names something else by its label, not its file name", () => {
    const slots = tripSlots(trip(), [doc({ kind: "other", label: "Scooter rental", fileName: "IMG_2031.jpg" })]);
    expect(slots.map((s) => s.title)).toContain("Scooter rental");
  });

  it("gives every stay a booking slot, in the order you'll sleep there", () => {
    const slots = staySlots(stays, [doc({ kind: "booking", stayId: "bkk" })]);
    expect(slots.map((s) => [s.title, Boolean(s.doc)])).toEqual([["Surat Thani", false], ["Bangkok", true]]);
    expect(slots[0].target).toEqual({ kind: "booking", stayId: "sur" });
  });
});

describe("show mode at the desk", () => {
  it("pages through the filled slots in the order a desk asks, skipping the empty ones", () => {
    const passport = doc({ kind: "passport", traveller: "Shlok" });
    const night = doc({ kind: "booking", stayId: "sur" });
    const desk = immigration(trip(["Shlok"]), stays, legs, [night, passport]);
    expect(showSequence(desk.slots)).toEqual([
      { doc: passport, title: desk.slots.find((s) => s.doc === passport)!.title },
      { doc: night, title: "First night" },
    ]);
  });

  it("is nothing when nothing's been added", () => {
    expect(showSequence(immigration(trip(), stays, legs, []).slots)).toEqual([]);
  });
});
