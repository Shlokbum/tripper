# Tripper — product definition

**Date:** 2026-09-21 · **Status:** approved scope; built and used on the trip.
Still the source of truth for scope. Where the build went another way, the
record is elsewhere:

- **Offline** keeps edits made without signal, not just reads ([ADR 0004](decisions/0004-offline-edits.md)).
- **Upload and AI extraction** were dropped from v1; every stay is typed in by
  hand ([onboarding decisions, round 3](discussions/2026-09-21-onboarding-decisions.md)).
  So the app has no Claude integration, and share-to-save and search are unbuilt.
- **The Now screen** sketch below gave way to one screen per day, a poster per
  place ([design direction](discussions/2026-09-22-now-screen-design.md), the
  [design system](../design/system/project/README.md)).
- **The map of saves** came in from Next ([ADR 0005](decisions/0005-map-of-saves.md)),
  and **cash** from Cut (below, and [ADR 0006](decisions/0006-cash.md)).
**First trip:** Thailand, 25 Sep – 4 Oct 2026, 4 travellers, 6 stays

---

## Product thesis

Every travel product on the market optimizes for **plan-time** — the desktop
session where you decide what to do. Almost nothing optimizes for **use-time** —
the moment you are standing at a pier, an airport, or an unfamiliar street with
one hand free, patchy signal, and a question that needs answering in five seconds.
Tripper is a phone-first trip workspace built entirely for use-time: it holds
every stay, transit leg, booking, document and saved place for a trip, and
resolves them against *where you are right now*.

## Target user

Primarily: a traveller on a multi-stop trip with several stays, several transit
legs, bookings scattered across vendors, and saved places scattered across
Instagram, WhatsApp and Maps. Secondarily and concretely: Shlok, on a 9-night,
6-stay, 8-leg Thailand trip with three companions.

## Problem

Trip information is fragmented across Gmail, WhatsApp, Instagram saves, Google
Maps pins, OTA apps, PDFs and screenshots. Retrieval is slowest exactly when it
matters most — in transit, under stress, sometimes offline. The cost of a failed
lookup is real: a missed ferry, a wrong taxi, an unreadable address.

## Existing alternatives and why they fall short

| Tool | Solves | Fails |
| --- | --- | --- |
| Wanderlog | places, itinerary, map | goes quiet once the trip starts |
| TripIt | email → timeline | confirmed bookings only; parser fails on small vendors |
| Tripsy | documents, offline | iOS only |
| Plotline / Triply | reel → map pin | stops at the pin; no bookings or documents |
| Google Maps | navigation, search | no trip context, no notes, no documents |
| Gmail / WhatsApp | storage by accident | search is the retrieval model |

**Every individual piece is solved by someone. The combination is solved by
nobody.** Weak moat for a business; correct reason to build a personal tool.

## Differentiation

1. **Stay-anchored, not day-anchored.** Retrieval resolves against where you're
   sleeping tonight, not against a calendar slot.
2. **Transit is first-class.** This itinerary has 8 legs and they are the riskiest
   part of the trip. Every competitor models transit as just another booking.
3. **Offline reads are a correctness requirement**, not a premium feature.
4. **AI at write-time, not read-time.** Structure on capture; plain fast UI on
   retrieval. A chatbot at a pier is worse than a screen already showing the answer.

## Core workflow — the killer loop

```
Capture cheaply  →  Structure automatically  →  Retrieve in context  →  Act
   (share/paste)      (AI extraction)            ("Now" screen)        (Maps/Grab/QR)
```

The load-bearing step is **capture cheaply**. Every personal travel tool dies
there: if saving takes more than five seconds you stop, and an empty tool is
worthless on day one.

---

## Information architecture

### The central idea: a trip is an ordered sequence of segments

```
Trip
 └── Segment[]  (ordered, non-overlapping, covers the whole trip)
      ├── Stay     — you are somewhere: dates, geo, address EN + TH, confirmation
      └── Transit  — you are moving: mode, from → to, times, confirmation

 "Now"  = the segment containing the current timestamp
 "Next" = the following segment
```

Everything else hangs off that spine:

```
Trip
 ├── Traveller[]        — name, passport doc, contact
 ├── Segment[]          — Stay | Transit  (the spine)
 ├── Place[]            — saved place → area, category, visited, source, why
 ├── Booking[]          — vendor, confirmation, cost, datetime → linked to a Segment
 ├── Document[]         — file/QR/PDF → linked to a Booking, Segment or Traveller
 └── InfoCard[]         — logistics: a deep link OR a short digest
```

### Why segments rather than days

