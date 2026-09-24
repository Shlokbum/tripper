import { describe, expect, it } from "vitest";
import { listShareText, saveShareText, shareLink, shareText, type ShareNav } from "../lib/share";
import type { SavedPlace } from "../lib/types";

let n = 0;
function save(p: Partial<SavedPlace> & { name: string }): SavedPlace {
  n += 1;
  return { id: `s${n}`, tripId: "t1", area: "Bangkok", createdAt: "2026-09-20T00:00:00Z", ...p };
}

const JAY_FAI = save({ name: "Jay Fai", category: "food", placeId: "ChIJjayfai",
  lat: 13.7527, lng: 100.5048, note: "Crab omelette, not the tom yum" });
const KART = save({ name: "Bangkok Kart Arena", category: "activity",
  note: "Take the 15-lap plan, not the 10.\n\n\nAbout 800 baht each." });
const MASSAGE = save({ name: "A proper Thai massage", note: "Anywhere — ask the hotel" });
const WAT_PHO = save({ name: "Wat Pho", category: "sights", placeId: "ChIJwatpho",
  visitedAt: "2026-10-02T09:00:00+07:00" });

describe("where a friend's tap lands", () => {
  it("opens the exact place when Google knows it", () => {
    expect(shareLink(JAY_FAI)).toBe(
      "https://www.google.com/maps/search/?api=1&query=Jay%20Fai&query_place_id=ChIJjayfai");
  });

  it("drops a pin when only the coordinates are known", () => {
    expect(shareLink(save({ name: "Pier", lat: 13.75, lng: 100.49 })))
      .toBe("https://www.google.com/maps/search/?api=1&query=13.75,100.49");
  });

  it("searches for a name in its place, not wherever the friend is", () => {
    expect(shareLink(MASSAGE)).toBe(
      "https://www.google.com/maps/search/?api=1&query=A%20proper%20Thai%20massage%2C%20Bangkok");
  });
});

describe("one place, shared on its own", () => {
  it("says what it is, where, why, and links it", () => {
    expect(saveShareText(JAY_FAI)).toBe([
      "*Jay Fai* · Food & drink · Bangkok",
      "Crab omelette, not the tom yum",
      "https://www.google.com/maps/search/?api=1&query=Jay%20Fai&query_place_id=ChIJjayfai",
    ].join("\n"));
  });

  it("leaves out what it doesn't have rather than printing blanks", () => {
    const bare = save({ name: "Somewhere", area: "Pattaya", placeId: "ChIJx" });
    expect(saveShareText(bare)).toBe(
      "*Somewhere* · Pattaya\nhttps://www.google.com/maps/search/?api=1&query=Somewhere&query_place_id=ChIJx");
  });

  it("reads an old category as today's", () => {
    expect(saveShareText(save({ name: "Café", category: "cafe" as never, placeId: "c" })))
      .toMatch(/^\*Café\* · Food & drink · Bangkok\n/);
  });
});

describe("a place's list, shared", () => {
  const text = listShareText({ place: "Bangkok", when: "1 Oct–3 Oct",
    saves: [JAY_FAI, KART, MASSAGE, WAT_PHO] });

  it("is the place, its dates, then every save as its name, note and link", () => {
    expect(text).toBe([
      "*Bangkok*\n1 Oct–3 Oct",
      "*Jay Fai*\nCrab omelette, not the tom yum\n" +
        "https://www.google.com/maps/search/?api=1&query=Jay%20Fai&query_place_id=ChIJjayfai",
      "*Bangkok Kart Arena*\nTake the 15-lap plan, not the 10.\nAbout 800 baht each.\n" +
        "https://www.google.com/maps/search/?api=1&query=Bangkok%20Kart%20Arena%2C%20Bangkok",
      "*A proper Thai massage*\nAnywhere — ask the hotel\n" +
        "https://www.google.com/maps/search/?api=1&query=A%20proper%20Thai%20massage%2C%20Bangkok",
      "*Wat Pho*\nhttps://www.google.com/maps/search/?api=1&query=Wat%20Pho&query_place_id=ChIJwatpho",
    ].join("\n\n"));
  });

  it("has no headings and no categories — the list, not the filing", () => {
    expect(text).not.toMatch(/TO GO|BEEN THERE|To go|Been there/);
    expect(text).not.toMatch(/Food & drink|Activities|Sights/);
  });

  it("keeps a place you've been to", () => {
    expect(text).toContain("*Wat Pho*");
  });

  it("keeps a note's lines but not its gaps, since a blank line separates places", () => {
    expect(text).not.toMatch(/\n\n\n/);
  });

  it("names the chip when one is chosen", () => {
    expect(listShareText({ place: "Bangkok", filter: "Food & drink", saves: [JAY_FAI] })
      .startsWith("*Bangkok · Food & drink*\n\n*Jay Fai*\n")).toBe(true);
  });

  it("sends nothing for an empty list", () => {
    expect(listShareText({ place: "Phuket", saves: [] })).toBe("");
  });

  it("works for a place with no dates", () => {
    expect(listShareText({ place: "Chiang Mai", saves: [save({ name: "X", area: "Chiang Mai" })] })
      .startsWith("*Chiang Mai*\n\n*X*\n")).toBe(true);
  });
});

describe("handing the text over", () => {
  function phone(share?: ShareNav["share"], clip: "ok" | "refused" | "none" = "ok") {
    const got: { shared?: string; copied?: string } = {};
    const nav: ShareNav = {
      share: share && (async (d) => { got.shared = d.text; await share(d); }),
      clipboard: clip === "none" ? undefined : {
        writeText: async (t) => { if (clip === "refused") throw new Error("denied"); got.copied = t; },
      },
    };
    return { nav, got };
  }

  it("uses the share sheet when the phone has one", async () => {
    const { nav, got } = phone(async () => {});
    expect(await shareText("hi", nav)).toBe("shared");
    expect(got).toEqual({ shared: "hi" });
  });

  it("does nothing more when you back out of the sheet", async () => {
    const { nav, got } = phone(async () => { throw Object.assign(new Error("x"), { name: "AbortError" }); });
    expect(await shareText("hi", nav)).toBe("cancelled");
    expect(got.copied).toBeUndefined();
  });

  it("copies instead when the sheet refuses", async () => {
    const { nav, got } = phone(async () => { throw Object.assign(new Error("x"), { name: "NotAllowedError" }); });
    expect(await shareText("hi", nav)).toBe("copied");
    expect(got.copied).toBe("hi");
  });

  it("copies on a laptop with no share sheet", async () => {
    const { nav, got } = phone(undefined);
    expect(await shareText("hi", nav)).toBe("copied");
    expect(got.copied).toBe("hi");
  });

  it("reports a failure rather than throwing when nothing works", async () => {
    expect(await shareText("hi", phone(undefined, "refused").nav)).toBe("failed");
    expect(await shareText("hi", phone(undefined, "none").nav)).toBe("failed");
    expect(await shareText("hi", undefined)).toBe("failed");
  });
});
