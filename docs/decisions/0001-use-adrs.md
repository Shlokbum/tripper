# 0001. Record decisions as ADRs

- **Date:** 2026-09-21
- **Status:** accepted

## Context

This project is starting from an idea rather than a spec, so a lot of early
choices will be made quickly and with incomplete information. Three months in,
the reasoning behind those choices is the part that evaporates — the code shows
*what* was chosen, never *why*, and that missing why is what makes people either
re-litigate settled questions or stay stuck with a choice whose original
justification no longer holds.

## Decision

We will record significant, hard-to-reverse decisions as numbered Markdown files
in `docs/decisions/`. Each one states the context, the decision, and its
consequences. Reversible decisions are not worth an ADR.

## Consequences

- Anyone joining later can read the decision history instead of asking.
- Revisiting a decision starts from its recorded context rather than from memory.
- Small cost: a few minutes of writing per real decision.
- Risk: ADRs go stale if we stop writing them. Superseding an ADR with a new one
  is the intended fix — we never edit history in place.

## Alternatives considered

- **Nothing.** Cheapest today, and the reasoning is gone within weeks.
- **A single running decision log.** Less friction to append, but it becomes a
  wall of text with no way to mark a decision superseded.
