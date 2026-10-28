import { describe, expect, it } from "vitest";
import {
  MAP_STYLE, MAX_LOADS_A_DAY, WALKABLE_M, closestOther, formatDistance, hasPoint, metresBetween,
  nearbySearchUrl, takeMapLoad, walkMinutes, type KeyValue,
} from "../lib/map";

const JAY_FAI = { lat: 13.7527, lng: 100.5048 };
const SAM_YOT = { lat: 13.7470, lng: 100.4983 };

function memory(): KeyValue & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
}

describe("where a pin can go", () => {
  it("needs both coordinates, as numbers", () => {
    expect(hasPoint(JAY_FAI)).toBe(true);
    expect(hasPoint({ lat: 13.75 })).toBe(false);
    expect(hasPoint({})).toBe(false);
    expect(hasPoint({ lat: Number.NaN, lng: 100.5 })).toBe(false);
  });
});

describe("how far", () => {
  it("measures a short walk in Bangkok about right", () => {
    // Jay Fai to MRT Sam Yot is roughly 900 m in a straight line.
    const m = metresBetween(JAY_FAI, SAM_YOT);
    expect(m).toBeGreaterThan(800);
    expect(m).toBeLessThan(1000);
  });

  it("says it the way you'd say it", () => {
    expect(formatDistance(12)).toBe("50 m");
    expect(formatDistance(430)).toBe("450 m");
    expect(formatDistance(949)).toBe("950 m");
    expect(formatDistance(1080)).toBe("1.1 km");
    expect(formatDistance(9940)).toBe("9.9 km");
    expect(formatDistance(12400)).toBe("12 km");
  });
});

describe("the daily cap on map loads", () => {
  it("counts loads and stops at the cap", () => {
    const s = memory();
    for (let i = 0; i < MAX_LOADS_A_DAY; i++) expect(takeMapLoad(s, "2026-10-01")).toBe(true);
    expect(takeMapLoad(s, "2026-10-01")).toBe(false);
    expect(takeMapLoad(s, "2026-10-01")).toBe(false);
  });

  it("starts again the next day", () => {
    const s = memory();
    for (let i = 0; i < 3; i++) takeMapLoad(s, "2026-10-01", 3);
    expect(takeMapLoad(s, "2026-10-01", 3)).toBe(false);
    expect(takeMapLoad(s, "2026-10-02", 3)).toBe(true);
  });

  it("allows the load when storage is missing or broken, rather than blanking the map", () => {
    expect(takeMapLoad(null, "2026-10-01")).toBe(true);
    const broken: KeyValue = { getItem: () => { throw new Error("denied"); }, setItem: () => {} };
    expect(takeMapLoad(broken, "2026-10-01")).toBe(true);
    const junk = memory();
    junk.setItem("tripper.maploads.v1", "{not json");
    expect(takeMapLoad(junk, "2026-10-01")).toBe(true);
  });
});

describe("finding things nearby", () => {
  it("hands the search to Google Maps, near wherever you are", () => {
    expect(nearbySearchUrl("7-Eleven")).toBe("https://www.google.com/maps/search/?api=1&query=7-Eleven%20near%20me");
  });
});

describe("the map's style", () => {
  // The reason the map is Google's: shops and restaurants off, transit on.
  it("hides businesses and keeps rail stations", () => {
    const off = (t: string) => MAP_STYLE.some((r) => r.featureType === t && !r.elementType &&
      r.stylers?.some((x) => (x as { visibility?: string }).visibility === "off"));
    expect(off("poi.business")).toBe(true);
    expect(MAP_STYLE.some((r) => r.featureType?.startsWith("transit.station.rail") &&
      r.stylers?.some((x) => (x as { visibility?: string }).visibility === "off"))).toBe(false);
    expect(MAP_STYLE.some((r) => r.featureType === "transit" || r.featureType === "transit.line")).toBe(false);
    // A colour on every geometry paints the lines the land colour. It happened.
    expect(MAP_STYLE.some((r) => !r.featureType && (r.elementType ?? "all").startsWith("geometry")
      && r.stylers?.some((x) => "color" in x))).toBe(false);
  });
});

describe("is it a walk", () => {
  it("adds a third for streets, at 80 m a minute, rounded to 5", () => {
    expect(walkMinutes(1200)).toBe(20);   // 1,560 m on foot: 19.5 minutes
    expect(walkMinutes(600)).toBe(10);
    expect(walkMinutes(WALKABLE_M)).toBe(35);
  });

  it("never says under 5 minutes", () => {
    expect(walkMinutes(0)).toBe(5);
    expect(walkMinutes(120)).toBe(5);
  });

  it("stops at 2 km, the owner's own limit — past that it's a ride", () => {
    expect(walkMinutes(2001)).toBeNull();
    expect(walkMinutes(8000)).toBeNull();
  });

  it("says nothing for a distance that isn't one", () => {
    expect(walkMinutes(Number.NaN)).toBeNull();
    expect(walkMinutes(-5)).toBeNull();
  });
});

describe("the closest save still to go", () => {
  const GRAND_PALACE = { id: "gp", lat: 13.7500, lng: 100.4913 };
  const WAT_PHO = { id: "wp", lat: 13.7465, lng: 100.4927 };
  const WAT_ARUN = { id: "wa", lat: 13.7437, lng: 100.4888 };
  const JAY_FAI_SAVE = { id: "jf", ...JAY_FAI };

  it("is the nearest other one", () => {
    const got = closestOther(GRAND_PALACE, [GRAND_PALACE, JAY_FAI_SAVE, WAT_ARUN, WAT_PHO]);
    expect(got?.save.id).toBe("wp");
    expect(got!.metres).toBeGreaterThan(300);
    expect(got!.metres).toBeLessThan(500);
  });

  it("skips places you've been and places with nowhere to pin", () => {
    const been = { ...WAT_PHO, visitedAt: "2026-10-02T09:00:00+07:00" };
    const idea = { id: "massage" };
    type Save = { id: string; lat?: number; lng?: number; visitedAt?: string };
    expect(closestOther<Save>(GRAND_PALACE, [been, idea, WAT_ARUN])?.save.id).toBe("wa");
  });

  it("is nothing when nothing else is left", () => {
    expect(closestOther(GRAND_PALACE, [GRAND_PALACE])).toBeNull();
    expect(closestOther(GRAND_PALACE, [] as (typeof GRAND_PALACE)[])).toBeNull();
  });
});
