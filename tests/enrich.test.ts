import { describe, expect, it } from "vitest";
import { fillFromPlace, isUnlinked, needsDetails } from "../lib/enrich";
import type { PlaceResult, Stay } from "../lib/types";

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
