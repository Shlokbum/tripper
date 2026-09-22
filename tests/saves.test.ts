import { describe, expect, it } from "vitest";
import { areasWithSaves, groupSaves, hasLocation, saveMeta, saveSummary, savesFor, toGoLine } from "../lib/saves";
import { SAVE_CATEGORY_LABEL, type SavedPlace } from "../lib/types";

function save(p: Partial<SavedPlace> & { name: string; area: string }): SavedPlace {
  return {
    id: p.name, tripId: "t1", createdAt: "2026-09-01T00:00:00Z",
    ...p,
  } as SavedPlace;
}

const saves: SavedPlace[] = [
  save({ name: "Jay Fai", area: "Bangkok", category: "food", note: "Crab omelette", placeId: "p1" }),
  save({ name: "Wat Arun", area: "Bangkok", category: "sights", lat: 13.7, lng: 100.4 }),
  save({ name: "Chatuchak", area: "Bangkok", category: "shopping" }),
  save({ name: "Kart Arena", area: "Bangkok", category: "activity", note: "Take the 15-lap plan" }),
  save({ name: "Wat Pho", area: "Bangkok", category: "sights", visitedAt: "2026-10-02T09:00:00Z" }),
  save({ name: "Maya Bay", area: "Koh Phi Phi", category: "outdoors" }),
];

describe("a save belongs to a place, not a day", () => {
  it("finds a place's saves whatever the casing or spacing", () => {
    expect(savesFor(saves, "bangkok").map((s) => s.name)).toEqual(
      ["Jay Fai", "Wat Arun", "Chatuchak", "Kart Arena", "Wat Pho"]);
    expect(savesFor(saves, "  BANGKOK  ").length).toBe(5);
    expect(savesFor(saves, "Koh Phi Phi").map((s) => s.name)).toEqual(["Maya Bay"]);
    expect(savesFor(saves, "Phuket")).toEqual([]);
  });

  it("splits into still to go and been there", () => {
    const { toGo, been } = groupSaves(saves, "Bangkok");
    expect(toGo.map((s) => s.name)).toEqual(["Jay Fai", "Wat Arun", "Chatuchak", "Kart Arena"]);
    expect(been.map((s) => s.name)).toEqual(["Wat Pho"]);
  });
});

describe("what the day screen says", () => {
  it("names the first few, then counts the rest", () => {
    const { toGo } = groupSaves(saves, "Bangkok");
    expect(saveSummary(toGo)).toBe("Jay Fai, Wat Arun, Chatuchak and 1 more");
  });

  it("reads naturally for one, two or three", () => {
    const one = [save({ name: "Jay Fai", area: "B" })];
    const two = [...one, save({ name: "Wat Arun", area: "B" })];
    const three = [...two, save({ name: "Chatuchak", area: "B" })];
    expect(saveSummary(one)).toBe("Jay Fai");
    expect(saveSummary(two)).toBe("Jay Fai and Wat Arun");
    expect(saveSummary(three)).toBe("Jay Fai, Wat Arun and Chatuchak");
    expect(saveSummary([])).toBe("");
  });

  it("counts what is left, and says so when nothing is", () => {
    expect(toGoLine(5, 2)).toBe("5 still to go");
    expect(toGoLine(1, 0)).toBe("1 still to go");
    expect(toGoLine(0, 3)).toBe("All 3 done");
    expect(toGoLine(0, 1)).toBe("The one place, done");
    expect(toGoLine(0, 0)).toBe("");
  });
});

describe("a row", () => {
  const label = (c: string) => SAVE_CATEGORY_LABEL[c as keyof typeof SAVE_CATEGORY_LABEL];

  it("shows your note, and falls back to the category so no row is bare", () => {
    expect(saveMeta(saves[0], label)).toBe("Crab omelette");
    expect(saveMeta(saves[2], label)).toBe("Shopping");
    expect(saveMeta(save({ name: "A massage", area: "Bangkok" }), label)).toBe("");
  });

  it("offers a map only when Maps knows where it is", () => {
    expect(hasLocation(saves[0])).toBe(true);   // place id
    expect(hasLocation(saves[1])).toBe(true);   // coordinates
    expect(hasLocation(saves[2])).toBe(false);  // an idea with nowhere attached
  });
});

describe("which places get a list", () => {
  it("covers every stay, plus anywhere holding a save after a rename", () => {
    const areas = areasWithSaves(saves, ["Bangkok", "Phuket"]);
    expect(areas).toEqual(["Bangkok", "Phuket", "Koh Phi Phi"]);
  });

  it("does not repeat a place that differs only in case", () => {
    expect(areasWithSaves([save({ name: "x", area: "bangkok" })], ["Bangkok"])).toEqual(["Bangkok"]);
  });
});
