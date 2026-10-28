# 2026-10-07 — Plan from the post-trip interview

What to build from [the post-trip interview](2026-10-07-post-trip-interview.md),
in what order, and what each piece costs. Every item traces to something that
happened on the trip; nothing here comes from a wishlist.

**Status:** Phases 0 and 1 released on 2026-10-08. Phases 2, 3 and 4 built the
same day. "A second trip" waits for a date.

**Decided on 2026-10-08:** the next trip has no date, so "a second trip" waits.
For cash, logging what you paid plus what friends tell you is enough; friends
need no way in of their own. The food card leaves out meat, fish and seafood,
and fish sauce, oyster sauce and shrimp paste; eggs and dairy are fine. The Bolt/Grab reorder was dropped: not needed. A visual version with the screens is
in [2026-10-07-post-trip-plan.html](2026-10-07-post-trip-plan.html). Each phase gets its design-system
previews first and a go-ahead before code, as usual.

## The shape of it

| Phase | What | Gap | Migration | Google cost | Size |
|---|---|---|---|---|---|
| 0 | Housekeeping: lock the Places routes, notes and test plan up to date. Nothing on screen changes | — | none | none | S |
| 1 | The map, for choosing: opening hours, distance from you and between saves, quieter ticks | 2, 3, 5 | 0012 | ~1 Enterprise call per save, inside the free 1,000/month | M |
| 2 | Tickets & docs in one tab, and a show mode for the desk | 4 | none | none | M |
| 3 | Cash: capture in seconds, hand Splitwise one entry | 1 | 0013 | none | L |
| 4 | A "no meat" card to show at restaurants | 6 | none | none | S |
| — | Friends see the map | 7 | deferred, see below | | |
| — | **Before the next trip:** a second trip without losing Thailand | not from the interview | maybe | none | M |

Recommended order: 0 → 1 → 2 → 3 → 4. Phase 3 matters most, but it is the only
phase with open product questions, so its design runs alongside 1 and 2 and its
code waits for your answers. If the next trip is close, the **next-trip item**
comes before everything except 0.

---

## Phase 0 — Housekeeping

No design step; small, mechanical, one commit each.

