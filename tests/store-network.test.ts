import { describe, expect, it, vi } from "vitest";

// The Supabase store, against a fake client: what each read does when the
// network drops halfway. An empty answer means "you have no trip" and the app
// acts on it, so a failed read has to throw — never come back empty.

type Result = { data: unknown; error: { message: string } | null };
const answers: Record<string, Result> = {};

function query(table: string) {
  const q = {
    select: () => q, order: () => q, limit: () => q, eq: () => q, ilike: () => q,
    update: () => q, upsert: () => q, delete: () => q,
    then: (ok: (r: Result) => unknown, bad?: (e: unknown) => unknown) =>
      Promise.resolve(answers[table] ?? { data: [], error: null }).then(ok, bad),
  };
  return q;
}

const removed: string[][] = [];

vi.mock("../lib/docCache", () => ({ docCache: { get: async () => undefined, put: async () => 1, del: async () => undefined } }));

vi.mock("../lib/supabase", () => ({
  isSupabaseConfigured: true,
  getSupabase: () => ({
    from: query,
    storage: { from: () => ({ remove: async (paths: string[]) => { removed.push(paths); return { error: null }; } }) },
    auth: {
      getUser: async () => answers.user ?? { data: { user: { id: "u1" } }, error: null },
      getSession: async () => answers.session ?? { data: { session: { user: { id: "u1" } } }, error: null },
    },
  }),
}));

const { getStore } = await import("../lib/store");

const tripRow = { id: "t1", name: "Thailand", country_code: "TH", start_date: "2026-09-25",
                  end_date: "2026-10-04", timezone: "Asia/Bangkok" };
const offline = { data: null, error: { message: "TypeError: Failed to fetch" } };

describe("reads that fail, on the real store", () => {
  it("loads a trip and its stays when everything answers", async () => {
    answers.trips = { data: [tripRow], error: null };
    answers.segments = { data: [{ id: "s1", kind: "stay", place_name: "Surat Thani",
                                  arrive_date: "2026-09-25", depart_date: "2026-09-26" }], error: null };
    const s = await getStore().load();
    expect(s.trip?.name).toBe("Thailand");
    expect(s.stays.map((x) => x.placeName)).toEqual(["Surat Thani"]);
  });

  it("is an empty trip only when there really is none", async () => {
    answers.trips = { data: [], error: null };
    expect((await getStore().load()).trip).toBeNull();
  });

  it("throws when the trip can't be fetched, rather than showing the welcome screen", async () => {
    answers.trips = offline;
    await expect(getStore().load()).rejects.toThrow(/failed to fetch/i);
  });

  // The bad one. Loaded as a trip with no stays, the next save prunes every
  // stay and hop on the server.
  it("throws when the trip arrives but its stays don't", async () => {
    answers.trips = { data: [tripRow], error: null };
    answers.segments = offline;
    await expect(getStore().load()).rejects.toThrow(/failed to fetch/i);
  });

  // Without a session a query goes out as anonymous and comes back with no
  // trips. A renewal that failed for want of signal must read as no signal.
  it("won't load as anonymous when the sign-in renewal couldn't reach the server", async () => {
    answers.trips = { data: [], error: null };
    answers.session = { data: { session: null }, error: { message: "Failed to fetch" } } as Result;
    await expect(getStore().load()).rejects.toThrow(/failed to fetch/i);
    delete answers.session;
  });

  it("throws when documents or saved places can't be fetched, so the phone's copy isn't emptied", async () => {
    answers.documents = offline;
    answers.saved_places = offline;
    await expect(getStore().listDocs("t1")).rejects.toThrow();
    await expect(getStore().listSaves("t1")).rejects.toThrow();
  });

  it("still treats a table an old database doesn't have as empty", async () => {
    answers.documents = { data: null, error: { message: 'relation "documents" does not exist' } };
    answers.saved_places = { data: null, error: { message: "Could not find the table 'public.saved_places'" } };
    expect(await getStore().listDocs("t1")).toEqual([]);
    expect(await getStore().listSaves("t1")).toEqual([]);
  });

  it("says the network failed when saving offline, not 'Not signed in'", async () => {
    answers.user = { data: { user: null }, error: { message: "Failed to fetch" } } as Result;
    await expect(getStore().save({ trip: { id: "t1", name: "T", countryCode: "TH", startDate: "2026-09-25",
      endDate: "2026-10-04", timezone: "Asia/Bangkok" }, stays: [], legFills: {} }))
      .rejects.toThrow(/failed to fetch/i);
    delete answers.user;
  });
});

describe("removing a document", () => {
  // The database's history (migration 0010) can bring the row back; it can
  // only open if the file is still there.
  it("removes the row and leaves the file, so a mistaken removal can be undone", async () => {
    answers.documents = { data: null, error: null };
    await getStore().removeDoc({ id: "d1", tripId: "t1", kind: "passport", path: "u1/d1",
                                 fileName: "p.pdf", mime: "application/pdf", size: 1, createdAt: "" });
    expect(removed).toEqual([]);
  });
});
