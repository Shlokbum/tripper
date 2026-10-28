import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  asOf, clearMirror, hasUnsaved, isNetworkError, openTrip, readMirror, TimeoutError,
  withTimeout, writeMirror, type Loaded, type Mirror,
} from "../lib/offline";
import type { Stay } from "../lib/types";

function fakeStorage(opts: { throwOnWrite?: boolean } = {}) {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { if (opts.throwOnWrite) throw new Error("quota"); map.set(k, v); },
    removeItem: (k: string) => { map.delete(k); },
    _raw: map,
  };
}

const stay: Stay = { id: "s1", kind: "stay", placeName: "Koh Phangan", arriveDate: "2026-09-26", departDate: "2026-09-28" };
const trip = { id: "t1", name: "Thailand", countryCode: "TH", startDate: "2026-09-25",
               endDate: "2026-10-04", timezone: "Asia/Bangkok" };

const server: Loaded = {
  state: { trip: { ...trip, name: "From the server" }, stays: [stay], legFills: {} },
  docs: [], saves: [], cash: [],
};

const kept = (patch: Partial<Mirror> = {}): Mirror => ({
  trip: { ...trip, name: "From the phone" }, stays: [stay], legFills: {}, docs: [], saves: [], cash: [],
  syncedAt: "2026-09-23T08:44:00Z", tripUnsaved: false, savesUnsaved: false, dropped: [],
  cashUnsaved: false, droppedCash: [], ...patch,
});

describe("the copy on the phone", () => {
  let storage: ReturnType<typeof fakeStorage>;
  beforeEach(() => { storage = fakeStorage(); vi.stubGlobal("window", { localStorage: storage }); });
  afterEach(() => { vi.unstubAllGlobals(); });

  it("is nothing until something is kept", () => {
    expect(readMirror()).toBeNull();
  });

  it("keeps the whole trip and merges each change into it", () => {
    writeMirror({ trip, stays: [stay], syncedAt: "2026-09-23T08:44:00Z" });
    writeMirror({ tripUnsaved: true });
    const m = readMirror()!;
    expect(m.trip?.name).toBe("Thailand");
    expect(m.stays).toEqual([stay]);
    expect(m.tripUnsaved).toBe(true);
    expect(m.syncedAt).toBe("2026-09-23T08:44:00Z");
    expect(hasUnsaved(m)).toBe(true);
  });

  // Never trust the shape of stored data: an older version wrote one hop per leg.
  it("brings an older shape up to date on the way in", () => {
    storage.setItem("tripper.mirror.v1", JSON.stringify({
      trip, stays: "not a list", legFills: { "a>b": { mode: "Ferry", isBooked: true } },
    }));
    const m = readMirror()!;
    expect(m.stays).toEqual([]);
    expect(m.legFills["a>b"][0]).toMatchObject({ mode: "Ferry", isBooked: true });
    expect(m.dropped).toEqual([]);
    expect(hasUnsaved(m)).toBe(false);
  });

  // Hours have to open with no signal, the same as everything else on a save.
  it("keeps a save's opening hours, and drops hours it can't read", () => {
    const hours = { periods: [{ open: { day: 4, hour: 8, minute: 30 }, close: { day: 4, hour: 15, minute: 30 } }] };
    const save = { id: "sp1", tripId: "t1", area: "Bangkok", name: "Grand Palace", createdAt: "2026-09-24T10:00:00Z" };
    writeMirror({ trip, saves: [{ ...save, hours }, { ...save, id: "sp2", hours: { periods: "daily" } as never }] });
    const [kept, garbled] = readMirror()!.saves;
    expect(kept.hours).toEqual(hours);
    expect(garbled).not.toHaveProperty("hours");
  });

  // Cash is logged where there's least signal: the Full Moon Party, the islands.
  it("keeps cash logged without signal, and counts it as waiting to be sent", () => {
    const spend = { id: "c1", tripId: "t1", amount: 800, currency: "THB", what: "Entry", paidBy: "Shlok",
                    at: "2026-09-26T20:00:00+07:00", createdAt: "2026-09-26T20:00:00+07:00" };
    writeMirror({ trip, cash: [spend, { ...spend, id: "c2", amount: "lots" } as never], cashUnsaved: true });
    const m = readMirror()!;
    expect(m.cash).toEqual([spend]);
    expect(hasUnsaved(m)).toBe(true);
    writeMirror({ cashUnsaved: false, droppedCash: [spend] });
    expect(hasUnsaved(readMirror())).toBe(true);
  });

  it("survives a corrupt copy and a full phone", () => {
    storage.setItem("tripper.mirror.v1", "{nope");
    expect(readMirror()).toBeNull();
    vi.stubGlobal("window", { localStorage: fakeStorage({ throwOnWrite: true }) });
    expect(() => writeMirror({ trip })).not.toThrow();
  });

  it("is gone after sign-out", () => {
    writeMirror({ trip });
    clearMirror();
    expect(readMirror()).toBeNull();
  });

  it("counts a removed saved place as unsaved until it's sent", () => {
    expect(hasUnsaved(kept({ dropped: [{ id: "x" } as never] }))).toBe(true);
    expect(hasUnsaved(kept({ savesUnsaved: true }))).toBe(true);
    expect(hasUnsaved(kept())).toBe(false);
    expect(hasUnsaved(null)).toBe(false);
  });
});

