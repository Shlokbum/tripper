# 2026-12-11 — A guest demo: options and a recommendation

**Status:** built and live at https://tripper-demo.vercel.app (2026-12-12): option A, seeded from a scrubbed copy of the real trip. See [the decision](#decided-2026-12-11) at the end.

## The goal

An interviewer opens Tripper from a CV, tries it on their phone in under two
minutes, and never signs up. Two things must hold:

1. **No real trip data is reachable, by any path.** It isn't enough for the
   screens to hide it.
2. **It stays free.** That means Supabase's free plan, Vercel Hobby and Google's
   free monthly allowance, with no new paid service.

## What exists today

- The live app (`tripper-sandy.vercel.app`) needs a magic-link sign-in. Row
  security scopes every table to `auth.uid() = user_id`, and storage to a folder
  named after the user's id.
- `NEXT_PUBLIC_STORAGE=local` already runs the whole app on browser storage, with
  no sign-in and no database. It's a build-time switch (`lib/supabase.ts`).
- `video/capture.mjs` (not yet committed) seeds a full demo trip into that local
  mode for the launch video. It covers the real route with made-up travellers,
  fake references, placeholder documents, saves with opening hours, and cash.
- In local mode, `signedIn()` lets every request through, so **the Places routes
  are open**. Any local-mode deployment must not hold the Places key.
- Map loads are capped by the app at one a session and 50 a day **per browser**
  (`lib/map.ts`, in localStorage). The Maps key is public, and its referrer list
  is what actually limits it.

## Options

### A. A separate demo deployment on browser storage (recommended)

A second Vercel project from the same repo, at a fixed address such as
`tripper-demo.vercel.app`, built with `NEXT_PUBLIC_STORAGE=local` and **no
Supabase variables at all**. On first open it seeds the demo trip into the
browser, with a slim "Demo — nothing here is real · Reset" bar.

- **Isolation and row security:** the strongest of all the options. The demo's
  code has no Supabase URL or key, so it can't reach the real database even
  with a bug. Row security isn't involved at all.
- **Reset:** each visitor gets their own copy, in their own browser. "Reset"
  re-seeds it. Nothing is shared, so there's nothing to clean up or moderate.
- **Cost:** free. It adds a second Hobby project. The Places key is left off, so
  hotel search falls back to plain text and new saves are added "as a name".
  The seeded saves already carry their hours. The Maps key gets one more allowed
  address. Map loads stay under the per-browser cap and Google's free monthly
  allowance.
- **Effort:** about a day.
  - Move the seed from `video/capture.mjs` into `lib/demo.ts`, shared by the demo
    and the video.
  - Add a seed-on-first-open step and the demo bar.
  - Namespace the demo's storage keys, so it can never mix with a real offline
    copy on the same phone.
  - Set up the Vercel project and add the address to the Maps key.
  - Add a live check that the demo's scripts hold no Supabase URL.
- **What it doesn't show:** sign-in, sync across devices and live hotel search.
  The case study and the video cover those.

### B. A read-only guest account

A real Supabase user owns a demo trip. A "Try demo" button signs in as that user.

- **Row security:** the guest's id needs new policies that allow `select` and
  deny every write on trips, segments, saved places, documents, cash and storage.
  Today's policies are `for all`, so each needs splitting.
- **Reset:** none needed, since nothing can change.
- **Cost:** free. But the guest is a signed-in user, so **the Places routes open
  to anyone who clicks**. That needs a guest check in `serverAuth.ts`.
- **Effort:** about two days. The guest's credentials must stay on the server,
  behind a route that signs in. And every edit control needs a read-only state,
  or the save-failure banner fires on every tap.
- **Weakness:** a read-only demo can't log cash or tick a place, and those are
  the moments that sell it. It also shares the production database with the
  owner's real trip, separated only by policies.

### C. A shared writable demo account, reset daily

Like B, but writable, with a scheduled job that restores the demo trip each night.

- **Row security:** the existing policies work unchanged. The reset needs a
  `security definer` function run with the service key from a scheduled job.
- **Reset:** a GitHub Actions schedule (free) calls a server route that runs the
  function.
- **Cost:** free. But every demo edit is recorded by the history triggers, so
  the history table grows by whatever visitors do.
- **Effort:** about two days.
- **Weakness:** visitors see each other's edits until the reset. One person
  renaming the trip to something rude is what the next interviewer sees. The
  Places routes are exposed, as in B.

