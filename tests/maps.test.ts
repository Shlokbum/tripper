import { describe, expect, it } from "vitest";
import { mapsUrl, telUrl, whatsappUrl } from "../lib/maps";

describe("WhatsApp links", () => {
  it("uses an international number as bare digits", () => {
    expect(whatsappUrl("+66 84 071 5171")).toBe("https://wa.me/66840715171");
    expect(whatsappUrl("+91-98450-12345")).toBe("https://wa.me/919845012345");
  });

  it("gives a local Thai number its country code", () => {
    expect(whatsappUrl("084 071 5171")).toBe("https://wa.me/66840715171");
    expect(whatsappUrl("084-071-5171", "91")).toBe("https://wa.me/91840715171");
  });

  it("reads 00 as the international prefix", () => {
    expect(whatsappUrl("0066 84 071 5171")).toBe("https://wa.me/66840715171");
  });

  it("gives nothing for a number too short to be real", () => {
    expect(whatsappUrl("")).toBeUndefined();
    expect(whatsappUrl("1234")).toBeUndefined();
    expect(whatsappUrl("call reception")).toBeUndefined();
  });
});

describe("maps and phone links", () => {
  it("opens the exact listing when there is a place id", () => {
    expect(mapsUrl({ hotelName: "Villa Archie", hotelPlaceId: "abc" }))
      .toBe("https://www.google.com/maps/search/?api=1&query=Villa%20Archie&query_place_id=abc");
  });

  it("falls back to coordinates, then the name", () => {
    expect(mapsUrl({ lat: 9.75, lng: 100.01 })).toBe("https://www.google.com/maps/search/?api=1&query=9.75,100.01");
    expect(mapsUrl({ hotelName: "Test" })).toBe("https://www.google.com/maps/search/?api=1&query=Test");
  });

  it("dials the number without spaces", () => {
    expect(telUrl("+66 84 071 5171")).toBe("tel:+66840715171");
  });
});
