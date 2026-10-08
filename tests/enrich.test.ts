import { describe, expect, it } from "vitest";
import { fillFromPlace, fillSaveFromPlace, isGone, isUnlinked, needsDetails, needsHours } from "../lib/enrich";
import type { PlaceResult, SavedPlace, Stay } from "../lib/types";

const base: Stay = {
  id: "s1", kind: "stay", placeName: "Surat Thani",
  arriveDate: "2026-09-25", departDate: "2026-09-26",
  hotelName: "Blu Monkey Hub & Hotel Suratthani", hotelPlaceId: "ChIJq8r5RmcGVDARBJtWYYRSyz0",
  addressLatin: "21, 9 Karunrat, Surat Thani", lat: 9.137, lng: 99.329,
};
const place: PlaceResult = {
  placeId: "ChIJq8r5RmcGVDARBJtWYYRSyz0", name: "Blu Monkey Hub & Hotel Suratthani",
  addressLatin: "21, 9 Karunrat, Tambon Talat, Surat Thani 84000", addressLocal: "ถนนการุณราษฎร์",
  lat: 9.1374, lng: 99.3291, phone: "+66 92 539 5939",
};

describe("filling a stay from its listing", () => {
  it("needs details when linked but missing the phone — the stays saved before phones existed", () => {
    expect(needsDetails(base)).toBe(true);
    expect(needsDetails({ ...base, phone: "+66 1" })).toBe(false);
  });

  it("can't fetch for a hotel typed by hand", () => {
    expect(needsDetails({ ...base, hotelPlaceId: undefined })).toBe(false);
    expect(isUnlinked({ hotelName: "Blue Monkey", hotelPlaceId: undefined })).toBe(true);
    expect(isUnlinked({ hotelName: "Blue Monkey", hotelPlaceId: "x" })).toBe(false);
    expect(isUnlinked({ hotelName: "  " })).toBe(false);
  });

  it("fills the phone and keeps everything already there", () => {
    const out = fillFromPlace(base, place);
    expect(out.phone).toBe("+66 92 539 5939");
    expect(out.addressLatin).toBe(base.addressLatin);
    expect(out.lat).toBe(base.lat);
    expect(out.addressLocal).toBe("ถนนการุณราษฎร์");
  });

  it("never overwrites a number the user typed", () => {
    const typed = { ...base, phone: "+66 81 000 0000" };
    expect(fillFromPlace(typed, place).phone).toBe("+66 81 000 0000");
  });

  it("returns the same object when there's nothing to fill, so nothing re-saves", () => {
    const full = { ...base, phone: "+66", addressLocal: "x" };
    expect(fillFromPlace(full, place)).toBe(full);
  });
});

describe("opening hours for saves made before hours existed", () => {
  const save: SavedPlace = {
    id: "sp1", tripId: "t1", area: "Bangkok", name: "Grand Palace", placeId: "ChIJgp",
    note: "Go early", lat: 13.75, lng: 100.4913, createdAt: "2026-09-24T10:00:00Z",
  };
  const hours = { periods: [{ open: { day: 1, hour: 8, minute: 30 }, close: { day: 1, hour: 15, minute: 30 } }] };
  const found: PlaceResult = { placeId: "ChIJgp", name: "The Grand Palace", addressLatin: "Na Phra Lan Rd",
                               lat: 13.7500, lng: 100.4913, hours };

  it("asks only for a save linked to a listing, and only once", () => {
    expect(needsHours(save)).toBe(true);
    expect(needsHours({ ...save, placeId: undefined })).toBe(false);
    expect(needsHours({ ...save, hours })).toBe(false);
    expect(needsHours({ ...save, hours: { periods: [] } })).toBe(false);
  });

  it("fills the hours and empty location fields, never your name or note", () => {
    const filled = fillSaveFromPlace({ ...save, lat: undefined, lng: undefined }, found);
    expect(filled.hours).toEqual(hours);
    expect(filled.addressLatin).toBe("Na Phra Lan Rd");
    expect([filled.lat, filled.lng]).toEqual([13.75, 100.4913]);
    expect(filled.name).toBe("Grand Palace");
    expect(filled.note).toBe("Go early");
  });

  it("never replaces hours it already has, even none", () => {
    const none = { ...save, hours: { periods: [] }, addressLatin: "x" };
    expect(fillSaveFromPlace(none, found)).toBe(none);
  });

  it("keeps Google's no-hours answer, so it isn't asked again", () => {
    const filled = fillSaveFromPlace(save, { ...found, hours: { periods: [] } });
    expect(filled.hours).toEqual({ periods: [] });
    expect(needsHours(filled)).toBe(false);
  });

  it("stops asking about a place Google no longer knows, but retries a bad moment", () => {
    expect(isGone(404)).toBe(true);
    expect(isGone(400)).toBe(true);
    expect(isGone(429)).toBe(false);
    expect(isGone(500)).toBe(false);
    expect(isGone(undefined)).toBe(false);
  });
});
