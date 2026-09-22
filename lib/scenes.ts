// Which poster scene a place gets.
//
// scenes.json is the design system's file, read here directly so the app and
// the design can't disagree. A place has one scene and keeps it on every day.

import data from "../design/system/project/scenes.json";

export type Role = "light" | "land" | "land-near" | "water" | "ripple" | "glow";

export interface Shape {
  role: Role;
  x?: number;
  y: number;
  w?: number;
  h?: number;
  /** "circle", "hill" (half-round top), or a px radius on the top corners. */
  round?: "circle" | "hill" | number;
}

export interface Scene {
  terrain: string;
  palette: string;
  shapes: Shape[];
}

interface ScenesFile {
  palettes: Record<string, { button: string }>;
  terrains: Record<string, { for: string; shapes: Shape[] }>;
  places: Record<string, { terrain: string; palette: string; aliases?: string[] }>;
  fallback: { islandPrefixes: string[]; island: string; other: string; palettes: string[] };
}

const SCENES = data as unknown as ScenesFile;

export const PALETTES = SCENES.palettes;

/** Stable across sessions and devices: same name, same palette. */
function hash(s: string): number {
  let h = 0;
  for (const ch of s.toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) % 1_000_003;
  return h;
}

export function sceneFor(place: string): Scene {
  const name = place.trim();
  const key = name.toLowerCase();
  for (const [p, v] of Object.entries(SCENES.places)) {
    const names = [p, ...(v.aliases ?? [])].map((n) => n.toLowerCase());
    if (names.includes(key)) {
      return { terrain: v.terrain, palette: v.palette, shapes: SCENES.terrains[v.terrain].shapes };
    }
  }
  const fb = SCENES.fallback;
  const terrain = fb.islandPrefixes.some((x) => name.startsWith(x)) ? fb.island : fb.other;
  const palette = fb.palettes[hash(name) % fb.palettes.length];
  return { terrain, palette, shapes: SCENES.terrains[terrain].shapes };
}

/**
 * The place name's size. It breaks only at spaces, so a long single word has to
 * shrink rather than break: 54px, then 46, then 40.
 */
export function placeSize(place: string): 54 | 46 | 40 {
  const longest = Math.max(0, ...place.split(/\s+/).map((w) => w.length));
  if (longest > 11) return 40;
  if (longest > 9) return 46;
  return 54;
}
