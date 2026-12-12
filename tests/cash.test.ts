import { describe, expect, it } from "vitest";
import {
  batchText, batches, currencyFor, dayCash, dayOf, forLabel, formatMoney, normalizeCash, parseAmount,
  recentWhats, renameInSpends, shares, travellerRenames,
} from "../lib/cash";
import type { CashSpend } from "../lib/types";

const FOUR = ["Shlok", "Rishabh", "Rohan", "Kabir"];
const TZ = "Asia/Bangkok";

let n = 0;
function spend(p: Partial<CashSpend> & { amount: number }): CashSpend {
  n += 1;
  return { id: `c${n}`, tripId: "t1", currency: "THB", paidBy: "Shlok",
           at: "2026-09-26T21:00:00+07:00", createdAt: "2026-09-26T21:00:00+07:00", ...p };
}

// The Full Moon Party, as the plan worked it out.
const ENTRY = spend({ amount: 800, what: "Full Moon entry", at: "2026-09-26T20:00:00+07:00" });
const BUCKETS = spend({ amount: 1200, what: "Buckets", at: "2026-09-26T23:30:00+07:00" });
const SONGTHAEW = spend({ amount: 400, what: "Songthaew", at: "2026-09-27T03:10:00+07:00" });
const PAD_THAI = spend({ amount: 240, what: "Pad thai", forWhom: ["Shlok", "Rishabh"], at: "2026-09-27T13:00:00+07:00" });
const WATER = spend({ amount: 160, what: "Water and snacks", forWhom: ["Shlok"], at: "2026-09-28T10:00:00+07:00" });
const NIGHT = [ENTRY, BUCKETS, SONGTHAEW, PAD_THAI, WATER];

describe("shares", () => {
  it("works out the Full Moon Party exactly as the plan did", () => {
    expect(shares(NIGHT, FOUR)).toEqual([
      { name: "Shlok", amount: 880 }, { name: "Rishabh", amount: 720 },
      { name: "Rohan", amount: 600 }, { name: "Kabir", amount: 600 },
    ]);
  });

  it("always adds up to the total, with the odd satang on the payer", () => {
    const odd = spend({ amount: 100, forWhom: ["Rishabh", "Shlok", "Rohan"] });
    expect(shares([odd], FOUR)).toEqual([
      { name: "Shlok", amount: 33.34 }, { name: "Rishabh", amount: 33.33 }, { name: "Rohan", amount: 33.33 },
    ]);
    const messy = [spend({ amount: 99.99 }), spend({ amount: 10, forWhom: ["Rishabh", "Rohan", "Kabir"] }), spend({ amount: 0.05 })];
    const total = shares(messy, FOUR).reduce((t, s) => t + Math.round(s.amount * 100), 0);
    expect(total).toBe(9999 + 1000 + 5);
  });

  it("gives the leftover to the first person when the payer wasn't one of them", () => {
    const forThem = spend({ amount: 100, paidBy: "Shlok", forWhom: ["Rishabh", "Rohan", "Kabir"] });
    expect(shares([forThem], FOUR)[0]).toEqual({ name: "Rishabh", amount: 33.34 });
  });

  it("is all yours on a trip with nobody named", () => {
    expect(shares([spend({ amount: 300, paidBy: "" })], [])).toEqual([{ name: "", amount: 300 }]);
  });
});