### D. A private copy per visitor (Supabase anonymous sign-in)

Each visitor gets an anonymous Supabase user, and a function copies the demo
trip to them.

- **Row security:** works as is, because each visitor owns their copy.
  Anonymous sign-ins have to be switched on, which is a project-wide setting.
- **Reset:** a scheduled job deletes anonymous users older than a day, along
  with their rows and files.
- **Cost:** free within the plan's limits, but every visit adds rows, auth users
  and history to the production database. The Places routes need an
  `is_anonymous` check.
- **Effort:** two to three days.
- **Weakness:** the most moving parts, all in production, for a demo.

## Comparison

| | Real data reachable? | Visitors see each other? | Reset | Places key exposed? | Effort |
| --- | --- | --- | --- | --- | --- |
| **A. Demo deployment, browser storage** | No: no database credentials at all | No | Per visitor, one tap | No (key not set) | ~1 day |
| B. Read-only guest | Only if a policy is wrong | Read-only | Not needed | Yes, unless guarded | ~2 days |
| C. Shared writable, daily reset | Only if a policy is wrong | Yes, until reset | Nightly job | Yes, unless guarded | ~2 days |
| D. Anonymous copy per visitor | Only if a policy is wrong | No | Nightly cleanup | Yes, unless guarded | 2–3 days |

## Recommendation

**A.** It's the only option where "never sees my real trip" holds by
construction rather than by policy, and it's the cheapest to build and run. It
reuses the local mode and the demo trip that already exist. The trade-off, no
live hotel search or sync in the demo, is acceptable for a two-minute look.

**Before building it, decide:**

- the demo's address;
- whether the website's "Try it" link should point at the demo or at the live
  app's sign-in;
- whether `video/` is committed first, since the seed moves out of it.

## Decided 2026-12-11

**Option A, with the real trip instead of a made-up one.** The demo is a
cleaned copy of the Thailand trip, frozen into the code. It is never a view
into the owner's account: the demo deployment has no database credentials, so
nothing a visitor does can reach the real trip or its documents. There is no
guest login and no one-click login, because a login would sit next to the
passports.

**What the demo shows, from the real trip:** the destinations and their order,
the dates (shifted, below), every stay and its hotel, every transit leg with
its carrier, flight or service number and times, and the saved places with
their notes, categories, opening hours and ticks.

**What it never shows:**

| Real data | In the demo |
| --- | --- |
| Documents: passports, tickets, bookings, files | Grey placeholders marked "DEMO", drawn in the browser, so show mode still works |
| Booking references, PNRs, confirmation codes, manage-booking links | Left out |
| Seats | Left out: they pair a name with a place |
| Phone numbers: a stay's, an operator's | Left out: a villa's number can be its host's own |
| The friends' names | Made-up names (Rishabh, Rohan, Kabir); the owner's own name stays |
| Cash entries | Sample spends: real amounts and who paid for whom are personal |
| Stay notes, hop notes, save notes | Kept only after the owner reads each one |

**How the data gets there.** The owner runs one read-only query in the
Supabase SQL editor (`scripts/demo-export.sql`). It selects only the columns
above: no documents, cash, booking references, seats, phones or names leave
the database. The result is saved to `private/demo-export.json`, which is
gitignored. `node scripts/demo-trip.mjs` turns it into `lib/demoTrip.json`,
and the owner reviews that file line by line before it is committed. `scripts/demo-stations.mjs` then looks up each save's nearest station once,
with the real Places key, and stores it in the same file, so the demo's map
shows stations without ever spending the key itself.

The owner's review edits (a host's name and number taken out of the
villa's directions, two save notes reworded) are made in `lib/demoTrip.json`
itself. Running the export again overwrites them, so a new export means a new
review; a test fails if a phone number appears anywhere in the file.

**Dates.** The trip ended on 4 October, and a demo that opens on "trip's over"
shows nothing. The seed shifts every date so the visitor opens on the first
full Bangkok day, whatever day they visit. A copy left in a browser re-seeds
the next day, so it never drifts out of the trip.

**Storage.** A separate deployment is a separate origin, and browsers keep
each origin's storage apart, so the demo's copy can never mix with a real
trip on the same phone. No key namespacing is needed.

**The demo build switch** is `NEXT_PUBLIC_DEMO=1`. It forces browser storage
whatever else is set, closes the Places routes outright (so a Places key set
there by mistake is never spent), seeds the trip and shows the demo bar.
