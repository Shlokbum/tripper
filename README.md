# Tripper

A phone-first trip app for use-time: the moment you're at a pier needing one
fact, not the desk session where you plan. Built for, and used on, a 9-night
Thailand trip with four friends.

> **Here to see the product, not to run the code?** Start with the
> **[case study](CASE_STUDY.md)**: the problem, how it was used, the features,
> and how it was run as a product. It's a two-minute read.
>
> **[Try the demo](https://tripper-demo.vercel.app)**: the real trip, private
> details removed, on any phone, with no sign-up.

## Status

**In use.** Built and deployed: day screens, the trip, tickets and documents
with a show mode, saved places on a map with opening hours, cash for Splitwise,
a no-meat card in Thai, and offline. See [the docs index](docs/README.md) for
everything decided along the way.

## Repo layout

| Path | What lives here |
| --- | --- |
| `CASE_STUDY.md` | The product story, for readers rather than contributors. |
| `docs/` | Product definition, research, ADRs, discussion notes and the test plan. [Index](docs/README.md). |
| `design/system/` | The design system every screen follows. `build.py` generates `app/design.css` and `components/Icons.tsx`. |
| `app/` | Next.js App Router. `setup/Setup.tsx` is the app shell; `api/` holds the Places routes and the keep-alive. |
| `components/` | The screens. |
| `lib/` | Framework-free logic (dates, the trip as days, saves, map, cash, offline), all unit-tested. |
| `supabase/migrations/` | The schema, run in order in the Supabase SQL editor. |
| `tests/` | vitest suites, plus `live.mjs` for real infrastructure. |
| `CLAUDE.md` | Context and rules for Claude Code, most of them learned from real bugs. |

## Running it

```bash
npm install
NEXT_PUBLIC_STORAGE=local npm run dev
```

Opens on http://localhost:3000 with no account and no database: the trip lives
in browser storage. With no keys set at all, the app also falls back to browser
storage, and the hotel field is plain text.

The demo build is the same app with the Thailand trip already in it:

```bash
NEXT_PUBLIC_DEMO=1 npm run dev
```

It runs on browser storage whatever keys are set, never spends the Places key,
and opens mid-trip on today's date. The trip is `lib/demoTrip.json`, made from
the real one by `scripts/demo-export.sql` and `scripts/demo-trip.mjs`; see
[the demo plan](docs/discussions/2026-12-11-guest-demo-plan.md).

```bash
npm test          # unit suite
npm run test:tz   # the same suite under five more timezones
npm run test:live # Supabase, Google Places and the deployed app
```

### Connecting Supabase

1. Create a project at supabase.com (the free tier is enough).
2. Run every file in `supabase/migrations/` in order, in the SQL editor.
3. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

Sign-in is by magic link. Row-level security scopes every row and every file to
the signed-in user.

### Connecting Google

- **`GOOGLE_PLACES_API_KEY`:** server-side only, so never prefix it with
  `NEXT_PUBLIC_`. With it, hotel and place search autocomplete. A stay
  brings its address in Latin and local script, plus its phone number; a saved
  place brings its opening hours. Every Places route needs a
  signed-in user.
- **`NEXT_PUBLIC_GOOGLE_MAPS_KEY`:** a browser key, public by design. Restrict
  it to your site's addresses and the Maps JavaScript API. Without it, there's
  no map of saves.

See `.env.example`.

## Conventions

- Pushing to `main` deploys to Vercel.
- Discussion notes are named `YYYY-MM-DD-topic.md`; a hard-to-reverse call
  gets an ADR in `docs/decisions/`.
- Booking references, passport numbers, home addresses and keys never go in the
  repo. `.env.local` and `private/` are gitignored.

## Licence

© 2026 Shlok Bum. All rights reserved. Not licensed for reuse.
