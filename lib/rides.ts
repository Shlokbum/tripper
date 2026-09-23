// Getting to a place: what sits behind the one Map button.
//
// Google Maps is the certainty — an https maps link is claimed by the app on
// Android, so it opens there and not in a browser tab. The ride apps are not:
// neither Grab nor Bolt publishes its deep-link format, so each is ONE line
// below, deliberately easy to correct once it's been tried on a real phone in
// the country it's for. Everything else here is shaped so that a wrong guess
// costs an app opening on its own home screen, never a dead end.

import { mapsUrl } from "./maps";

/** Somewhere you're going. A stay, a saved place — the same three facts. */
export interface Destination {
  name: string;
  lat?: number;
  lng?: number;
  placeId?: string;
  /** The written address, for the driver and for the clipboard. */
  address?: string;
}

export interface RideApp {
  key: "grab" | "bolt";
  label: string;
  /** Android package, which is the part we can be certain of. */
  pkg: string;
  url(d: Destination): string;
}

/** The Maps link, from a Destination rather than a stay's field names. */
export function mapsHref(d: Destination): string {
  return mapsUrl({ hotelName: d.name, hotelPlaceId: d.placeId, lat: d.lat, lng: d.lng });
}

/**
 * An Android intent URL: open this app if it's installed, otherwise go to
 * `fallback`. Chrome parses the `#Intent;…;end` tail rather than sending it.
 *
 * This is the only construction that can't dead-end, which is the whole reason
 * for it. A button that lands on a blank page at a pier is worse than no button.
 */
function intentUrl(scheme: string, path: string, pkg: string, fallback: string): string {
  return `intent://${path}#Intent;scheme=${scheme};package=${pkg}` +
         `;S.browser_fallback_url=${encodeURIComponent(fallback)};end`;
}

const play = (pkg: string) => `https://play.google.com/store/apps/details?id=${pkg}`;

const GRAB_PKG = "com.grabtaxi.passenger";
const BOLT_PKG = "ee.mtakso.client";

export const GRAB: RideApp = {
  key: "grab",
  label: "Grab",
  pkg: GRAB_PKG,
  // Unverified: Grab's booking deep link isn't documented. Worst case the app
  // opens without the destination filled in.
  url: (d) => intentUrl("grab",
    `open?screenType=BOOKING&dropOffLatitude=${d.lat}&dropOffLongitude=${d.lng}` +
    `&dropOffAddress=${encodeURIComponent(d.address || d.name)}` +
    `&dropOffKeywords=${encodeURIComponent(d.name)}`,
    GRAB_PKG, play(GRAB_PKG)),
};

export const BOLT: RideApp = {
  key: "bolt",
  label: "Bolt",
  pkg: BOLT_PKG,
  // Unverified, and less certain than Grab's. Tried from India on 23 Sep 2026:
  // the app opened but sat on the current location, because Bolt resolves its
  // service area before it will take a destination and doesn't operate there —
  // so that test can't say whether the destination was dropped or never reached.
  // Retest in Bangkok. If it still doesn't prefill, the scheme is the first
  // suspect: Bolt shipped as Taxify, the package still says so, and Bolt's own
  // Play Store link declares the app's deep-link scheme as `taxify:`, not
  // `bolt:`. Their https links open the app too (bolt.eu is App-Linked to the
  // package), but no path on it is documented to carry a destination.
  url: (d) => intentUrl("bolt",
    `action/setPickupAndDestination?destination_lat=${d.lat}&destination_lng=${d.lng}` +
    `&destination_name=${encodeURIComponent(d.name)}`,
    BOLT_PKG, play(BOLT_PKG)),
};

/**
 * Who actually operates where. Uber left South-East Asia to Grab in 2018 and
 * Rapido is India only, so offering either in Thailand would be a lie.
 */
const BY_COUNTRY: Record<string, RideApp[]> = {
  TH: [GRAB, BOLT],
  MY: [GRAB], SG: [GRAB], ID: [GRAB], VN: [GRAB], PH: [GRAB], KH: [GRAB], MM: [GRAB],
};

/** The ride apps worth showing in a country. Somewhere unknown gets none. */
export function ridesFor(countryCode?: string): RideApp[] {
  return BY_COUNTRY[(countryCode ?? "").trim().toUpperCase()] ?? [];
}

/**
 * A ride needs coordinates — a name is enough for Maps to search but not for a
 * car to drive to. A place saved as an idea gets Maps alone, which is honest.
 */
export function canRide(d: Destination): boolean {
  return d.lat != null && d.lng != null;
}