1. **Commit the interview and this plan.**
2. **Record that Bolt's link works.** Comments only: Grab and Bolt keep their
   order (the owner doesn't want it changed). The Bolt comment in `lib/rides.ts`
   records the Bangkok test (destination filled in) and drops the Taxify
   speculation; Grab's stays marked a guess, since it was never tried from the
   app. CLAUDE.md's deep-link rule says Bolt is verified, Grab is not.
3. **Lock `/api/places/autocomplete` and `/details` behind `signedIn`**, as
   `/station` already is. ADR 0005 left this open because `tests/live.mjs` calls
   them without an account. Phase 1 leans harder on `details`, an Enterprise
   call, so an open URL anyone could hammer matters more. SaveForm and Setup
   switch to `placesPost`. The live checks either sign in as a test user (with
   a password in `.env.local`, never committed) or assert 401 without a session,
   with the signed-in path checked in the browser. I'd sign in, so the live suite
   keeps proving Places answers.
4. **Refresh `docs/test-plan.md`.** Its counts predate saves, the map and sharing.
5. **Working on `main`.** CLAUDE.md says to revisit this once the trip isn't
   imminent. My recommendation is to keep pushing to `main`. There's one user, a
   broken deploy between trips costs nothing, and preview deployments would get
   tangled up in two things: the Maps key's site restriction and Supabase's
   sign-in redirect list. The wording changes to say why, instead of "while the
   trip is imminent".

---

## Phase 1 — The map, for choosing

The Bangkok map is what earned its place. This phase gives it the three inputs
you went to Google Maps for: when, how far from here, and what's next to what.
It comes in three commits, each shippable alone.

### 1a. Opening hours on every save (gap 2)

**What you'd see.** One line, in the trip's timezone, on the map card and under
the save's name in the list:

- `Open · closes 17:00`
- `Closed · opens 18:00`
- `Opens Tue 09:00`
- `Closed today`
- `Open 24 hours`

No hours from Google means no line. That follows the design system's rule that
missing is not wrong, so there's no "Hours unknown" and no red for closed or
closing soon. The day's line is enough; the full week is one tap away on the map
card.

**Not covered: last entry and last slot.** Google doesn't know the go-kart's
last slot is before 10. That belongs in the save's note, which is what the note
is for. The plan doesn't pretend otherwise.

**How it works**

- **New column.** Migration **0012** adds `hours jsonb` to `saved_places`:
  Google's `regularOpeningHours.periods`, stored compactly. The history trigger
  already covers the table.
- **Fetching on save.** A save made from Google asks the details route for hours.
  It's one English request with the mask
  `id,displayName,formattedAddress,location,regularOpeningHours`. Today a save
  makes two requests, English and Thai, and throws the Thai address away, so
  this **halves the cost of every save** and adds hours.
- **Backfill.** Per CLAUDE.md, a new field needs a backfill. On load, saves with
  a `placeId` and no hours are fetched once, empty fields only, the way
  `lib/enrich.ts` fills stays.
- **Normalise on load.** Garbled or old-shaped hours are treated as none.
- **The maths** goes in a new pure `lib/hours.ts` and covers:
  - overnight periods (opens 18:00, closes 02:00);
  - places open all day;
  - Google's day numbering (Sunday is 0);
  - "now" in the trip's timezone, never the phone's.

  It runs under `npm run test:tz`.

**Cost.** `regularOpeningHours` is a Place Details **Enterprise** field, the
same tier the hotel phone number already uses. The free allowance is 1,000 a
month. A trip's saves (about 40 on this one) plus their one-off backfill is about
40–80 calls. Hours are fetched once per save, not refreshed. Google Maps, one tap
away, stays the authority on a holiday closure.

**Tests at the seams**
- The save path writes hours and the load path reads them.
- The offline copy keeps them.
- The backfill never overwrites.
- A save typed as a name (no `placeId`) never calls Google.

### 1b. Distance from you, and between saves (gap 3)

**What you'd see on the map card**
- Once you've tapped locate: `1.2 km from you · about 20 min walk`. Until then
  it's from the hotel, as now.
- A second line: `Closest save · Wat Pho · 600 m`. Tapping it moves to that pin.
  It counts only saves still **to go** that the chips are showing.
- **Walkable** uses your own threshold: up to 2 km shows walking minutes. Beyond
  that it shows the distance alone, and the card's Map button already offers the
  ride.

**How it works.** Straight-line distance, the way the card already measures,
times 1.3 for streets, at 80 m a minute, rounded to 5 minutes and labelled
"about". There's no Routes API call: free, instant, works without signal. Where
you are still appears only when you ask (the design system's rule), and is
remembered for the session once you have. New pure functions `walkMinutes` and
`closestOther` go in `lib/map.ts`, with tests in `tests/map.test.ts`.

**Considered, not proposed:** distances on the list rows and sorting the list by
distance. The choosing happened on the map, and "Tripper never ranks" is a rule
worth keeping until there's evidence against it.

### 1c. A quieter map as you go (gap 5)

**What you'd see.** A place you've been shrinks to a small tick: no label at any
zoom, drawn beneath the places still to go. It's still tappable, and the card
still offers "Not yet". The ticks still add up ("completed, completed,
completed") without crowding what's left. There's no hide toggle; you liked
seeing them.

**How it works.** `.tp-pin.been` in `design/system/build.py` (size, no label,
z-order). The list doesn't change: Been there is already stepped back there.

**Design step for Phase 1:** update the SavedScreen map preview and the map
section of `design/system/project/README.md` (hours line, "from you", "closest
save", small ticks) and show them before the code.

---

## Phase 2 — Tickets & docs, and showing them at the desk (gap 4)

### 2a. One tab for everything you show someone

**What you'd see.** The third tab, renamed **Tickets & docs** (close to your own
"ticket documents"). Top to bottom:

1. **Tickets, unchanged and first:** every hop with details, by leg, with its
   times and PNR showing, exactly as the tab shows them now. Tapping one opens
   its ticket screen, as now. The owner values seeing flight times at a glance,
   so nothing here moves behind an extra tap.
2. **At the desk:** passports, the return ticket, the first night's booking. It's
   renamed from "At immigration" because the Bangalore check-in counter asked
   for exactly the same set as Thai immigration did.
3. **For the road:** visa, insurance, licence, anything else. The Phase 4 food
   card would live here too.
4. **Stays:** each booking.

**What goes away**
- The separate Documents screen. Its "Travel" list duplicated the tickets.
- The Documents row on the Trip tab, so documents have one home and one door.

Nothing about storage or which document belongs to what changes; `lib/docs.ts`
already assembles all of this.

**Design system first.** The tab bar spec ("Now · Trip · Tickets"), the Tickets
and Documents READMEs, and a new preview of the merged tab. One check before
building: "Tickets & docs" has to fit a third of a 360 px screen at the tab
font. It should, at about 105 px.

### 2b. Show mode

**What you'd see.** **Show all** on the At the desk group opens the first
document full screen, with `1 of 10 · Passport · Shlok` at the top and a large
**Next: Passport · Friend 2 →** at the bottom. The agent can page through without
handing the phone back. Swipe works too.
- The screen stays on, as the viewer already does.
- **Remove** is hidden in show mode. A stranger paging through your passports
  should never be one tap from deleting one.

**The reliability fix inside it.** Files are kept on the phone only *once
they've been opened*. A passport you uploaded at home and never reopened would
need signal at the desk. When the tab opens with signal, it quietly fetches every
desk file not yet on the phone. About ten files of up to 10 MB each fit easily
in the phone's cache.

**How it works**
- DocViewer takes an optional sequence and index.
- `docCache` gains a "fetch these if missing" step.
- No new data and no migration.

---

## Phase 3 — Cash (gap 1)

### Why this is in scope now

The product definition cut **Money** because "four-way splitting is exactly what
those apps are for". The trip agreed: cards went into Splitwise and splitting was
never the problem. **Capture** was. Cash went unrecorded, and Splitwise's free
plan caps how many expenses can be added a day (four, by recent reports; you
remembered three), so entries were batched by hand days later.

So the job is narrow:

> **Tripper captures cash in two seconds, works out each person's share, and
> hands Splitwise one entry.**

That needs an ADR (0006) and a change to the product definition's Money line.

### What you'd see

- **On every day screen of the trip**, at the foot of the sheet: `Cash today ·
  ฿1,240 · 6 spends` with a **+**. Before the first spend, it's a quiet prompt,
  never a warning.
- **The + opens a small sheet**, with the number keypad up straight away:
  - **Amount**, in baht. The currency comes from the trip's country.
  - **What**, optional. One-tap recents: Food, Drinks, Taxi, Entry.
  - **Paid by**, defaulting to you.
  - **For**, defaulting to everyone. Tap a name to drop them, for "sometimes I
    paid for just two".

  Save. The time is stamped automatically.
- **Tapping the row** opens the cash list, by day. Each entry can be edited.
  Deleting asks first and names what goes.
- **Add to Splitwise** takes everything not yet entered and gives you **one
  expense per payer**, for example:

  ```
  Cash · 26–28 Sep · paid by Shlok     ฿2,800
  Shlok ฿880 · Friend 2 ฿720 · Friend 3 ฿600 · Friend 4 ฿600
  ```

  You add it in Splitwise as "split by exact amounts", which the free plan
  allows. It costs one of your daily entries instead of five.
  - **Copy** puts the itemised list on the clipboard for Splitwise's notes.
  - **Open Splitwise** opens the app, with the Play Store as the fallback.
  - **Done** marks those spends as entered, so the next batch starts clean.
- **Share** sends the same summary to the group's WhatsApp, so friends see what
  was logged. It reuses the existing share button.

### How it works

- **Data.** Migration **0013**, a new `cash` table. RLS is own rows, and it gets
  the history triggers, per the rule that every table holding trip data has
  them. Columns:

  | Column | Holds |
  |---|---|
  | `id`, `trip_id`, `user_id` | the usual keys |
  | `amount numeric`, `currency` | the spend |
  | `what` | optional label |
  | `paid_by` | a traveller name |
  | `for_whom text[]` | null means everyone |
  | `at timestamptz` | when it was spent |
  | `entered_at timestamptz` | when it went into Splitwise |
  | `created_at` | when it was logged |

- **Offline is the main case**, not an edge case: the Full Moon Party, the
  islands. Cash joins the phone copy and the "send when signal returns" save of
  ADR 0004: a small list, upserted whole, then pruned. It never deletes and then
  re-inserts.
- **The maths** goes in a pure `lib/cash.ts`:
  - shares to the satang;
  - the remainder goes to the payer, so the shares always add up exactly.
    Splitwise refuses an unequal split that doesn't.
  - batching by payer;
  - entered spends left out;
  - day assignment in the trip's timezone.
- **Names are the join, so renaming is a seam.** Shares need the trip's named
  travellers, which already exist. Renaming one must carry their spends with it,
  the same lesson as saves hanging off a place name. That gets its own test.

**Not building**
- Card spends (Splitwise has them).
- Budgets, charts or categories beyond "what".
- Currency conversion (a Splitwise Pro feature in any case).
- Settling up.
- The Splitwise API: it's OAuth, server-side tokens and unknown limits, all to
  save typing four numbers.

### Questions only you can answer, before design

1. **Friends' cash.** On the trip each of you logged your own. Is it enough that
   you log what you paid, plus whatever a friend tells you ("paid by Friend 2")? Or
   would it only work if they could add their own? Letting them in means a link
   anyone holding it can write to, which is a bigger, riskier build.
2. **Entry point.** The foot of each day screen (my recommendation, since the
   day is how you'd batch), or somewhere you can reach from any screen?

---

## Phase 4 — The "no meat" card (gap 6)

**What you'd see.** In For the road: **Food: no meat**. It opens full screen,
like a document: large Thai text, English beneath, screen kept awake. You turn
the phone round to the cook. Reading labels stays with Google Translate's camera,
which already handles it.

**How it works**
- The text lives in code, per country, Thailand first. It shows on trips to a
  country that has one.
- There's no setting while you're the only user; it becomes one if anyone else
  uses Tripper.
- This sits within the links-over-content rule: it's a short, stable fact about
  you, not curated destination content.

**Before it ships**
- **The wording gets checked**, by back-translation at least and ideally by a
  Thai speaker. A wrong card is worse than none.
- **You confirm what "no meat" covers.** Thai food often hides fish sauce, oyster
  sauce and shrimp paste even in "vegetarian" dishes. Eggs? Dairy?

---

## Deferred, with reasons

- **Friends see the map (gap 7).** Only a public page could show it: a link
  anyone holding it can open, carrying your notes, with every friend's map load
  counted against your key's free 10,000. The evidence is thin: friends opened
  the links "sometimes" and nobody asked for a map. Revisit if they do.
- **Not to build, on the evidence.**
  - Boarding passes in the app.
  - An ETA.
  - 7-Eleven inside the app. The existing links cost nothing and stay; nothing
    more goes in.
  - Photos.
- **Still on the earlier list.**
  - Backup export (there's an open task for it).
  - Search across saves.
  - Sharing into Tripper from Maps (share target).

## Before the next trip (not from the interview)

**Tripper holds one trip.** `load()` reads the most recent trip, and there's no
way to start another from the app. Onboarding only runs when there's none. The
database is already fine with several trips per account.

The next trip needs **New trip**, which starts fresh and keeps Thailand readable
under **Past trips**. It must never be a reset: `clear()` deletes every trip.
Single-trip was a deliberate v1 decision, so this gets a short design and an ADR
of its own.

**When is the next trip?** That decides whether this jumps the queue.