describe("where the app opens from", () => {
  // At an immigration desk the wait is the failure: the copy shows at once,
  // and the server's answer follows to replace it.
  it("opens from the phone at once, and hands over the server's answer", async () => {
    let answer!: (d: Loaded) => void;
    const slow = new Promise<Loaded>((r) => { answer = r; });
    const o = await openTrip(() => slow, kept());
    expect(o.from).toBe("phone");
    expect(o.data.state.trip?.name).toBe("From the phone");
    answer(server);
    if (o.from === "phone") {
      expect(o.syncedAt).toBe("2026-09-23T08:44:00Z");
      expect((await o.late!).state.trip?.name).toBe("From the server");
    }
  });

  it("still opens when the server can't be reached, and says so through the late answer", async () => {
    const o = await openTrip(() => Promise.reject(new TypeError("Failed to fetch")), kept());
    expect(o.from).toBe("phone");
    if (o.from === "phone") await expect(o.late).rejects.toThrow(/failed to fetch/i);
  });

  // The seam that loses an edit: a change made offline, the app reopened with
  // signal. The server's older trip must not replace it.
  it("never fetches over changes the server hasn't got", async () => {
    const fetchAll = vi.fn(async () => server);
    const o = await openTrip(fetchAll, kept({ tripUnsaved: true }));
    expect(fetchAll).not.toHaveBeenCalled();
    expect(o.from).toBe("phone");
    if (o.from === "phone") { expect(o.unsaved).toBe(true); expect(o.late).toBeNull(); }
  });

  it("waits for the server when there's no copy, rather than open an empty trip", async () => {
    const o = await openTrip(() => new Promise((r) => setTimeout(() => r(server), 20)), null);
    expect(o.from).toBe("server");
    await expect(openTrip(() => Promise.reject(new TypeError("Failed to fetch")), null)).rejects.toThrow();
  });

  it("ignores a copy with no trip in it", async () => {
    await expect(openTrip(() => Promise.reject(new Error("x")), kept({ trip: null }))).rejects.toThrow();
  });
});

describe("no signal, as opposed to a refusal", () => {
  it("recognises each browser's way of saying the network failed", () => {
    for (const m of ["Failed to fetch", "TypeError: Load failed", "NetworkError when attempting to fetch resource.",
                     "FetchError: fetch failed"]) {
      expect(isNetworkError(new Error(m))).toBe(true);
    }
    expect(isNetworkError(new TimeoutError())).toBe(true);
    expect(isNetworkError(Object.assign(new Error("x"), { name: "AuthRetryableFetchError" }))).toBe(true);
  });

  // A refusal must still show as "Not saved", or a real problem hides behind "Offline".
  it("doesn't mistake the server refusing something for no signal", () => {
    expect(isNetworkError(new Error('new row violates check constraint "documents_kind_check"'))).toBe(false);
    expect(isNetworkError(new Error("Not signed in"))).toBe(false);
    expect(isNetworkError(null)).toBe(false);
  });

  it("times out without stopping the request", async () => {
    await expect(withTimeout(new Promise(() => {}), 5)).rejects.toBeInstanceOf(TimeoutError);
    await expect(withTimeout(Promise.resolve(1), 50)).resolves.toBe(1);
  });
});

describe("as of", () => {
  const now = new Date(2026, 8, 23, 18, 0);
  it("says the time for a copy from today, the date for an older one", () => {
    expect(asOf(new Date(2026, 8, 23, 14, 14).toISOString(), now)).toMatch(/^2:14\s?pm$/i);
    expect(asOf(new Date(2026, 8, 21, 9, 0).toISOString(), now)).toBe("21 Sep");
  });
  it("says nothing for no time or a broken one", () => {
    expect(asOf(null, now)).toBe("");
    expect(asOf("nope", now)).toBe("");
  });
});
