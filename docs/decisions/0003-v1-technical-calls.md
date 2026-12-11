# 0003. Four technical calls for v1

- **Date:** 2026-09-21
- **Status:** accepted; decision 1 (read-only offline) superseded by [0004](0004-offline-edits.md)

## Context

Four decisions were flagged in the feature brief as blocking UI work, because
each one adds or removes whole screens. The trip starts 25 September, so they
need settling now rather than discovered mid-build.

## Decisions

### 1. Offline: read-only offline, writes require signal

> Superseded by [0004](0004-offline-edits.md): edits made offline are kept and
> sent later, and the app opens from the phone before the server answers.

Everything readable with no connection — stays, addresses, confirmations,
documents, places. Writes (adding a place, ticking visited) need signal.

Full bidirectional sync with conflict resolution is a multi-week problem and
solves a case that barely occurs: you *read* at piers and airports, you *write*
at hotels. Read-only offline is a service worker and an IndexedDB mirror.

### 2. Auth: single account for v1

One account — the owner's. The other three travellers exist as **records**, not
as users. No invites, no sharing, no permissions, no roles.

This removes an entire surface area (invite flow, accept flow, permission model,
per-user document scoping) from a three-day build, and it resolves the passport
privacy question by making it moot: the only passports in the system are the
owner's own. Real multi-user is a post-trip feature and the schema already
supports it — `Traveller` is a separate entity from the account.

### 3. Place coordinates: Google Places Autocomplete with session tokens

Type-ahead search, store `place_id` plus latitude and longitude once, never
re-fetch Details. Deep-link to Google Maps for everything else — navigation,
reviews, photos, opening hours.

Manual pin-dropping is free but is poor UX on a phone and produces coordinates
too rough for proximity sorting, which is the feature that makes places useful.
At this volume — a few hundred lookups across the trip — metered autocomplete
sits inside the free tier.

### 4. Documents: hosted storage with row-level security

Supabase Storage, RLS scoped to the owner, signed URLs, service worker cache for
offline reads. Not a public bucket, ever.

On-device-only storage is more private but loses every document when the browser
clears its cache — an unacceptable failure mode for a boarding pass. Decision 2
already removed the sharp edge here, since only the owner's own documents are
stored.

## Consequences

- No login screen beyond a single magic-link sign-in; no invite or sharing UI.
- The Now screen and document vault work offline; adding a place does not.
- Places are accurate enough for proximity sorting and walkable clustering later.
- Documents survive a cache clear and are available offline once cached.
- Multi-user, sharing and on-device encryption all remain possible later; none of
  these decisions closes that door.

## Alternatives considered

- **Full offline sync.** Correct long term, unbuildable in three days.
- **Accounts for all four travellers.** The right product answer, and it costs a
  day of build for a feature the other three will not use during this trip.
- **Manual pin-drops.** Free, but breaks proximity sorting.
- **On-device-only documents.** Most private, but a cache clear loses a boarding pass.
