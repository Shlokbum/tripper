# Decisions (ADRs)

One file per decision that would be expensive or annoying to reverse — a stack
choice, a data model, a hosting provider, a hard scope cut.

**Naming:** `NNNN-short-title.md`, numbered sequentially.

**Template:**

```markdown
# NNNN. Title

- **Date:** YYYY-MM-DD
- **Status:** proposed | accepted | superseded by [NNNN](NNNN-....md)

## Context
What's going on that forces a decision. The constraints, not the answer.

## Decision
What we're doing. Active voice: "We will use X."

## Consequences
What gets easier. What gets harder. What we're now locked into.

## Alternatives considered
What else was on the table and why it lost.
```

Don't write an ADR for reversible things — just do them.