describe("into Splitwise, one entry per payer", () => {
  it("batches what isn't entered yet, by who paid", () => {
    const rishabhPaid = spend({ amount: 500, paidBy: "Rishabh", what: "Boat" });
    const done = spend({ amount: 999, enteredAt: "2026-09-25T10:00:00Z" });
    const got = batches([...NIGHT, rishabhPaid, done], FOUR, TZ);
    expect(got.map((b) => [b.paidBy, b.total, b.spends.length])).toEqual([["Shlok", 2800, 5], ["Rishabh", 500, 1]]);
    expect(got[0].from).toBe("2026-09-26");
    expect(got[0].to).toBe("2026-09-28");
  });

  it("reads as one message: the head, the split, then each spend", () => {
    const [b] = batches(NIGHT, FOUR, TZ);
    expect(batchText(b, FOUR, "THB")).toBe([
      "*Cash · 26 Sep–28 Sep · paid by Shlok · ฿2,800*",
      "Shlok ฿880 · Rishabh ฿720 · Rohan ฿600 · Kabir ฿600",
      "",
      "Full Moon entry · all 4 · ฿800",
      "Buckets · all 4 · ฿1,200",
      "Songthaew · all 4 · ฿400",
      "Pad thai · Shlok, Rishabh · ฿240",
      "Water and snacks · Shlok · ฿160",
    ].join("\n"));
  });

  it("is nothing once everything's in", () => {
    expect(batches(NIGHT.map((s) => ({ ...s, enteredAt: "2026-09-29T00:00:00Z" })), FOUR, TZ)).toEqual([]);
  });
});

describe("a day's cash", () => {
  it("counts a spend after midnight on the day it happened, in the trip's time", () => {
    expect(dayOf(SONGTHAEW, TZ)).toBe("2026-09-27");
    expect(dayCash(NIGHT, "2026-09-26", TZ)).toEqual({ total: 2000, count: 2, whats: ["Buckets", "Full Moon entry"] });
  });

  it("adds money without floating-point crumbs", () => {
    const small = [spend({ amount: 0.1, at: "2026-09-26T10:00:00+07:00" }), spend({ amount: 0.2, at: "2026-09-26T11:00:00+07:00" })];
    expect(dayCash(small, "2026-09-26", TZ).total).toBe(0.3);
  });
});

describe("words and numbers", () => {
  it("knows each country's cash", () => {
    expect(currencyFor("TH")).toBe("THB");
    expect(currencyFor("th")).toBe("THB");
    expect(currencyFor("ZZ")).toBe("");
  });

  it("writes money the way a price is written", () => {
    expect(formatMoney(2800, "THB")).toBe("฿2,800");
    expect(formatMoney(33.34, "THB")).toBe("฿33.34");
    expect(formatMoney(5, "")).toBe("5");
  });

  it("reads what was typed, forgiving commas and symbols", () => {
    expect(parseAmount("800")).toBe(800);
    expect(parseAmount("1,200")).toBe(1200);
    expect(parseAmount("฿80.50")).toBe(80.5);
    expect(parseAmount("0")).toBeNull();
    expect(parseAmount("")).toBeNull();
    expect(parseAmount("1.2.3")).toBeNull();
    expect(parseAmount("1.234")).toBeNull();
  });

  it("says who it was for", () => {
    expect(forLabel(ENTRY, FOUR)).toBe("all 4");
    expect(forLabel(PAD_THAI, FOUR)).toBe("Shlok, Rishabh");
    expect(forLabel(spend({ amount: 1, forWhom: [...FOUR] }), FOUR)).toBe("all 4");
    expect(forLabel(spend({ amount: 1, paidBy: "" }), [])).toBe("");
  });

  it("offers the last things named, then the usual ones", () => {
    expect(recentWhats(NIGHT)).toEqual(["Water and snacks", "Pad thai", "Songthaew", "Buckets"]);
    expect(recentWhats([])).toEqual(["Food", "Drinks", "Taxi", "Entry"]);
  });
});

describe("names are the join", () => {
  it("carries a renamed traveller's spends with them", () => {
    const out = renameInSpends(NIGHT, "Shlok", "Shlok B");
    expect(out.every((s) => s.paidBy === "Shlok B")).toBe(true);
    expect(out.find((s) => s.id === PAD_THAI.id)?.forWhom).toEqual(["Shlok B", "Rishabh"]);
    expect(out.find((s) => s.id === ENTRY.id)).not.toHaveProperty("forWhom");
  });

  it("tells a rename from someone joining or leaving", () => {
    expect(travellerRenames(["Shlok", "Rishabh"], ["Shlok", "Rishabh R"])).toEqual([["Rishabh", "Rishabh R"]]);
    expect(travellerRenames(["Shlok", "Rishabh"], ["Shlok", "Rishabh", "Rohan"])).toEqual([]);
    expect(travellerRenames(["Shlok", "Rishabh"], ["Rishabh", "Shlok"])).toEqual([]);
  });
});

