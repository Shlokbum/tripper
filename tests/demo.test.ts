import { afterEach, describe, expect, it, vi } from "vitest";
import { buildDemo, DEMO_TRAVELLERS, DEMO_TRIP } from "../lib/demo";
import { daysBetween } from "../lib/dates";
import { deriveLegs, sortStays } from "../lib/chain";
import { resolveNow } from "../lib/now";

// Visitors arrive on any day; month ends, year ends and leap days included.
const TODAYS = ["2026-12-11", "2027-01-01", "2027-02-28", "2028-02-29", "2026-12-31", "2027-06-30"];

describe("the demo trip", () => {
  it("opens mid-trip on the chosen day, whatever day it is", () => {
    for (const today of TODAYS) {
      const d = buildDemo(today);
      const now = resolveNow(d.trip, d.stays, d.legFills, today);
      expect(now.phase).toBe("during");
      const want = DEMO_TRIP.stays.find((s) => s.arriveDate <= DEMO_TRIP.openOn && DEMO_TRIP.openOn < s.departDate);
      expect(now.tonightStay?.placeName).toBe(want?.placeName);
    }
  });

  it("keeps the trip's shape when it moves its dates", () => {
    const length = daysBetween(DEMO_TRIP.trip.startDate, DEMO_TRIP.trip.endDate);
    for (const today of TODAYS) {
      const d = buildDemo(today);
      expect(daysBetween(d.trip.startDate, d.trip.endDate)).toBe(length);
      const sorted = sortStays(d.stays);
      expect(sorted[0].arriveDate).toBe(d.trip.startDate);
      // No gaps: each stay starts the day the one before it ends.
      for (let i = 1; i < sorted.length; i++) expect(sorted[i].arriveDate).toBe(sorted[i - 1].departDate);
      // Every stay is still where it was in the trip.
      sorted.forEach((s, i) => expect(daysBetween(d.trip.startDate, s.arriveDate))
        .toBe(daysBetween(DEMO_TRIP.trip.startDate, sortStays(DEMO_TRIP.stays)[i].arriveDate)));
    }
  });

  it("fills every leg it has, and none is an orphan", () => {
    const ids = new Set(["origin", ...DEMO_TRIP.stays.map((s) => s.id)]);
    for (const key of Object.keys(DEMO_TRIP.legFills)) {
      for (const end of key.split(">")) expect(ids.has(end)).toBe(true);
    }
    const legs = deriveLegs(DEMO_TRIP.stays, DEMO_TRIP.legFills, DEMO_TRIP.trip.originCity);
    expect(legs.filter((l) => l.hops.some((h) => h.mode)).length).toBe(Object.keys(DEMO_TRIP.legFills).length);
  });

  it("names only made-up travellers", () => {
    const d = buildDemo("2026-12-11");
    for (const t of d.trip.travellers ?? []) expect(DEMO_TRAVELLERS).toContain(t);
    for (const c of d.cash) {
      expect(d.trip.travellers).toContain(c.paidBy);
      for (const f of c.forWhom ?? []) expect(d.trip.travellers).toContain(f);
    }
  });

  it("puts every sample spend inside the trip", () => {
    const d = buildDemo("2027-01-01");
    expect(d.cash.length).toBeGreaterThan(0);
    for (const c of d.cash) {
      const date = c.at.slice(0, 10);   // written as Thai wall-clock time, so the prefix is the Thai date
      expect(date >= d.trip.startDate && date <= d.trip.endDate).toBe(true);
    }
  });

  it("files each placeholder document where it belongs", () => {
    const d = buildDemo("2026-12-11");
    const hops = new Set(Object.values(d.legFills).flat().map((h) => h.id));
    const stays = new Set(d.stays.map((s) => s.id));
    for (const doc of d.docs) {
      expect(doc.title).toMatch(/DEMO/);
      if (doc.kind === "passport" || doc.kind === "arrival") {
        expect(doc.hopId).toBeUndefined();   // a passport never lands on a flight
        expect(doc.stayId).toBeUndefined();
      }
      if (doc.hopId) expect(hops.has(doc.hopId)).toBe(true);
      if (doc.stayId) expect(stays.has(doc.stayId)).toBe(true);
    }
  });
});

