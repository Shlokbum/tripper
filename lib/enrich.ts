// Filling in what a stay is missing from its Google listing.
//
// Phone numbers were added after some stays were saved, and a detail fetch can
// fail on a bad connection. Any stay linked to a listing but missing a field
// the listing has gets it filled — and only then: never overwrite what the
// user typed.

import type { PlaceResult, Stay } from "./types";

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
