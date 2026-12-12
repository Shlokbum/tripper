import { beforeEach, describe, expect, it, vi } from "vitest";
import { getStore, needs0009, newId } from "../lib/store";
import type { CashSpend, SavedPlace, Stay } from "../lib/types";

// No Supabase env in the test runner, so getStore() gives the local
// implementation — the one that has to keep working when nothing is configured.

function fakeStorage(opts: { throwOnWrite?: boolean; throwOnRead?: boolean } = {}) {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => { if (opts.throwOnRead) throw new Error("blocked"); return map.get(k) ?? null; },
    setItem: (k: string, v: string) => { if (opts.throwOnWrite) throw new Error("quota"); map.set(k, v); },
    removeItem: (k: string) => { map.delete(k); },
    _raw: map,
  };
}

function install(storage: ReturnType<typeof fakeStorage>) {
  vi.stubGlobal("window", { localStorage: storage });
}

const stay: Stay = {
  id: "s1", kind: "stay", placeName: "Koh Phangan",
  arriveDate: "2026-09-26", departDate: "2026-09-28",
  hotelName: "Sunset Hill Resort", hotelPlaceId: "ChIJabc",
  lat: 9.766, lng: 99.964,
  addressLatin: "81 moo 8, Koh Phangan", addressLocal: "81 หมู่ 8 เกาะพะงัน",
  confirmationCode: "HW-8817234", notes: "Taxi stops at the junction.",
};

const state = {
  trip: { id: "t1", name: "Thailand", countryCode: "TH",
          startDate: "2026-09-25", endDate: "2026-10-04", timezone: "Asia/Bangkok" },
  stays: [stay],
  legFills: { "s1>s2": [{ id: "h1", mode: "Ferry" as const, carrier: "Lomprayah", isBooked: true }] },
};

describe("local store", () => {
  beforeEach(() => { vi.unstubAllGlobals(); });

  it("uses the local backend when Supabase is not configured", () => {
    expect(getStore().backend).toBe("local");
  });

  it("round-trips a full trip without losing a field", async () => {
    install(fakeStorage());
    const store = getStore();
    await store.save(state);
    const back = await store.load();
    expect(back).toEqual(state);
  });

  it("preserves the Thai address even though the UI no longer shows it", async () => {
    install(fakeStorage());
    const store = getStore();
    await store.save(state);
    const back = await store.load();
    expect(back.stays[0].addressLocal).toBe("81 หมู่ 8 เกาะพะงัน");
  });

  it("preserves notes and hop details", async () => {
    install(fakeStorage());
    const store = getStore();
    await store.save(state);
    const back = await store.load();
    expect(back.stays[0].notes).toContain("junction");
    expect(back.legFills["s1>s2"][0].carrier).toBe("Lomprayah");
    expect(back.legFills["s1>s2"][0].isBooked).toBe(true);
  });

  it("returns an empty state when nothing is stored", async () => {
    install(fakeStorage());
    expect(await getStore().load()).toEqual({ trip: null, stays: [], legFills: {} });
  });

  it("survives corrupt stored data rather than throwing", async () => {
    const s = fakeStorage();
    s._raw.set("tripper.state.v1", "{ this is not json");
    install(s);
    expect(await getStore().load()).toEqual({ trip: null, stays: [], legFills: {} });
  });

  it("fills in missing keys from a partial record", async () => {
    const s = fakeStorage();
    s._raw.set("tripper.state.v1", JSON.stringify({ trip: state.trip }));
    install(s);
    const back = await getStore().load();
    expect(back.stays).toEqual([]);
    expect(back.legFills).toEqual({});
  });

  it("does not throw when storage is blocked for writing", async () => {
    install(fakeStorage({ throwOnWrite: true }));
    await expect(getStore().save(state)).resolves.toBeUndefined();
  });

  it("does not throw when storage is blocked for reading", async () => {
    install(fakeStorage({ throwOnRead: true }));
    await expect(getStore().load()).resolves.toEqual({ trip: null, stays: [], legFills: {} });
  });

  it("clears stored state", async () => {
    install(fakeStorage());
    const store = getStore();
    await store.save(state);
    await store.clear();
    expect(await store.load()).toEqual({ trip: null, stays: [], legFills: {} });
  });

  it("returns empty on the server where there is no window", async () => {
    vi.unstubAllGlobals();
    vi.stubGlobal("window", undefined);
    expect(await getStore().load()).toEqual({ trip: null, stays: [], legFills: {} });
  });
});

