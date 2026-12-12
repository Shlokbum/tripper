# Test plan

**Last run:** 2026-12-12 · 363 unit tests in 22 files, all passing under six
timezones; type-check clean · live checks: 26 pass, 0 fail, 24 skipped (the
signed-in Places checks need a test user in `.env.local`, and the local ones a
server on port 3000 — see below).

## How to run

```bash
npm test          # unit suite (fast, no network)
npm run test:tz   # the same suite under five more timezones
npm run test:live # hits Supabase, Google Places and the deployed app
```

Screens are checked in a browser against `NEXT_PUBLIC_STORAGE=local npx next dev
-p 3000` (the `tripper-local-maps` launch config): no sign-in, the Places routes
open, and port 3000 is one the Maps key allows. Seed a trip into
`tripper.state.v1` and saves into `tripper.saves.v1` in localStorage.

---

## Why these tests exist

Every bug that reached this app passed a test of its parts:

| Bug | Why it was invisible | Covered by |
| --- | --- | --- |
| `toISOString()` shifting every date back a day east of Greenwich | The app looked fine in UTC | `test:tz` |
| Hotel search never calling its API | The API worked when tested directly | browser checks, not endpoint tests |
| Transit never written to Supabase | The load path read it, so it looked right on one device | live column checks + round trips |
| Delete-then-insert wiping a trip on a failed write | Only fires when a write fails | upsert-then-prune, `store-network` |
| Legacy `legFills` crashing on load | Every test started from an empty store | `legacy` |
| A failed read loading a trip with no stays | Read failures came back empty | `store-network` |

So the suite tests the seams: the UI calling the API, data surviving a round
trip through every store and the phone's copy, the same logic under another
clock, and migrations run for real in Postgres.

---

## Unit suite — 363 tests

| File | Tests | What it holds |
| --- | ---: | --- |
| `dates` | 16 | Calendar-date arithmetic; never `toISOString()` |
| `now` | 15 | Today, tonight and the next leg, in the trip's timezone |
| `chain` | 42 | Stays sorted, legs derived, gaps and overlaps reported |
| `days` | 29 | The trip as days: a day belongs to where you sleep; a leg with more than one hop is headed by its hops |
| `legacy` | 11 | Data older versions wrote, brought up to date on load |
| `hop` | 13 | The ticket screen's logic |
| `docs` | 19 | Which document belongs where; the desk assembles, never copies; show mode's order |
| `store` | 30 | The local store round-trips every field, saves and cash included, survives blocked storage |
| `store-network` | 9 | A failed read throws; it never comes back empty |
| `offline` | 18 | The phone's copy, opening from it, unsaved edits and unsent cash kept |
| `history` | 14 | Migration 0010 in PGlite: every change recorded, restorable, sealed from the app |
| `enrich` | 10 | Filling stays and saves from their Google listing, empty fields only |
| `hours` | 26 | Opening hours: today's line on the place's clock, overnight bars, 24-hour places, Google's shape, migration 0012 in Postgres |
| `saves` | 9 | Saves grouped, summarised, filtered |
| `categories` | 11 | Six categories; the old eight read as the new |
| `map` | 15 | Distances, walking time to 2 km, the closest save, the map style and its daily cap |
| `maps` | 7 | Google Maps links |
| `rides` | 11 | Ride apps per country, intent links that can't dead-end |
| `share` | 18 | A list or a save as one WhatsApp message |
| `cash` | 21 | Shares to the satang that always add up, one batch per payer, the day in the trip's timezone, renames, migration 0013 in Postgres |
| `foodCard` | 3 | The no-meat card: Thai with English, only where there's one |
| `demo` | 16 | The demo trip opens mid-trip on any date, carries no booking refs, phones (not even inside a note), seats or names, its export script scrubs and drops orphans, and the demo build never reaches Supabase or spends the Places key. Its first-visit guide never shows outside the demo, stays closed once closed and comes back on Reset; home is named as its flights name it, and no save carries a raw Google listing |

**Timezones:** `test:tz` runs the suite under UTC, Asia/Kolkata, Asia/Bangkok,
Pacific/Auckland and America/Los_Angeles, on top of the machine's own.

---

## Live checks — 50

**Supabase:** every table has every column the app writes; row security hides and refuses another user's
rows.

**Places, on local (port 3000) and deployed:**
- Autocomplete, details and station **refuse anyone not signed in** (401).
- Signed in as the test user: searches return real results, including a villa
  Google doesn't call lodging; coordinate bias keeps results near the place;
  details returns both scripts and an international phone number; a saved
  place comes back with its opening hours and nothing a hotel needs; bad and
  missing ids are handled.

**Deployment and security:** the app responds, installs, is served over HTTPS,
and no Google key but the public Maps key appears in the page or its scripts.

### The test user

The Places checks sign in as an account named in `.env.local`
(`TRIPPER_TEST_EMAIL`, `TRIPPER_TEST_PASSWORD`, never committed). Without one
they're skipped, not failed. Create it in Supabase → Authentication → Users,
with a password, and give it nothing else.

---

## Not yet covered

In rough order of risk:

1. **The Supabase store round trip.** The local store and the phone's copy are
   tested; the Supabase mapping is exercised by using the app, and by the
   history and hours tests running the real schema in PGlite.
2. **The save-failure banner.** Wired and type-checked; no test forces a live
   write failure to watch it appear.
3. **Magic-link sign-in.** Can't be automated without an inbox.
4. **Two devices editing at once.** The phone's version wins (ADR 0004).