A day-based model breaks on this trip: 28 Sep is a single eight-hour travel day
spanning two islands, and 30 Sep contains a ferry, a flight and a road transfer.
Days answer "what is scheduled"; segments answer **"where am I and what's next"** —
which is the actual question.

### Places attach to areas, not days

A Place belongs to an **area** (Bangkok, Koh Phangan) and is surfaced by proximity
to the current Stay. This preserves the spontaneity requirement — nothing is
assigned to a date — while still making saved places findable at the right moment.

---

## Core screens

| # | Screen | Answers | Jobs |
| --- | --- | --- | --- |
| 1 | **Now** (home) | Where am I staying, what's next, what do I need today | J1, J2, J5 |
| 2 | **Timeline** | The whole trip as segments, tap for detail | J5 |
| 3 | **Places** | Map + list, filter by area / category / visited | J3, J6, J7 |
| 4 | **Documents** | Every file by type and traveller, offline | J2 |
| 5 | **Add** | Share target + paste + Maps search | capture |
| 6 | **Money** | Spend so far, by person and category | J8 |
| 7 | **Trip setup** | Onboarding: travellers, dates, stays, legs | setup |

### The Now screen in detail — the product in one screen

```
┌────────────────────────────────┐
│  Tonight · Koh Phangan         │
│  Sunset Hill Resort            │
│  123 หมู่ 5 ต.บ้านใต้           │  ← Thai script, [copy]
│  [ Maps ]  [ Grab ]  [ Call ]  │
│  Conf: HW-8817234   [docs]     │
├────────────────────────────────┤
│  Next · tomorrow 09:00         │
│  Ferry → Donsak, 2h30          │
│  ⚠ not booked                  │
├────────────────────────────────┤
│  Near you                      │
│  7-Eleven 200m · ATM 350m      │
├────────────────────────────────┤
│  Saved nearby (4)              │
│  ☐ Fisherman's · restaurant    │
│  ☑ Zen Beach · viewpoint       │
└────────────────────────────────┘
```

---

## Core user journeys

| # | Journey | Trigger | Ideal behaviour | Failure case |
| --- | --- | --- | --- | --- |
| 1 | Booked a hotel, add it | confirmation email | paste/forward → extracted into a Stay, docs attached | wrong dates silently → **show source, keep editable** |
| 2 | Found a place on Instagram | watching a reel | share → app → AI extracts name/category/area → saved with the reel link as "why" | no location in the reel → fall back to Maps search |
| 3 | Got a booking PDF | email arrives | share/upload → extracted → linked to segment, cached offline | unparseable → store the file anyway, flag for review |
| 4 | At the airport | landing | Now screen already shows stay, address, transfer, docs | offline → must work from cache |
| 5 | In Bangkok, deciding | free afternoon | Places filtered to current area, unvisited first, clustered | empty list → the capture loop failed weeks ago |
| 6 | Need hotel booking info | check-in | Now → conf number + docs, 2 taps | — |
| 7 | How do I get there | any transit | segment detail → mode, times, deep link to Maps/Grab | — |
| 8 | Find something saved | recall | search across places, bookings, docs | can't remember the name → **search "why" text too** |

---

## Scope

Scope confirmed by the owner on 2026-09-21.

### Core — the first version
- **A · Setup & onboarding** — create trip, travellers, build the segment chain,
  paste-to-fill from a booking email or PDF
- **B · Now layer** — Now screen, next segment, today's documents, timeline, offline
- **C · Places** — Maps search, categories, "why I saved this", visited, near-me
- **D · Bookings & documents** — booking vault, document vault, QR quick-show,
  gap detection on unbooked legs
- **G · Retrieval** — search across places, bookings, documents and "why" text

### Next — after the trip
- **E · Know before you go** — readiness checklist, deep-link shortcuts, decision cards
- **C6–C8** — share-to-save capture, walkable clusters, map view
- **G2** — ask-your-trip natural language

### Cut, then narrowed back in
- **F · Money** — the owner already uses a dedicated bill-splitting app, and
  four-way splitting is exactly what those apps are for, so it stays cut. The
  Thailand trip found the gap that app leaves: **cash**, which nobody
  remembered. Tripper now captures cash and hands Splitwise one entry per payer
  (ADR 0006). Splitting, settling, cards, budgets and charts stay out.

### Explicit non-goals
In-app booking · itinerary optimization · a recommendation engine · social
features · beating Google Maps at navigation or search · a general AI travel agent


## Data model

