import { describe, expect, it } from "vitest";
import { BOLT, GRAB, canRide, mapsHref, ridesFor, type Destination } from "../lib/rides";

const kart: Destination = {
  name: "Bangkok Kart Arena",
  lat: 13.7563, lng: 100.5018,
  placeId: "ChIJ123",
  address: "99 Rama IX Rd, Huai Khwang",
};

const idea: Destination = { name: "A proper Thai massage" };

describe("the Maps link", () => {
  it("prefers the exact listing over a name search", () => {
    expect(mapsHref(kart)).toBe(
      "https://www.google.com/maps/search/?api=1&query=Bangkok%20Kart%20Arena&query_place_id=ChIJ123");
  });

  it("still works for a place saved as a name", () => {
    expect(mapsHref(idea)).toContain("query=A%20proper%20Thai%20massage");
    expect(mapsHref(idea)).not.toContain("query_place_id");
  });
});

describe("a ride app link", () => {
  it("names the app's package, so the right app opens", () => {
    expect(GRAB.url(kart)).toContain("package=com.grabtaxi.passenger");
    expect(BOLT.url(kart)).toContain("package=ee.mtakso.client");
  });

  it("carries the destination's coordinates", () => {
    expect(GRAB.url(kart)).toContain("dropOffLatitude=13.7563&dropOffLongitude=100.5018");
    expect(BOLT.url(kart)).toContain("destination_lat=13.7563&destination_lng=100.5018");
  });

  // The whole reason for an intent URL. Without this a missing app is a blank
  // page, which at a pier is worse than never offering the button.
  it("falls back to the store rather than a dead end", () => {
    expect(GRAB.url(kart)).toContain(
      "S.browser_fallback_url=https%3A%2F%2Fplay.google.com%2Fstore%2Fapps%2Fdetails%3Fid%3Dcom.grabtaxi.passenger");
    expect(BOLT.url(kart)).toContain("S.browser_fallback_url=https%3A%2F%2Fplay.google.com");
  });

  it("escapes the address, so a comma or a space can't break the intent", () => {
    const url = GRAB.url(kart);
    expect(url).toContain("dropOffAddress=99%20Rama%20IX%20Rd%2C%20Huai%20Khwang");
    // Only the intent's own separators survive unescaped, or Chrome mis-parses
    // it: scheme, package, fallback, end — and nothing the address smuggled in.
    expect(url.split("#Intent;")[1].split(";")).toHaveLength(4);
  });

  it("survives a name in Thai script", () => {
    const wat: Destination = { name: "วัดอรุณ", lat: 13.74, lng: 100.48 };
    expect(BOLT.url(wat)).toContain("destination_name=%E0%B8%A7%E0%B8%B1%E0%B8%94%E0%B8%AD%E0%B8%A3%E0%B8%B8%E0%B8%93");
  });

  it("uses the name when there is no address", () => {
    expect(GRAB.url({ name: "Jay Fai", lat: 13.7, lng: 100.5 }))
      .toContain("dropOffAddress=Jay%20Fai");
  });
});

describe("which apps a country gets", () => {
  it("offers Grab and Bolt in Thailand", () => {
    expect(ridesFor("TH").map((a) => a.label)).toEqual(["Grab", "Bolt"]);
    expect(ridesFor("th").map((a) => a.label)).toEqual(["Grab", "Bolt"]);
  });

  // Uber sold its South-East Asian business to Grab in 2018 and Rapido is India
  // only. Offering either here would send you to an app with no cars in it.
  it("offers nothing where we don't know what operates", () => {
    expect(ridesFor("IN")).toEqual([]);
    expect(ridesFor("FR")).toEqual([]);
    expect(ridesFor(undefined)).toEqual([]);
    expect(ridesFor("")).toEqual([]);
  });
});

describe("what a ride needs", () => {
  it("needs coordinates: a car can't drive to a search term", () => {
    expect(canRide(kart)).toBe(true);
    expect(canRide(idea)).toBe(false);
    expect(canRide({ name: "Jay Fai", placeId: "ChIJ456" })).toBe(false);
  });
});
