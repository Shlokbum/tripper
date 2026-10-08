# 0005. A map of a place's saves, on Google, capped by the app

- **Date:** 2026-09-24
- **Status:** accepted

## Context

A place like Bangkok collects dozens of saves, and a list can't answer the
questions you have while planning or walking: what's near what, what's near
me, how far from the hotel, and can I get there by metro. The design system
said "link out; don't rebuild", but Google Maps can't show *your* saves with
*your* notes. The only way to see them together is a map inside the app.

Two options were drawn: an open map (OpenStreetMap tiles, free, no key, could
be kept offline) and Google's. The open map would have needed the metro drawn
in from OpenStreetMap data, city by city. Offline turned out not to matter: with
no signal you can't book a car either, and fixing that comes first.

## Decision

- **Google's map, quietened.** JSON styles, no map ID: shops, restaurants and
  hotels off, landmark icons off (names stay), Tripper's colours. The
  TransitLayer draws every rail line in the operator's colours, in any city
  Google has transit for, with nothing to maintain.
- **Pins are HTML** (`OverlayView` + React portals), so they're the design
  system's own components rather than Google markers.
- **The nearest station comes from Places Nearby Search**, one lookup per save,
  kept on the phone. The route requires a signed-in user.
- **Search stays in Google Maps.** 7-Eleven, ATM and Pharmacy are links that
  open Maps searching near you.
- **The app caps its own spending.** Google's quota console won't let this
  project cap map loads ("Adjustable: No"). So: one map per app session, reused
  across every mount; no more than 50 a day per phone (`lib/map.ts`); the key
  restricted to this site and to the Maps JavaScript API; a budget alert on the
  billing account. Free usage is 10,000 map loads and 5,000 nearby searches a
  month.

## Consequences

- No map without signal. The list is the record; the map is a view of it.
- Thai script appears under some place names. Google shows both scripts in
  Thailand and styling can't turn it off.
- A save typed as a name has no coordinates and no pin; the map counts them.
- The key is public by design (`NEXT_PUBLIC_`). Its restrictions are what
  protect it, so they must stay in place.
- The two older Places routes (hotel search, hotel details) answered without
  sign-in at first, because `tests/live.mjs` called them without an account.
  Since Oct 2026 every Places route needs sign-in; the live tests sign in as a
  test user named in `.env.local`, and skip the Places checks without one.

## Alternatives considered

- **Open map with the metro drawn from OpenStreetMap.** Free and could work
  offline; more to build, and the look depends on third-party tiles.
- **Search inside the app.** Places Text Search would put results on our map,
  but Google Maps already does this better and for free.
