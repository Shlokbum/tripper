// Saved places, as the screens need them. Pure functions.
//
// A save belongs to a place, not a day, so everything here is keyed on the
// place's name. Matching is case-insensitive and trims, because the same place
// arrives from a stay, a suggestion list and free text typed by hand.

import type { SavedPlace } from "./types";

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
 * "Jay Fai, Wat Arun, Chatuchak and 2 more" — what the row on a day says. The
 * names are the point: a count alone tells you nothing you'd act on.
 */
export function saveSummary(saves: SavedPlace[], show = 3): string {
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
