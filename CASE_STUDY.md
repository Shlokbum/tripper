# Tripper: a case study

**A phone-first trip app for use-time: the moment you're at a pier needing one
fact, not the desk session where you plan.**

**[Try it on your phone →](https://tripper-demo.vercel.app)** the real
Thailand trip, with private details removed. No sign-up.

[▶ 36-second video](https://shlokbum.com/projects/tripper) ·
[Live app](https://tripper-sandy.vercel.app) (sign-in required) ·
[Product definition](docs/product-definition.md) ·
[All docs](docs/README.md) ·
[Developer README](README.md)

[![Tripper demo: your saves on a map, what's open and what's walkable](docs/images/demo-poster.jpg)](https://shlokbum.com/projects/tripper)

## The problem

Every travel app is built for **plan-time**: the desk session where you decide
what to do. Almost nothing is built for **use-time**: the moment you're at a
pier or an airport with one hand free, patchy signal and a question that needs
an answer in five seconds.

Our trip details were spread across Gmail, WhatsApp, Instagram saves, Maps pins
and PDFs. Finding anything was slowest exactly when it mattered. The
[research](docs/research/2026-09-21-market-and-problem-research.md) found every
piece already solved by someone, and the combination by nobody.

## Real usage

**4 friends, 9 nights, 6 stays, 8 transit legs:** Thailand, 25 Sep – 4 Oct 2026.

- Shaped and built in the four days before we left: from the first commit on
  21 Sep to trip-ready on 24 Sep.
- I used it on my phone. The other three got lists through the group's WhatsApp.
- After the trip, I ran a [post-trip interview](docs/discussions/2026-10-07-post-trip-interview.md)
  and read the app's own change log.

What earned its place:

- **At the check-in desk:** passports, return tickets and the first night's
  booking for all four, in one place. "It helped a lot there."
- **In Bangkok:** the map of saved places decided where we went. "I can't tell
  you how much it helped."
- **Offline:** "Even offline, everything worked as expected."

Where it had no job: the travel-heavy first five days. Plans were known, stays
were short and cabs were everywhere. The interview records that as a finding,
not as a gap to fill.

## Key features

<p align="center"><img src="docs/images/tour.gif" width="260" alt="A tour of Tripper: day screens, a stay, the map of saves, tickets and documents, and cash"></p>

<table>
<tr>
<td width="25%"><img src="docs/images/today.jpg" alt="Day screen"><br><b>One screen per day.</b> Opens on today, in the trip's timezone. Each place has its own poster.</td>
<td width="25%"><img src="docs/images/go.jpg" alt="Go sheet"><br><b>One tap to get there.</b> Google Maps, Bolt or Grab, with the destination passed along.</td>
<td width="25%"><img src="docs/images/saves.jpg" alt="Saved places"><br><b>Saves, held against a place.</b> Never against a date. Each shows today's opening hours on the place's own clock.</td>
<td width="25%"><img src="docs/images/map-card.jpg" alt="Map card"><br><b>The map of saves.</b> How far each save is from you, whether you can walk it, the closest other save and the nearest station.</td>
</tr>
<tr>
<td><img src="docs/images/tickets.jpg" alt="Tickets and docs"><br><b>Tickets &amp; docs.</b> Every hop's times at a glance, then every document by when you'll need it.</td>
<td><img src="docs/images/show-mode.jpg" alt="Show mode"><br><b>Show mode.</b> Pages through passports and bookings for the person across the counter.</td>
<td><img src="docs/images/cash-log.jpg" alt="Logging cash"><br><b>Cash, logged at the foot of any day.</b> How much, what, who paid and who for.</td>
<td><img src="docs/images/cash-splitwise.jpg" alt="Splitwise hand-off"><br><b>Handed to Splitwise.</b> One entry per payer, with shares that always add up.</td>
</tr>
</table>

Also: a no-meat card in Thai, sharing a list to WhatsApp, and offline edits that
are sent when signal comes back. All screenshots use a demo trip, with made-up
references and placeholder documents.

## How I ran this as a product

| Artifact | What it shows |
| --- | --- |
| [Market and problem research](docs/research/2026-09-21-market-and-problem-research.md) | Testing the idea before building: most of it already shipped elsewhere, and retrieval at use-time is the gap |
| [Interview, round 1](docs/discussions/2026-09-21-interview-round-1.md) | Finding the core job: "reduce back-and-forth, not plan my day" |
| [Feature brief](docs/feature-brief.html) (superseded) | The first framing: plan-time against use-time, on one page |
| [Product definition](docs/product-definition.md) | Thesis, a competitor table, scope cut into core, next and cut, explicit non-goals, and a build order with onboarding last on purpose |
| [Onboarding decisions](docs/discussions/2026-09-21-onboarding-decisions.md) | Cutting AI extraction from v1, because a wrong booking reference is worse than typing one |
| [Decision records (ADRs)](docs/decisions/) | Six hard-to-reverse calls, each with the alternatives that lost. [0004](docs/decisions/0004-offline-edits.md) reverses part of [0003](docs/decisions/0003-v1-technical-calls.md) once building showed what it hadn't known |
| [Design system](design/system/project/README.md) | Rules every screen follows, such as "missing is not wrong": no warning colours for details not yet added |
| [Test plan](docs/test-plan.md) | Testing the seams, not the parts: every bug that shipped had passed a test of its pieces |
| [Post-trip interview](docs/discussions/2026-10-07-post-trip-interview.md) | Asking about what happened, not for a wishlist, plus a list of what the evidence says **not** to build |
| [Post-trip plan](docs/discussions/2026-10-07-post-trip-plan.md) | Every item traced to something on the trip, phased and costed. Phases 0–4 shipped |

**Five calls I'd point to:**

1. **Segments, not days** ([ADR 0002](docs/decisions/0002-stay-anchored-segment-spine.md)).
   One day was a single eight-hour journey across two islands. A day-based
   model can't express it. "Where am I, and what's next" can.
2. **No AI in v1.** Extraction was designed, then cut. That removed a whole
   class of silently wrong data, and it meant v1 needed no model at all.
3. **Money cut, then narrowed back in** ([ADR 0006](docs/decisions/0006-cash.md)).
   Splitwise handled cards fine. The trip showed the real gap was *capturing
   cash*, so only that came back.
4. **Link out, with one exception** ([ADR 0005](docs/decisions/0005-map-of-saves.md)).
   Maps and the ride apps do navigation. The one map Tripper draws is your
   saves, capped by the app so it stays inside Google's free allowance.
5. **What not to build.** Boarding passes, an ETA, 7-Eleven finder and photos
   were all asked about. The evidence said other tools already covered them.

**Quality:**

- 363 unit tests in 22 files, run under six timezones, plus live checks against
  Supabase, Google Places and the deployed app.
- Every bug that reached the app became a written rule in [CLAUDE.md](CLAUDE.md).
- Two days before the trip, a mis-tap deleted a real stay. It was recovered.
  The same day, delete moved away from Cancel and started asking first, and the
  database started keeping its own history of every change.

## Tech stack and architecture

**Next.js 15** (App Router, TypeScript) as an installable PWA · **Supabase**
(Postgres, Auth, Storage, row-level security) · **Vercel** · **Google Places**
(server-side only) and the **Maps JavaScript API** · **vitest** and **PGlite**.
Built with **Claude Code**.

```mermaid
flowchart LR
  Phone["Phone (installed PWA)<br/>service worker + the trip's copy on the phone"]
  API["Vercel: Next.js<br/>/api/places/* (signed in)"]
  DB[("Supabase<br/>Postgres + RLS + history triggers<br/>Storage for documents")]
  G["Google Places (server key)"]
  M["Google Maps JS (public key, capped)"]
  Phone <-->|"reads and writes, scoped to the user"| DB
  Phone --> API --> G
  Phone --> M
```

- **Offline first.** The app opens from the copy on the phone at once and never
  waits on the network. An edit made without signal is sent when signal comes
  back ([ADR 0004](docs/decisions/0004-offline-edits.md)).
- **Safe saves.** Writes upsert, then prune; they never delete and re-insert.
  A failed read throws rather than coming back empty, so a dropped connection
  can't look like "no trip".
- **Keys stay put.** The Places key stays on the server, and every Places route
  needs a signed-in user. The Maps key is public by design, so it's locked by
  its site restriction and an in-app cap.
- **History.** Triggers record every change and delete in a history table that
  the app's own key can't read or write. Any row, or a whole trip at a moment in
  time, can be restored.

## Status and what's next

**In use.** The Thailand trip is done. Everything the post-trip interview found
has shipped except a second trip, which waits for a date.
A [demo](https://tripper-demo.vercel.app) runs the real trip with its private
details removed ([how](docs/discussions/2026-12-11-guest-demo-plan.md)).

Next:

- **Making it work for a second trip** without rebuilding anything trip-specific.
- **Two checks still open:** the Thai on the no-meat card needs a native
  speaker, and Grab's deep link hasn't been tried on a real phone (Bolt's has).

## Run it

```bash
npm install
NEXT_PUBLIC_STORAGE=local npm run dev   # no account, no database: runs on browser storage
npm test                                # unit suite
```

Then open http://localhost:3000. Connecting Supabase and Google is covered in
the [developer README](README.md).

---

© 2026 Shlok Bum. All rights reserved.
