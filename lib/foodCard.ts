// What to show a cook: the owner's food card, per country. Pure data.
//
// A short, stable fact about the traveller, not destination content — so it
// lives here rather than as a link out. The owner is vegetarian, the only one
// in the group: no meat, no fish or seafood, none of the fish sauce, oyster
// sauce or shrimp paste Thai cooking hides in dishes that look vegetarian.
// Eggs and dairy are fine, and the card says so, so a cook doesn't strip a
// dish further than it needs.
//
// The Thai is a draft: no pronoun or polite particle, so it reads the same
// whoever holds it. Have a Thai speaker check it before relying on it — a wrong
// card is worse than none.

export interface FoodLine {
  /** In the country's language, large, for the cook. */
  local: string;
  /** Underneath, for you. */
  english: string;
}

const CARDS: Record<string, FoodLine[]> = {
  TH: [
    { local: "ไม่กินเนื้อสัตว์", english: "I don't eat meat" },
    { local: "ไม่ใส่หมู ไก่ เนื้อ", english: "No pork, chicken or beef" },
    { local: "ไม่ใส่ปลา กุ้ง ปลาหมึก อาหารทะเล", english: "No fish, prawns, squid or seafood" },
    { local: "ไม่ใส่น้ำปลา ซอสหอยนางรม กะปิ", english: "No fish sauce, oyster sauce or shrimp paste" },
    { local: "ไข่และนมกินได้", english: "Eggs and milk are fine" },
    { local: "ขอบคุณ", english: "Thank you" },
  ],
};

/** The card for a country, or nothing where there isn't one. */
export function foodCardFor(countryCode?: string): FoodLine[] | null {
  return CARDS[(countryCode ?? "").trim().toUpperCase()] ?? null;
}
