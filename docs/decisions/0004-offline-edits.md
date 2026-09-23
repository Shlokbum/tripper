# 0004. Offline: open from the phone, and keep edits made without signal

- **Date:** 2026-09-23
- **Status:** accepted — supersedes decision 1 of [0003](0003-v1-technical-calls.md)

## Context

0003 settled on read-only offline: everything readable without signal, every
write needing it. Building it showed two things 0003 didn't know.

First, writes were cheaper than feared. A trip save is already the whole trip,
upserted and pruned, so "sync" is just trying the same save again later.
Saved places are a list small enough to upsert whole. There is one account on
one phone, so there's nothing to merge.

Second, the wait is the failure. Supabase's session lasts an hour, and renewing
it without signal retries for up to 30 seconds. An app that waits for the
server before showing the trip shows a spinner at the immigration desk.

## Decision

- **The app opens from the phone.** Every load and change is copied to the
  phone (`lib/offline.ts`). When there's a copy, the app shows it at once and
  replaces it with the server's trip when that arrives. "Offline" appears only
  if the server hasn't answered in 5 seconds.
- **Edits made offline are kept and sent later.** The change is marked
  unsaved on the phone. When signal returns — the phone says so, the app comes
  to the front, or every 20 seconds — the whole trip is saved, then the
  server's trip is loaded over it. A copy with unsaved changes is never
  replaced by the server's older trip, even across a restart.
- **Uploads still need signal.** A file isn't kept until it reaches the server;
  the upload says so plainly.
- **The app's code is kept by a service worker** (`public/sw.js`): the page
  network-first, falling back after 4 seconds; hashed assets and fonts kept
  on first fetch; the PDF viewer fetched while there's signal so a PDF opens
  offline.
- **Being signed in outlives a failed renewal.** Whoever was last signed in
  stays signed in until the server says otherwise.

## Consequences

- The trip opens instantly, with or without signal.
- The phone's version wins. An edit made offline, sent later, overwrites
  whatever the server had — including a change made on the laptop in between,
  and a stay added there is pruned. One person editing on two devices while
  one of them is offline is the case this gives up.
- Every read that fails now throws. An empty answer means "no trip" and the app
  acts on it, so failing empty is how a flaky line wipes the copy — or, once
  saved, the server.

## Alternatives considered

- **Read-only offline (0003).** Would show "Not saved" for a place added on a
  ferry, for a saving that was nearly free.
- **Wait for the server, fall back after a timeout.** Built first; took 8
  seconds with no signal, because the session renewal holds every request.
- **Per-record sync with conflict resolution.** Still the right long-term
  answer for more than one editor; still weeks.
