# Tripper

A project built around a trip. Still in the shaping phase — what exactly we're
building is being worked out in [`docs/brief.md`](docs/brief.md).

## Status

**Phase: building.** Onboarding is implemented and runs. Everything else is
still in `docs/`.

## Repo layout

| Path | What lives here |
| --- | --- |
| `docs/brief.md` | What we're building and why. The single source of truth for scope. |
| `docs/discussions/` | Raw notes from working sessions, dated. Messy on purpose. |
| `docs/decisions/` | Architecture Decision Records — one file per real decision. |
| `CLAUDE.md` | Context for Claude Code so sessions stay consistent. |
| `app/` | Next.js app. `setup/` is onboarding. |
| `lib/` | Chain logic, dates, storage. All framework-free and testable. |
| `supabase/migrations/` | Schema. Run in the Supabase SQL editor. |

## Running it

```bash
npm install
npm run dev
```

Opens on http://localhost:3000. **It works with no configuration at all** — with
no keys set it stores your trip in the browser and the hotel field is plain text.

### Connecting Supabase

1. Create a project at supabase.com (free tier; Singapore is the closest region).
2. Run `supabase/migrations/0001_init.sql` in the SQL editor.
3. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

The badge in the top bar changes from `THIS DEVICE` to `SYNCED` once it connects.

### Connecting hotel search

Set `GOOGLE_PLACES_API_KEY` (Places API enabled; Google requires a billing
account even inside the free tier). The hotel field then autocompletes and
stores coordinates plus the address in **both** Latin and Thai script.

**Server-side only — never prefix it with `NEXT_PUBLIC_`.** See `.env.example`.

## Conventions

- Branch off `main`, open a PR, keep `main` deployable once there's something to deploy.
- Discussion notes are named `YYYY-MM-DD-topic.md`.
- Decisions that are hard to reverse get an ADR in `docs/decisions/`.
- Anything with booking references, passport numbers, or home addresses goes in
  `private/` (gitignored) — not in the repo.
