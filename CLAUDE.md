# Tripper — context for Claude Code

## What this is

A phone-first trip workspace, built for **use-time** rather than plan-time: the
moment you're standing at a pier needing one fact, not the desk session where you
decide what to do. First trip is Thailand, 25 Sep – 4 Oct 2026.

`docs/product-definition.md` is the source of truth for scope.

## Status

Onboarding and a first Now screen are built and deployed. A redesign of Now —
one screen per day, a poster per place — is specified in the design system and
not yet built.

## Design system

**`design/system/project/README.md` governs every screen.** Read it before
touching UI. Tokens are in `tokens.json`, component rules in
`components/*/README.md`. Browsable at
https://claude.ai/artifact/9dPuhrPLP5oHezivzcDGBZ.

The short version: one screen per day, opening on today in the trip's timezone;
a day belongs to where you sleep; every place has one scene
(`scenes.json`) and keeps it on every day; the poster is the place and the sheet is the
facts; missing is not wrong, so no "not booked" and no warning colours for
absent details; link out to Maps rather than rebuilding it.

New screens follow the system, or the system changes first.

## Stack

Next.js 15 (App Router) + TypeScript · Supabase (Postgres + Auth) · Vercel ·
Google Places (server-side only) · vitest.

Decisions are recorded as ADRs in `docs/decisions/` — read 0002 (the segment
spine) and 0003 (offline, auth, places, documents) before changing the model.

## Repo layout

- `app/` — Next.js. `setup/Setup.tsx` is the whole onboarding flow.
- `lib/` — framework-free logic: `chain.ts`, `dates.ts`, `store.ts`, `auth.ts`.
- `tests/` — vitest unit suites plus `live.mjs` for real infrastructure.
- `supabase/migrations/` — run these by hand in the Supabase SQL editor.
- `design/system/` — the design system: brand book, tokens, components.
- `docs/` — brief, product definition, ADRs, discussion notes, test plan.

## Running it

```bash
npm run dev                          # needs .env.local
NEXT_PUBLIC_STORAGE=local npm run dev  # no database, no sign-in
npm test          # unit
npm run test:tz   # unit, across six timezones
npm run test:live # Supabase, Places, the deployed app
```

## Rules that came from real bugs

Each of these cost us something. Don't relearn them.

- **Never `toISOString()` for a calendar date.** It converts to UTC, so east of
  Greenwich every date shifts back a day. `lib/dates.ts` is the only place date
  maths belongs, and the suite runs under six timezones to keep it honest.
- **Never delete-then-insert when saving.** Upsert, then prune. A failed insert
  after a successful delete loses the whole trip.
- **Never let a save fail silently.** The top bar reports it.
- **Never trust the shape of stored data.** Older versions wrote different
  shapes; normalise on load. `normalizeLegFills` is the pattern.
- **Test the seams, not the parts.** Every bug that reached this app passed a
  test of its pieces — the API worked while the UI never called it, the load path
  read data the save path never wrote. Clean-slate tests cannot catch a migration
  bug.
- **Don't over-filter a search.** Restricting Places to `lodging` hid real
  guesthouses. Missing the hotel someone is staying in beats showing a café.
- **Extraction proposes, the user confirms.** Anything a model isn't sure of stays
  blank and labelled, never guessed.

## Working agreements

- Migrations are applied by hand. When you add one, say so plainly in the reply —
  the app will fail to save until it's run.
- Pushing to `main` deploys to Vercel automatically. That's the review loop:
  push, then check the live URL. We work directly on `main` deliberately while
  the trip is imminent; revisit once it isn't.
- Never commit booking references, passport numbers, home addresses or API keys.
  `.env.local` and `private/` are gitignored.
- The repo is **private**. Ask before making it public or adding collaborators.
