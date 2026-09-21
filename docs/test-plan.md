# Test plan

**Last run:** 2026-09-22 · 97 unit + 29 live + 40 end-to-end, all passing.

## How to run

```bash
npm test          # unit suite (fast, no network)
npm run test:tz   # the same suite under five timezones
npm run test:live # hits Supabase, Google Places and the deployed app
```

End-to-end runs in a browser against `NEXT_PUBLIC_STORAGE=local npx next dev`,
which skips sign-in so the flow can be driven without credentials.

---

## Why these tests exist

Four bugs reached this app before the suite did, and each one was silent:

| Bug | Why it was invisible | Covered by |
| --- | --- | --- |
| `toISOString()` shifting every date back a day east of Greenwich | The app looked fine in UTC | `test:tz` across five zones |
| Hotel search never calling its API | The API itself worked when tested directly | end-to-end, not endpoint tests |
| Transit never written to Supabase | The load path read it, so it looked right until you opened another device | live column checks + round-trip |
| Delete-then-insert wiping a trip on a failed write | Only fires when a write fails | save-order design, surfaced errors |
| Legacy `legFills` crashing on load | Every test started from an empty store | `tests/legacy.test.ts` |

The pattern: **every one passed a test of its parts.** So the suite deliberately
tests the seams — the UI calling the API, the data surviving a round trip, the
same logic under a different clock.

---

## 1. Date arithmetic — 16 tests

Calendar dates, not instants. This is where the worst bug lived.

- Advancing a day never returns the same date (400 consecutive days checked)
- Month, year and leap-year boundaries
- Backwards arithmetic; add-then-subtract round-trips
- `daysBetween` agrees with `addDays` over 1–365 day spans
- Weekday names verified against the real calendar
- Day labels: one day for a single night, a span for several
- Formatting of dates and ranges
- Night counts never negative
- DST transitions in March and October
- The full Thailand trip: 9 nights, no repeated dates, lands on 4 Oct

**Run under UTC, Asia/Kolkata, Asia/Bangkok, Pacific/Auckland, America/Los_Angeles
and Pacific/Kiritimati** (UTC+14, the extreme case).

## 2. Chain logic — 33 tests

- **Sorting:** orders by arrival regardless of input order; never mutates input
- **Leg derivation:** a leg between different places, none between same-place
  stays, none for 0–1 stays, correct from shuffled input, stable keys
- **Unset counting:** all legs when empty, excludes legs with a mode, still
  counts a hop that exists but has no mode chosen
- **Summaries:** empty, single booked, single unbooked, chained modes, mixed
  booking reported as "partly booked", blank hops ignored
- **Validation:** clean chain reports nothing; unplaced nights at start and end;
  overlapping stays; nights with nowhere to sleep mid-trip; a stay past the
  return date; singular/plural wording
- **Defaults:** first stay defaults to the trip start, later ones to the previous
  departure; departure always forced after arrival; valid dates left alone

## 3. Data written by older versions — 11 tests

Added after a crash on load: a leg used to be one `{ mode, isBooked }` object and
is now a list of hops, so the multi-hop change made the app call a list method on
an object. Anyone who had already used the app hit it immediately.

The rest of the suite missed it because **every other test starts from an empty
store.** Clean-slate tests cannot catch a migration bug.

- A legacy object becomes a one-hop list, keeping mode and booked state
- Current-shape lists pass through untouched
- Legacy entries with no mode are dropped
- Hops missing an id get one; missing `isBooked` becomes `false`, not `undefined`
- Junk of every kind — null, strings, arrays of nonsense — yields an empty result
- Loading a legacy trip does not throw, and `unsetLegCount` (the exact call that
  crashed) runs against it
- Transport the user had already entered is preserved, not discarded
- Stays stored as a non-list recover to an empty list
- `deriveLegs` treats a malformed leg as empty rather than throwing

## 4. Now — 15 tests

What is happening right now, resolved in the trip's timezone rather than the
device's — you plan from India and use it in Thailand.

- Today is read in the trip's zone: 21:00 UTC on the 24th is already the 25th
  in Bangkok, and still the 24th in UTC and Los Angeles
- An unknown timezone falls back to the device date rather than throwing
- Counts down before departure; reports the trip over afterwards
- A settled night shows where you sleep and no crossing
- **A travel day shows both** — the crossing and tonight's bed, because both are
  true and both are wanted
- Arrival day counts as a travel day
- The last day has a flight but no bed
- Copes with no trip, and with a trip that has no stays yet
- Never offers a leg that has already happened

## 5. Storage — 13 tests

- Full round-trip loses no field, including the Thai address the UI no longer shows
- Notes and hop details survive
- Empty state when nothing stored
- **Corrupt JSON returns empty rather than throwing**
- Partial records get their missing keys filled
- Blocked storage (private mode, quota) never throws
- Returns empty server-side where there is no `window`
- Ids unique across 2,000 generations

## 6. Live infrastructure — 23 checks

**Supabase**
- `trips` and `segments` exist; all 36 columns present across both
- RLS hides other users' rows from an anonymous key — returns empty, not an error
- RLS rejects an anonymous insert

**Places, on local and deployed**
- Key configured; real hotel searches return results with ids and names
- A one-character query returns nothing instead of erroring
- Details returns coordinates **and an address containing actual Thai characters**
- A bogus place id fails without crashing; a missing id returns 400

**Deployment**
- App responds; manifest is valid and installable; served over HTTPS

**Security**
- **No Google API key appears in the page HTML or any JS chunk** (10 files scanned)

## 7. End-to-end — 34 checks

Driven through the real UI at 375×812.

- **Setup:** welcome screen, local-mode notice, Continue blocked while invalid,
  return-before-arrival rejected with an explanation, same-day return rejected
- **The real itinerary:** all six stays in order, five legs derived
  automatically, every night accounted for, unbooked legs reported, weekdays
  shown, multi-night stays showing day spans
- **Editing:** tap to edit, hotel and confirmation shown on the chain, note marker
- **The hard leg** (Koh Phi Phi → Pattaya): three hops on one leg, ferry fields
  using pier language, flight fields using airline language, summary reading
  "Ferry → Flight → Van · partly booked"
- **Deleting:** stay removed, its leg removed, the gap it filled reported again
- **Persistence:** everything restored after a full page reload
- **Legacy data:** a trip saved in the pre-hop format loads, keeps its transport,
  and is rewritten in the current shape
- **Layout:** no horizontal scroll at 375px; buttons meet a 44px thumb target
- **Accessibility:** every field has an associated label

---

## Not yet covered

Honest gaps, in rough order of risk:

1. **The Supabase store round-trip.** Unit tests cover the local store; the
   Supabase mapping is exercised only by using the app. Needs a test account.
2. **The save-failure banner.** Wired and type-checked, but no test forces a
   live write failure to watch it appear.
3. **Magic-link sign-in.** Cannot be automated without an inbox.
4. **Offline behaviour.** Nothing is built yet, so nothing to test.
5. **Concurrent edits from two devices.** Last write wins; no test for it.