describe("what the demo trip must never carry", () => {
  // Field names from Stay, Hop, Trip and SavedPlace that hold private details.
  const BANNED = ["bookingRef", "confirmationCode", "phone", "operatorPhone", "seat", "gate",
    "manageUrl", "travellers", "user_id", "userId", "path", "booking_ref", "confirmation_code"];

  function keys(v: unknown, out: string[] = []): string[] {
    if (Array.isArray(v)) v.forEach((x) => keys(x, out));
    else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) { out.push(k); keys(x, out); }
    return out;
  }

  it("has no phone number written into a note", () => {
    // A host's WhatsApp number came through once, inside a stay's directions.
    const strings: string[] = [];
    const walk = (v: unknown) => {
      if (typeof v === "string") strings.push(v);
      else if (Array.isArray(v)) v.forEach(walk);
      else if (v && typeof v === "object") Object.values(v).forEach(walk);
    };
    walk(DEMO_TRIP);
    expect(strings.filter((t) => /\+\d[\d\s-]{7,}\d/.test(t))).toEqual([]);
  });

  it("has no booking references, phones, seats, gates, names or file paths", () => {
    const { travellers: _count, ...rest } = DEMO_TRIP;
    expect(typeof _count).toBe("number");   // how many, never who
    const found = keys(rest).filter((k) => BANNED.includes(k));
    expect(found).toEqual([]);
  });
});

describe("the demo build", () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });

  it("never connects to Supabase, even with its keys set", async () => {
    vi.stubEnv("NEXT_PUBLIC_DEMO", "1");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon");
    vi.resetModules();
    const sb = await import("../lib/supabase");
    expect(sb.isSupabaseConfigured).toBe(false);
    expect(sb.getSupabase()).toBeNull();
  });

  it("never spends the Places key, even with it set", async () => {
    vi.stubEnv("GOOGLE_PLACES_API_KEY", "a-key");
    const { placesKey } = await import("../lib/serverAuth");
    expect(placesKey()).toBe("a-key");
    vi.stubEnv("NEXT_PUBLIC_DEMO", "1");
    expect(placesKey()).toBeUndefined();
  });
});

describe("scripts/demo-trip.mjs, from an export to the demo trip", () => {
  it("drops what slipped through, renumbers, and drops orphaned hops", async () => {
    const { execFileSync } = await import("node:child_process");
    const { mkdtempSync, readFileSync, writeFileSync } = await import("node:fs");
    const { tmpdir } = await import("node:os");
    const { join } = await import("node:path");
    const dir = mkdtempSync(join(tmpdir(), "demo-"));
    const A = "11111111-aaaa", B = "22222222-bbbb", GONE = "99999999-dead";
    const exported = {
      trip: { name: "Thailand", country_code: "TH", start_date: "2026-09-25", end_date: "2026-09-29",
        timezone: "Asia/Bangkok", origin_city: "Bangalore", travellers: 4 },
      segments: [
        { id: B, kind: "stay", place_name: "Bangkok", arrive_date: "2026-09-26", depart_date: "2026-09-29",
          hotel_name: "Riva Surya", phone: "+66 2 000 0000", confirmation_code: "SECRET1" },
        { id: A, kind: "stay", place_name: "Phuket", arrive_date: "2026-09-25", depart_date: "2026-09-26",
          hotel_name: "Sea Breeze", notes: "Door code 1234" },
        { id: "h-1", kind: "transit", leg_key: `${A}>${B}`, hop_order: 0, mode: "Flight", is_booked: true,
          carrier: "Thai AirAsia", reference: "FD 3026", booking_ref: "PNR123", seat: "12A", gate: "B4",
          manage_url: "https://example.com/manage?pnr=PNR123", operator_phone: "+66 1" },
        { id: "h-2", kind: "transit", leg_key: `${A}>${GONE}`, hop_order: 0, mode: "Ferry", is_booked: true },
      ],
      saves: [{ area: "Bangkok", name: "Wat Pho", category: "sights", note: "Early", lat: 13.7, lng: 100.4 }],
    };
    const IN = join(dir, "export.json"), OUT = join(dir, "demo.json");
    // As the SQL editor hands it back: one row, one column.
    writeFileSync(IN, JSON.stringify([{ demo: JSON.stringify(exported) }]));
    const log = execFileSync("node", ["scripts/demo-trip.mjs", IN, OUT], { encoding: "utf8" });
    const out = readFileSync(OUT, "utf8");

    for (const secret of ["SECRET1", "PNR123", "12A", "B4", "+66", "manage", GONE, A, B]) expect(out).not.toContain(secret);
    const demo = JSON.parse(out);
    expect(demo.stays.map((s: { id: string; placeName: string }) => `${s.id} ${s.placeName}`)).toEqual(["s1 Phuket", "s2 Bangkok"]);
    expect(Object.keys(demo.legFills)).toEqual(["s1>s2"]);
    expect(demo.legFills["s1>s2"][0]).toMatchObject({ id: "h1", mode: "Flight", reference: "FD 3026", isBooked: true });
    expect(demo.openOn).toBe("2026-09-27");   // the second day of the longest stay
    expect(demo.travellers).toBe(4);
    // Notes are kept for the owner to read, and listed so they do.
    expect(log).toContain("Door code 1234");
    expect(log).toContain("Dropped 1 hop");
  });
});

