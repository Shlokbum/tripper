# Tripper

A project built around a trip. Still in the shaping phase — what exactly we're
building is being worked out in [`docs/brief.md`](docs/brief.md).

## Status

**Phase: shaping.** No code yet. The repo currently holds the thinking:
discussion notes, decisions, and the evolving project brief.

## Repo layout

| Path | What lives here |
| --- | --- |
| `docs/brief.md` | What we're building and why. The single source of truth for scope. |
| `docs/discussions/` | Raw notes from working sessions, dated. Messy on purpose. |
| `docs/decisions/` | Architecture Decision Records — one file per real decision. |
| `CLAUDE.md` | Context for Claude Code so sessions stay consistent. |

## Working on this

```bash
git clone git@github.com:Shlokbum/tripper.git
cd tripper
```

Nothing to install yet. Once a stack is chosen, setup steps land here.

## Conventions

- Branch off `main`, open a PR, keep `main` deployable once there's something to deploy.
- Discussion notes are named `YYYY-MM-DD-topic.md`.
- Decisions that are hard to reverse get an ADR in `docs/decisions/`.
- Anything with booking references, passport numbers, or home addresses goes in
  `private/` (gitignored) — not in the repo.