```ts
Trip        { id, name, country, startDate, endDate, baseCurrency, travellerIds }
Traveller   { id, tripId, name, isOwner, passportDocId? }

Segment     { id, tripId, kind: 'stay'|'transit', startsAt, endsAt, order }
Stay        extends Segment {
              name, area, addressLocal, addressLatin, lat, lng,
              placeId?, checkIn, checkOut, bookingId?, phone?
            }
Transit     extends Segment {
              mode: 'flight'|'ferry'|'van'|'train'|'taxi',
              fromName, toName, fromLat/Lng, toLat/Lng,
              departAt, arriveAt, bookingId?, isBooked: boolean
            }

Place       { id, tripId, name, category, area, lat, lng, placeId?,
              source: 'instagram'|'whatsapp'|'maps'|'manual', sourceUrl?,
              why (free text), visited: boolean, visitedAt?, nearStayId? }

Booking     { id, tripId, type, vendor, confirmationCode, bookedAt,
              cost, currency, segmentId?, documentIds[] }

Document    { id, tripId, kind: 'pdf'|'image'|'qr',
              title, storagePath, travellerId?, bookingId?, segmentId?,
              cachedOffline: boolean }


InfoCard    { id, tripId, title, kind: 'link'|'digest', body?, deepLink? }
```

**Key relationships:** `Segment` is the spine — `Booking`, `Document` and `Place`
all optionally point at one. `Document` can belong to a Traveller instead (passports).
`Place.nearStayId` is derived, not entered.

**Modelling notes**
- `addressLocal` (Thai script) and `addressLatin` are **separate fields**, both
  required for a Stay. This is the single most-used field on the whole trip.
- `Transit.isBooked` exists because on this trip most legs are not booked, and
  surfacing that is a genuine safety feature.
- `Place.why` is free text and is **searchable** — it is the field that makes a
  save from six weeks ago meaningful.

---

## Technical architecture

| Layer | Choice | Why |
| --- | --- | --- |
| App | **Next.js (App Router) + TypeScript**, installable PWA | Android Chrome target; share_target works here and nowhere else |
| Hosting | **Vercel** | zero-config for Next, instant deploys |
| Data | **Supabase** (Postgres + Auth + Storage) | one dependency covers DB, auth and files |
| Offline | Service worker precache + **IndexedDB mirror** | **offline reads, online writes** — read at a pier, write at a hotel |
| Places | Google Places **Autocomplete with session tokens**; store `place_id` + coords once | never re-fetch Details; Text Search is ~$32/1k |
| Navigation | **Deep links out** to Google Maps and Grab | don't rebuild what Maps does better, and it's free |
| AI | **Claude API** — extraction at write-time only | structuring on capture, not answering at read-time |

### Decisions that matter

- **Offline reads, online writes.** Full bidirectional sync is a multi-week problem
  and is not worth it. You read at piers and write at hotels.
- **Deep links over embedded maps.** One tap to Maps is better UX *and* removes
  the largest recurring API cost.
- **Documents in Supabase Storage** with row-level security, signed URLs, and
  service-worker caching. Passports belong to a Traveller, not to the Trip — four
  people share a trip, not each other's passports.

### Build order

Sequenced so value lands first. If anything slips, it slips from the end.

| Day | Build | Cumulative state |
| --- | --- | --- |
| **22 Sep** | Schema, Supabase, seed the real trip, Now screen, Timeline | **Already useful** — addresses and next legs in your pocket |
| **23 Sep** | Documents (upload, offline cache), Places (Maps search, category, visited) | **Trip-ready** — this is the line that matters |
| **24 Sep** | Share-target capture, AI extraction, clustering, money, readiness card | Everything above is gravy |
| **After** | Onboarding, auth, multi-user, NL search | Turns it from a tool into a product |

**Onboarding is built last on purpose.** Not descoped — sequenced. It's the one
screen used exactly once, by one person, whose data we already have. Building it
before the screens used fifty times a day would be the wrong order regardless of
the deadline.

---

## Risks

| Risk | Severity | Mitigation |
| --- | :-: | --- |
| **Four days, full scope** | **High** | Strict build order above; the 23rd is the line that matters |
| **Offline fails at a pier** | **High** | Precache everything on wifi; test in airplane mode before flying |
| **AI extracts a wrong confirmation number** | **High** | Always show source, always editable, never present generated as stored |
| **Empty on day one** | **High** | Seed real data on day 1; 15 reels entered by hand beats a capture pipe that ships on the 24th |
| **Places API cost** | Medium | Session tokens, cache `place_id` + coords, deep-link for everything else |
| **Passport documents** | Medium | RLS scoped to traveller, signed URLs, no public bucket |
| **iOS later** | Low | Share target won't work there; not a problem until it is |
| **Trip logistics** (unbooked ferries, 30 Sep timing) | **High** | Not a software risk. Book the ferries. |
