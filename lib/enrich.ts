// Filling in what a stay is missing from its Google listing.
//
// Phone numbers were added after some stays were saved, and a detail fetch can
// fail on a bad connection. Any stay linked to a listing but missing a field
// the listing has gets it filled — and only then: never overwrite what the
// user typed.

import type { PlaceResult, SavedPlace, Stay } from "./types";

/** Linked to a Google listing, but missing something the listing could give. */
export function needsDetails(s: Stay): boolean {
  if (!s.hotelPlaceId) return false;
  return !s.phone || !s.addressLatin || s.lat == null || s.lng == null;
}

/** A hotel name typed by hand, with no listing to fetch from. */
export function isUnlinked(s: { hotelName?: string; hotelPlaceId?: string }): boolean {
  return Boolean(s.hotelName?.trim()) && !s.hotelPlaceId;
}

/** The stay with every empty field filled from the listing. Returns the same object if nothing changed. */
export function fillFromPlace(s: Stay, p: PlaceResult): Stay {
  const patch: Partial<Stay> = {};
  if (!s.phone && p.phone) patch.phone = p.phone;
  if (!s.addressLatin && p.addressLatin) patch.addressLatin = p.addressLatin;
  if (!s.addressLocal && p.addressLocal) patch.addressLocal = p.addressLocal;
  if ((s.lat == null || s.lng == null) && p.lat != null && p.lng != null) {
    patch.lat = p.lat;
    patch.lng = p.lng;
  }
  return Object.keys(patch).length ? { ...s, ...patch } : s;
}

// Saves the same way. Opening hours came after most saves were made, so a save
// linked to a listing but never asked about its hours gets them, once: an
// answer of "none" is kept too, so it isn't asked again on every load.

/** Linked to a Google listing, and never asked for its hours. */
export function needsHours(s: SavedPlace): boolean {
  return Boolean(s.placeId) && s.hours === undefined;
}

/**
 * Google no longer knows the place, or never did: a bad or retired id. Kept as
 * "no hours" so it isn't looked up on every open. Anything else — a timeout,
 * Google having a bad moment — is asked again next time.
 */
export function isGone(status: unknown): boolean {
  return status === 400 || status === 404;
}

/** The save with its hours, and any empty location field, from the listing. Same object if nothing changed. */
export function fillSaveFromPlace(s: SavedPlace, p: PlaceResult): SavedPlace {
  const patch: Partial<SavedPlace> = {};
  if (s.hours === undefined && p.hours) patch.hours = p.hours;
  if (!s.addressLatin && p.addressLatin) patch.addressLatin = p.addressLatin;
  if ((s.lat == null || s.lng == null) && p.lat != null && p.lng != null) {
    patch.lat = p.lat;
    patch.lng = p.lng;
  }
  return Object.keys(patch).length ? { ...s, ...patch } : s;
}