describe("a stored spend", () => {
  it("comes back whole", () => {
    expect(normalizeCash(PAD_THAI)).toEqual(PAD_THAI);
  });

  it("reads an amount Postgres sent as text", () => {
    expect(normalizeCash({ ...ENTRY, amount: "800.00" })?.amount).toBe(800);
  });

  it("is dropped when it can't be a spend, never a crash", () => {
    expect(normalizeCash(null)).toBeNull();
    expect(normalizeCash({ ...ENTRY, amount: 0 })).toBeNull();
    expect(normalizeCash({ ...ENTRY, amount: "lots" })).toBeNull();
    expect(normalizeCash({ ...ENTRY, at: undefined })).toBeNull();
    expect(normalizeCash({ ...ENTRY, forWhom: [1, "Rishabh"] })?.forWhom).toEqual(["Rishabh"]);
  });
});

describe("the cash table (migration 0013), in Postgres", () => {
  const USER = "00000000-0000-0000-0000-000000000001";
  const TRIP = "10000000-0000-0000-0000-000000000001";
  const SPEND = "50000000-0000-0000-0000-000000000001";

  it("keeps a spend, records every change in history, and can put one back", async () => {
    const { migrated } = await import("./pg");
    const db = await migrated();
    await db.exec(`
      insert into auth.users values ('${USER}') on conflict do nothing;
      insert into trips (id, user_id, name, start_date, end_date) values ('${TRIP}', '${USER}', 'Thailand', '2026-09-25', '2026-10-04');
      insert into cash (id, user_id, trip_id, amount, currency, what, paid_by, for_whom, at)
        values ('${SPEND}', '${USER}', '${TRIP}', 240, 'THB', 'Pad thai', 'Shlok', array['Shlok','Rishabh'], '2026-09-27T13:00:00+07:00');
    `);
    const row = (await db.query<{ amount: string; for_whom: string[] }>("select amount, for_whom from cash")).rows[0];
    expect(Number(row.amount)).toBe(240);
    expect(row.for_whom).toEqual(["Shlok", "Rishabh"]);

    await db.exec(`delete from cash where id = '${SPEND}'`);
    const ops = (await db.query<{ op: string }>("select op from history where table_name = 'cash' order by id")).rows.map((r) => r.op);
    expect(ops).toEqual(["insert", "delete"]);

    const last = (await db.query<{ id: number }>("select max(id)::int as id from history")).rows[0].id;
    await db.query("select restore_row($1)", [last]);
    const back = (await db.query<{ what: string }>("select what from cash where id = $1", [SPEND])).rows[0];
    expect(back.what).toBe("Pad thai");

    await expect(db.exec(`insert into cash (user_id, trip_id, amount) values ('${USER}', '${TRIP}', 0)`)).rejects.toThrow();
    const rls = (await db.query<{ relrowsecurity: boolean }>("select relrowsecurity from pg_class where relname = 'cash'")).rows[0];
    expect(rls.relrowsecurity).toBe(true);
  }, 30_000);
});

describe("when a spend from an earlier day happened", () => {
  it("is midday on that day, in the trip's timezone", async () => {
    const { middayIn, currencySymbol } = await import("../lib/cash");
    expect(middayIn("2026-09-26", "Asia/Bangkok")).toBe("2026-09-26T12:00:00+07:00");
    expect(middayIn("2026-09-26", "Asia/Kolkata")).toBe("2026-09-26T12:00:00+05:30");
    expect(middayIn("2026-09-26", "UTC")).toBe("2026-09-26T12:00:00+00:00");
    expect(dayOf(spend({ amount: 1, at: middayIn("2026-09-26", TZ) }), TZ)).toBe("2026-09-26");
    expect(currencySymbol("THB")).toBe("฿");
    expect(currencySymbol("")).toBe("");
  });
});
