// Saved places, as the screens need them. Pure functions.
//
// A save belongs to a place, not a day, so everything here is keyed on the
// place's name. Matching is case-insensitive and trims, because the same place
// arrives from a stay, a suggestion list and free text typed by hand.

import { normalizeHours } from "./hours";
import { SAVE_CATEGORIES, type SaveCategory, type SavedPlace } from "./types";

const key = (s: string) => s.trim().toLowerCase();

/** Every save for one place, oldest first. */
export function savesFor(saves: SavedPlace[], area: string): SavedPlace[] {
  const want = key(area);
  return saves.filter((s) => key(s.area) === want);
}

export interface SaveGroups {
  toGo: SavedPlace[];
  been: SavedPlace[];
}

/** The two groups the screen shows: still to go, then been there. */
export function groupSaves(saves: SavedPlace[], area: string): SaveGroups {
  const mine = savesFor(saves, area);
  return {
    toGo: mine.filter((s) => !s.visitedAt),
    been: mine.filter((s) => Boolean(s.visitedAt)),
  };
}

/**
 * "Jay Fai and 4 more" — what the row on a day says. A name is the point: a
 * count alone tells you nothing you'd act on. Only one, because place names run
 * long and three of them made the row taller than the stay above it.
 */
export function saveSummary(saves: SavedPlace[], show = 1): string {
  const names = saves.map((s) => s.name.trim()).filter(Boolean);
  if (names.length === 0) return "";
  if (names.length <= show) {
    if (names.length === 1) return names[0];
    return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  }
  const rest = names.length - show;
  return `${names.slice(0, show).join(", ")} and ${rest} more`;
}

/** "5 still to go", "Nothing left to go", "1 still to go". */
export function toGoLine(toGo: number, been: number): string {
  if (toGo === 0 && been === 0) return "";
  if (toGo === 0) return been === 1 ? "The one place, done" : `All ${been} done`;
  return `${toGo} still to go`;
}

/** Maps knows where it is, so the row can offer a map. */
export function hasLocation(s: SavedPlace): boolean {
  return Boolean(s.placeId || (s.lat != null && s.lng != null));
}

/** Where the eight categories went when they became six. */
const OLD_CATEGORIES: Record<string, SaveCategory> = {
  cafe: "food",
  bar: "entertainment",
  museum: "sights",
};

const CURRENT = new Set<string>(SAVE_CATEGORIES.map((c) => c.key));

/**
 * A stored category, as one of today's six. Migration 0011 moves the rows on
 * the server; this moves everything else — the copy on the phone, the local
 * store, and a row an older version of the app writes. Anything unknown is no
 * category, never a crash.
 */
export function normalizeCategory(raw: unknown): SaveCategory | undefined {
  if (typeof raw !== "string") return undefined;
  const k = raw.trim().toLowerCase();
  if (CURRENT.has(k)) return k as SaveCategory;
  return OLD_CATEGORIES[k];
}

/** A stored save, in today's shape. The same object when it already was. */
export function normalizeSave(s: SavedPlace): SavedPlace {
  const category = normalizeCategory(s.category);
  const hours = normalizeHours(s.hours);
  if (category === s.category && hours === s.hours) return s;
  const out = { ...s, category, hours };
  if (!category) delete out.category;
  if (!hours) delete out.hours;
  return out;
}

/** A filter chip: a category, or "other" for saves with none. */
export type SaveFilter = SaveCategory | "other";

export interface FilterChip {
  key: SaveFilter;
  label: string;
  count: number;
}

const bucket = (s: SavedPlace): SaveFilter => normalizeCategory(s.category) ?? "other";

/**
 * The chips over a place's list: each category it actually has, in the fixed
 * order, with how many — to go and been there together — then Other for saves
 * with no category, so nothing is out of reach. Empty when there's only one
 * kind of thing: a filter with one choice filters nothing.
 */
export function filterChips(saves: SavedPlace[]): FilterChip[] {
  const counts = new Map<SaveFilter, number>();
  for (const s of saves) counts.set(bucket(s), (counts.get(bucket(s)) ?? 0) + 1);
  const chips: FilterChip[] = SAVE_CATEGORIES
    .filter((c) => counts.has(c.key))
    .map((c) => ({ key: c.key, label: c.label, count: counts.get(c.key)! }));
  if (counts.has("other")) chips.push({ key: "other", label: "Other", count: counts.get("other")! });
  return chips.length > 1 ? chips : [];
}

/** The saves under one chip; all of them with none chosen. */
export function applyFilter(saves: SavedPlace[], filter: SaveFilter | null): SavedPlace[] {
  return filter ? saves.filter((s) => bucket(s) === filter) : saves;
}

/** The line under the name: your note, or the category when there's no note. */
export function saveMeta(s: SavedPlace, categoryLabel: (c: string) => string): string {
  const note = s.note?.trim();
  if (note) return note;
  return s.category ? categoryLabel(s.category) : "";
}

/**
 * Places worth offering a list for: everywhere you sleep, plus anywhere that
 * already has a save — renaming a stay shouldn't strand what you saved for it.
 */
export function areasWithSaves(saves: SavedPlace[], stayPlaces: string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const p of [...stayPlaces, ...saves.map((s) => s.area)]) {
    const k = key(p);
    if (!k || seen.has(k)) continue;
    seen.add(k);
    out.push(p.trim());
  }
  return out;
}
