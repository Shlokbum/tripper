# 2026-09-21 — Onboarding decisions

> A snapshot from before the build. Since then, travellers came back (each
> traveller's passport and arrival card, and who paid for whom in cash). Upload
> and extraction are still out. Where this note and the app differ, the
> [product definition](../product-definition.md) and the
> [ADRs](../decisions/) are current.

## Settled

| Question | Decision |
| --- | --- |
| How much up front | **Sleep chain only.** Trip basics + where you sleep each night. Hotels, addresses, confirmations, transit, documents and places all accumulate inside the app afterwards. |
| Travellers step | **Cut from v1.** Money is cut and per-person documents moved to Next, so traveller records currently buy nothing. The `Traveller` entity stays in the schema. |
| Multi-trip | **Single trip for v1.** No trip list, no switcher. Additive later. |
| Booking import | **Both paths.** Manual (place search → nights → optional check-in/out) and paste/upload. Constraint from the owner: *"we don't want to extract incorrect details there."* |

## The extraction-safety rule

Extraction **proposes**, the user **confirms**. Nothing saves until reviewed.
Any field the parser cannot resolve with confidence is left **blank and labelled
"not found"** rather than filled with a plausible guess. A wrong confirmation
code that looks confident is worse than an empty field the user can see.

Every extracted field shows its source and stays editable.

## Transit: covered, as a separate skippable pass

Transit remains a first-class entity and legs are still created automatically.
What changed after the owner pushed back: **step 3 of onboarding is an optional
transport pass**, pre-populated with the detected legs, where the user fills in
what they know and skips the rest.

A second correction from the same conversation: a single transit segment could
not represent a real journey. Koh Phangan to Phuket is a ferry *and* a road
transfer — two modes, two bookings, one journey. The fix needs no schema change:
**the chain allows consecutive transit segments.** Stay → ferry → road → Stay.

## The design insight: don't ask about transit up front

Stays are booked; transit mostly is not. Asking "how do you get from A to B"
eight times produces a wall of blanks. Instead the user enters **only where they
sleep, in order**, and the app creates an unfilled transit segment wherever two
consecutive stays are in different places.

Onboarding drops from ~14 entries to ~6, and unbooked legs become a tracked
to-do list rather than a form the user cannot complete.

## Resolved: explicit dates

**Each stay carries its own arrival and departure.** Chosen by the owner over
deriving them from chain position.

Position-derived dates were simpler and could never produce an inconsistent
chain, but they silently overrode dates the user had just confirmed in the
extraction review — which contradicts the extraction-safety rule above. The rule
that the app never silently overrides the user holds everywhere, not just in one
screen.

The tedium is removed by defaulting: each new stay pre-fills its arrival with the
previous stay's departure, so the chain still flows and the user usually just
accepts it.

Because explicit dates permit inconsistency, the app validates and **reports**
rather than fixes: overlapping stays, nights with nowhere to sleep, and dates
outside the trip all surface as warnings on the chain screen.

### Superseded reasoning

The prototype derives them: trip start + cumulative nights. That guarantees no
gaps or overlaps and means the user never types a date twice. But it also
discards real dates — pasting a booking for 26–28 Sep into the first slot places
it at 25 Sep, because position in the chain wins over the extracted dates.

Two options:

1. **Derived (current).** Simple, always consistent, no impossible chains. But a
   pasted booking's real dates are silently overridden, which sits badly next to
   the extraction-safety rule above.
2. **Explicit per stay.** Each stay carries its own check-in and check-out.
   Accurate and honours extracted data, but permits gaps and overlaps, so the app
   must detect and report them.

Leaning **explicit**, precisely because it is consistent with the rule that the
app never silently overrides what the user supplied. Needs the owner's call.

## Prototype

`docs/onboarding-prototype.html` — clickable. Real: flow, chain logic, gap
detection, date arithmetic, completion meter, extraction review. Faked: place
search returns a sample list; extraction is regex rather than a model.

---

## Round 2 feedback (2026-09-21)

| Point | Outcome |
| --- | --- |
| Place search isn't using Google | Correct — the prototype uses a hardcoded list. Real app uses Places Autocomplete. |
| Won't paste booking emails; would upload the invoice | **Upload leads, paste is the fallback.** UI changed accordingly. |
| Leave date defaulted to the arrival date | Bug. Fixed — and it exposed a worse one, below. |
| "Hotel — optional" | Label is wrong signalling. Now just "Hotel", placeholder "you can add this later". Wanted, not blocking. |
| What is "Copy data" for? | Nothing, now. Removed. |

## No OCR needed — this changes the upload design

Claude accepts a **PDF as a document content block** (base64 or via the Files API,
32 MB / 600 pages) and images directly. There is no separate OCR step: reading an
uploaded invoice is the same API call as reading pasted text, with a different
content block.

Combined with **structured outputs** (`output_config.format`), the response shape
is pinned to a schema, which supports the extraction-safety rule — the model
cannot invent a field that isn't in the schema, and the prompt instructs it to
return null rather than guess.

Cost is roughly a cent per document at Opus 5 rates. The whole trip is under $0.20.

**Conclusion: upload is the primary path and costs no more engineering than paste.**

## Bug worth remembering for the real build

`addDays()` used `Date.toISOString().slice(0,10)`, which converts to **UTC**. At
IST (+5:30) — and at ICT (+7), where the trip is — local midnight is the previous
day in UTC, so adding a day produced the *same* date. Every stay silently came
out one night short.

Fixed by formatting from local getters instead of `toISOString()`.

**Rule for the real app: never use `toISOString()` for calendar dates.** Trip
dates are local calendar dates, not instants. This class of bug is silent, and
it would have shifted the entire chain.

---

## Round 3 (2026-09-21): upload deferred

**Owner's call: no upload or extraction in v1. Every stay is typed in by hand.**

Consequence worth stating plainly: **v1 needs no Claude integration at all.**
No API key, no server route, no per-request cost, no latency, and no class of
silently-wrong extracted data. The extraction design in the sections above stays
on record for when upload returns.

Removed from the prototype: the Search/Upload toggle, the paste pane, the
extraction review step, and all related code.

## How Claude integration will work when it returns

The one rule that matters: **the API key never reaches the browser.** Next.js
already has the server, so:

```
Browser  ──POST file/text──▶  /api/extract   (Next.js route handler, server-side)
                                   │
                                   ├─ Anthropic SDK, key from process.env
                                   │  PDF or image as a document/image block
                                   │  output_config.format pins the JSON schema
                                   ▼
Browser  ◀──structured fields──  review screen, user confirms before save
```

- Never `NEXT_PUBLIC_ANTHROPIC_API_KEY` — that ships the key to every visitor.
- Structured outputs pin the response shape so the model cannot invent fields.
- The review screen stays; extraction proposes, the user confirms.

No OCR library is involved at any point — the PDF or photo goes to the model as
a content block.

---

## Round 4 (2026-09-21): the verification screen was redundant

The owner spotted that step 3 showed the same chain as step 2 with a different
heading, and that "Continue" therefore led to a screen that asked him to confirm
what he had just been looking at.

He was right. The transit nodes were already tappable on the chain screen — the
separate transport pass added a heading and nothing else.

**Onboarding is now two steps.** The chain screen is the single hub: add stays,
tap any leg to set transport, and finish from there. It carries every warning —
unplaced nights, overlaps, and legs without transport — so one screen always
shows the whole trip and everything still missing.

The general lesson, worth applying to the remaining screens: **a screen that
only re-presents what the previous screen showed is a step, not a safeguard.**
Confirmation earns its place when something is about to be irreversible or when
a machine produced the data — not after the user typed it themselves.
