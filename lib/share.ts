// Sending saves to friends. One message, through the phone's share sheet —
// in practice, to the trip's WhatsApp group.
//
// A list is what the screen shows — one place, the chip that's chosen, been
// there included — as each save's name, note and link. No headings and no
// categories: the owner wants the list, not the app's filing. Another place's
// list never comes along. WhatsApp reads *this* as bold, so names use it;
// everything else is plain text that any app can take.

import { mapsUrl } from "./maps";
import { normalizeCategory } from "./saves";
import { SAVE_CATEGORY_LABEL, type SavedPlace } from "./types";

/**
 * Where a friend's tap lands: the exact place when Google knows it, the pin
 * when only coordinates do, and otherwise a search for the name in that place
 * — "Go-kart track" alone would search wherever the friend happens to be.
 */
export function shareLink(s: SavedPlace): string {
  if (s.placeId || (s.lat != null && s.lng != null)) {
    return mapsUrl({ hotelName: s.name, hotelPlaceId: s.placeId, lat: s.lat, lng: s.lng });
  }
  const where = s.area.trim();
  return mapsUrl({ hotelName: where ? `${s.name.trim()}, ${where}` : s.name.trim() });
}

/** A note as it was written, minus the blank lines that separate one place from the next. */
function noteLines(note?: string): string {
  return (note ?? "").trim().replace(/\n\s*\n+/g, "\n");
}

function categoryOf(s: SavedPlace): string | undefined {
  const c = normalizeCategory(s.category);
  return c ? SAVE_CATEGORY_LABEL[c] : undefined;
}

function block(s: SavedPlace, extra: (string | undefined)[]): string {
  const head = [`*${s.name.trim()}*`, ...extra].filter(Boolean).join(" · ");
  return [head, noteLines(s.note), shareLink(s)].filter(Boolean).join("\n");
}

/** One place on its own: "*Jay Fai* · Food & drink · Bangkok", the note, the link. */
export function saveShareText(s: SavedPlace): string {
  return block(s, [categoryOf(s), s.area.trim() || undefined]);
}

export interface ListShare {
  place: string;
  /** "1 Oct–3 Oct", as the list's own header gives it. */
  when?: string;
  /** The chip that's chosen, when one is, so the message says what it's a list of. */
  filter?: string;
  /** Everything on screen, in the screen's order. */
  saves: SavedPlace[];
}

/** The list on screen, as one message. Empty when there's nothing to send. */
export function listShareText({ place, when, filter, saves }: ListShare): string {
  if (!saves.length) return "";
  const title = `*${place.trim()}${filter ? ` · ${filter}` : ""}*`;
  return [when ? `${title}\n${when}` : title, ...saves.map((s) => block(s, []))].join("\n\n");
}

/** The parts of `navigator` sharing needs, so tests can stand in for a phone. */
export interface ShareNav {
  share?: (data: { text: string }) => Promise<void>;
  clipboard?: { writeText(text: string): Promise<void> };
}

export type Shared = "shared" | "copied" | "cancelled" | "failed";

/**
 * The share sheet where there is one, which is every Android phone. A laptop
 * without one gets the text copied, to paste into WhatsApp Web. Backing out
 * of the sheet is a choice, not a failure, and copies nothing.
 */
export async function shareText(text: string, nav: ShareNav | undefined =
  typeof navigator === "undefined" ? undefined : navigator as ShareNav): Promise<Shared> {
  if (typeof nav?.share === "function") {
    try {
      await nav.share({ text });
      return "shared";
    } catch (e) {
      if ((e as { name?: string })?.name === "AbortError") return "cancelled";
      // Refused for some other reason: copying still gets it into WhatsApp.
    }
  }
  try {
    if (!nav?.clipboard) return "failed";
    await nav.clipboard.writeText(text);
    return "copied";
  } catch {
    return "failed";
  }
}