describe("ticket details and documents, on this device", () => {
  beforeEach(() => { vi.unstubAllGlobals(); });

  it("round-trips travellers and every new hop field", async () => {
    install(fakeStorage());
    const full = {
      ...state,
      trip: { ...state.trip, travellers: ["Shlok", "Rishabh"] },
      legFills: { "s1>s2": [{
        id: "h1", mode: "Flight" as const, isBooked: true, carrier: "Thai AirAsia", reference: "FD3024",
        bookingRef: "ABC123", fromTerminal: "D", toTerminal: "1", gate: "7", seat: "12A, 12B",
        baggage: "20 kg checked", manageUrl: "https://example.com/manage", operatorPhone: "+66 1",
      }] },
    };
    const store = getStore();
    await store.save(full);
    expect(await store.load()).toEqual(full);
  });

  const file = (type: string, size = 10) => ({ name: "pass", type, size }) as unknown as File;

  it("refuses a file that isn't a PDF or an image", async () => {
    install(fakeStorage());
    await expect(getStore().addDoc({ tripId: "t1", hopId: "h1", kind: "boarding", file: file("text/plain") }))
      .rejects.toThrow(/PDF or an image/);
  });

  it("refuses a file over 10 MB", async () => {
    install(fakeStorage());
    await expect(getStore().addDoc({ tripId: "t1", hopId: "h1", kind: "eticket", file: file("application/pdf", 11 * 1024 * 1024) }))
      .rejects.toThrow(/10 MB/);
  });

  it("says so plainly when the browser can't store files", async () => {
    install(fakeStorage()); // no indexedDB in this runner
    await expect(getStore().addDoc({ tripId: "t1", hopId: "h1", kind: "eticket", file: file("image/png") }))
      .rejects.toThrow(/won't store files/);
    expect(await getStore().listDocs("t1")).toEqual([]);
  });
});

describe("trip documents", () => {
  beforeEach(() => { vi.unstubAllGlobals(); });

  // Written by an older version: every document had a hop, and nothing else.
  it("loads a hop's document stored before trip documents existed", async () => {
    const storage = fakeStorage();
    storage.setItem("tripper.docs.v1", JSON.stringify([
      { id: "old", tripId: "t1", hopId: "h1", kind: "eticket", path: "local/old",
        fileName: "e.pdf", mime: "application/pdf", size: 1, createdAt: "" },
    ]));
    install(storage);
    const [d] = await getStore().listDocs("t1");
    expect(d.hopId).toBe("h1");
    expect(d.stayId).toBeUndefined();
  });

  it("loads a passport and a stay's booking alongside it", async () => {
    const storage = fakeStorage();
    storage.setItem("tripper.docs.v1", JSON.stringify([
      { id: "p", tripId: "t1", kind: "passport", traveller: "Shlok", path: "local/p",
        fileName: "p.jpg", mime: "image/jpeg", size: 1, createdAt: "" },
      { id: "b", tripId: "t1", stayId: "s1", kind: "booking", label: "Agoda", path: "local/b",
        fileName: "b.pdf", mime: "application/pdf", size: 1, createdAt: "" },
    ]));
    install(storage);
    const docs = await getStore().listDocs("t1");
    expect(docs.map((d) => [d.kind, d.hopId, d.stayId])).toEqual([
      ["passport", undefined, undefined], ["booking", undefined, "s1"],
    ]);
  });

  // A database that hasn't run 0009 refuses a passport in one of three ways.
  // Each has to become "run migration 0009", never a raw Postgres error.
  it("recognises every way an old database refuses a trip document", () => {
    expect(needs0009('new row for relation "documents" violates check constraint "documents_kind_check"')).toBe(true);
    expect(needs0009('null value in column "hop_id" of relation "documents" violates not-null constraint')).toBe(true);
    expect(needs0009("Could not find the 'stay_id' column of 'documents' in the schema cache")).toBe(true);
    expect(needs0009('column "label" of relation "documents" does not exist')).toBe(true);
    expect(needs0009("JWT expired")).toBe(false);
    expect(needs0009("duplicate key value violates unique constraint")).toBe(false);
  });
});

describe("saved places, on this device", () => {
  beforeEach(() => { vi.unstubAllGlobals(); });

  const base: SavedPlace = {
    id: "sp1", tripId: "t1", area: "Bangkok", name: "Jay Fai",
    category: "food", note: "Crab omelette, not the tom yum.\nCash only.",
    placeId: "ChIJjayfai", addressLatin: "327 Maha Chai Rd", lat: 13.752, lng: 100.505,
    createdAt: "2026-09-20T10:00:00Z",
  };

  it("round-trips every field the form can set", async () => {
    install(fakeStorage());
    const store = getStore();
    await store.putSave(base);
    const [back] = await store.listSaves("t1");
    expect(back).toEqual(base);
  });

  it("keeps a save's opening hours, and drops hours it can't read", async () => {
    install(fakeStorage());
    const store = getStore();
    const hours = { periods: [{ open: { day: 1, hour: 8, minute: 30 }, close: { day: 1, hour: 15, minute: 30 } }] };
    await store.putSave({ ...base, hours });
    expect((await store.listSaves("t1"))[0].hours).toEqual(hours);
    await store.putSave({ ...base, hours: "daily" as never });
    expect((await store.listSaves("t1"))[0]).not.toHaveProperty("hours");
  });

  it("keeps a save with no category, note or location", async () => {
    install(fakeStorage());
    const store = getStore();
    const bare: SavedPlace = { id: "sp2", tripId: "t1", area: "Bangkok",
                               name: "A proper Thai massage", createdAt: "2026-09-20T10:00:00Z" };
    await store.putSave(bare);
    expect((await store.listSaves("t1"))[0]).toEqual(bare);
  });

  it("updates in place rather than adding a second row", async () => {
    install(fakeStorage());
    const store = getStore();
    await store.putSave(base);
    await store.putSave({ ...base, visitedAt: "2026-10-02T09:00:00Z" });
    const all = await store.listSaves("t1");
    expect(all).toHaveLength(1);
    expect(all[0].visitedAt).toBe("2026-10-02T09:00:00Z");
  });

  it("keeps one trip's saves out of another's", async () => {
    install(fakeStorage());
    const store = getStore();
    await store.putSave(base);
    await store.putSave({ ...base, id: "sp3", tripId: "t2", name: "Somewhere else" });
    expect((await store.listSaves("t1")).map((s) => s.name)).toEqual(["Jay Fai"]);
    expect((await store.listSaves("t2")).map((s) => s.name)).toEqual(["Somewhere else"]);
  });

  it("removes one without touching the rest", async () => {
    install(fakeStorage());
    const store = getStore();
    await store.putSave(base);
    await store.putSave({ ...base, id: "sp4", name: "Wat Arun" });
    await store.removeSave(base);
    expect((await store.listSaves("t1")).map((s) => s.name)).toEqual(["Wat Arun"]);
  });

  // Renaming a stay's place must carry its saves, or they are stranded on a
  // place no screen has a door to.
  it("moves a place's saves when the stay is renamed", async () => {
    install(fakeStorage());
    const store = getStore();
    await store.putSave(base);
    await store.putSave({ ...base, id: "sp5", area: "Phuket", name: "Kata Beach" });
    const moved = await store.renameArea("t1", "bangkok", "Krung Thep");
    expect(moved).toBe(1);
    const all = await store.listSaves("t1");
    expect(all.find((s) => s.name === "Jay Fai")!.area).toBe("Krung Thep");
    expect(all.find((s) => s.name === "Kata Beach")!.area).toBe("Phuket");
  });

  it("survives a browser that refuses to store anything", async () => {
    install(fakeStorage({ throwOnWrite: true }));
    const store = getStore();
    await expect(store.putSave(base)).resolves.toBeTruthy();
    expect(await store.listSaves("t1")).toEqual([]);
  });
});

describe("cash, on this device", () => {
  beforeEach(() => { vi.unstubAllGlobals(); });
  const spend: CashSpend = { id: "c1", tripId: "t1", amount: 240, currency: "THB", what: "Pad thai",
                             paidBy: "Shlok", forWhom: ["Shlok", "Rishabh"], at: "2026-09-27T13:00:00+07:00",
                             createdAt: "2026-09-27T13:00:05+07:00" };

  it("round-trips every field, and updates in place", async () => {
    install(fakeStorage());
    const store = getStore();
    await store.putCash([spend]);
    expect(await store.listCash("t1")).toEqual([spend]);
    await store.putCash([{ ...spend, enteredAt: "2026-09-29T09:00:00Z" }]);
    const all = await store.listCash("t1");
    expect(all).toHaveLength(1);
    expect(all[0].enteredAt).toBe("2026-09-29T09:00:00Z");
  });

  it("keeps one trip's cash out of another's, and removes one alone", async () => {
    install(fakeStorage());
    const store = getStore();
    await store.putCash([spend, { ...spend, id: "c2" }, { ...spend, id: "c3", tripId: "t2" }]);
    await store.removeCash(spend);
    expect((await store.listCash("t1")).map((c) => c.id)).toEqual(["c2"]);
  });
});

describe("id generation", () => {
  it("produces unique ids", () => {
    const ids = new Set(Array.from({ length: 2000 }, () => newId()));
    expect(ids.size).toBe(2000);
  });

  it("produces non-empty strings", () => {
    expect(newId().length).toBeGreaterThan(8);
  });
});
