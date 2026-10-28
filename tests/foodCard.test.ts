import { describe, expect, it } from "vitest";
import { foodCardFor } from "../lib/foodCard";

describe("the food card", () => {
  it("has a card for Thailand, every line in Thai with its English", () => {
    const card = foodCardFor("th")!;
    expect(card.length).toBeGreaterThan(3);
    for (const l of card) {
      expect(l.local).toMatch(/[฀-๿]/);
      expect(l.english.trim()).not.toBe("");
    }
  });

  it("asks for what the owner leaves out, and says eggs and dairy are fine", () => {
    const english = foodCardFor("TH")!.map((l) => l.english).join(" ");
    expect(english).toMatch(/meat/);
    expect(english).toMatch(/fish/i);
    expect(english).toMatch(/seafood/);
    expect(english).toMatch(/fish sauce, oyster sauce or shrimp paste/);
    expect(english).toMatch(/Eggs and milk are fine/);
  });

  it("is nothing for a country without one — no card is better than a wrong one", () => {
    expect(foodCardFor("MY")).toBeNull();
    expect(foodCardFor(undefined)).toBeNull();
  });
});
