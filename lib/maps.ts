/**
 * A link that opens the exact listing rather than a name search.
 *
 * place_id beats coordinates beats a name: searching "Villa Archie" in Maps can
 * land on a different Villa, and at a junction at night that matters.
 */
export function mapsUrl(p: { hotelPlaceId?: string; hotelName?: string; lat?: number; lng?: number }): string {
  const base = "https://www.google.com/maps/search/?api=1";
  if (p.hotelPlaceId) {
    return `${base}&query=${encodeURIComponent(p.hotelName ?? "")}&query_place_id=${p.hotelPlaceId}`;
  }
  if (p.lat != null && p.lng != null) return `${base}&query=${p.lat},${p.lng}`;
  return `${base}&query=${encodeURIComponent(p.hotelName ?? "")}`;
}

/** Directions to a stay, for when you are somewhere else and need to get there. */
export function directionsUrl(p: { hotelPlaceId?: string; hotelName?: string; lat?: number; lng?: number }): string {
  const base = "https://www.google.com/maps/dir/?api=1";
  if (p.lat != null && p.lng != null) return `${base}&destination=${p.lat},${p.lng}`;
  return `${base}&destination=${encodeURIComponent(p.hotelName ?? "")}`;
}

export function telUrl(phone: string): string {
  return `tel:${phone.replace(/[^+\d]/g, "")}`;
}
