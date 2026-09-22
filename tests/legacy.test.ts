import { beforeEach, describe, expect, it, vi } from "vitest";
import { getStore, normalizeLegFills } from "../lib/store";
import { deriveLegs, unsetLegCount, legSummary } from "../lib/chain";
import type { Stay } from "../lib/types";

/**
 * Data written by earlier versions of the app.
 *
 * The rest of the suite starts from a clean slate, which is exactly why it
 * missed this: a leg used to be a single { mode, isBooked } object, and the
 * multi-hop change started calling list methods on it. Anyone who had used the
 * app hit a crash on load.
 */

const legacyState = {
  trip: { id: "t1", name: "Thailand", countryCode: "TH",
          startDate: "2026-09-25", endDate: "2026-10-04", timezone: "Asia/Bangkok" },
  stays: [
    { id: "s1", kind: "stay", placeName: "Surat Thani", arriveDate: "2026-09-25", departDate: "2026-09-26" },
    { id: "s2", kind: "stay", placeName: "Koh Phangan", arriveDate: "2026-09-26", departDate: "2026-09-28" },
  ] as Stay[],
  // the old shape: one object, not a list
  legFills: { "s1>s2": { mode: "Ferry", isBooked: true } },
};

function fakeStorage(seed?: string) {
  const map = new Map<string, string>();
  if (seed) map.set("tripper.state.v1", seed);
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
    removeItem: (k: string) => { map.delete(k); },
  };
}

describe("normalising legs from older versions", () => {
  it("turns a single legacy object into a one-hop list", () => {
    const out = normalizeLegFills({ "a>b": { mode: "Ferry", isBooked: true } });
    expect(Array.isArray(out["a>b"])).toBe(true);
    expect(out["a>b"]).toHaveLength(1);
    expect(out["a>b"][0]).toMatchObject({ mode: "Ferry", isBooked: true });
    expect(typeof out["a>b"][0].id).toBe("string");
  });

  it("leaves current-shape lists alone", () => {
    const hops = [{ id: "h1", mode: "Ferry" as const, isBooked: true }];
    expect(normalizeLegFills({ "a>b": hops })["a>b"]).toEqual(hops);
  });

  it("drops a legacy entry that never had a mode", () => {
    expect(normalizeLegFills({ "a>b": { isBooked: false } })).toEqual({});
  });

  it("gives a hop an id when the stored one lacks it", () => {
    const out = normalizeLegFills({ "a>b": [{ mode: "Van", isBooked: false }] });
    expect(out["a>b"][0].id).toBeTruthy();
  });

  it("coerces a missing isBooked to false rather than undefined", () => {
    expect(normalizeLegFills({ "a>b": [{ id: "h", mode: "Bus" }] })["a>b"][0].isBooked).toBe(false);
  });

  it("survives junk", () => {
    expect(normalizeLegFills(null)).toEqual({});
    expect(normalizeLegFills("nonsense")).toEqual({});
    expect(normalizeLegFills({ "a>b": "nonsense" })).toEqual({});
    expect(normalizeLegFills({ "a>b": [null, 42, "x"] })).toEqual({});
  });
});

describe("loading a trip saved by an older version", () => {
  beforeEach(() => { vi.unstubAllGlobals(); });

  it("does not throw", async () => {
    vi.stubGlobal("window", { localStorage: fakeStorage(JSON.stringify(legacyState)) });
    await expect(getStore().load()).resolves.toBeTruthy();
  });

  it("converts the leg so the chain can render it", async () => {
    vi.stubGlobal("window", { localStorage: fakeStorage(JSON.stringify(legacyState)) });
    const state = await getStore().load();
    // This is the exact call that crashed: .some() on a non-array.
    expect(() => unsetLegCount(state.stays, state.legFills)).not.toThrow();
    expect(unsetLegCount(state.stays, state.legFills)).toBe(0);
  });

  it("keeps the transport the user had already entered", async () => {
    vi.stubGlobal("window", { localStorage: fakeStorage(JSON.stringify(legacyState)) });
    const state = await getStore().load();
    expect(legSummary(deriveLegs(state.stays, state.legFills)[0])).toBe("Ferry · on the day");
  });

  it("recovers when stays were stored as something other than a list", async () => {
    vi.stubGlobal("window", { localStorage: fakeStorage(JSON.stringify({ ...legacyState, stays: null })) });
    const state = await getStore().load();
    expect(state.stays).toEqual([]);
  });
});

describe("chain tolerates a bad shape directly", () => {
  it("treats a non-list leg as empty instead of throwing", () => {
    const fills = { "s1>s2": { mode: "Ferry", isBooked: true } } as never;
    expect(() => deriveLegs(legacyState.stays, fills)).not.toThrow();
    expect(deriveLegs(legacyState.stays, fills)[0].hops).toEqual([]);
  });
});
