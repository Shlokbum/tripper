import { beforeEach, describe, expect, it, vi } from "vitest";
import { applyFilter, filterChips, normalizeCategory, normalizeSave } from "../lib/saves";
import { getStore, needs0011 } from "../lib/store";
import { readMirror } from "../lib/offline";
import { SAVE_CATEGORIES, type SavedPlace } from "../lib/types";
import { migrated, migration } from "./pg";

let n = 0;
const save = (category?: string, visited = false): SavedPlace => ({
  id: `s${++n}`, tripId: "t1", area: "Bangkok", name: `Place ${n}`, createdAt: "",
  category: category as SavedPlace["category"], visitedAt: visited ? "2026-10-02T10:00:00Z" : undefined,
});

describe("six categories, not eight", () => {
  it("are these, in this order", () => {
    expect(SAVE_CATEGORIES.map((c) => c.label)).toEqual(
      ["Food & drink", "Sights", "Entertainment", "Activities", "Outdoors", "Shopping"]);
  });

  it("moves each old one to where it went", () => {
    expect(normalizeCategory("cafe")).toBe("food");
    expect(normalizeCategory("bar")).toBe("entertainment");
    expect(normalizeCategory("museum")).toBe("sights");
    expect(normalizeCategory("food")).toBe("food");
    expect(normalizeCategory(" Activity ")).toBe("activity");
  });

  it("treats anything it doesn't know as no category, never a crash", () => {
    expect(normalizeCategory("spa")).toBeUndefined();
    expect(normalizeCategory(7)).toBeUndefined();
    expect(normalizeCategory(null)).toBeUndefined();
    const s = normalizeSave(save("spa"));
    expect("category" in s).toBe(false);
  });

  it("leaves a save that's already right untouched", () => {
    const s = save("sights");
    expect(normalizeSave(s)).toBe(s);
  });
});

// Old categories live in three places besides the server: the local store,
// the copy on the phone, and a row an older app writes. Each has to read as new.
describe("old categories wherever they're stored", () => {
  const storage = () => {
    const map = new Map<string, string>();
    return { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => { map.set(k, v); },
             removeItem: (k: string) => { map.delete(k); } };
  };
  beforeEach(() => { vi.unstubAllGlobals(); });

  it("reads the local store's old categories as the new ones", async () => {
    const s = storage();
    s.setItem("tripper.saves.v1", JSON.stringify([{ ...save("bar"), tripId: "t1" }, { ...save("cafe"), tripId: "t1" }]));
    vi.stubGlobal("window", { localStorage: s });
    expect((await getStore().listSaves("t1")).map((x) => x.category)).toEqual(["entertainment", "food"]);
  });

  it("reads the phone's copy's old categories as the new ones", () => {
    const s = storage();
    s.setItem("tripper.mirror.v1", JSON.stringify({ trip: null, saves: [save("museum")] }));
    vi.stubGlobal("window", { localStorage: s });
    expect(readMirror()!.saves[0].category).toBe("sights");
  });

  it("knows the database's refusal of a new category means migration 0011", () => {
    expect(needs0011('new row for relation "saved_places" violates check constraint "saved_places_category_check"')).toBe(true);
    expect(needs0011("violates check constraint \"documents_kind_check\"")).toBe(false);
  });
});

describe("the filter chips", () => {
  const bangkok = [save("food"), save("cafe"), save("sights"), save("museum"), save("sights", true),
                   save("bar"), save(), save("shopping")];

  it("offers each category the place has, in order, counting to-go and been-there together", () => {
    expect(filterChips(bangkok).map((c) => [c.label, c.count])).toEqual([
      ["Food & drink", 2], ["Sights", 3], ["Entertainment", 1], ["Shopping", 1], ["Other", 1],
    ]);
  });

  it("offers no chips when there's only one kind of thing", () => {
    expect(filterChips([save("food"), save("cafe")])).toEqual([]);
    expect(filterChips([save(), save()])).toEqual([]);
    expect(filterChips([])).toEqual([]);
  });

  it("filters to one category, old names included, and to Other for those with none", () => {
    expect(applyFilter(bangkok, "sights").map((s) => s.category)).toEqual(["sights", "museum", "sights"]);
    expect(applyFilter(bangkok, "other")).toHaveLength(1);
    expect(applyFilter(bangkok, null)).toBe(bangkok);
  });
});

describe("migration 0011, on a database holding the old categories", () => {
  it("moves every old category and keeps the rest", async () => {
    const db = await migrated("0011");
    const user = "00000000-0000-0000-0000-000000000001";
    const trip = "10000000-0000-0000-0000-000000000001";
    await db.exec(`
      insert into auth.users values ('${user}');
      insert into trips (id, user_id, name, start_date, end_date) values ('${trip}', '${user}', 'T', '2026-09-25', '2026-10-04');
      insert into saved_places (user_id, trip_id, area, name, category) values
        ('${user}', '${trip}', 'Bangkok', 'Café', 'cafe'), ('${user}', '${trip}', 'Bangkok', 'Bar', 'bar'),
        ('${user}', '${trip}', 'Bangkok', 'Museum', 'museum'), ('${user}', '${trip}', 'Bangkok', 'Food', 'food'),
        ('${user}', '${trip}', 'Bangkok', 'Activity', 'activity'), ('${user}', '${trip}', 'Bangkok', 'None', null);
    `);
    await db.exec(migration("0011_save_categories.sql"));

    const rows = (await db.query<{ name: string; category: string | null }>(
      "select name, category from saved_places order by name")).rows;
    expect(Object.fromEntries(rows.map((r) => [r.name, r.category]))).toEqual({
      Activity: "activity", Bar: "entertainment", "Café": "food", Food: "food", Museum: "sights", None: null,
    });

    // Recorded in history, so it can be undone.
    const moved = (await db.query<{ n: number }>(
      "select count(*)::int as n from history where table_name = 'saved_places' and op = 'update'")).rows[0].n;
    expect(moved).toBe(3);

    // The new check: Entertainment in, the old names out.
    await db.exec(`update saved_places set category = 'entertainment' where name = 'Food'`);
    await expect(db.exec(`update saved_places set category = 'cafe' where name = 'Food'`))
      .rejects.toThrow(/saved_places_category_check/);

    // And it can run twice.
    await db.exec(migration("0011_save_categories.sql"));
  });
});
