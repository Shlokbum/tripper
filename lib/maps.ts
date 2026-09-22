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

export function telUrl(phone: string): string {
  return `tel:${phone.replace(/[^+\d]/g, "")}`;
}

/**
 * A WhatsApp chat with the number, which opens the app directly on a phone.
 *
 * wa.me wants the full international number as bare digits. Places gives
 * "+66 84 071 5171"; a host may write "084 071 5171" or "0066…", so a local
 * number starting with 0 gets the trip country's calling code.
 */
export function whatsappUrl(phone: string, countryCallingCode = "66"): string | undefined {
  const trimmed = phone.trim();
  let digits = trimmed.replace(/\D/g, "");
  if (!digits) return undefined;
  if (trimmed.startsWith("+")) {
    // already international
  } else if (digits.startsWith("00")) {
    digits = digits.slice(2);
  } else if (digits.startsWith("0")) {
    digits = countryCallingCode + digits.slice(1);
  }
  return digits.length >= 8 ? `https://wa.me/${digits}` : undefined;
}
