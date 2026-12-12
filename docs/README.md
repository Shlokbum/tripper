# Docs

Everything thought, decided and written down about Tripper, in the order it
happened. For a two-minute overview, read the [case study](../CASE_STUDY.md)
first.

**Status key:** *current* is kept up to date. *Record* is a dated snapshot that
is never edited after the fact. *Superseded* has been replaced; the replacement
is linked.

## Start here

| Doc | What it is | Status |
| --- | --- | --- |
| [product-definition.md](product-definition.md) | Thesis, target user, competitors, scope (core, next, cut), non-goals, data model, build order and risks | Current: the source of truth for scope |
| [decisions/](decisions/) | Six ADRs, one per call that would be expensive to reverse | Current |
| [test-plan.md](test-plan.md) | What's tested and why: the seams, not the parts | Current |
| [../design/system/project/README.md](../design/system/project/README.md) | The design system every screen follows | Current |

## Before the build (21–24 Sep 2026)

| Doc | What it is | Status |
| --- | --- | --- |
| [research/2026-09-21-market-and-problem-research.md](research/2026-09-21-market-and-problem-research.md) | Market and problem research: is there a gap for a trip workspace built for retrieval? | Record |
| [discussions/2026-09-21-project-kickoff.md](discussions/2026-09-21-project-kickoff.md) | Why the repo was set up before deciding what to build | Record |
| [discussions/2026-09-21-interview-round-1.md](discussions/2026-09-21-interview-round-1.md) | First user interview and follow-up research: the core job | Record |
| [discussions/2026-09-21-onboarding-decisions.md](discussions/2026-09-21-onboarding-decisions.md) | Onboarding calls, the extraction-safety rule, and cutting upload from v1 | Record |
| [discussions/2026-09-22-now-screen-design.md](discussions/2026-09-22-now-screen-design.md) | Three directions for the main screen, and the one chosen | Record |
| [brief.md](brief.md) | The empty brief template the repo started with | Superseded by the product definition |
| [feature-brief.html](feature-brief.html) | The v0.1 brief as a readable page | Superseded by the product definition |
| [screen-designs.html](screen-designs.html) | The first screen designs | Superseded by the design system |
| [onboarding-prototype.html](onboarding-prototype.html) | A clickable onboarding prototype | Superseded by the built onboarding |

The `.html` files are standalone pages: download one and open it in a browser.

## After the trip (Oct 2026 onwards)

| Doc | What it is | Status |
| --- | --- | --- |
| [discussions/2026-10-07-post-trip-interview.md](discussions/2026-10-07-post-trip-interview.md) | What happened on the trip, asked about behaviour rather than features, plus the app's change log | Record |
| [discussions/2026-10-07-post-trip-plan.md](discussions/2026-10-07-post-trip-plan.md) | What to build from the interview, phased, each item traced to the trip ([visual version](discussions/2026-10-07-post-trip-plan.html)) | Record; phases 0–4 shipped |
| [discussions/2026-12-11-guest-demo-plan.md](discussions/2026-12-11-guest-demo-plan.md) | How an interviewer tries Tripper without an account or real data: the options, the choice, and how the demo trip is made | Current: built, live at tripper-demo.vercel.app |

## Conventions

- Discussion notes are named `YYYY-MM-DD-topic.md` and are raw on purpose. See
  [discussions/README.md](discussions/README.md).
- A call that's hard to reverse gets an ADR. See
  [decisions/README.md](decisions/README.md).
- When a doc goes out of date, it's marked superseded at the top and linked to
  its replacement. It isn't deleted.