describe("the demo's first-visit guide", () => {
  const store = new Map<string, string>();
  const reload = vi.fn();
  const fakeWindow = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    },
    location: { reload },
  };
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.resetModules(); store.clear(); reload.mockReset(); });

  it("never shows outside the demo build", async () => {
    vi.stubGlobal("window", fakeWindow);
    const { readGuide } = await import("../lib/demo");
    expect(readGuide()).toEqual({ closed: true });
  });

  it("shows on a first visit, ticks what's tried, and stays closed once closed", async () => {
    vi.stubEnv("NEXT_PUBLIC_DEMO", "1");
    vi.stubGlobal("window", fakeWindow);
    vi.resetModules();
    const { readGuide, triedGuide, closeGuide } = await import("../lib/demo");
    expect(readGuide()).toEqual({});
    triedGuide("map"); triedGuide("map"); triedGuide("trip");
    expect(readGuide()).toEqual({ tried: ["map", "trip"] });
    closeGuide();
    expect(readGuide()).toEqual({ tried: ["map", "trip"], closed: true });
  });

  it("comes back after Reset", async () => {
    vi.stubEnv("NEXT_PUBLIC_DEMO", "1");
    vi.stubGlobal("window", fakeWindow);
    vi.resetModules();
    const { readGuide, closeGuide, resetDemo } = await import("../lib/demo");
    closeGuide();
    resetDemo();
    expect(reload).toHaveBeenCalled();
    expect(readGuide()).toEqual({});
  });
});

describe("the demo trip, read by an outsider", () => {
  it("calls home what its flights call it", () => {
    const flights = Object.values(DEMO_TRIP.legFills).flat().filter((h) => h.mode === "Flight");
    const home = DEMO_TRIP.trip.originCity;
    const first = DEMO_TRIP.legFills[`origin>${sortStays(DEMO_TRIP.stays)[0].id}`]?.find((h) => h.mode === "Flight");
    expect(first?.fromPoint ?? home).toBe(home);
    for (const f of flights) for (const end of [f.fromPoint, f.toPoint]) {
      if (end && /bangalore|bengaluru/i.test(end)) expect(end).toBe(home);
    }
  });

  it("has no save named with a raw Google listing", () => {
    // "BRADBURY・Bradbury / World's Noisiest Massage / Massage Shop" read as a bug.
    for (const s of DEMO_TRIP.saves) {
      expect(s.name.length).toBeLessThanOrEqual(45);
      expect(s.name).not.toMatch(/[฀-๿]|・| \/ /);
    }
  });
});
