# Tripper — context for Claude Code

## What this is

A project built around a trip. Currently in the **shaping phase** — the scope is
still being worked out. `docs/brief.md` is the source of truth for what we're
building; read it before proposing anything. If it's still full of `TBD`, the
scope genuinely isn't settled yet — ask rather than assume.

## Repo layout

- `docs/brief.md` — scope. Wins over anything else in the repo.
- `docs/discussions/` — dated session notes, `YYYY-MM-DD-topic.md`.
- `docs/decisions/` — ADRs, `NNNN-short-title.md`. Template in that folder's README.
- `private/` — gitignored. Anything personal or sensitive lives here.

## Stack

Not chosen yet. Available locally: Node 22.6, npm 10.8, uv 0.12, Python 3.8
(system Python is old — use `uv` to pin a modern version if we go Python).
When a stack is picked, write an ADR for it and update this section.

## Working agreements

- Write discussion notes as we go, don't reconstruct them afterwards.
- Hard-to-reverse decisions get an ADR. Reversible ones just get made.
- Never commit booking references, passport/ID numbers, home addresses, or API
  keys. They belong in `private/` or a `.env` file, both gitignored.
- The repo is **private**. Ask before making it public or adding collaborators.
- Branch off `main` and open a PR rather than committing to `main` directly.
