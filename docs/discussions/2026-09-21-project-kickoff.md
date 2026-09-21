# 2026-09-21 — Project kickoff

## What happened

Set up the repo before deciding what to build. Deliberate: the goal was to have
somewhere for the thinking to live so the shaping conversation is captured from
the first sentence rather than reconstructed later.

## Set up

- Git repo, `main` branch, private GitHub repo `Shlokbum/tripper`.
- `docs/` for brief, discussions, and ADRs.
- `.gitignore` covering macOS, Node, Python, secrets, and a `private/` folder
  for personal trip data.
- `CLAUDE.md` so future Claude Code sessions pick up the same context.

## Decided

- Docs-and-hygiene only for now — no framework, no starter app, no CI. Picking a
  stack before knowing the audience would be a guess we'd have to undo.
- Repo private to start. Trip docs tend to accumulate personal details.
- No LICENSE yet — see "Open questions".

## Open questions

- [ ] What is the trip, and what's the actual problem worth building around?
- [ ] Who is this for — just me, my travel group, or strangers? Drives everything downstream.
- [ ] Does this need to be software at all, or is the useful artifact a document?
- [ ] License: only matters if this goes public. Revisit then.

## Next

Fill in `docs/brief.md` together.
